// 효과음 (HANDOFF 7장). 파일은 public/sfx/*.mp3 — tools/make_sfx.py 가 Earshot으로 만든 것.
// 브라우저는 누르기 전에는 소리를 못 내므로, '출근하기'에서 unlock()을 부른다.
// 정답·오답 소리는 없다 (HANDOFF 2-4): 고른 버튼에 따른 소리와 상대의 긴장음뿐.

import { tr, LANG } from './lang.js';

export const SOUND = {
  master: 0.8,
  voice: 1.1,  // 캐릭터 대사 음성 크기 (public/voice)
  duck: 0.4,   // 대사 음성이 나오는 동안 배경음 배율
  // 소리별 크기 (파일은 모두 같은 최대 크기로 만들어져 있어 여기서 맞춤)
  vol: {
    call: 0.9, jolt: 0.35, yes: 0.7, no: 0.65, stare: 0.55, timeout: 0.35, tick: 0.35,
    key: 0.09, room: 0.16, marked: 0.8, burnout: 0.8, success: 0.5, door: 0.6,
    heart: 1,
    mood: 0.6,   // 반응 표정에 깔리는 합성음 (파일 없음)
  },
};

// 심장박동: from = 이 게이지(0~1)부터 들림, bpm = 시작~꽉 찼을 때 빠르기, vol = 시작~꽉 찼을 때 크기
export const HEART = { from: 0.5, bpm: [66, 150], vol: [0.5, 1.4] };

// 대사 음성 파일 이름: public/voice/<언어>/<사람>/<해시>.mp3 (tools/make_voice.py 와 같은 계산)
const VOICE_ID = { 대표: 'boss', 팀장: 'mgr', 대리: 'asst', 인턴: 'intern' };
function hashLine(who, text) {   // FNV-1a 32비트
  let h = 0x811c9dc5;
  for (const ch of `${who}|${text}`) {
    for (let i = 0; i < ch.length; i++) { h ^= ch.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h.toString(16);
}

const MUTE_KEY = 'hagetsseumnida-muted';

export function createSound(button) {
  let ctx = null, master = null, room = null, muted = false, beatAt = 0;
  const buffers = {};
  const playing = new Set();   // 장면이 바뀌면 한꺼번에 끊을 소리들
  // 캐릭터 대사 음성: 파일은 말하는 사람이 처음 나올 때 불러옴. 새 대사가 나오면 앞 대사는 끊고, 말하는 동안 배경음을 줄임
  const voiceBuf = {};         // 주소 → 디코딩된 소리 (없으면 null = 파일 없음)
  let voiceNow = null, voiceTicket = null, hushed = false;
  const roomLevel = () => hushed ? 0 : (voiceNow ? SOUND.duck : 1) * (SOUND.vol.room ?? 1);
  const duck = () => { if (ctx && room && room !== 'wanted') room.gain.gain.setTargetAtTime(roomLevel(), ctx.currentTime, 0.12); };
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch {}

  const paint = () => {
    button.textContent = muted ? '🔇' : '🔊';
    button.setAttribute('aria-label', tr(muted ? '소리 켜기' : '소리 끄기'));
    if (master) master.gain.value = muted ? 0 : SOUND.master;
  };
  button.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch {}
    paint(); playbackMode(); button.blur();
  });
  paint();

  document.addEventListener('visibilitychange', () => {
    const on = document.visibilityState === 'visible';
    if (ctx) on ? ctx.resume().catch(() => {}) : ctx.suspend();
    if (keepAlive) on && !muted ? keepAlive.play().catch(() => {}) : keepAlive.pause();
  });

  // 아이폰 무음 모드(옆 스위치)에서도 소리가 나게: WebAudio 는 기본이 '벨소리' 취급이라 무음 스위치에 막힘.
  // iOS 16.4+ 사파리는 audioSession 을 'playback'(음악·영상과 같은 취급)으로 두면 되고,
  // 그보다 옛 사파리에서만 소리 없는 <audio>를 계속 틀어 같은 효과를 냄 (잠금 화면 재생 위젯이 떠서 꼭 필요할 때만).
  // 게임 안에서 소리를 끄면 'ambient'로 내려 다른 앱 음악을 끊지 않음. 터치 안에서 불려야 하므로 모든 터치·소리 버튼 때 맞춤.
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let keepAlive = null;
  function playbackMode() {
    if (!IOS || document.hidden) return;
    if (navigator.audioSession) {
      try { navigator.audioSession.type = muted ? 'ambient' : 'playback'; } catch {}
      return;
    }
    if (muted) { if (keepAlive) keepAlive.pause(); return; }
    if (!keepAlive) {
      keepAlive = new Audio(silentWav());
      keepAlive.loop = true;
      keepAlive.setAttribute('playsinline', '');
      keepAlive.setAttribute('x-webkit-airplay', 'deny');
    }
    if (keepAlive.paused) keepAlive.play().catch(() => {});
  }
  // iOS는 잠금·전화 뒤 AudioContext 가 'interrupted'가 되므로 터치 때마다 되살림
  function wake() {
    playbackMode();
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
  }
  ['touchend', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, wake, { capture: true, passive: true }));
  // 0.5초짜리 무음 wav (파일 없이 만듦)
  function silentWav() {
    const rate = 8000, n = rate / 2, buf = new DataView(new ArrayBuffer(44 + n));
    const str = (o, s) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); buf.setUint32(4, 36 + n, true); str(8, 'WAVEfmt ');
    buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
    buf.setUint32(24, rate, true); buf.setUint32(28, rate, true); buf.setUint16(32, 1, true); buf.setUint16(34, 8, true);
    str(36, 'data'); buf.setUint32(40, n, true);
    for (let i = 0; i < n; i++) buf.setUint8(44 + i, 128);   // 8비트 무음 = 128
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }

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
      playbackMode();
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.connect(ctx.destination);
        paint();
        Object.keys(SOUND.vol).filter(n => n !== 'mood').forEach(load);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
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
        if (kind === 'no') {
          // 거절: 귀가 먹먹해지는 높은 이명 + 바로 옆에서 숨 들이쉬는 듯한 바람 소리 + 끝에 짧은 지직
          const ring = tone('sine', 3950, now + 0.15, end, 0.035 + 0.05 * power, 1.03);
          ring.linearRampToValueAtTime(0.035 + 0.05 * power, now + 1.4); ring.linearRampToValueAtTime(0, end);
          const len = Math.ceil(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
          const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
          n.buffer = buf; bp.type = 'bandpass'; bp.Q.value = 1.6;
          bp.frequency.setValueAtTime(500, now); bp.frequency.linearRampToValueAtTime(1300, now + 1.2);
          const bv = 0.12 + 0.22 * power;
          g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(bv, now + 1.1); g.gain.linearRampToValueAtTime(0, now + 1.5);
          n.connect(bp).connect(g).connect(out); n.start(now); n.stop(now + 1.6);
          playing.add(n); n.onended = () => playing.delete(n);
        }
      }
    },
    // 큰 데미지 반응의 쿵: 낮은 북소리 한 번 + 잠시 뒤 약한 두 번(박동). 거절은 더 깊고 거칠게, 수락은 눌리듯 둔하게
    slam(kind) {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime + 0.1, no = kind === 'no';
      const hit = (at, peak, f0) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
        o.type = no ? 'sawtooth' : 'sine'; lp.type = 'lowpass'; lp.frequency.value = no ? 260 : 160;
        o.frequency.setValueAtTime(f0, t0 + at); o.frequency.exponentialRampToValueAtTime(f0 * 0.4, t0 + at + 0.35);
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(peak, t0 + at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + at + 0.55);
        o.connect(lp).connect(g).connect(master); o.start(t0 + at); o.stop(t0 + at + 0.6);
        playing.add(o); o.onended = () => playing.delete(o);
      };
      const v = SOUND.vol.mood * 2.2;
      hit(0, v, no ? 90 : 70);
      hit(no ? 0.5 : 0.6, v * 0.5, no ? 80 : 62);
      if (no) hit(1.05, v * 0.3, 74);
    },
    // 심장박동: level = 높은 쪽 게이지 0~1 (매 프레임). 60%부터 들리기 시작해 찰수록 빠르고 커짐. 0이면 멈춤
    heart(level) {
      if (!ctx || muted || level < HEART.from) { beatAt = 0; return; }
      const k = Math.min(1, (level - HEART.from) / (1 - HEART.from));
      const now = ctx.currentTime;
      if (!beatAt) beatAt = now + 0.2;
      if (now < beatAt) return;
      const bpm = HEART.bpm[0] + (HEART.bpm[1] - HEART.bpm[0]) * k, v = (HEART.vol[0] + (HEART.vol[1] - HEART.vol[0]) * k) * SOUND.vol.heart;
      // 낮은 소리만으론 노트북·폰 스피커에서 안 들려서, 소리 큰 '툭' 하는 중음(삼각파 + 짧은 노이즈 느낌)을 같이 깐다
      const thump = (at, peak, f) => {
        for (const [type, fr, pk, len] of [['sine', f, peak, 0.22], ['triangle', f * 2.4, peak * 0.9, 0.12]]) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = type; o.frequency.setValueAtTime(fr, at); o.frequency.exponentialRampToValueAtTime(fr * 0.5, at + 0.16);
          g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(Math.min(1, pk), at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, at + len);
          o.connect(g).connect(master); o.start(at); o.stop(at + len + 0.05);
          playing.add(o); o.onended = () => playing.delete(o);
        }
      };
      thump(beatAt, v, 80); thump(beatAt + 0.17 - 0.05 * k, v * 0.65, 66);   // 쿵-쿵
      beatAt += 60 / bpm;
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
    // 사내 메신저 알림음 "띠링" (합성)
    ding(delay = 0) {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime + delay;
      [[1318.5, 0], [1760, 0.09]].forEach(([f, d]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(0.16, t0 + d + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + d + 0.35);
        o.connect(g).connect(master); o.start(t0 + d); o.stop(t0 + d + 0.4);
      });
    },
    // 다 같이 동시에 타자를 다시 치기 시작 (타닥타닥 몰아서)
    // volume = 배율, gap = 키 사이 최소 간격(초). 작을수록 미친 듯 빠름
    typing(seconds = 1.4, { volume = 1, gap = 0.035 } = {}) {
      if (!ctx || muted || !buffers.key) return;
      for (let t = 0; t < seconds; t += gap + Math.random() * gap * 1.7) this.play('key', { delay: t, rate: 0.85 + Math.random() * 0.35, volume: (1.4 + Math.random() * 1.2) * volume });
    },
    // 사무실 소리가 한 박자 뚝 끊겼다 돌아옴 (무궁화꽃: 눈 마주친 순간)
    cut(seconds = 0.35) {
      if (!ctx || !room || room === 'wanted') return;
      const g = room.gain.gain, now = ctx.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(0, now);
      g.setTargetAtTime(SOUND.vol.room ?? 1, now + seconds, 0.25);
    },
    // 의자 삐걱 한 번 (합성): 음이 떨리며 긁히는 짧은 소리
    creak() {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime + 0.02, len = 0.32;
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      const bp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(210, t0); o.frequency.linearRampToValueAtTime(150, t0 + len);
      lfo.type = 'square'; lfo.frequency.value = 38; lg.gain.value = 45; lfo.connect(lg).connect(o.frequency);   // 드드득 긁힘
      bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 4;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.13, t0 + 0.04); g.gain.setValueAtTime(0.13, t0 + len - 0.08); g.gain.linearRampToValueAtTime(0, t0 + len);
      o.connect(bp).connect(g).connect(master);
      o.start(t0); lfo.start(t0); o.stop(t0 + len + 0.02); lfo.stop(t0 + len + 0.02);
      playing.add(o); o.onended = () => playing.delete(o);
    },
    // 사무실이 정적에 빠짐 (on) / 다시 웅성거림. 거절하면 모두가 쳐다보는 동안
    hush(on) {
      if (!ctx || !room || room === 'wanted') return;
      hushed = on;
      room.gain.gain.setTargetAtTime(roomLevel(), ctx.currentTime, on ? 0.02 : 0.7);
    },
    // 울리는 중이거나 예약된 효과음을 모두 끊음
    stop() { for (const src of playing) src.stop(); playing.clear(); beatAt = 0; this.shush(); },
    // 캐릭터 대사 읽기: who = 사람 키('대표'…), text = 화면에 뜬 대사 그대로
    async speak(who, text) {
      this.shush();
      if (!ctx || muted || !text || !VOICE_ID[who]) return;
      const url = `${import.meta.env.BASE_URL}voice/${LANG}/${VOICE_ID[who]}/${hashLine(who, text)}.mp3`;
      const ticket = voiceTicket = {};
      if (!(url in voiceBuf)) {
        voiceBuf[url] = null;
        try {
          const r = await fetch(url);
          if (r.ok) { const data = await r.arrayBuffer(); voiceBuf[url] = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no)); }
        } catch { /* 파일 없음: 글자만 */ }
      }
      if (ticket !== voiceTicket || muted || !voiceBuf[url]) return;   // 그 사이 다음 대사가 왔거나 소리를 껐음
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = voiceBuf[url]; gain.gain.value = SOUND.voice;
      src.connect(gain).connect(master);
      src.onended = () => { if (voiceNow === src) { voiceNow = null; duck(); } };
      voiceNow = src; src.start(); duck();
    },
    // 대사 음성을 바로 끊음
    shush() { voiceTicket = null; if (voiceNow) { const s = voiceNow; voiceNow = null; try { s.stop(); } catch {} duck(); } },
  };
}
