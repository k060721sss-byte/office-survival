// 효과음 (HANDOFF 7장). 파일은 public/sfx/*.mp3 — tools/make_sfx.py 가 Earshot으로 만든 것.
// 브라우저는 누르기 전에는 소리를 못 내므로, '출근하기'에서 unlock()을 부른다.
// 정답·오답 소리는 없다 (HANDOFF 2-4): 고른 버튼에 따른 소리와 상대의 긴장음뿐.

export const SOUND = {
  master: 0.8,
  // 소리별 크기 (파일은 모두 같은 최대 크기로 만들어져 있어 여기서 맞춤)
  vol: {
    call: 0.9, jolt: 0.35, yes: 0.7, no: 0.65, stare: 0.55, timeout: 0.35, tick: 0.35,
    key: 0.09, room: 0.16, marked: 0.8, burnout: 0.8, success: 0.5, door: 0.6,
  },
};

const MUTE_KEY = 'hagetsseumnida-muted';

export function createSound(button) {
  let ctx = null, master = null, room = null, muted = false;
  const buffers = {};
  const playing = new Set();   // 장면이 바뀌면 한꺼번에 끊을 소리들
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch {}

  const paint = () => {
    button.textContent = muted ? '🔇' : '🔊';
    button.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    if (master) master.gain.value = muted ? 0 : SOUND.master;
  };
  button.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {}
    paint(); button.blur();
  });
  paint();

  document.addEventListener('visibilitychange', () => {
    if (ctx) document.visibilityState === 'visible' ? ctx.resume() : ctx.suspend();
  });

  async function load(name) {
    try {
      const data = await (await fetch(`${import.meta.env.BASE_URL}sfx/${name}.mp3`)).arrayBuffer();
      buffers[name] = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
      if (name === 'room' && room === 'wanted') startRoom();
    } catch (e) { console.warn('효과음을 못 읽음:', name, e); }
  }

  function source(name, { delay = 0, rate = 1, volume = 1 } = {}) {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffers[name]; src.playbackRate.value = rate;
    gain.gain.value = (SOUND.vol[name] ?? 1) * volume;
    src.connect(gain).connect(master);
    return { src, gain, at: ctx.currentTime + delay };
  }

  function startRoom() {
    const s = source('room');
    s.src.loop = true;
    // mp3는 앞뒤에 빈틈이 붙으므로 안쪽만 반복
    s.src.loopStart = 0.1; s.src.loopEnd = s.src.buffer.duration - 0.1;
    s.src.start(s.at, 0.1);
    room = s;
  }

  return {
    get ctx() { return ctx; },
    unlock() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.connect(ctx.destination);
        paint();
        Object.keys(SOUND.vol).forEach(load);
      }
      ctx.resume();
    },
    // opts: delay(초 뒤), rate(빠르기·높낮이), volume(배율)
    play(name, opts) {
      if (!ctx || !buffers[name] || muted) return;
      const s = source(name, opts);
      playing.add(s.src);
      s.src.onended = () => playing.delete(s.src);
      s.src.start(s.at);
    },
    // 사무실 배경음 켜기/끄기
    room(on) {
      if (!ctx) return;
      if (on) { if (!room) { room = 'wanted'; if (buffers.room) startRoom(); } }
      else if (room) {
        if (room !== 'wanted') { room.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4); room.src.stop(ctx.currentTime + 2); }
        room = null;
      }
    },
    // 울리는 중이거나 예약된 효과음을 모두 끊음
    stop() { for (const src of playing) src.stop(); playing.clear(); },
  };
}
