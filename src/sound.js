// 효과음 (HANDOFF 7장). 파일은 public/sfx/*.mp3 — tools/make_sfx.py 가 Earshot으로 만든 것.
// 브라우저는 누르기 전에는 소리를 못 내므로, '출근하기'에서 unlock()을 부른다.
// 정답·오답 소리는 없다 (HANDOFF 2-4): 고른 버튼에 따른 소리와 상대의 긴장음뿐.

export const SOUND = {
  master: 0.8,
  // 소리별 크기 (파일은 모두 같은 최대 크기로 만들어져 있어 여기서 맞춤)
  vol: {
    call: 0.9, jolt: 0.35, yes: 0.7, no: 0.65, stare: 0.55, timeout: 0.35, tick: 0.35,
    key: 0.09, room: 0.16, marked: 0.8, burnout: 0.8, success: 0.5, door: 0.6,
    mood: 0.6,   // 반응 표정에 깔리는 합성음 (파일 없음)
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
        Object.keys(SOUND.vol).filter(n => n !== 'mood').forEach(load);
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
    // 고른 뒤 상대 표정에 깔리는 소리 (파일 없이 직접 합성). 정답·오답 소리가 아니라 "뭔가 어긋난" 느낌만.
    // yes = 음이 살짝 틀어진 오르골 두 음 / no·timeout = 낮게 웅웅대는 불협 저음. power(0~1)가 클수록 진하게
    mood(kind, power = 0.5, seconds = 2) {
      if (!ctx || muted) return;
      const now = ctx.currentTime + 0.12, end = now + seconds;
      const out = ctx.createGain(); out.gain.value = SOUND.vol.mood; out.connect(master);
      const tone = (type, freq, start, stop, peak, bend = 0, dest = out) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, start);
        if (bend) o.frequency.linearRampToValueAtTime(freq * bend, stop);
        g.gain.setValueAtTime(0, start);
        o.connect(g).connect(dest);
        o.start(start); o.stop(stop + 0.05);
        playing.add(o); o.onended = () => playing.delete(o);
        return g.gain;
      };
      if (kind === 'yes') {
        const v = 0.22 + 0.2 * power;
        [[784, 0], [741, 0.32], [698 * (1 - 0.02 * power), 0.7]].forEach(([f, d]) => {   // 끝음이 점점 처짐
          const g = tone('triangle', f, now + d, now + d + 1.1, v);
          g.linearRampToValueAtTime(v, now + d + 0.015); g.exponentialRampToValueAtTime(0.001, now + d + 1.1);
        });
      } else {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220 + 260 * power; lp.connect(out);
        const v = 0.18 + 0.3 * power;
        const freqs = power > 0.6 ? [49, 51.7, 69.3] : [49, 51.7];                     // 세게 썩으면 셋째 음(불협)까지
        freqs.forEach(f => {
          const g = tone('sawtooth', f, now, end, v, 0.94, lp);                          // 천천히 아래로 처짐
          g.linearRampToValueAtTime(v, now + 0.35); g.setValueAtTime(v, end - 0.6); g.linearRampToValueAtTime(0, end);
        });
      }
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
