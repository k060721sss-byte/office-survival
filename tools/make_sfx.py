# 게임 효과음 만들기 (Earshot, 이 컴퓨터에서만 돌고 인터넷 안 씀)
# 실행: <뇌과학채널>\earshot\.venv\Scripts\python.exe tools\make_sfx.py
# 소리를 바꾸려면 아래 LIST의 소리 이름(earshot sounds 목록)을 고치고 public/sfx 의 그 파일을 지운 뒤 다시 실행.
import os, subprocess, sys, pathlib

# 파일 이름: (earshot 소리 이름, 추가 옵션)
LIST = {
    "call":    ("knock/desk", ["--events", "2"]),   # 부름: 책상 똑똑
    "jolt":    ("whoosh/airy", []),                 # 휙 돌아봄
    "yes":     ("sigh/person", ["--dur", "1.6"]),   # 수락: 힘없는 한숨
    "no":      ("stamp/press", []),                 # 거절: 단호한 도장 쾅
    "stare":   ("sting/reveal", []),                # 반응(째려보기) 긴장음
    "timeout": ("buzzer/deny", []),                 # 시간 초과
    "tick":    ("clock/tick", []),                  # 제한시간 째깍
    "key":     ("typing_key/laptop", []),           # 타자
    "room":    ("room_tone/quiet", []),             # 사무실 배경 (반복)
    "marked":  ("braam/brass", []),                 # 찍힘
    "burnout": ("fall/sub", []),                    # 번아웃
    "success": ("bell/shop", []),                   # 퇴근: 문 열림 종
    "door":    ("door/opening", []),                # 퇴근: 문
}

out = pathlib.Path(__file__).resolve().parent.parent / "public" / "sfx"
out.mkdir(parents=True, exist_ok=True)
exe = pathlib.Path(sys.executable).parent / ("earshot.exe" if os.name == "nt" else "earshot")

for name, (sound, opts) in LIST.items():
    target = out / f"{name}.mp3"
    if target.exists():
        continue
    cmd = [str(exe), "make", "--sound", sound, "-o", str(target), "--mono", *opts]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace",
                       env={**os.environ, "PYTHONUTF8": "1"})
    print(name, "OK" if target.exists() else "FAIL " + (r.stderr or r.stdout)[-300:])
