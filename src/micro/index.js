// 미니 업무 진행기: 화면 가운데에 모니터를 띄우고 games.js 의 게임 하나를 몇 초 동안 돌린다.
//   흐름: 구호("때려!") → 시작 → 해내거나 / 망치거나 / 시간 끝 → 결재 도장(통과·반려) → 끝
// 좌표: 무대 한가운데가 (0,0), 단위 u. 무대는 언제나 가로 120u × 세로 80u 이상 (폰 세로 화면은 위아래가 더 김)
// 조작: 마우스·손가락, 키보드(방향키 = 커서 이동, 스페이스·엔터 = 누르기). 게임은 down/up/move/tap 만 받으면 된다
import { GAMES } from './games.js';
import { tr, trf } from '../lang.js';

const $ = id => document.getElementById(id);
const HOW = { tap: '콕 누르기', mash: '마구 누르기', hold: '꾹 누르기', move: '움직이기', timing: '딱 맞춰 누르기' };
const READY = 0.75, FIRST = 1.35, STAMP = 0.7;    // 구호를 보여 주는 시간 (처음 하는 게임은 FIRST) / 도장을 보여 주는 시간 (초)

export function createMicro({ sound, faces }) {
  const root = $('micro'), pc = root.querySelector('.pc'), stage = root.querySelector('.stage'), cmd = root.querySelector('.cmd');
  const fuse = root.querySelector('.fuse i'), task = root.querySelector('.task'), dots = root.querySelector('.dots'), seal = root.querySelector('.seal');
  const cursor = root.querySelector('.cursor'), peek = root.querySelector('.peek');
  let cur = null;                   // 지금 게임 { def, c, game, phase, t, left, limit, done }
  const keys = new Set(), seen = new Set();

  function open(id, opt) {
    const def = GAMES[id];
    root.hidden = false; root.className = `micro ${def.bare ? 'bare' : ''} g-${id}`;
    stage.replaceChildren(); peek.replaceChildren(); peek.className = 'peek';
    task.textContent = opt.label || ''; seal.className = 'seal';
    dots.replaceChildren(...Array.from({ length: opt.total || 1 }, (_, i) => { const d = document.createElement('i'); const m = opt.marks || []; d.className = i < m.length ? (m[i] ? 'ok' : 'bad') : i === m.length ? 'now' : ''; return d; }));
    dots.hidden = (opt.total || 1) < 2;
    const W = stage.clientWidth, H = stage.clientHeight, u = Math.min(W / 120, H / 80);
    stage.style.setProperty('--u', `${u}px`); peek.style.setProperty('--u', `${u}px`);
    const c = {
      stage, peek, faces, sound, u, hw: W / u / 2, hh: H / u / 2, lv: opt.level || 0, speed: opt.speed || 1, who: opt.who,
      p: { x: 0, y: 0, on: false }, value: 0, onSlack: opt.onSlack,
      rand: (a, b) => a + Math.random() * (b - a), pick: a => a[Math.random() * a.length | 0],
      shuffle: a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; },
      // 조각 만들기: cls = CSS 클래스, html = 내용, k = 눌렀을 때 tap(k) 로 넘어올 값
      el(cls, html = '', k = null, parent = stage) { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; if (k !== null) n.dataset.k = k; parent.append(n); return n; },
      // 가운데 기준 (x, y)에 w×h 크기로 놓기
      put(n, x, y, w, h, extra = '') { n._x = x; n._y = y; if (w) n.style.width = `${w * u}px`; if (h) n.style.height = `${h * u}px`; n.style.transform = `translate(-50%, -50%) translate(${x * u}px, ${y * u}px) ${extra}`; },
      say(text) { cmd.textContent = text; cmd.className = 'cmd small'; fit(); },
      win() { finish(true); }, lose() { finish(false); },
      cut(k) { if (cur) cur.left -= cur.limit * k; shake(); sound.fx('bad'); },   // 틀리면 시간이 확 줄어듦
      shake,
    };
    const limit = def.time / (def.fixed ? 1 : 1 + ((opt.speed || 1) - 1) * 0.75);
    cur = { id, def, c, game: null, phase: 'ready', t: 0, left: limit, limit, win: null, resolve: null, streak: opt.streak || 0 };
    cur.game = def.make(c) || {};
    cmd.textContent = def.cmd(c); cmd.className = 'cmd big'; cmd.dataset.how = tr(HOW[def.how]); fit();
    cur.ready = seen.has(id) ? READY : FIRST; seen.add(id);
    fuse.style.transform = 'scaleX(1)'; cursor.hidden = !def.bare;
    drawCursor(); keys.clear();
    sound.jingle('ready', 1 + (c.speed - 1) * 0.6);
  }
  function fit() { cmd.style.scale = Math.min(1, root.clientWidth * 0.94 / cmd.offsetWidth); }      // 긴 구호(영어)는 폰 폭에 맞춰 줄임
  function shake() { pc.classList.remove('shake'); void pc.offsetWidth; pc.classList.add('shake'); }
  function finish(win) {
    if (!cur || cur.phase !== 'play') return;
    cur.phase = 'stamp'; cur.t = 0; cur.win = win;
    cur.game.end?.(win);
    seal.textContent = tr(win ? '통과' : '반려'); const run = win && cur.streak >= 1 ? cur.streak + 1 : 0; seal.dataset.run = run ? trf('{n}연속', { n: run }) : ''; seal.className = `seal on ${win ? 'ok' : 'no'}`;
    sound.tune(null); sound.play('no', { volume: 0.9 }); sound.jingle(win ? 'win' : 'lose');
    if (!win) shake();
  }
  function close() { const done = cur; cur = null; root.hidden = true; stage.replaceChildren(); peek.replaceChildren(); sound.tune(null); return done; }

  // 좌표·누르기
  const at = e => { const r = stage.getBoundingClientRect(), { u } = cur.c; return { x: (e.clientX - r.left - r.width / 2) / u, y: (e.clientY - r.top - r.height / 2) / u }; };
  const clampP = c => { c.p.x = Math.max(-c.hw, Math.min(c.hw, c.p.x)); c.p.y = Math.max(-c.hh, Math.min(c.hh, c.p.y)); };
  function drawCursor() { const { c } = cur; cursor.style.transform = `translate(${c.p.x * c.u}px, ${c.p.y * c.u}px)`; }
  function moveTo(p) { Object.assign(cur.c.p, p); clampP(cur.c); drawCursor(); if (cur.phase === 'play') cur.game.move?.(cur.c.p.x, cur.c.p.y); }
  function press(cx, cy) {
    cur.c.p.on = true;
    if (cur.phase !== 'play') return;
    const hit = document.elementsFromPoint(cx, cy).map(n => n.closest?.('[data-k]')).find(n => n && root.contains(n));
    if (hit && cur.game.tap) cur.game.tap(hit.dataset.k, hit);
    else cur.game.miss?.();
    if (cur?.phase === 'play') cur.game.down?.(cur.c.p.x, cur.c.p.y);
  }
  function lift() { if (!cur || !cur.c.p.on) return; cur.c.p.on = false; if (cur.phase === 'play') cur.game.up?.(); }
  root.addEventListener('pointerdown', e => { if (!cur) return; e.preventDefault(); if (!cur.def.bare) cursor.hidden = true; moveTo(at(e)); press(e.clientX, e.clientY); });
  root.addEventListener('pointermove', e => { if (cur) moveTo(at(e)); });
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', lift);
  addEventListener('keydown', e => {
    if (!cur) return;
    if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); cursor.hidden = false; }
    else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault(); const r = stage.getBoundingClientRect(), { p, u } = cur.c;
      press(r.left + r.width / 2 + p.x * u, r.top + r.height / 2 + p.y * u);
    }
  });
  addEventListener('keyup', e => { keys.delete(e.key); if (e.key === ' ' || e.key === 'Enter') lift(); });

  return {
    get active() { return !!cur; },
    get bare() { return !!cur?.def.bare; },
    get state() { return cur; },           // 확인용
    // 게임 하나. 돌려주는 값 { win, value }
    play(id, opt = {}) { return new Promise(ok => { open(id, opt); cur.resolve = ok; }); },
    cancel() { if (cur) close(); },
    update(dt) {
      if (!cur) return;
      const s = cur, { c } = s; s.t += dt;
      if (keys.size) { const v = 75 * dt; moveTo({ x: c.p.x + (keys.has('ArrowRight') - keys.has('ArrowLeft')) * v, y: c.p.y + (keys.has('ArrowDown') - keys.has('ArrowUp')) * v }); }
      if (s.phase === 'ready') {
        if (s.t >= s.ready) { s.phase = 'play'; s.t = 0; cmd.className = 'cmd small'; fit(); sound.tune(s.id, s.limit, c.speed); s.game.start?.(); if (c.p.on) s.game.down?.(c.p.x, c.p.y); }
      } else if (s.phase === 'play') {
        s.left -= dt;
        fuse.style.transform = `scaleX(${Math.max(0, s.left / s.limit).toFixed(4)})`;
        fuse.parentElement.classList.toggle('hot', s.left < 1.5);
        s.game.update?.(dt, s.t);
        if (s.phase === 'play' && s.left <= 0) finish(!!s.game.timeout?.());
      } else if (s.t >= STAMP) { const d = close(); d.resolve({ win: d.win, value: d.c.value }); }
    },
  };
}

// 카드 → 어울리는 미니 업무 (앞엣것부터. 방금 한 것이면 다음 것)
const FIT = {
  n01: ['droop', 'typo'], n02: ['order', 'typo'], n03: ['center', 'order'], n04: ['faces', 'sorry'], n05: ['typo', 'droop'], n07: ['typo', 'droop', 'typo'],
  n08: ['order', 'stamp'], n10: ['printer'], n11: ['center', 'order'], n12: ['sorry', 'typo'], n13: ['popups', 'typo'], n15: ['roulette', 'popups'],
  n16: ['order', 'center'], n17: ['stamp', 'order'], n19: ['popups', 'printer'], n20: ['typo', 'center'],
  m01: ['center', 'stamp'], m02: ['stamp', 'order'], m04: ['stamp', 'faces'], m06: ['fires'], r01: ['faces', 'popups'],
  s01: ['popups', 'boxes'], s02: ['faces', 'popups'], s03: ['droop', 'typo'], s04: ['center', 'laugh'], s05: ['math', 'order'], s06: ['roulette', 'faces'],
  s07: ['roulette', 'cheers'], s08: ['order', 'fires'], s09: ['typo', 'sorry'], s10: ['sorry', 'laugh'], s11: ['sorry', 'faces'], s12: ['laugh', 'stamp'],
  s13: ['boxes', 'printer'], s14: ['math', 'droop'], s15: ['typo', 'popups'], s17: ['laugh', 'cheers'], s18: ['roulette', 'coffee'],
  x01: ['order', 'droop'], x02: ['droop', 'stamp'], x03: ['sorry', 'laugh'], x04: ['sorry', 'faces'], x05: ['stamp', 'laugh'], x06: ['droop', 'laugh'],
  x07: ['laugh', 'sorry'], x08: ['boxes', 'order'], x09: ['boxes', 'fires'], x10: ['sorry', 'math'], x11: ['fires', 'order'], x12: ['droop', 'coffee'], x15: ['laugh', 'center'],
};
const ANY = ['typo', 'order', 'stamp', 'fires', 'popups', 'printer', 'faces', 'coffee', 'sorry', 'boxes', 'center'];
const recent = [];
export function pickGame(card, step) {
  const fit = card.type === 'drink' ? ['cheers'] : FIT[card.id] || ANY;
  const list = step === 0 ? [...fit, ...ANY] : [...fit.slice(1), ...(card.who === '대표' ? ['laugh', 'coffee'] : []), ...ANY.filter(() => Math.random() < 0.6), ...ANY];
  const id = (step === 0 && !recent.slice(0, 1).includes(list[0]) ? list[0] : null) || list.find(g => !recent.includes(g)) || list[0];
  recent.unshift(id); recent.length = Math.min(4, recent.length);
  return id;
}
