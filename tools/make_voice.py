"""캐릭터 대사 음성 생성 (Google Cloud Text-to-Speech). 결과는 public/voice/<언어>/<사람>/<해시>.mp3
  사용: GOOGLE_TTS_KEY=키 python3 tools/make_voice.py [--sample 폴더] [--lang ko|en]
  - 키는 환경변수로만 받는다 (저장소에 넣지 말 것). 이미 만든 파일은 건너뜀. 읽을 대사 목록은 lines() 참고.
  - 파일 이름의 해시는 src/voice.js 의 hashLine 과 같은 계산 (사람 키 + 대사)
"""
import base64, json, os, re, sys, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEY = os.environ.get('GOOGLE_TTS_KEY', '')

# 사람별 목소리: 게임이 빠르니 빠르게 뽑음 (rate), pitch = 반음. 일부러 티 나는 Standard 음성.
VOICES = {
    'ko': {
        '대표': dict(name='ko-KR-Standard-D', pitch=-9, rate=1.05),
        '팀장': dict(name='ko-KR-Standard-C', pitch=-3, rate=1.3),
        '대리': dict(name='ko-KR-Standard-A', pitch=1, rate=1.4),
        '인턴': dict(name='ko-KR-Standard-C', pitch=6, rate=1.55),
    },
    'en': {
        '대표': dict(name='en-US-Standard-B', pitch=-9, rate=1.0),
        '팀장': dict(name='en-US-Standard-J', pitch=-3, rate=1.25),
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

def synth(lang, who, text):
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
            for who in VOICES[lang]:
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
