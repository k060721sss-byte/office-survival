"""캐릭터 대사 음성 생성 (Gemini TTS, 글로 설계한 목소리). 결과는 public/voice/<언어>/<사람>/<해시>.mp3
  사용: GEMINI_API_KEY=키 python3 tools/make_voice.py [--sample 폴더] [--lang ko|en]
  - Gemini TTS 는 모델마다 하루 요청 제한(Tier 1: 100회)이 있다. 다 쓰면 다음 모델(MODELS)로 이어 뽑고, 모두 다 쓰면 멈춘다. 다음 날 다시 돌리면 남은 것부터.
  - 요청 수를 아끼려고 같은 사람의 대사 BATCH(12)줄을 한 번에 읽게 한 뒤 쉬는 곳에서 자른다 (speak_many).
    자른 조각은 내 컴퓨터에서 받아쓰기(hear)해 원문과 맞는 것만 쓰고, 안 맞는 줄은 다시 묶어 ROUNDS(4)번까지 새로 읽힌다. 마지막까지 남은 줄은 한 줄씩.
  - 받아쓰기 준비: pip install sherpa-onnx numpy, 그리고 ASR_DIR=아래 묶음을 푼 폴더
    https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17.tar.bz2
    (Gemini에 조각 여러 개를 한 번에 받아쓰게 하면 답이 한 칸씩 밀려 엉뚱한 대사가 붙는다. 쓰지 말 것)
  - --check [파일 목록] : 이미 만든 파일을 받아써서 원문과 다른 것만 보여 준다. RAW=폴더 : 자르기 전 소리를 남긴다.
  - 목소리는 만든 AI Studio 프로젝트의 키로만 쓸 수 있다. 다른 프로젝트 키면 404 "voice was not found".
  - 키는 환경변수로만 받는다 (저장소에 넣지 말 것). 이미 만든 파일은 건너뜀. 읽을 대사 목록은 lines() 참고.
  - 파일 이름의 해시는 src/voice.js 의 hashLine 과 같은 계산 (사람 키 + 대사)
"""
import base64, difflib, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.request, pathlib, threading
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

def any_model(cfg, text):
    for model in MODELS:
        if model in spent: continue
        try: return ask(model, cfg, text)
        except DayLimit as e: spent.add(model); print('하루 몫 끝:', model, str(e)[:160], flush=True)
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
BATCH, ROUNDS = int(os.environ.get('BATCH', 12)), int(os.environ.get('ROUNDS', 4))
letters = lambda t: re.sub(r'[\W_]', '', t.replace('1+1', '원플러스원')).lower()
match = lambda a, b: difflib.SequenceMatcher(None, letters(a), letters(b), autojunk=False)
alike = lambda a, b: match(a, b).ratio()
LAUGH = re.compile(r'(허|하|흠|음|ha|heh|hah|hm|\W)+', re.I)   # 웃음·헛기침만 있는 줄은 받아쓰기가 안 되므로 한 줄씩 따로 만들고 길이만 본다

def good(lang, text, heard, sec):
    """빠진 말도 군말도 없는가: 어긋난 덩어리가 짧고(받아쓰기 실수 정도), 길이가 말할 만한 정도"""
    n = len(letters(text)); per = 0.21 if lang == 'ko' else 0.1; slack = 2 if lang == 'ko' else 4
    if LAUGH.fullmatch(text): return 0.25 < sec < 3 and len(letters(heard)) < 9
    gap = max([max(b - a, d - c) for op, a, b, c, d in match(text, heard).get_opcodes() if op != 'equal'] or [0])
    return alike(text, heard) >= 0.72 and gap <= min(slack, max(1, n // 3)) and sec < 1.3 + n * per

def speak_many(lang, who, texts):
    """줄마다 mp3, 받아쓰기가 원문과 안 맞는 줄은 None"""
    cfg = GEMINI[(lang, who)]; d = any_model(cfg, ' <long pause> <long pause> '.join(texts))
    with tempfile.TemporaryDirectory() as tmp:
        wav = pathlib.Path(os.environ.get('RAW') or tmp, f'{lang}-{ID[who]}-{hash_line(who, texts[0])}-{time.time():.0f}.wav')
        wav.write_bytes(b''.join(base64.b64decode(x['data']) for s in d['steps'] for x in (s.get('content') or []) if x.get('data')))
        return cut_up(wav, lang, who, texts)

def cut_up(wav, lang, who, texts):
    tempo = GEMINI[(lang, who)]['tempo']; bits = pieces(wav); out = []
    clip = lambda a, b, fx: subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0, a - 0.06):.3f}', '-to', f'{b + 0.09:.3f}', '-i', wav, *fx, '-'], check=True, capture_output=True).stdout
    said = [hear(clip(a, b, PCM), lang) for a, b in bits]
    for t, (p, q) in zip(texts, align(texts, said)):
        while q > p and not letters(said[p]): p += 1        # 앞뒤 헛기침은 떼어 냄
        while q > p and not letters(said[q - 1]): q -= 1
        h = ''
        if q > p:
            a, b = bits[p][0], bits[q - 1][1]; h = hear(clip(a, b, PCM), lang)
            if good(lang, t, h, (b - a) / tempo):
                out.append(clip(a, b, ['-af', f'atempo={tempo},loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.02', '-ar', '24000', '-b:a', '64k', '-f', 'mp3'])); continue
        print('다시', lang, who, t, '| 들린 말:', h, flush=True); out.append(None)
    return out

def pieces(wav):
    """쉬는 곳마다 자른 [시작, 끝] (초)"""
    log = subprocess.run(['ffmpeg', '-i', wav, '-af', 'silencedetect=noise=-42dB:d=0.22', '-f', 'null', '-'], capture_output=True, text=True).stderr
    h, m, ss = re.findall(r'time=(\d+):(\d+):([\d.]+)', log)[-1]; dur = int(h) * 3600 + int(m) * 60 + float(ss)
    edge = [0.0] + [float(x) for pair in re.findall(r'silence_start: ([\d.-]+)[\s\S]*?silence_end: ([\d.]+)', log) for x in pair] + [dur]
    return [(a, b) for a, b in zip(edge[::2], edge[1::2]) if b - a > 0.12]

def align(texts, said):
    """이어진 조각 몇 개가 어느 줄인지: 받아쓰기가 원문과 가장 비슷해지게 나눔 → 줄마다 (첫 조각, 끝 조각+1)"""
    n, k = len(texts), len(said); best = [[-1e9] * (k + 1) for _ in range(n + 1)]; prev = [[0] * (k + 1) for _ in range(n + 1)]; best[0][0] = 0
    for i in range(1, n + 1):
        for q in range(k + 1):
            for p in range(max(0, q - 7), q + 1):
                c = best[i - 1][p] + (alike(texts[i - 1], ' '.join(said[p:q])) * len(letters(texts[i - 1])) if q > p else 0)
                if c > best[i][q]: best[i][q] = c; prev[i][q] = p
    out = []; q = k
    for i in range(n, 0, -1): p = prev[i][q]; out.append((p, q)); q = p
    return out[::-1]

PCM = ['-ar', '16000', '-ac', '1', '-f', 'f32le']
ears, ear_lock = {}, threading.Lock()

def hear(pcm, lang):
    """받아쓰기 (16kHz f32le). 인터넷도 하루 몫도 안 쓴다"""
    import numpy as np, sherpa_onnx
    with ear_lock:
        if lang not in ears:
            d = os.environ['ASR_DIR']; ears[lang] = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=d + '/model.int8.onnx', tokens=d + '/tokens.txt', num_threads=2, language=lang)
    rest = np.zeros(4800, np.float32); s = ears[lang].create_stream()
    s.accept_waveform(16000, np.concatenate([rest, np.frombuffer(pcm, np.float32), rest])); ears[lang].decode_stream(s)
    return s.result.text.strip()

def listen(mp3, lang):
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', *PCM, '-'], input=mp3, check=True, capture_output=True).stdout
    return hear(pcm, lang), len(pcm) / 64000

def synth(lang, who, text):
    cfg = GEMINI[(lang, who)]; return finish(cfg, any_model(cfg, text))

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
    if '--check' in a:
        only = pathlib.Path(a[a.index('--check') + 1]).read_text().split() if len(a) > a.index('--check') + 1 else None
        have = [x for x in todo if x[3].exists() and (only is None or str(x[3].relative_to(ROOT)) in only)]; bad = 0
        for lang, who, t, f in have:
            h, sec = listen(f.read_bytes(), lang)
            if not good(lang, t, h, sec): bad += 1; print(f.relative_to(ROOT), f'{alike(t, h):.2f} {sec:.1f}초 | {t} | {h}', flush=True)
        print('확인한 파일', len(have), '· 이상한 것', bad); sys.exit()
    todo = [x for x in todo if not x[3].exists()][:int(os.environ.get('MAX', 9999))]
    def save(x, data): x[3].parent.mkdir(parents=True, exist_ok=True); x[3].write_bytes(data)
    def one(x):
        try:
            for i in range(2):
                mp3 = synth(*x[:3]); h, sec = listen(mp3, x[0])
                if good(x[0], x[2], h, sec): return save(x, mp3)
                print('다시(한 줄)', *x[:3], '| 들린 말:', h, flush=True)
        except DayLimit: pass
        except Exception as e: print('실패', *x[:3], str(e)[:300], flush=True)
    def many(group):
        lang, who = group[0][:2]
        try:
            for x, data in zip(group, speak_many(lang, who, [x[2] for x in group])):
                if data: save(x, data)
        except DayLimit: pass
        except Exception as e: print('묶음 실패', lang, who, str(e)[:300], flush=True)
    left = lambda: [x for x in todo if not x[3].exists()]
    for n in range(ROUNDS):
        groups = []
        for key in GEMINI:
            mine = [x for x in left() if x[:2] == key and not LAUGH.fullmatch(x[2])]
            if n % 2: mine = mine[1::2] + mine[::2]                   # 묶음 구성을 바꿔 다시
            size = -(-len(mine) // -(-len(mine) // BATCH)) if mine else 1; groups += [mine[i:i + size] for i in range(0, len(mine), size)]
        print(f'{n + 1}번째: 남은 줄 {len(left())} · 묶음 {len(groups)}', flush=True)
        with ThreadPoolExecutor(int(os.environ.get('JOBS', 4))) as pool: list(pool.map(many, groups))
    if '--no-single' not in a:
        with ThreadPoolExecutor(int(os.environ.get('JOBS', 4))) as pool: list(pool.map(one, left()))
    print('만든 파일', len(todo) - len(left()), '· 남은 것', len(left()))
