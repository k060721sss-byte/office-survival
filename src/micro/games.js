// 미니 업무 목록. 하나에 5초 안팎, 구호 하나, 조작 하나.
//   cmd(c) 구호 · how 조작 (tap 콕콕 · mash 연타 · hold 꾹 · move 움직이기 · timing 딱 한 번) · time 제한시간(초, 빠르기로 나눔) · make(c) → { update(dt, t), down(x, y), up(), move(x, y), tap(k, el), miss(), timeout(), end(win) }
//   c = 무대 도구 (index.js): el·put 으로 조각을 놓고, win()·lose() 로 끝냄. c.lv 난이도 0~4, c.speed 빠르기
//   timeout() 이 true 면 시간을 버틴 것이 성공
import { tr, LANG } from '../lang.js';
import { DATA } from '../data.js';
import { ART } from './art.js';

const EN = LANG === 'en';
const names = Object.fromEntries(Object.entries(DATA.people).map(([k, p]) => [k, p.name]));
const WHO = ['대표', '팀장', '대리', '인턴'];

export const GAMES = {
  /* 오타 찾기: 같은 낱말 사이에 하나만 틀림 */
  typo: { how: 'tap', cmd: () => tr('오타 찾아!'), time: 6.5, make(c) {
    const W = EN ? [['report', 'reprot'], ['meeting', 'meetnig'], ['budget', 'budegt'], ['invoice', 'invocie'], ['urgent', 'urgnet'], ['approve', 'appprove'], ['deadline', 'deadlien']]
      : [['확인', '확안'], ['결재', '결제'], ['보고서', '보고사'], ['매출', '메출'], ['회의록', '회의룩'], ['검토', '검도'], ['첨부', '첨뷰'], ['기획안', '기획인'], ['예산', '에산']];
    const [ok, bad] = c.pick(W), cols = EN ? (c.lv > 1 ? 4 : 3) : c.lv > 2 ? 5 : c.lv > 0 ? 4 : 3, rows = c.hh > 55 ? 5 : c.lv > 1 ? 4 : 3, n = cols * rows, at = Math.random() * n | 0;
    const w = (c.hw * 2 - 8) / cols, h = Math.min(20, (c.hh * 2 - 14) / rows);
    const cells = Array.from({ length: n }, (_, i) => { const e = c.el('word', i === at ? bad : ok, i); c.put(e, (i % cols - (cols - 1) / 2) * w, ((i / cols | 0) - (rows - 1) / 2) * h + 4, w - 2, h - 2.5); return e; });
    return { tap(k, e) { if (+k === at) { e.classList.add('circled'); c.win(); } else { e.classList.add('wrong'); c.cut(0.22); } }, end(win) { if (!win) cells[at].classList.add('circled'); } };
  } },

  /* 엑셀: 숫자 순서대로 */
  order: { how: 'tap', cmd: () => tr('1부터 순서대로!'), time: 6.5, make(c) {
    const n = 5 + Math.min(2, c.lv), cols = 4, rows = c.hh > 55 ? 4 : 3, spots = c.shuffle(Array.from({ length: cols * rows }, (_, i) => i)).slice(0, n);
    const w = (c.hw * 2 - 8) / cols, h = Math.min(24, (c.hh * 2 - 16) / rows); let next = 1;
    for (let i = 0; i < cols * rows; i++) { const num = spots.indexOf(i) + 1, e = c.el(`cell ${num ? 'num' : ''}`, num || '', num || null); c.put(e, (i % cols - (cols - 1) / 2) * w, ((i / cols | 0) - (rows - 1) / 2) * h + 4, w, h); }
    return { tap(k, e) { if (+k < next) return; if (+k === next) { e.classList.add('done'); c.sound.fx('pip', next); if (next++ === n) c.win(); } else { e.classList.add('wrong'); setTimeout(() => e.classList.remove('wrong'), 200); c.cut(0.15); } } };
  } },

  /* PPT: 가운데에서 멈추기 */
  center: { how: 'timing', cmd: () => tr('가운데에서 멈춰!'), time: 6, make(c) {
    const slide = c.el('slide', `<b>${tr('시너지 창출 방안')}</b><i></i>`); c.put(slide, 0, 4, Math.min(112, c.hw * 2 - 8), 62);
    const goal = c.el('guide'), item = c.el('chart', ART.chart); let left = c.lv > 1 ? 2 : 1, x = -40, dir = 1, v = (62 + c.lv * 11), stop = 0;
    const tol = 7 - c.lv * 0.6;
    c.put(goal, 0, 9, 36 + tol, 40); c.put(item, x, 9, 36, 36);
    return {
      update(dt) { if (stop > 0) { if ((stop -= dt) > 0) return; x = -40; dir = 1; v *= 1.25; } x += dir * v * dt; if (Math.abs(x) > 40) { x = 40 * dir; dir = -dir; } c.put(item, x, 9); },
      down() { if (stop > 0) return; if (Math.abs(x) <= tol) { c.put(item, 0, 9); item.classList.add('ok'); c.sound.fx('pip', 6); if (--left) { stop = 0.35; setTimeout(() => item.classList.remove('ok'), 300); } else c.win(); } else { goal.classList.add('wrong'); c.lose(); } },
    };
  } },

  /* 메일: 받는 사람 얼굴 고르기 (떠다니는 얼굴들) */
  faces: { how: 'tap', cmd: c => { c.who1 = c.pick(WHO); return tr('{n}한테만 보내!').replace('{n}', names[c.who1]); }, time: 5.5, make(c) {
    const list = c.shuffle([...WHO, ...(c.lv > 1 ? WHO : []), ...(c.lv > 3 ? WHO : [])]), size = list.length > 8 ? 24 : list.length > 4 ? 28 : 36, v = 18 + c.lv * 9;
    c.el('mailhead', tr('받는 사람 선택'));
    const X = c.hw - size / 2, Y = c.hh - size / 2, balls = list.map((who, i) => { const e = c.el('ball', `<img src="${c.faces[who][Math.random() < 0.5 ? 'yes' : 'no']}" alt="">`, who); const a = c.rand(0, 6.3);
      return { e, who, x: (list.length > 4 ? (i % 4 - 1.5) * 27 : (i - 1.5) * 28), y: list.length > 4 ? ((i / 4 | 0) - (list.length > 8 ? 1 : 0.5)) * 27 : 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v }; });
    const place = b => c.put(b.e, b.x, b.y, size, size); balls.forEach(place);
    return { update(dt) { for (const b of balls) { b.x += b.vx * dt; b.y += b.vy * dt; if (Math.abs(b.x) > X) { b.x = Math.sign(b.x) * X; b.vx *= -1; } if (Math.abs(b.y) > Y) { b.y = Math.sign(b.y) * Y; b.vy *= -1; } place(b); } },
      tap(k, e) { const b = balls.find(o => o.who === c.who1 && Math.hypot(o.x - c.p.x, o.y - c.p.y) < size * 0.45);     // 겹쳐 있으면 맞는 얼굴 쪽으로 쳐 줌
        (b ? b.e : e).classList.add(b ? 'right' : 'wrong'); b ? c.win() : c.lose(); } };
  } },

  /* 프린터: 때려서 고치기 */
  printer: { how: 'mash', cmd: () => tr('때려!!'), time: 5, make(c) {
    const need = 10 + c.lv * 2, p = c.el('printer', ART.printer, 'hit'), paper = c.el('sheet', ''); let n = 0, jolt = 0;
    c.put(p, 0, 6, 74, 58); c.put(paper, 0, -14, 34, 10); stageBack(paper);
    return { down() { n++; jolt = 1; c.sound.fx('thud'); const s = c.el('pow', c.pick(EN ? ['BAM', 'POW', 'WHACK'] : ['퍽', '쾅', '빡'])); c.put(s, c.p.x + c.rand(-6, 6), c.p.y - 8, 0, 0, `rotate(${c.rand(-25, 25)}deg)`); setTimeout(() => s.remove(), 260); if (n >= need) { p.classList.add('fixed'); c.win(); } },
      update(dt) { jolt *= Math.exp(-dt * 12); c.put(p, Math.sin(n * 2.4) * 4 * jolt, 6 + jolt * 2, 0, 0, `rotate(${Math.sin(n * 1.7) * 5 * jolt}deg) scale(${1 + jolt * 0.05}, ${1 - jolt * 0.08})`); const k = Math.min(1, n / need); c.put(paper, 0, -18 - 12 * k, 34, 6 + 24 * k); } };
  } },

  /* 도장: 지나가는 서류에 쾅 */
  stamp: { how: 'timing', cmd: () => tr('도장 찍어!'), time: 7, make(c) {
    const v = 48 + c.lv * 11, gap = 46, docs = Array.from({ length: 6 }, (_, i) => { const e = c.el('doc', `<b>${tr(c.pick(['견적서', '영수증', '품의서', '계약서']))}</b><i></i><i></i><u></u>`); return { e, x: 62 + i * gap, done: false }; });
    const st = c.el('stamper', ART.stamp); let hit = 0, bad = 0, y = 0; const need = 3;
    const cnt = c.el('count', `0/${need}`); c.put(cnt, -c.hw + 16, -c.hh + 12, 30, 10); c.el('belt');
    const place = d => c.put(d.e, d.x, 12, 34, 42); docs.forEach(place);
    return { update(dt) { for (const d of docs) { d.x -= v * dt; place(d); if (!d.done && d.x < -26) { d.done = true; if (++bad >= 3) return c.lose(); } } y *= Math.exp(-dt * 11); c.put(st, 0, -16 + y, 24, 30); },
      down() { y = 26; const d = docs.find(k => !k.done && Math.abs(k.x) < 12.5); c.sound.fx('thud');
        if (d) { d.done = true; d.e.classList.add('stamped'); cnt.textContent = `${++hit}/${need}`; if (hit >= need) c.win(); } else { c.shake(); c.sound.fx('bad'); if (++bad >= 3) c.lose(); } } };
  } },

  /* 서버실 불 끄기 */
  fires: { how: 'tap', cmd: () => tr('불 꺼!'), time: 6, make(c) {
    const cols = 4, rows = c.hh > 55 ? 4 : 3, w = (c.hw * 2 - 10) / cols, h = Math.min(24, (c.hh * 2 - 14) / rows), n = 6 + c.lv; let left = n;
    const cells = Array.from({ length: cols * rows }, (_, i) => { const e = c.el('rack', '<s></s><s></s><s></s>', i); c.put(e, (i % cols - (cols - 1) / 2) * w, ((i / cols | 0) - (rows - 1) / 2) * h + 4, w - 2, h - 2); return e; });
    const wait = c.shuffle(cells.slice()).slice(0, Math.min(n, cells.length)); let at = 0;
    const light = () => { const e = wait.pop(); if (e) { e.classList.add('fire'); e.insertAdjacentHTML('beforeend', ART.fire); } };
    left = wait.length; light(); light(); light();
    return { update(dt) { if ((at += dt) > 0.42 / c.speed) { at = 0; light(); } }, tap(k, e) { if (!e.classList.contains('fire')) return; e.classList.remove('fire'); e.classList.add('out'); e.querySelector('svg')?.remove(); c.sound.fx('hiss'); if (--left <= 0) c.win(); } };
  } },

  /* 커피: 꾹 눌러 선까지만 */
  coffee: { how: 'hold', cmd: () => tr('꾹 눌러, 선까지만!'), time: 6, make(c) {
    const lo = 0.66 + c.rand(-0.12, 0.08), size = 0.17 - c.lv * 0.018, cup = c.el('cup', '<i class="liq"></i><i class="band"></i><b></b>'), pour = c.el('pour'), pot = c.el('pot', ART.pot); let f = 0, on = false;
    c.put(cup, 4, 12, 40, 46); c.put(pot, -14, -26, 40, 26); c.put(pour, 4, -12, 3, 40); pour.style.opacity = 0;
    cup.querySelector('.band').style.cssText = `bottom:${lo * 100}%;height:${size * 100}%`;
    const liq = cup.querySelector('.liq'), judge = () => f >= lo && f <= lo + size;
    return { down() { on = true; }, up() { on = false; if (judge()) c.win(); }, timeout: judge,
      update(dt) { pour.style.opacity = on ? 1 : 0; c.put(pot, -14, -26, 40, 26, `rotate(${on ? 24 : 0}deg)`); if (!on) return; f += dt * (0.42 + c.lv * 0.07); liq.style.height = `${Math.min(1, f) * 100}%`; if (f > lo + size + 0.02) { cup.classList.add('over'); c.lose(); } } };
  } },

  /* 죄송합니다: 글자를 순서대로 */
  sorry: { how: 'tap', cmd: () => tr('사과해!'), time: 6.8, make(c) {
    const text = EN ? (c.lv > 2 ? 'SO SORRY' : 'SORRY').replace(' ', '') : c.lv > 2 ? '대단히죄송합니다' : c.lv > 1 ? '정말죄송합니다' : '죄송합니다';
    const want = c.el('want', [...text].map(() => '<b></b>').join('')); c.put(want, 0, -c.hh + 18, 110, 14); let i = 0;
    const ps = c.shuffle(Array.from({ length: 12 }, (_, k) => [(k % 4 - 1.5) * 27, ((k / 4 | 0) - 1) * 18 + 12])).slice(0, text.length);
    [...text].forEach((ch, k) => { const e = c.el('tile', ch, ch); c.put(e, ps[k][0] + c.rand(-4, 4), ps[k][1] + c.rand(-1.5, 1.5), 18, 16, `rotate(${c.rand(-12, 12)}deg)`); });
    want.children[0].classList.add('now'); want.dataset.ghost = text; [...text].forEach((ch, k) => { want.children[k].textContent = ch; });
    return { tap(k, e) { if (e.classList.contains('used')) return; if (k === text[i]) { e.classList.add('used'); want.children[i].className = 'on'; c.sound.fx('pip', i + 1); if (++i === text.length) c.win(); else want.children[i].classList.add('now'); } else c.cut(0.15); } };
  } },

  /* 팝업 다 닫기 */
  popups: { how: 'tap', cmd: () => tr('팝업 다 닫아!'), time: 6.5, make(c) {
    const T = ['지금 업데이트하시겠습니까?', '메신저 읽지 않음 247개', '보안 프로그램 13개 설치', '비밀번호가 만료됐습니다', '당신은 100만 번째 직원입니다!', '화상회의가 곧 시작됩니다', '저장 공간이 부족합니다'].map(tr);
    let left = 0, z = 1; const add = (x, y) => { left++; const e = c.el('popup', `<header><span>${c.pick(T)}</span><button data-k="x">✕</button></header><p>${tr('정말요?')}</p><button class="ok" data-k="ok">${tr('확인')}</button>`); e.style.zIndex = z++; c.put(e, x, y, 62, 34); };
    for (let i = 0; i < 4 + Math.min(3, c.lv); i++) add(c.rand(-c.hw + 33, c.hw - 33), c.rand(-c.hh + 24, c.hh - 18));
    let more = 2;
    return { tap(k, e) { const p = e.closest('.popup'); if (k === 'x') { p.remove(); c.sound.fx('pip', 8 - left); if (--left <= 0) c.win(); } else if (k === 'ok' && more-- > 0) { add(c.rand(-24, 24), c.rand(-14, 16)); c.shake(); c.sound.fx('bad'); } } };
  } },

  /* 건배: 대표님 잔보다 낮게, 바닥엔 닿지 않게 */
  cheers: { how: 'move', cmd: () => tr('대표님 잔보다 낮게!'), time: 6.4, make(c) {
    const boss = c.el('glass boss', ART.glass), me = c.el('glass me', ART.glass), table = c.el('table'), who = c.el('bossface', `<img src="${c.faces.대표.yes}" alt="">`);
    const floor = c.hh - 14; c.put(table, 0, c.hh - 4, c.hw * 2 + 4, 16); c.put(who, Math.min(c.hw - 16, 46), -c.hh + 22, 34, 34);
    const beat = 1.9 / (1 + (c.speed - 1) * 0.75), clinks = 3; let by = -14, to = -14, my = 0, n = 0, t0 = 0, meet = 0; const H = 26;
    c.p.y = 10;
    const bad = () => my + H / 2 > floor ? tr('쏟았다!') : my < by + 5 ? tr('대표님보다 높다!') : '';
    return { move(x, y) { my = Math.max(-c.hh + H / 2, y); },
      update(dt, t) { my += (Math.max(-c.hh + H / 2, c.p.y) - my) * Math.min(1, dt * 18); by += (to - by) * Math.min(1, dt * 7);
        t0 += dt; const k = t0 / beat; meet = k > 0.82 ? Math.sin((k - 0.82) / 0.18 * Math.PI) : 0;
        c.put(boss, 24 - meet * 11, by, 18, H, `rotate(${-10 * meet}deg)`); c.put(me, -24 + meet * 11, my, 18, H, `rotate(${10 * meet}deg)`);
        me.classList.toggle('risk', !!bad());
        if (k >= 0.91 && !me._c) { me._c = true; const b = bad(); if (b) { c.say(b); c.lose(); return; } n++; c.sound.fx('clink'); const s = c.el('pow clink', tr('짠')); c.put(s, 0, by, 0, 0); setTimeout(() => s.remove(), 300); if (n >= clinks) return c.win(); }
        if (k >= 1) { t0 -= beat; me._c = false; const low = floor - H / 2 - 15 + c.lv * 0.9; to = n === clinks - 1 ? low : Math.min(low, by + c.rand(9, 14)); } },
      timeout: () => n >= clinks };
  } },

  /* 대표님 농담에 웃기: 끝나자마자, 먼저 웃으면 안 됨 */
  laugh: { how: 'timing', cmd: () => tr('농담 끝나면 웃어!'), time: 6, fixed: true, make(c) {
    const J = (EN ? [['Why did the', 'spreadsheet', 'go to therapy?', 'Too many issues!'], ['My wife says', 'I never listen.', 'Or something', 'like that!'], ['What do you call', 'a CEO', 'on vacation?', 'Still your boss!']]
      : [['내가 말이야…', '왕년에…', '말이…', '많았네!'], ['자네, 그거 아나…', '커피가…', '식으면…', '냉커피일세!'], ['요즘 젊은이들은…', '회식을…', '싫어한다며…', '회식하세!'], ['내가 웃긴 얘기…', '하나 할까…', '잘 듣게…', '연봉 동결!']]);
    const j = c.pick(J), face = c.el('bigface', `<img src="${c.faces.대표.no}" alt="">`), bub = c.el('bubble', ''), btn = c.el('haha', tr('하하하!'), 'ha');
    const side = c.hh < 55; c.put(face, side ? -30 : 0, side ? 4 : -22, 56, 56); c.put(bub, side ? 28 : 0, side ? -14 : 22, 58, 24); c.put(btn, side ? 28 : 0, side ? 20 : 50, 50, 20);
    const lines = c.lv > 1 && Math.random() < 0.6 ? [j[0], j[1], '……', j[2], j[3]] : c.shuffle([0, 1])[0] ? j : [j[0], j[2], j[3]], at = []; let t0 = 0.1; for (let i = 0; i < lines.length; i++) { at.push(t0); t0 += c.rand(0.55, 1.15) / (1 + (c.speed - 1) * 0.5); }
    const punch = at.at(-1), win = 1.0 - c.lv * 0.09; let i = -1;
    return { update(dt, t) { while (i + 1 < at.length && t >= at[i + 1]) { i++; bub.textContent = lines[i]; bub.className = `bubble pop${i === lines.length - 1 ? ' punch' : ''}`; if (i === lines.length - 1) { face.firstChild.src = c.faces.대표.yes; c.sound.fx('pip', 7); } else c.sound.fx('tok'); } if (t > punch + win) { c.say(tr('늦었다…')); c.lose(); } },
      down() { if (i < lines.length - 1) { c.say(tr('아직 안 끝났다!')); c.lose(); } else { btn.classList.add('ok'); c.win(); } } };
  } },

  /* 초3 수학 숙제 */
  math: { how: 'tap', cmd: () => tr('초3 숙제 풀어!'), time: 8, make(c) {
    let left = c.lv > 2 ? 3 : 2; const q = c.el('blackboard'), row = [0, 1, 2].map(i => { const e = c.el('ans', '', i); c.put(e, (i - 1) * 37, 24, 33, 22); return e; }); c.put(q, 0, -8, 104, 32); let good = 0;
    const next = () => { const hard = c.lv > 0; const a = 2 + (Math.random() * (hard ? 14 : 8) | 0), b = 3 + (Math.random() * 7 | 0), plus = Math.random() < 0.35, x = plus ? a * 7 + 8 : a, r = plus ? x + b * 6 : a * b; q.textContent = plus ? `${x} + ${b * 6} = ?` : `${a} × ${b} = ?`;
      const opts = c.shuffle([r, r + c.pick([-1, 1, 10]), r + c.pick([2, -2, -10])]); good = opts.indexOf(r); row.forEach((e, i) => { e.textContent = opts[i]; e.classList.remove('right'); }); };
    next(); return { tap(k, e) { if (+k === good) { c.sound.fx('pip', 5); if (--left <= 0) { e.classList.add('right'); c.win(); } else next(); } else { e.classList.add('wrong'); row[good].classList.add('right'); c.lose(); } } };
  } },

  /* 점심 룰렛: 국밥에서 멈추기 */
  roulette: { how: 'timing', cmd: () => tr('국밥에서 멈춰!'), time: 6, make(c) {
    const M = EN ? ['SOUP', 'salad', 'diet', 'skip it', 'leftovers', 'crackers'] : ['국밥', '샐러드', '도시락', '굶기', '편의점', '구내식당'], n = M.length, R = 34;
    const seg = M.map((m, i) => { const a = i / n * 360, r = Math.PI / 180, p = d => [50 + 48 * Math.sin((a + d) * r), 50 - 48 * Math.cos((a + d) * r)].map(v => v.toFixed(2)).join(' '); return `<path d="M50 50L${p(-30)}A48 48 0 0 1 ${p(30)}Z" fill="${i ? (i % 2 ? '#f4f1eb' : '#DAD6CF') : '#E3B25A'}" stroke="#1d1d1f" stroke-width="1"/><text x="50" y="17" transform="rotate(${a} 50 50)" text-anchor="middle" font-size="${EN ? 7 : 8.5}">${m}</text>`; }).join('');
    const wheel = c.el('wheel', `<svg viewBox="0 0 100 100">${seg}<circle cx="50" cy="50" r="6" fill="#1d1d1f"/></svg>`), pin = c.el('pin'); c.put(wheel, 0, 7, R * 2, R * 2); c.put(pin, 0, 7 - R - 1, 7, 8);
    let a = c.rand(60, 300), v = 150 + c.lv * 32, stop = false; wheel.firstChild.style.transform = `rotate(${a}deg)`;
    return { update(dt) { if (stop) return; const p = a; a += v * dt; if (Math.floor(p / 60) !== Math.floor(a / 60)) c.sound.fx('tok'); wheel.firstChild.style.transform = `rotate(${a}deg)`; }, down() { if (stop) return; stop = true; const d = ((a + 180) % 360 + 360) % 360 - 180; Math.abs(d) <= 30 ? c.win() : c.lose(); } };
  } },

  /* 이삿짐 쌓기 */
  boxes: { how: 'timing', cmd: () => tr('안 무너지게 쌓아!'), time: 7, make(c) {
    const L = ['냉장고', '소파', '책장', '피아노'].map(tr), h = 15, base = c.hh - 12, truck = c.el('truck'); c.put(truck, 0, base + 6, 56, 9); let n = 0, w = 34 - c.lv * 2, x = -36, dir = 1, y = -c.hh + 20, fall = false, top = { x: 0, w: 56 }; const need = 3, v = 52 + c.lv * 10; let b;
    const mk = () => { b = c.el(`crate c${n % 3}`, L[n % L.length]); x = Math.random() < 0.5 ? -40 : 40; dir = -Math.sign(x); y = -c.hh + 20; fall = false; c.put(b, x, y, w, h); }; mk();
    return { down() { if (!fall) { fall = true; c.sound.fx('tok'); } }, update(dt) { if (!fall) { x += dir * v * dt; if (Math.abs(x) > 42) { x = Math.sign(x) * 42; dir = -dir; } } else { y += 190 * dt; const land = base - 6 - n * h; if (y >= land) { y = land; const off = Math.abs(x - top.x); if (off > (n ? w * 0.52 : 26)) { c.put(b, x + Math.sign(x - top.x) * 10, y + 8, w, h, `rotate(${Math.sign(x - top.x) * 50}deg)`); c.lose(); return; } c.sound.fx('thud'); c.shake(); top = { x, w }; n++; c.put(b, x, y, w, h); if (n >= need) return c.win(); return mk(); } } c.put(b, x, y, w, h); } };
  } },

  /* 회의 중 졸지 않기: 눈꺼풀이 내려온다 */
  droop: { how: 'mash', cmd: () => tr('졸지 마! 연타!'), time: 5, fixed: true, make(c) {
    const s = c.el('slide long', `<b>${tr('제4장 시너지의 시너지')}</b><p>${tr('본 장에서는 시너지를 낼 시너지에 대해 약 두 시간 동안 살펴본다.')}</p><i></i><i></i><i></i>`); c.put(s, 0, 4, c.hw * 2 - 8, c.hh * 2 - 16);
    const up = c.el('lid up'), dn = c.el('lid dn'); let o = 0.85; const rate = 0.43 + c.lv * 0.055;
    const draw = () => { const k = (1 - o) * 52; up.style.height = dn.style.height = `${k}%`; s.style.filter = `blur(${((1 - o) * 5).toFixed(1)}px)`; }; draw();
    return { down() { o = Math.min(1, o + 0.13); c.sound.fx('tok'); }, update(dt) { o -= rate * dt * (0.7 + 0.6 * Math.abs(Math.sin(performance.now() / 700))); draw(); if (o <= 0.02) { c.say('Zzz…'); c.lose(); } }, timeout: () => true };
  } },

  /* 시선 피하기 (거절한 뒤): 여기저기서 눈이 뜨인다. 내 시선(커서)이 눈에 닿으면 끝 */
  eyes: { how: 'move', cmd: () => tr('눈 마주치지 마!'), time: 4.2, fixed: true, bare: true, make(c) {
    const list = []; let at = 0; const every = 0.55 - c.lv * 0.05, R = 13; c.p.x = 0; c.p.y = 10;
    const spawn = () => { const near = Math.random() < 0.6, a = c.rand(0, 6.3); const x = Math.max(-c.hw + R, Math.min(c.hw - R, near ? c.p.x + Math.cos(a) * 9 : c.rand(-c.hw, c.hw))), y = Math.max(-c.hh + R + 6, Math.min(c.hh - R, near ? c.p.y + Math.sin(a) * 9 : c.rand(-c.hh, c.hh)));
      const e = c.el('eye', ART.eye); c.put(e, x, y, R * 2.3, R * 1.5); list.push({ e, x, y, t: 0, wake: 0.72 / (1 + (c.speed - 1) * 0.6), live: c.rand(0.9, 1.5) }); };
    return { update(dt) { if ((at -= dt) <= 0) { at = every; spawn(); }
      for (const k of [...list]) { k.t += dt; const open = k.t >= k.wake; if (open && !k.on) { k.on = true; k.e.classList.add('open'); c.sound.fx('tok'); }
        const dx = c.p.x - k.x, dy = c.p.y - k.y, d = Math.hypot(dx / 1.25, dy); if (open) { const g = k.e.querySelector('.iris'); g.style.transform = `translate(${(dx / (d + 6) * 9).toFixed(1)}px, ${(dy / (d + 6) * 5).toFixed(1)}px)`; }
        if (open && d < R * 0.62 + 1) { k.e.classList.add('caught'); c.say(tr('눈 마주쳤다…')); return c.lose(); }
        if (k.t > k.wake + k.live) { k.e.classList.remove('open'); if (k.t > k.wake + k.live + 0.15) { k.e.remove(); list.splice(list.indexOf(k), 1); } } } }, timeout: () => true };
  } },

  /* 월급 루팡: 꾹 누르면 쉬고, 볼 때는 떼기 */
  slack: { how: 'hold', cmd: () => tr('꾹 눌러서 쉬어! 볼 땐 떼!'), time: 9.5, fixed: true, make(c) {
    const web = c.el('web', `<header>5bunman.kr/dont-push</header><button></button><b>0</b>`), xls = c.el('xls', '<i></i>'.repeat(60)), bar = c.el('rest', `<span>${tr('휴식')}</span><u><i></i></u>`), who = c.pick(['대표', '팀장', '팀장']);
    c.peek.innerHTML = `<img src="${c.faces[who].no}" alt="">`; c.put(bar, 0, c.hh - 7, c.hw * 2 - 16, 8);
    let on = false, st = 'away', t = c.rand(1.3, 2), n = 0, grace = 0; const max = 7, show = v => { web.style.visibility = v ? 'visible' : 'hidden'; }; show(false);
    return { down() { on = true; }, up() { on = false; }, update(dt) { show(on);
      if ((t -= dt) <= 0) { if (st === 'away') { st = Math.random() < 0.25 ? 'fake' : 'hint'; t = 0.62 / (1 + (c.speed - 1) * 0.7); c.peek.className = 'peek hint'; c.sound.fx('step'); } else if (st === 'hint') { st = 'look'; t = c.rand(0.9, 1.4); grace = 0.12; c.peek.className = 'peek look'; c.sound.fx('stare'); } else { st = 'away'; t = c.rand(1.0, 2.1); c.peek.className = 'peek'; } }
      if (st === 'look' && on && (grace -= dt) < 0) { c.peek.className = 'peek look caught'; c.say(tr('들켰다!!')); return c.lose(); }
      if (on) { c.value += dt; c.onSlack?.(dt); n += dt * 9; web.querySelector('b').textContent = n | 0; web.classList.toggle('press', (n | 0) % 2 === 0); bar.querySelector('u i').style.transform = `scaleX(${Math.min(1, c.value / max)})`; } }, timeout: () => c.value > 0.6 };
  } },
};
function stageBack(n) { n.style.zIndex = -1; }
