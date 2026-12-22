"""캐릭터 대사 음성 생성. 대표·팀장 = Gemini TTS(글로 설계한 목소리), 대리·인턴 = Google Cloud Text-to-Speech. 결과는 public/voice/<언어>/<사람>/<해시>.mp3
  사용: GOOGLE_TTS_KEY=키 GEMINI_API_KEY=키 python3 tools/make_voice.py [--sample 폴더] [--lang ko|en]
  - Gemini TTS 는 모델마다 하루 요청 제한(Tier 1: 100회)이 있다. 넘치면 GEMINI_MODEL=gemini-3.8-flash-lite-tts 로 이어 뽑는다.
  - 키는 환경변수로만 받는다 (저장소에 넣지 말 것). 이미 만든 파일은 건너뜀. 읽을 대사 목록은 lines() 참고.
  - 파일 이름의 해시는 src/voice.js 의 hashLine 과 같은 계산 (사람 키 + 대사)
"""
import base64, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEY = os.environ.get('GOOGLE_TTS_KEY', '')
GEMINI_KEY = os.environ.get('GEMINI_API_KEY', '')

# 대표·팀장: Gemini 3.8 Flash TTS 의 설계 목소리 (AI Studio 프로젝트에 저장, 보관 1년).
# 없어지면 desc 로 POST v1beta/voices (type=prompted) 해서 다시 만들고 id 를 바꾼다. tempo = 게임 속도에 맞춘 배속
GEMINI = {
    ('ko', '대표'): dict(id='voice_js64qnb34ax0', tempo=1.25, desc='70대 한국인 남성 회장. 높고 코맹맹이 섞인 얄미운 목소리로, 말끝을 올리며 비꼬고 은근히 비웃는 영감 말투.'),
    ('ko', '팀장'): dict(id='voice_miiui8ckn16c', tempo=1.25, desc='78세 한국인 할아버지 회장. 아주 낮고 거친 쉰 목소리에 가래가 끓고, 호통치듯 권위적으로 말하는 옛날 어르신 말투.'),
    ('en', '대표'): dict(id='voice_k9diduiqkcfr', tempo=1.25, desc='A Korean company chairman in his seventies speaking English. High, nasal, smug and irritating voice; ends phrases with a rising, mocking, sneering lilt.'),
    ('en', '팀장'): dict(id='voice_ysvnrwwpt32z', tempo=1.25, desc='A 78-year-old man. Very low, rough, hoarse and phlegmy voice; barks orders in an authoritative old-fashioned elder manner.'),
}

# 사람별 목소리: 게임이 빠르니 빠르게 뽑음 (rate), pitch = 반음. 일부러 티 나는 Standard 음성.
VOICES = {
    'ko': {
        '대리': dict(name='ko-KR-Standard-A', pitch=1, rate=1.4),
        '인턴': dict(name='ko-KR-Standard-C', pitch=6, rate=1.55),
    },
    'en': {
        '대리': dict(name='en-US-Standard-H', pitch=1, rate=1.3),
        '인턴': dict(name='en-US-Standard-I', pitch=6, rate=1.4),
    },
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
    return list(out)

def gemini(path, body):
    req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/' + path, json.dumps(body).encode(),
                                 {'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY})
    for wait in (5, 15, 30, 60, 90, None):
        try: return json.load(urllib.request.urlopen(req, timeout=120))
        except urllib.error.HTTPError as e:
            msg = e.read().decode()
            if e.code not in (429, 500, 503) or wait is None or 'PerDay' in msg: raise SystemExit(f'Gemini {e.code}: {msg[:700]}')
        except (TimeoutError, urllib.error.URLError) as e:
            if wait is None: raise SystemExit(f'Gemini 연결 실패: {e}')
        time.sleep(wait)

def synth_gemini(cfg, text):
    d = gemini('interactions', {'model': os.environ.get('GEMINI_MODEL', 'gemini-3.8-flash-tts'), 'response_format': {'type': 'audio'},
               'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': text}]}],
               'generation_config': {'speech_config': [{'voice': cfg['id']}]}})
    wav = next(base64.b64decode(x['data']) for s in d['steps'] for x in (s.get('content') or []) if x.get('data'))
    cut = 'silenceremove=start_periods=1:start_threshold=-45dB'   # 앞뒤 무음 제거 → 배속 → 크기 맞춤
    with tempfile.TemporaryDirectory() as tmp:
        a, b = pathlib.Path(tmp, 'a.wav'), pathlib.Path(tmp, 'b.mp3'); a.write_bytes(wav)
        subprocess.run(['ffmpeg', '-v', 'error', '-i', a, '-af', f"{cut},areverse,{cut},areverse,atempo={cfg['tempo']},loudnorm=I=-16:TP=-1.5",
                        '-ar', '24000', '-b:a', '64k', b], check=True)
        return b.read_bytes()

def synth(lang, who, text):
    if (lang, who) in GEMINI: return synth_gemini(GEMINI[(lang, who)], text)
    v = VOICES[lang][who]
    body = dict(input=dict(text=text),
                voice=dict(languageCode='ko-KR' if lang == 'ko' else 'en-US', name=v['name']),
                audioConfig=dict(audioEncoding='MP3', pitch=v['pitch'], speakingRate=v['rate'], sampleRateHertz=24000))
    req = urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize?key=' + KEY,
                                 json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return base64.b64decode(json.load(urllib.request.urlopen(req))['audioContent'])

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
    n = 0
    for lang in langs:
        for who, t in lines(lang):
            f = ROOT / 'public' / 'voice' / lang / ID[who] / (hash_line(who, t) + '.mp3')
            if f.exists(): continue
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(synth(lang, who, t)); n += 1
    print('만든 파일', n)
