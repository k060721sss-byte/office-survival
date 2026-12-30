"""캐릭터 대사 음성 생성 (Gemini TTS, 글로 설계한 목소리). 결과는 public/voice/<언어>/<사람>/<해시>.mp3
  사용: GEMINI_API_KEY=키 python3 tools/make_voice.py [--sample 폴더] [--lang ko|en]
  - Gemini TTS 는 모델마다 하루 요청 제한(Tier 1: 100회)이 있다. 다 쓰면 다음 모델(MODELS)로 이어 뽑고, 모두 다 쓰면 멈춘다. 다음 날 다시 돌리면 남은 것부터.
  - 요청 수를 아끼려고 같은 사람의 대사 BATCH(15)줄을 한 번에 읽게 한 뒤 쉬는 곳에서 자른다 (speak_many).
    자른 조각은 다시 받아쓰기해서 원문과 맞는지 보고, 안 맞는 줄만 한 줄씩 새로 만든다.
  - 목소리는 만든 AI Studio 프로젝트의 키로만 쓸 수 있다. 다른 프로젝트 키면 404 "voice was not found".
  - 키는 환경변수로만 받는다 (저장소에 넣지 말 것). 이미 만든 파일은 건너뜀. 읽을 대사 목록은 lines() 참고.
  - 파일 이름의 해시는 src/voice.js 의 hashLine 과 같은 계산 (사람 키 + 대사)
"""
import base64, difflib, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.request, pathlib
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
GEMINI_KEY = os.environ.get('GEMINI_API_KEY', '')
MODELS = [os.environ['GEMINI_MODEL']] if os.environ.get('GEMINI_MODEL') else ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']
spent = set()   # 오늘 몫을 다 쓴 모델

class DayLimit(Exception): pass

# 사람·언어별: Gemini 3.8 Flash TTS 의 설계 목소리 (AI Studio 프로젝트에 저장, 보관 1년).
# 없어지면 desc 로 POST v1beta/voices (type=prompted) 해서 다시 만들고 id 를 바꾼다. tempo = 게임 속도에 맞춘 배속
GEMINI = {
    ('ko', '대표'): dict(id='voice_js64qnb34ax0', tempo=1.25, desc='70대 한국인 남성 회장. 높고 코맹맹이 섞인 얄미운 목소리로, 말끝을 올리며 비꼬고 은근히 비웃는 영감 말투.'),
    ('ko', '팀장'): dict(id='voice_miiui8ckn16c', tempo=1.25, desc='78세 한국인 할아버지 회장. 아주 낮고 거친 쉰 목소리에 가래가 끓고, 호통치듯 권위적으로 말하는 옛날 어르신 말투.'),
    ('en', '대표'): dict(id='voice_k9diduiqkcfr', tempo=1.25, desc='A Korean company chairman in his seventies speaking English. High, nasal, smug and irritating voice; ends phrases with a rising, mocking, sneering lilt.'),
    ('en', '팀장'): dict(id='voice_ysvnrwwpt32z', tempo=1.25, desc='A 78-year-old man. Very low, rough, hoarse and phlegmy voice; barks orders in an authoritative old-fashioned elder manner.'),
    ('ko', '대리'): dict(id='voice_rttyopmrjhd4', tempo=1.2, desc='30대 중반 한국인 여성 직장 선배. 콧소리 섞인 달달한 척하는 목소리로, 말끝을 길게 늘이며 은근슬쩍 일을 떠넘기는 얄미운 말투.'),
    ('en', '대리'): dict(id='voice_lrvkn8dx7hzn', tempo=1.2, desc='A woman office senior in her mid-thirties. Nasal, fake-sweet voice, stretching the ends of phrases while slyly dumping work on others, irritatingly coy.'),
    ('ko', '인턴'): dict(id='voice_o04yv6unxyaz', tempo=1.2, desc='20대 중반 한국인 남성 신입. 맹하고 어리버리한 목소리로, 눈치 없이 해맑게 또박또박 어색하게 읽는 말투.'),
    ('en', '인턴'): dict(id='voice_w2c04qvonjbp', tempo=1.2, desc='A male new hire in his mid-twenties. Dopey, clueless, cheerful voice with no sense of the room, reading each word carefully and awkwardly.'),
}

ID = {'대표': 'boss', '팀장': 'mgr', '대리': 'asst', '인턴': 'intern'}

def hash_line(who, text):   # src/voice.js 의 hashLine 과 같게 (FNV-1a 32비트, UTF-16 코드 단위)
    b = (who + '|' + text).encode('utf-16-le')
    h = 0x811c9dc5
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xffffffff
    return format(h, 'x')

def lines(lang):
    """(사람, 대사) 중복 없이"""
    d = json.load(open(ROOT / 'src' / ('cards.json' if lang == 'ko' else 'cards.en.json'), encoding='utf-8'))
    out = {}
    def add(who, t):
        if isinstance(t, str) and re.search(r'\w', t): out.setdefault((who, t), 1)
    for who, l in d['calls'].items():
        for t in l: add(who, t)
    for who, kinds in d['reacts'].items():
        if who.startswith('_'): continue
        for l in kinds.values():
            for t in l: add(who, t)
    for grp in ('ignore', 'deal'):
        for k, v in d[grp].items():
            if k == 'buttons' or not isinstance(v, dict): continue
            for who, l in v.items():
                if who.startswith('_'): continue
                for t in l: add(who, t)
    for c in d['cards']:
        if c.get('call'): pass
        add('팀장', c.get('text'))
        for who in ('대표', '대리', '인턴'): add(who, c.get(who))
    for name in ('MORE', 'SCOLD'):                 # src/lines.js 중 소리 내어 말하는 것 (망친 업무 한마디, 하나만 더)
        for who, l in extra_lines()[name].items():
            for ko, en in l: add(who, ko if lang == 'ko' else en)
    return list(out)

def extra_lines():
    js = (ROOT / 'src' / 'lines.js').read_text(encoding='utf-8')
    js = re.sub(r'^import .*$', '', js, flags=re.M).replace('export const say', 'const say').replace('export const', 'const')
    return json.loads(subprocess.run(['node', '-e', js + ';console.log(JSON.stringify({ MORE, SCOLD }))'], check=True, capture_output=True, text=True).stdout)

def gemini(path, body):
    req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/' + path, json.dumps(body).encode(),
                                 {'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY})
    for wait in (5, 15, 30, 60, 90, None):
        try: return json.load(urllib.request.urlopen(req, timeout=120))
        except urllib.error.HTTPError as e:
            msg = e.read().decode()
            if e.code == 429 and re.search(r'PerDay|per day|per_day', msg): raise DayLimit(msg[:400])
            if e.code not in (429, 500, 503) or wait is None: raise RuntimeError(f'Gemini {e.code}: {msg[:400]}')
        except (TimeoutError, urllib.error.URLError) as e:
            if wait is None: raise RuntimeError(f'Gemini 연결 실패: {e}')
        time.sleep(wait)

def synth_gemini(cfg, text):
    for model in MODELS:
        if model in spent: continue
        try: return finish(cfg, ask(model, cfg, text))
        except DayLimit: spent.add(model)
    raise DayLimit('모든 모델이 오늘 몫을 다 씀')

def ask(model, cfg, text):
    return gemini('interactions', {'model': model, 'response_format': {'type': 'audio'},
               'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': text}]}],
               'generation_config': {'speech_config': [{'voice': cfg['id']}]}})

def finish(cfg, d):
    wav = next(base64.b64decode(x['data']) for s in d['steps'] for x in (s.get('content') or []) if x.get('data'))
    cut = 'silenceremove=start_periods=1:start_threshold=-45dB'   # 앞뒤 무음 제거 → 배속 → 크기 맞춤
    with tempfile.TemporaryDirectory() as tmp:
        a, b = pathlib.Path(tmp, 'a.wav'), pathlib.Path(tmp, 'b.mp3'); a.write_bytes(wav)
        subprocess.run(['ffmpeg', '-v', 'error', '-i', a, '-af', f"{cut},areverse,{cut},areverse,atempo={cfg['tempo']},loudnorm=I=-16:TP=-1.5",
                        '-ar', '24000', '-b:a', '64k', b], check=True)
        return b.read_bytes()

# ---- 여러 줄을 한 번에 읽히고 자르기 ----
BATCH = int(os.environ.get('BATCH', 15))
letters = lambda t: re.sub(r'[\W_]', '', t).lower()
alike = lambda a, b: difflib.SequenceMatcher(None, letters(a), letters(b), autojunk=False).ratio()

def speak_many(lang, who, texts):
    """줄마다 mp3, 받아쓰기가 원문과 안 맞는 줄은 None"""
    cfg = GEMINI[(lang, who)]
    for model in MODELS:
        if model in spent: continue
        try: d = ask(model, cfg, '\n\n<long pause>\n\n'.join(texts)); break
        except DayLimit: spent.add(model)
    else: raise DayLimit('모든 모델이 오늘 몫을 다 씀')
    with tempfile.TemporaryDirectory() as tmp:
        wav = pathlib.Path(tmp, 'a.wav'); wav.write_bytes(b''.join(base64.b64decode(x['data']) for s in d['steps'] for x in (s.get('content') or []) if x.get('data')))
        clips = [subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0, a - 0.06):.3f}', '-to', f'{b + 0.09:.3f}', '-i', wav, '-af',
                 f"atempo={cfg['tempo']},loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.02", '-ar', '24000', '-b:a', '64k', '-f', 'mp3', '-'], check=True, capture_output=True).stdout for a, b in spans(wav, texts)]
    out = []
    for t, h, c in zip(texts, hear(clips, lang), clips):
        ok = alike(t, h) >= 0.88 or letters(t) == letters(h)
        if not ok: print('다시', lang, who, t, '| 들린 말:', h, flush=True)
        out.append(c if ok else None)
    return out

def spans(wav, texts):
    """쉬는 곳 중 (줄 수-1)곳을 고름: 쉼이 길고, 조각 길이가 글자 수에 비례할수록 좋음"""
    log = subprocess.run(['ffmpeg', '-i', wav, '-af', 'silencedetect=noise=-42dB:d=0.22', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gaps = list(zip([float(x) for x in re.findall(r'silence_start: ([\d.-]+)', log)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]))
    h, mm, ss = re.findall(r'time=(\d+):(\d+):([\d.]+)', log)[-1]; dur = int(h) * 3600 + int(mm) * 60 + float(ss); n = len(texts)
    t0 = gaps[0][1] if gaps and gaps[0][0] < 0.05 else 0; t1 = gaps[-1][0] if gaps and gaps[-1][1] > dur - 0.05 else dur
    gaps = [(a, b) for a, b in gaps if a > t0 and a < t1 - 0.05]; W = [len(letters(t)) + 1.5 * len(re.findall(r'[,.…!?~]+(?=.)', t)) + 2 for t in texts]
    k = (t1 - t0 - sum(sorted((b - a for a, b in gaps), reverse=True)[:n - 1])) / sum(W); cuts = [(t0, t0)] + gaps + [(t1, t1)]; end = len(cuts) - 1
    if len(gaps) < n - 1: raise RuntimeError('쉬는 곳이 줄 수보다 적음')
    best = [[1e9] * len(cuts) for _ in range(n + 1)]; prev = [[0] * len(cuts) for _ in range(n + 1)]; best[0][0] = 0
    for i in range(1, n + 1):
        for j in range(1, len(cuts)):
            if (i == n) != (j == end): continue
            for p in range(j):
                if best[i - 1][p] >= 1e9: continue
                w = W[i - 1] * k; c = best[i - 1][p] + ((cuts[j][0] - cuts[p][1] - w) / (0.35 * w + 0.25)) ** 2 - (2.2 * min(1.6, cuts[j][1] - cuts[j][0]) if j < end else 0)
                if c < best[i][j]: best[i][j] = c; prev[i][j] = p
    out = []; j = end
    for i in range(n, 0, -1): p = prev[i][j]; out.append((cuts[p][1], cuts[j][0])); j = p
    return out[::-1]

def hear(clips, lang):
    """조각마다 받아쓰기 (음성 만들기와 하루 몫이 따로)"""
    parts = [{'text': f'{len(clips)} short {"Korean" if lang == "ko" else "English"} audio clips follow, in order. Transcribe each one verbatim, exactly what is heard, including cut-off words. Return a JSON array of {len(clips)} strings.'}]
    for i, c in enumerate(clips): parts += [{'text': f'Clip {i + 1}:'}, {'inline_data': {'mime_type': 'audio/mp3', 'data': base64.b64encode(c).decode()}}]
    r = gemini('models/gemini-3.5-flash:generateContent', {'contents': [{'parts': parts}], 'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0}})
    heard = json.loads(''.join(p.get('text', '') for p in r['candidates'][0]['content']['parts']))
    return heard if len(heard) == len(clips) else [''] * len(clips)

def synth(lang, who, text):
    return synth_gemini(GEMINI[(lang, who)], text)

if __name__ == '__main__':
    a = sys.argv[1:]
    langs = [a[a.index('--lang') + 1]] if '--lang' in a else ['ko', 'en']
    if '--sample' in a:
        out = pathlib.Path(a[a.index('--sample') + 1]); out.mkdir(parents=True, exist_ok=True)
        for lang in langs:
            ls = lines(lang)
            for who in ID:
                mine = [t for w, t in ls if w == who]
                for i, t in enumerate(mine[:2]):
                    (out / f'{lang}-{ID[who]}-{i+1}.mp3').write_bytes(synth(lang, who, t)); print(lang, who, t)
        sys.exit()
    todo = [(lang, who, t, ROOT / 'public' / 'voice' / lang / ID[who] / (hash_line(who, t) + '.mp3')) for lang in langs for who, t in lines(lang)]
    todo = [x for x in todo if not x[3].exists()][:int(os.environ.get('MAX', 9999))]
    done = {'ok': 0, 'fail': 0, 'later': 0}
    def save(x, data): x[3].parent.mkdir(parents=True, exist_ok=True); x[3].write_bytes(data); done['ok'] += 1
    def one(x):
        try: save(x, synth(*x[:3]))
        except DayLimit: done['later'] += 1
        except Exception as e: done['fail'] += 1; print('실패', x[0], x[1], x[2], str(e)[:300], flush=True)
    def many(group):
        lang, who = group[0][:2]
        if len(group) > 1:
            try: clips = speak_many(lang, who, [x[2] for x in group])
            except DayLimit: done['later'] += len(group); return
            except Exception as e: print('묶음 실패', lang, who, str(e)[:300], flush=True); clips = [None] * len(group)
        else: clips = [None]
        for x, data in zip(group, clips): save(x, data) if data else one(x)
    groups = []
    for key in GEMINI:
        mine = [x for x in todo if x[:2] == key]; groups += [mine[i:i + BATCH] for i in range(0, len(mine), BATCH)]
    with ThreadPoolExecutor(int(os.environ.get('JOBS', 4))) as pool: list(pool.map(many, groups))
    print('만든 파일', done['ok'], '· 실패', done['fail'], '· 하루 몫이 끝나 남은 것', done['later'])
