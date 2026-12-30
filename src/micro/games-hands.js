// 미니 업무 목록 (4/4): 손으로 하는 일. 쓰는 법은 games.js 맨 위 설명과 같다.
//   aim() = 자동 시험이 손을 둘 곳 [x, y, 누르고 있기] 또는 [x, y, 'tap'] (tools/play-micro.mjs). 기다릴 때는 null
import { tr, trf, LANG } from '../lang.js';
import { ART } from './art.js';

const EN = LANG === 'en';
const WHO = ['대표', '팀장', '대리', '인턴'];
const face = (c, who, mood = 'no') => `<img src="${c.faces[who][mood]}" alt="">`;
const wave = (t, a) => Math.sin(t * 1.9 + a) * 0.6 + Math.sin(t * 3.1 + a * 2) * 0.4;      // 불규칙해 보이는 흔들림 -1~1
const HUE = [['#d9402b', '■'], ['#2F5BD3', '●'], ['#1f7a4a', '▲'], ['#E3B25A', '★'], ['#7b4bb3', '♥']];

export const HANDS = {
  /* 커피 쟁반 균형 잡기 */
  tray: { name: '커피 나르기', how: 'move', cmd: () => tr('쏟지 마!'), rule: () => tr('쟁반이 기우는 반대쪽으로 움직여 균형을 잡아요'), time: 5.6, fixed: true, make(c) {
    const seed = c.rand(0, 6), push = 58 + c.lv * 11, max = 27, arm = c.el('arm'), tray = c.el('tray', `<div class="cups">${'<i></i>'.repeat(4)}</div><b></b>`), dot = c.el('grip'); let a = 0, va = 0;
    const Y = Math.min(14, c.hh - 26); c.put(arm, 0, c.hh - 4, 10, (c.hh - Y) * 2 - 8); c.p.x = 0;
    const draw = () => { c.put(tray, 0, Y, 86, 34, `rotate(${a.toFixed(2)}deg)`); c.put(dot, Math.max(-46, Math.min(46, c.p.x)), c.hh - 11, 13, 13); tray.classList.toggle('risk', Math.abs(a) > max * 0.55); }; draw();
    return { hand: [-24, c.hh - 13, 24, c.hh - 13], keyFast: true, aim: () => [Math.max(-46, Math.min(46, (a * 5 + va * 1.6) / 2.6)), c.hh - 11, true],
      update(dt, t) { va += (a * 2.6 + wave(t, seed) * push * Math.min(1, t * 1.5) - Math.max(-46, Math.min(46, c.p.x)) * 2.6 - va * 1.3) * dt; a += va * dt; draw(); if (Math.abs(a) > max) { tray.classList.add('spill'); c.sound.fx('hiss'); c.lose(tr('커피를 다 쏟았다')); } }, timeout: () => true };
  } },

  /* 대신 서명하기: 점선 따라 긋기 */
  sign: { name: '대신 서명하기', how: 'drag', cmd: () => tr('점선 따라 서명해!'), rule: () => tr('빨간 점에서 시작해 점선을 벗어나지 말고 그어요'), time: 5.8, make(c) {
    const N = 90, W = Math.min(46, c.hw - 12), A = Math.min(20, c.hh - 18), k = [1.2, 1.5, 1.9, 2.3, 2.7][c.lv], ph = c.rand(0, 1) < 0.5 ? 0 : Math.PI, tol = 11 - c.lv * 0.7;
    const pts = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return [-W + 2 * W * u + Math.sin(u * Math.PI * 2 * k) * 6, Math.sin(u * Math.PI * 2 * k + ph) * A * (1 - u * 0.35)]; });
    const d = l => `M${l.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`, pad = c.el('signpad', `<svg viewBox="${-c.hw} ${-c.hh} ${c.hw * 2} ${c.hh * 2}"><path class="guide2" d="${d(pts)}"/><path class="mine2" d=""/></svg>`), mine = pad.querySelector('.mine2'), dot = c.el('start2'); c.put(pad, 0, 0, c.hw * 2, c.hh * 2);
    let i = 0, off = 0, on = false; const put = () => c.put(dot, pts[i][0], pts[i][1], 9, 9); put();
    return { hand: [...pts[0], ...pts[Math.round(N / 3)]], late: tr('서명을 못 끝냈다'), aim: () => { const n = pts[Math.min(N, i + 3)]; return [n[0], n[1], true]; },
      down(x, y) { on = Math.hypot(x - pts[i][0], y - pts[i][1]) < tol + 5; if (on) this.move(x, y); }, up() { on = false; },
      move(x, y) { if (!on) { if (!c.p.on || off > 0.3) return; on = Math.hypot(x - pts[i][0], y - pts[i][1]) < tol; if (!on) return; } let best = 1e9, at = i; for (let j = i; j <= Math.min(N, i + 9); j++) { const q = Math.hypot(x - pts[j][0], y - pts[j][1]); if (q < best) { best = q; at = j; } }
        if (best > tol) { if (off <= 0) { off = 0.5; on = false; pad.classList.add('bad'); setTimeout(() => pad.classList.remove('bad'), 250); c.cut(0.14); } return; }
        if (at > i) { if ((at >> 3) !== (i >> 3)) c.sound.fx('tok'); i = at; put(); mine.setAttribute('d', d(pts.slice(0, i + 1))); if (i >= N) c.win(); } },
      update(dt) { off -= dt; } };
  } },

  /* 랜선 꽂기: 같은 색끼리 */
  cable: { name: '랜선 꽂기', how: 'drag', cmd: () => tr('같은 색끼리 이어!'), rule: () => tr('왼쪽 선을 끌어다 같은 모양에 꽂아요'), time: 9, make(c) {
    const n = [3, 3, 4, 4, 5][c.lv], hue = c.shuffle(HUE).slice(0, n), right = c.shuffle(hue), X = c.hw - 16, h = Math.min(17, (c.hh * 2 - 6) / n), y = i => (i - (n - 1) / 2) * h, col = (h2, cls, k) => c.el(cls, h2[1], k);
    const net = c.el('net', `<svg viewBox="${-c.hw} ${-c.hh} ${c.hw * 2} ${c.hh * 2}">${hue.map(([v]) => `<path stroke="${v}"/>`).join('')}</svg>`); c.put(net, 0, 0, c.hw * 2, c.hh * 2);
    const L = hue.map((q, i) => { const e = col(q, 'jack', i); e.style.background = q[0]; c.put(e, -X, y(i), 20, h - 3); return e; }), R = right.map((q, i) => { const e = col(q, 'jack hole', `r${i}`); e.style.borderColor = e.style.color = q[0]; c.put(e, X, y(i), 20, h - 3); return e; });
    const wire = (i, x, yy) => net.querySelectorAll('path')[i].setAttribute('d', x === null ? '' : `M${-X + 9} ${y(i)}C${-X + 40} ${y(i)} ${x - 32} ${yy} ${x} ${yy}`), done = new Set(); let drag = null;
    const goal = i => right.indexOf(hue[i]), todo = () => hue.findIndex((_, i) => !done.has(i));
    return { hand: [-X, y(0) + 1, X, y(goal(0)) + 1], late: tr('인터넷이 아직 안 된다'), aim: () => (drag === null ? [-X, y(todo()), true] : [X, y(goal(drag)), Math.hypot(c.p.x - X, c.p.y - y(goal(drag))) > 4]),
      tap(k) { if (k[0] !== 'r' && !done.has(+k)) { drag = +k; c.sound.fx('tok'); wire(drag, c.p.x, c.p.y); } }, move(x, yy) { if (drag !== null) wire(drag, x, yy); },
      up() { if (drag === null) return; const i = drag, j = right.findIndex((_, q) => Math.abs(c.p.y - y(q)) < h / 2 && c.p.x > X - 18); drag = null;
        if (j === goal(i)) { done.add(i); wire(i, X - 9, y(j)); L[i].classList.add('ok'); R[j].classList.add('ok'); c.sound.fx('pip', done.size + 2); if (done.size >= n) c.win(); return; }
        wire(i, null); if (j >= 0) c.cut(0.15); } };
  } },

  /* 에어컨 24도 사수 */
  aircon: { name: '에어컨 전쟁', how: 'tap', cmd: () => tr('24도로 맞춰!'), rule: () => tr('자꾸 바꾸는 사람들 사이에서 24도를 지켜요'), time: 7.4, fixed: true, make(c) {
    const goal = 24, need = 1.8 + c.lv * 0.16, every = 1.15 - c.lv * 0.085, unit = c.el('ac', '<b></b><u><i></i></u>'), up = c.el('acbtn up', '▲', 'up'), dn = c.el('acbtn dn', '▼', 'dn'), who = c.el('bubble acwho', ''); let v = goal + c.pick([-1, 1]) * (3 + (c.lv >> 1)), held = 0, at = every;
    c.put(unit, 0, -c.hh + 21, 84, 32); c.put(dn, -29, c.hh - 16, 50, 25); c.put(up, 29, c.hh - 16, 50, 25); c.put(who, 0, -c.hh + 45, 70, 12);
    const num = unit.querySelector('b'), bar = unit.querySelector('u i'), show = () => { num.textContent = `${v}°`; unit.classList.toggle('hot', v > goal); unit.classList.toggle('good', v === goal); }; show();
    const L = { 1: ['추워요…', '무릎이 시려요', '감기 걸리겠네'], '-1': ['더워 죽겠네', '땀 난다 땀', '찜질방이야?'] }, press = d => { v = Math.max(17, Math.min(31, v + d)); show(); c.sound.fx('tok'); };
    return { hand: [v > goal ? -29 : 29, c.hh - 14], late: tr('사무실이 사우나가 됐다'), aim: () => (v === goal ? null : [v > goal ? -29 : 29, c.hh - 16]), tap: k => press(k === 'up' ? 1 : -1),
      update(dt) { if ((at -= dt) <= 0) { at = every * c.rand(0.8, 1.3); const d = c.pick([-1, 1]); who.textContent = tr(c.pick(L[d])); v = Math.max(17, Math.min(31, v + d * (c.lv > 3 ? c.pick([1, 2, 3]) : c.pick([1, 1, 2])))); show(); c.sound.fx('pip', d > 0 ? 6 : 2); }
        if (v === goal) held += dt; bar.style.transform = `scaleX(${Math.min(1, held / need).toFixed(3)})`; if (held >= need) c.win(); } };
  } },

  /* 떨어지는 서류 받기 */
  catch: { name: '서류 받기', how: 'move', cmd: () => tr('서류 받아!'), rule: () => tr('상자를 좌우로 움직여 받아요. 커피는 피해요'), time: 8, fixed: true, make(c) {
    const need = 6 + (c.lv >> 1), v = 46 + c.lv * 9, every = 0.7 - c.lv * 0.055, box = c.el('inbox', tr('결재함')), cnt = c.el('count', `0/${need}`), Y = c.hh - 9, drops = []; let n = 0, bad = 0, at = 0.05, i = 0, px = 0; c.put(cnt, -c.hw + 14, -c.hh + 8, 24, 10); c.p.x = 0;
    const draw = () => c.put(box, Math.max(-c.hw + 14, Math.min(c.hw - 14, c.p.x)), Y, 27, 15); draw();
    const fail = why => { c.shake(); c.sound.fx('bad'); if (++bad > 2) c.lose(why); };
    return { hand: [-26, Y, 26, Y], keyFast: true, late: tr('서류가 다 흩어졌다'), aim: () => { const d = drops.filter(k => !k.cup).sort((a, b) => b.y - a.y)[0]; const cup = drops.find(k => k.cup && k.y > Y - 26 && Math.abs(k.x - (d?.x ?? c.p.x)) < 20); return [cup ? cup.x + (cup.x > 0 ? -24 : 24) : d ? d.x : 0, Y, true]; },
      update(dt) { draw(); if ((at -= dt) <= 0) { at = every; const cup = i > 1 && i % 4 === 3; px = Math.max(-c.hw + 14, Math.min(c.hw - 14, px + c.pick([-1, 1]) * c.rand(18, 46))); if (Math.abs(px) > c.hw - 15) px *= 0.3; i++; const e = c.el(cup ? 'fall cup2' : 'fall', cup ? '☕' : '<i></i><i></i><i></i>'); drops.push({ e, x: px, y: -c.hh - 10, cup, r: c.rand(-20, 20) }); }
        const bx = box._x; for (const d of [...drops]) { d.y += v * dt; c.put(d.e, d.x, d.y, d.cup ? 15 : 14, d.cup ? 15 : 18, `rotate(${(d.r + d.y * 0.5).toFixed(0)}deg)`);
          const inX = Math.abs(d.x - bx) < 17, gone = d.y > c.hh + 8; if (d.y > Y - 8 && d.y < Y + 7 && inX) { d.e.remove(); drops.splice(drops.indexOf(d), 1); if (d.cup) { box.classList.add('wet'); fail(tr('결재함에 커피를 받았다')); } else { cnt.textContent = `${++n}/${need}`; c.sound.fx('pip', n); if (n >= need) return c.win(); } }
          else if (gone) { d.e.remove(); drops.splice(drops.indexOf(d), 1); if (!d.cup) fail(tr('서류를 너무 많이 흘렸다')); } if (!c.live()) return; } } };
  } },

  /* 9시 정각에 출근 찍기 */
  punch: { name: '9시 정각 출근', how: 'timing', cmd: () => tr('9시 정각에 찍어!'), rule: c => tr(c.lv > 0 ? '시계가 가려져요. 속으로 세다가 9시 정각에 눌러요' : '시계가 9:00:00이 되는 순간 눌러요'), time: 8, fixed: true, make(c) {
    const start = c.rand(3.2, 4.4) - c.lv * 0.1, hide = [0, 1, 1.5, 1.9, 2.3][c.lv], tol = [0.32, 0.3, 0.27, 0.24, 0.21][c.lv], clock = c.el('timeclock', `<small>${tr('출근 기록기')}</small><b></b><u></u>`), b = clock.querySelector('b'), msg = clock.querySelector('u'), btn = c.el('acbtn punchbtn', tr('출근')); let t = -start;
    c.put(clock, 0, -12, Math.min(100, c.hw * 2 - 10), 44); c.put(btn, 0, c.hh - 14, 60, 22);
    const fmt = v => { const s = v < 0 ? 60 + v : v; return `${v < 0 ? '8:59' : '9:00'}:${String(Math.floor(s)).padStart(2, '0')}.${Math.floor(s % 1 * 10)}`; }, show = () => { const h = -hide > t; b.textContent = h || !hide ? fmt(t) : '?:??:??'; }; show();
    return { hand: [0, c.hh - 12], late: tr('지각 처리됐다'), aim: () => (Math.abs(t) < 0.05 ? [0, c.hh - 14] : [0, c.hh - 14, false]), update(dt) { const p = t; t += dt; show(); if (Math.floor(p) !== Math.floor(t) && t < 0.02 && (!hide || t < -hide + 0.5)) c.sound.fx('tok'); if (t > 0.9) { b.textContent = fmt(t); c.lose(tr('지각 처리됐다')); } },
      down() { b.textContent = fmt(t); const ok = Math.abs(t) <= tol; msg.textContent = ok ? tr('정시 출근') : trf(t < 0 ? '{s}초 빨랐다' : '{s}초 지각', { s: Math.abs(t).toFixed(1) }); clock.classList.add(ok ? 'good' : 'late'); c.sound.fx('thud'); ok ? c.win() : c.lose(msg.textContent); } };
  } },

  /* 단체 사진: 모두 웃을 때 찰칵 */
  photo: { name: '단체 사진', how: 'timing', cmd: () => tr('다 웃을 때 찍어!'), rule: () => tr('네 명이 모두 웃는 순간에 눌러요'), time: 7.2, fixed: true, make(c) {
    const good = 0.8 - c.lv * 0.085, side = c.hh < 55, size = side ? 34 : 46, box = c.el('viewfinder', '<i></i>'), P = WHO.map((w, i) => { const e = c.el('mug2', `${face(c, w, 'angry')}${face(c, w, 'yes')}`); c.put(e, side ? (i - 1.5) * 28 : (i % 2 - 0.5) * 48, side ? 4 : ((i >> 1) - 0.5) * 48, size, size); return { e, ok: false }; }); c.put(box, 0, side ? 4 : 0, Math.min(118, c.hw * 2 - 4), side ? 56 : 104);
    let all = false, left = c.rand(2.2, 3.4), step = 0, slip = 0, late = 0; const set = l => P.forEach((p, i) => { p.ok = l[i]; p.e.classList.toggle('smile', p.ok); }), some = () => { let l; do l = P.map(() => Math.random() < 0.68); while (l.every(Boolean)); set(l); }; some();
    return { hand: [0, 4], late: tr('사진 속 다들 화가 났다'), pose(on) { on ? set(P.map(() => true)) : some(); }, aim: () => (all && late > 0.24 ? [0, 0] : null),
      update(dt) { late += dt; left -= dt; if (all) { if (left <= 0) { all = false; left = c.rand(0.8, 1.5); some(); step = 0.3; } } else if (left <= 0) { all = true; late = 0; left = good; set(P.map(() => true)); } else if ((step -= dt) <= 0) { step = c.rand(0.24, 0.42); some(); } },
      down() { box.classList.remove('snap'); void box.offsetWidth; box.classList.add('snap'); c.sound.fx('tok'); if (all) return c.win(); if (slip++) c.lose(tr('한 명이 눈을 감았다')); else c.cut(0.2); } };
  } },

  /* 레이저 포인터로 따라가기 */
  laser: { name: '레이저 포인터', how: 'move', cmd: () => tr('포인터로 따라가!'), rule: () => tr('움직이는 글자 위에 빨간 점을 계속 올려 둬요'), time: 6.4, fixed: true, make(c) {
    const s = c.rand(0, 6), need = 3.2 + c.lv * 0.1, sp = 1 + c.lv * 0.1, ax = Math.min(38, c.hw - 18), ay = Math.min(30, c.hh - 22), R = 13.5 - c.lv * 0.6, slide = c.el('slide long', `<b>${tr('시너지 창출 방안')}</b><i></i><i></i><i></i>`), key = c.el('keyword', tr('핵심')), dot = c.el('laserdot'), bar = c.el('rest', `<span>${tr('집중')}</span><u><i></i></u>`); let got = 0, x = 0, y = 0;
    c.put(slide, 0, -2, c.hw * 2 - 8, c.hh * 2 - 18); c.put(bar, 0, c.hh - 6, c.hw * 2 - 16, 8); c.p.x = 0; c.p.y = -c.hh + 20;
    const draw = t => { x = (Math.sin(t * sp + s) * 0.7 + Math.sin(t * sp * 2.3 + s) * 0.3) * ax; y = (Math.cos(t * sp * 1.4 + s) * 0.75 + Math.sin(t * sp * 2.9) * 0.25) * ay - 4; c.put(key, x, y, 26, 15); c.put(dot, c.p.x, c.p.y, 6, 6); }; draw(0);
    return { hand: [x - 14, y, x + 14, y], keyFast: true, late: tr('발표가 산으로 갔다'), aim: () => [x, y, true],
      update(dt, t) { draw(t); const on = Math.hypot((c.p.x - x) / 1.25, c.p.y - y) < R; key.classList.toggle('on', on); if (on) got += dt; bar.querySelector('u i').style.transform = `scaleX(${Math.min(1, got / need).toFixed(3)})`; if (got >= need) c.win(); } };
  } },

  /* 모기 잡기 */
  fly: { name: '모기 잡기', how: 'tap', cmd: () => tr('모기 잡아!'), rule: () => tr('날아다니는 모기를 콕 눌러 잡아요'), time: 6.2, make(c) {
    const need = [3, 4, 4, 5, 5][c.lv], sp = 46 + c.lv * 11, e = c.el('bug', ART.bug), cnt = c.el('count', `0/${need}`); c.put(cnt, -c.hw + 14, -c.hh + 8, 24, 10); let n = 0, x = 0, y = 0, tx = 20, ty = -10, rest = 0, dead = 0;
    const go = () => { tx = c.rand(-c.hw + 14, c.hw - 14); ty = c.rand(-c.hh + 14, c.hh - 12); }, draw = () => c.put(e, x, y, 21, 18, `rotate(${(Math.atan2(ty - y, tx - x) * 20).toFixed(0)}deg) scaleX(${tx > x ? 1 : -1})`); draw();
    return { hand: [0, 2], late: tr('모기는 배가 부르다'), aim: () => (dead > 0 ? null : [x, y]),
      update(dt, t) { if (dead > 0) { if ((dead -= dt) > 0) return; e.classList.remove('flat'); x = c.pick([-1, 1]) * (c.hw - 12); y = c.rand(-20, 20); go(); } if (rest > 0) { rest -= dt; return; } const d = Math.hypot(tx - x, ty - y); if (d < 3) { rest = c.rand(0.12, 0.42) * (1 - c.lv * 0.1); go(); return; } const k = Math.min(1, sp * dt / d); x += (tx - x) * k; y += (ty - y) * k + Math.sin(t * 24) * 0.5; draw(); },
      down(px, py) { if (dead > 0) return; const s = c.el('pow', tr('짝')); c.put(s, px, py - 10); setTimeout(() => s.remove(), 220); if (Math.hypot(px - x, py - y) < 13) { e.classList.add('flat'); dead = 0.35; c.sound.fx('thud'); cnt.textContent = `${++n}/${need}`; if (n >= need) c.win(); } else { c.sound.fx('tok'); go(); rest = 0; } } };
  } },

  /* 연필깎이 돌리기 */
  crank: { name: '연필깎이 돌리기', how: 'turn', cmd: () => tr('빙글빙글 돌려!'), rule: () => tr('손잡이를 잡고 원을 그리며 계속 돌려요'), time: 6.6, make(c) {
    const need = [3, 4, 4, 5, 5][c.lv], R = Math.min(24, c.hh - 15), X = Math.min(20, c.hw - R - 10), body = c.el('sharp', ''), knob = c.el('knob crankknob', ''), rod = c.el('rod'), pen = c.el('pencil', '<i></i>'), cnt = c.el('count', ''); let a = -1.2, sum = 0, last = null;
    c.put(body, X, 0, R * 2 + 6, R * 2 + 6); c.put(cnt, -c.hw + 18, -c.hh + 9, 34, 10);
    const draw = () => { c.put(rod, X + Math.cos(a) * R / 2, Math.sin(a) * R / 2, R, 5, `rotate(${(a * 57.3).toFixed(1)}deg)`); c.put(knob, X + Math.cos(a) * R, Math.sin(a) * R, 15, 15); const k = Math.min(1, sum / (need * 6.283)); c.put(pen, X - R - 3 - (30 - 12 * k) / 2, 0, 30 - 12 * k, 9); cnt.textContent = `${Math.min(need, sum / 6.283 | 0)}/${need}`; }; draw();
    return { hand: [X, -R + 3], late: tr('연필이 아직 뭉툭하다'), keyFast: true, aim: () => [X + Math.cos(a + 0.75) * R, Math.sin(a + 0.75) * R, true],
      down(x, y) { last = Math.atan2(y, x - X); }, up() { last = null; },
      move(x, y) { if (last === null) { if (c.p.on) last = Math.atan2(y, x - X); return; } if (Math.hypot(x - X, y) < 5) return; const n = Math.atan2(y, x - X); let d = n - last; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; last = n; const was = sum; sum += Math.abs(d); a = n; if ((was / 1.57 | 0) !== (sum / 1.57 | 0)) c.sound.fx('tok'); draw(); if (sum >= need * 6.283) c.win(); } };
  } },

  /* 사원증 긁기: 너무 빨라도 느려도 안 됨 */
  badge: { name: '사원증 긁기', how: 'drag', cmd: () => tr('사원증 긁어!'), rule: () => tr('왼쪽에서 오른쪽 끝까지, 불빛과 같은 속도로 밀어요'), time: 6, make(c) {
    const X = Math.min(42, c.hw - 18), Y = 14, mid = 92 + c.lv * 8, w = [0.42, 0.36, 0.3, 0.26, 0.22][c.lv], lo = mid * (1 - w), hi = mid * (1 + w), slot = c.el('reader', '<i></i>'), lamp = c.el('lamp2'), scr = c.el('lcd msg', tr('카드를 긁어 주세요')), card = c.el('idcard', `${face(c, '인턴', 'yes')}<b>${tr('사원증')}</b>`); let x = -X, on = false, t0 = 0, t = 0, dx = 0;
    c.put(slot, 0, Y + 9, c.hw * 2 - 6, 15); c.put(scr, 0, -c.hh + 14, Math.min(104, c.hw * 2 - 8), 16); const draw = () => c.put(card, x, Y - 6, 30, 38); draw();
    const say = (s, cls) => { scr.textContent = s; scr.className = `lcd msg ${cls}`; };
    const end = () => { const v = X * 2 / Math.max(0.05, t - t0); on = false; if (v >= lo && v <= hi) { say(tr('문이 열렸습니다'), 'good'); return c.win(); } say(tr(v > hi ? '너무 빨라요' : '너무 느려요'), 'late'); c.sound.fx('bad'); x = -X; draw(); };
    return { hand: [-X, Y + 2, X, Y + 2], late: tr('문 앞에서 하루를 보냈다'), aim: () => (on ? [-X + mid * (t - t0) + 1, Y - 6, true] : [-X, Y - 6, true]),
      update(dt) { t += dt; const k = (t * mid / (X * 2)) % 1.5; c.put(lamp, -X + X * 2 * Math.min(1, k), Y + 17, 8, 4); lamp.style.opacity = k < 1 ? 1 : 0; },
      down(px, py) { if (Math.abs(px - x) < 22 && Math.abs(py - Y + 6) < 26) { on = true; t0 = t; dx = px - x; c.sound.fx('tok'); } },
      up() { if (!on) return; on = false; say(tr('끝까지 밀어 주세요'), 'late'); x = -X; draw(); },
      move(px) { if (!on) return; const n = Math.max(-X, Math.min(X, px - dx)); if (x === -X && n - x < 1) t0 = t; x = Math.max(x, n); draw(); if (x >= X - 0.5) end(); } };
  } },
};
