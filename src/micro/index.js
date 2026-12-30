// 미니 업무 진행기: 화면 가운데에 모니터를 띄우고 games.js 의 게임 하나를 몇 초 동안 돌린다.
//   흐름: 안내(왜 하는지 · 구호 · 한 줄 설명 + 손가락 시범) → 시작 → 해내거나 / 망치거나 / 시간 끝 → 결재 도장(통과, 반려 + 이유) → 끝
//   부탁 하나가 끝났는데 망친 업무가 있으면 scold(): 같은 모니터에 결과표를 띄우고, 부탁한 사람이 모니터 너머로 한마디 (새 부탁처럼 부르거나 화면을 돌리지 않음)
//   처음 하는 게임은 안내를 길게, 해 본 게임은 짧게. 안내 중에 누르면 바로 시작
// 좌표: 무대 한가운데가 (0,0), 단위 u. 무대는 언제나 가로 120u × 세로 80u 이상 (폰 세로 화면은 위아래가 더 김)
// 조작: 마우스·손가락, 키보드(방향키 = 커서 이동, 스페이스·엔터 = 누르기). 게임은 down/up/move/tap 만 받으면 된다
import { GAMES as BASIC } from './games.js';
import { MORE } from './games-more.js';
import { THINK } from './games-think.js';
import { HANDS } from './games-hands.js';
import { messFor, createMess } from './mess.js';
import { ART } from './art.js';
import { tr, trf } from '../lang.js';
export { pickJobs } from './jobs.js';

const $ = id => document.getElementById(id);
export const GAMES = { ...HANDS, ...THINK, ...MORE, ...BASIC };
const READY = [2.4, 1.25, 0.9];         // 안내를 보여 주는 시간 (초): 처음 / 두 번째 / 그 뒤
const SKIP = [1, 0.5, 0.35];            // 이만큼 지나면 눌러서 안내를 넘길 수 있음 (앞 게임의 연타가 이어져 바로 넘어가지 않게)
const STAMP = { win: 0.7, lose: 1.25 }; // 도장을 보여 주는 시간. 반려는 이유를 읽을 수 있게 더 길게
const NOTE = { min: 1.7, max: 5, skip: 0.6 };   // 망친 뒤 한마디를 보여 주는 시간 (초): 적어도 / 아무리 길어도 / 눌러서 넘길 수 있는 때. 말이 안 끝났으면 기다림
const PINCH = 0.04;                    // 한 단계 오를 때마다 제한시간이 줄어드는 정도
const LEAST = 2.6;                      // 아무리 빨라져도 이만큼은 줌 (초). 읽고 손이 가는 데 드는 시간
const KEY = 'hs_micro';                 // 이 기기 기록 { 게임 id: { n 해 본 수, ok 통과한 수 } }

export function createMicro({ sound, faces }) {
  const root = $('micro'), pc = root.querySelector('.pc'), stage = root.querySelector('.stage'), cmd = root.querySelector('.cmd');
  const fuse = root.querySelector('.fuse i'), task = root.querySelector('.task'), dots = root.querySelector('.dots'), seal = root.querySelector('.seal');
  const why = cmd.querySelector('small'), word = cmd.querySelector('b'), how = cmd.querySelector('span');
  const cursor = root.querySelector('.cursor'), peek = root.querySelector('.peek'), rule = root.querySelector('.rule');
  let cur = null;                   // 지금 게임 { def, c, game, phase, t, left, limit, done }
  let note = null;                  // 망친 뒤 한마디 { t, resolve }
  const keys = new Set(), log = {};
  function load() {
    for (const id in log) delete log[id];
    try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; for (const id in GAMES) if (d[id]) log[id] = { n: +d[id].n || 0, ok: +d[id].ok || 0 }; } catch { /* 저장소 막힘·깨진 값 */ }
  }
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* 저장 못 해도 진행 */ } };

  function open(id, opt) {
    const def = GAMES[id], n = (log[id] ??= { n: 0, ok: 0 }).n++; save();
    root.hidden = false; root.className = `micro ${def.bare ? 'bare' : ''} g-${id}`;
    stage.replaceChildren(); peek.replaceChildren(); peek.className = 'peek';
    task.textContent = opt.label || ''; task.classList.remove('messy'); seal.className = 'seal';
    dots.replaceChildren(...Array.from({ length: opt.total || 1 }, (_, i) => { const d = document.createElement('i'); const m = opt.marks || []; d.className = i < m.length ? (m[i] ? 'ok' : 'bad') : i === m.length ? 'now' : ''; return d; }));
    dots.hidden = (opt.total || 1) < 2;
    const W = stage.clientWidth, H = stage.clientHeight, u = Math.min(W / 120, H / 80);
    stage.style.setProperty('--u', `${u}px`); peek.style.setProperty('--u', `${u}px`);
    const L = Math.max(0, (opt.level || 0) - (n ? 0 : 1)), over = Math.max(0, L - 4);     // 처음 하는 업무는 한 단계 봐줌. 5단계부터는 시간이 더 줄어듦
    const limit = def.fixed ? def.time : Math.max(Math.min(LEAST, def.time), def.time / (1 + ((opt.speed || 1) - 1) * 0.45 + L * PINCH + over * 0.06));
    const c = {
      limit,
      stage, peek, faces, sound, u, hw: W / u / 2, hh: H / u / 2, lv: Math.min(4, L), v: opt.v, speed: opt.speed || 1, who: opt.who,
      p: { x: 0, y: 0, on: false }, value: 0, onSlack: opt.onSlack,
      rand: (a, b) => a + Math.random() * (b - a), pick: a => a[Math.random() * a.length | 0],
      shuffle: a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; },
      // 조각 만들기: cls = CSS 클래스, html = 내용, k = 눌렀을 때 tap(k) 로 넘어올 값
      el(cls, html = '', k = null, parent = stage) { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; if (k !== null) n.dataset.k = k; parent.append(n); return n; },
      // 가운데 기준 (x, y)에 w×h 크기로 놓기
      put(n, x, y, w, h, extra = '') { n._x = x; n._y = y; if (w) n.style.width = `${w * u}px`; if (h) n.style.height = `${h * u}px`; n.style.transform = `translate(-50%, -50%) translate(${x * u}px, ${y * u}px) ${extra}`; },
      say(text) { word.textContent = text; fit(); },
      win() { finish(true); }, lose(why) { finish(false, why); },
      cut(k) { if (cur) cur.left -= cur.limit * k; shake(); fuse.parentElement.classList.add('cut'); setTimeout(() => fuse.parentElement.classList.remove('cut'), 250); sound.fx('bad'); },   // 틀리면 시간이 확 줄어듦
      shake, live: () => cur?.phase === 'play',
    };
    rule.classList.remove('fail'); cur = { id, def, c, game: null, hand: null, phase: 'ready', t: 0, left: limit, limit, win: null, resolve: null, streak: opt.streak || 0 };
    word.textContent = def.cmd(c);          // 구호가 먼저 (누구 잔인지처럼 구호에서 정하는 값을 make 가 씀)
    cur.game = def.make(c) || {};
    why.textContent = opt.label || ''; rule.textContent = how.textContent = def.rule(c); cmd.className = 'cmd big'; fit();
    cur.ready = READY[Math.min(2, n)]; cur.skip = SKIP[Math.min(2, n)]; root.classList.toggle('first', !n);
    if (n < 2) { if (cur.game.hand) showHand(def.how, cur.game.hand); cur.game.pose?.(true); cur.posed = true; }
    fuse.style.transform = 'scaleX(1)'; cursor.hidden = !def.bare;
    const mess = opt.mess ?? messFor(id, def.bare || id === 'slack' ? 0 : L, !n); cur.mess = null; cur.messKind = mess; cur.level = L;
    drawCursor(); keys.clear();
    sound.jingle('ready', 1 + (c.speed - 1) * 0.6);
  }
  // 손가락 시범: 게임이 알려 준 자리(hand)에서 진짜로 해야 할 동작을 되풀이. 답을 고르는 게임은 답을 알려 주지 않고 후보들을 훑음
  function showHand(kind, [x, y, x2 = x, y2 = y]) {
    const { c } = cur, scan = kind === 'tap' && (x2 !== x || y2 !== y), h = cur.hand = c.el(`hand ${scan ? 'scan' : kind}`, `<i></i>${ART.hand}`);
    c.put(h, x + 2, y + 11, 20, 24); h.style.setProperty('--dx', `${(x2 - x) * c.u}px`); h.style.setProperty('--dy', `${(y2 - y) * c.u}px`);
  }
  // 방해 시작: 무엇이 방해하는지 창 제목 옆에 적음
  function startMess(s) {
    if (!s.messKind) return;
    s.mess = createMess(s.messKind, { c: s.c, pc, level: s.level, who: s.c.who, cutTime: k => { s.left -= s.limit * k; fuse.parentElement.classList.add('cut'); setTimeout(() => fuse.parentElement.classList.remove('cut'), 250); } });
    task.textContent = trf('방해: {m}', { m: s.mess.name }); task.classList.add('messy');
  }
  const hideHand = () => { cur?.hand?.remove(); if (cur) cur.hand = null; };
  function fit() { word.style.scale = 1; word.style.scale = Math.min(1, root.clientWidth * 0.94 / word.offsetWidth); }      // 긴 구호(영어)는 폰 폭에 맞춰 줄임
  function shake() { pc.classList.remove('shake'); void pc.offsetWidth; pc.classList.add('shake'); }
  function finish(win, reason) {
    if (!cur || cur.phase !== 'play') return;
    hideHand(); if (win) { (log[cur.id] ??= { n: 1, ok: 0 }).ok++; save(); }
    cur.phase = 'stamp'; cur.t = 0; cur.win = win; cur.why = win ? '' : reason || cur.game.late || tr('시간 끝!');
    cur.game.end?.(win); cur.mess?.end(); cur.mess = null;
    seal.textContent = tr(win ? '통과' : '반려'); const run = win && cur.streak >= 1 ? cur.streak + 1 : 0; seal.dataset.run = run ? trf('{n}연속', { n: run }) : ''; seal.className = `seal on ${win ? 'ok' : 'no'}`;
    sound.tune(null); sound.play('no', { volume: 0.9 }); sound.jingle(win ? 'win' : 'lose');
    if (!win) { shake(); rule.textContent = cur.why; rule.classList.add('fail'); }      // 왜 틀렸는지: 설명 자리에 빨갛게. 정답은 화면에 남아 있음
  }
  function close() { const done = cur; cur = null; done?.mess?.end(); root.hidden = true; stage.replaceChildren(); peek.replaceChildren(); sound.tune(null); return done; }

  // 망친 뒤 한마디. rows = [{ label, win, why }]
  function openNote({ who, name, line, rows, title, more }) {
    root.hidden = false; root.className = 'micro g-scold'; cursor.hidden = true; seal.className = 'seal'; dots.hidden = true;
    task.classList.remove('messy'); task.textContent = title || tr('업무 결과'); cmd.className = 'cmd'; why.textContent = word.textContent = how.textContent = rule.textContent = ''; rule.classList.remove('fail');
    const add = (parent, tag, cls, text = '') => { const n = document.createElement(tag); n.className = cls; n.textContent = text; parent.append(n); return n; };
    stage.replaceChildren(); const say = add(stage, 'div', 'scold-say'); add(say, 'b', '', name); add(say, 'span', '', line);
    if (more) add(stage, 'b', 'scold-more', `${tr('일감')} +1`);
    const list = add(stage, 'ul', 'scold-list');
    for (const r of rows) { const li = add(list, 'li', r.win ? 'ok' : 'no'); add(li, 'i', '', tr(r.win ? '통과' : '반려')); add(li, 'span', '', r.label); if (r.why) add(li, 'small', '', r.why); }
    peek.innerHTML = `<img src="${faces[who][more ? 'yes' : 'angry']}" alt="">`; peek.className = 'peek'; void peek.offsetWidth; peek.className = 'peek look';
    fuse.style.transform = 'scaleX(0)'; fuse.parentElement.classList.remove('hot');
    sound.fx('step'); if (more) sound.fx('thud'); else sound.mood('no', 0.7, 1.4); sound.speak(who, line);
  }
  function closeNote() { const n = note; note = null; root.hidden = true; stage.replaceChildren(); peek.replaceChildren(); return n; }

  // 좌표·누르기
  const at = e => { const r = stage.getBoundingClientRect(), { u } = cur.c, a = -(cur.mess?.angle || 0) * Math.PI / 180, x = (e.clientX - r.left - r.width / 2) / u, y = (e.clientY - r.top - r.height / 2) / u; return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }; };
  const clampP = c => { c.p.x = Math.max(-c.hw, Math.min(c.hw, c.p.x)); c.p.y = Math.max(-c.hh, Math.min(c.hh, c.p.y)); };
  function drawCursor() { const { c } = cur; cursor.style.transform = `translate(${c.p.x * c.u}px, ${c.p.y * c.u}px)`; }
  function moveTo(p) { Object.assign(cur.c.p, p); clampP(cur.c); drawCursor(); if (cur.phase === 'play') cur.game.move?.(cur.c.p.x, cur.c.p.y); }
  // 모니터 밖(어두운 바탕)을 누른 것은 게임에 안 들어감. 가장자리는 손가락 폭만큼 봐 줌
  const inPc = (x, y) => { const r = pc.getBoundingClientRect(), m = 16; return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m; };
  function press(cx, cy) {
    const inside = inPc(cx, cy); cur.c.p.on = inside;
    if (cur.phase === 'ready' && cur.t >= cur.skip) cur.t = cur.ready;      // 안내 넘기기 (누른 것은 게임에 안 들어감)
    if (cur.phase !== 'play' || !inside) return;
    hideHand(); if (cur.mess?.press(cx, cy)) { cur.c.p.on = false; return; }
    const hit = document.elementsFromPoint(cx, cy).map(n => n.closest?.('[data-k]')).find(n => n && root.contains(n));
    if (hit && cur.game.tap) cur.game.tap(hit.dataset.k, hit);
    else cur.game.miss?.();
    if (cur?.phase === 'play') cur.game.down?.(cur.c.p.x, cur.c.p.y);
  }
  function lift() { if (!cur || !cur.c.p.on) return; cur.c.p.on = false; if (cur.phase === 'play') cur.game.up?.(); }
  const skipNote = () => { if (note && note.t > NOTE.skip) { note.t = NOTE.max; sound.shush(); } };
  root.addEventListener('pointerdown', e => { if (note) { e.preventDefault(); skipNote(); } if (!cur) return; e.preventDefault(); if (!cur.def.bare) cursor.hidden = true; moveTo(at(e)); press(e.clientX, e.clientY); });
  root.addEventListener('pointermove', e => { if (cur) moveTo(at(e)); });
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', lift);
  addEventListener('keydown', e => {
    if (note && (e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); skipNote(); }
    if (!cur) return;
    if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); cursor.hidden = false; }
    else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault(); const r = stage.getBoundingClientRect(), { p, u } = cur.c;
      press(r.left + r.width / 2 + p.x * u, r.top + r.height / 2 + p.y * u);
    }
  });
  addEventListener('keyup', e => { keys.delete(e.key); if (e.key === ' ' || e.key === 'Enter') lift(); });

  return {
    get active() { return !!(cur || note); },
    get bare() { return !!cur?.def.bare; },
    get state() { return cur; },           // 확인용
    load,                                  // 저장된 기록 다시 읽기 (5분만 계정)
    log,                                   // 해 본 기록 (연습 화면)
    // 게임 하나. 돌려주는 값 { win, value, why 망친 이유 }
    play(id, opt = {}) { return new Promise(ok => { open(id, opt); cur.resolve = ok; }); },
    scold(opt) { return new Promise(ok => { openNote(opt); note = { t: 0, resolve: ok, max: opt.more ? 2.4 : NOTE.max }; }); },
    cancel() { if (cur) close(); if (note) closeNote(); },
    update(dt) {
      if (note && ((note.t += dt) >= note.max || (note.t >= NOTE.min && !sound.talking))) closeNote().resolve();
      if (!cur) return;
      const s = cur, { c } = s; s.t += dt;
      if (keys.size) { const v = (s.game.keyFast ? 130 : 75) * dt; moveTo({ x: c.p.x + (keys.has('ArrowRight') - keys.has('ArrowLeft')) * v, y: c.p.y + (keys.has('ArrowDown') - keys.has('ArrowUp')) * v }); }
      if (s.phase === 'ready') {
        // 때를 맞추거나 고르는 게임은 시범 손가락이 헷갈리지 않게 시작하면 바로 치움
        if (s.t >= s.ready) { s.phase = 'play'; s.t = 0; if (s.posed) { if (s.game.pose || s.hand?.matches('.scan')) hideHand(); s.game.pose?.(false); } cmd.className = 'cmd small'; fit(); startMess(s); sound.tune(s.id, s.limit, c.speed); if (c.p.on && s.def.how === 'hold') s.game.down(c.p.x, c.p.y); }
      } else if (s.phase === 'play') {
        s.left -= dt;
        fuse.style.transform = `scaleX(${Math.max(0, s.left / s.limit).toFixed(4)})`;
        fuse.parentElement.classList.toggle('hot', s.left < 1.5);
        if (s.hand && s.t > (s.ready > 2 ? 1.6 : 0.6)) hideHand();
        s.mess?.update(dt); s.game.update?.(dt, s.t);
        if (s.phase === 'play' && s.left <= 0) { const r = s.game.timeout?.(); finish(r === true, r || null); }
      } else if (s.t >= STAMP[s.win ? 'win' : 'lose']) { const d = close(); d.resolve({ win: d.win, value: d.c.value, why: d.why, mess: d.messKind }); }
    },
  };
}
