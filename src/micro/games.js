// 미니 업무 목록 (1/2, 나머지는 games-more.js). 하나에 5초 안팎, 구호 하나, 조작 하나.
//   name 연습 목록에 뜨는 이름 · cmd(c) 구호(무엇을) · rule(c) 한 줄 설명(어떻게) · how 조작 (tap 콕콕 · mash 연타 · hold 꾹 · move 움직이기 · timing 딱 한 번 · drag 끌기 · rub 문지르기 · nod 위아래)
//   time 제한시간(초, 빠르기로 나눔. fixed 면 안 나눔) · make(c) → { hand, update(dt, t), down(x, y), up(), move(x, y), tap(k, el), miss(), timeout(), end(win) }
//     hand = [x, y] 손가락 시범이 누를 곳, 네 칸이면 [x, y, x2, y2] 까지 끌거나 훑음
//     pose(on) = 시범을 보여 주는 동안 '누를 때의 모습'으로 세워 두기 (true), 시작할 때 원래대로 (false)
//   c = 무대 도구 (index.js): el·put 으로 조각을 놓고, win()·lose(이유) 로 끝냄. c.lv 난이도 0~4, c.speed 빠르기, c.v 부탁마다 다른 내용 (jobs.js 네 번째 칸)
//   timeout() 이 true 면 시간을 버틴 것이 성공. 글로 된 이유를 돌려주면 그 이유로 실패
import { tr, trf, LANG } from '../lang.js';
import { DATA } from '../data.js';
import { ART } from './art.js';

const EN = LANG === 'en';
const names = Object.fromEntries(Object.entries(DATA.people).map(([k, p]) => [k, p.name]));
const WHO = ['대표', '팀장', '대리', '인턴'];

export const GAMES = {
  /* 오타 찾기: 같은 낱말 사이에 하나만 틀림 */
  typo: { name: '오타 찾기', how: 'tap', cmd: () => tr('오타 찾아!'), rule: () => tr('혼자만 다른 글자를 눌러요'), time: 5.2, make(c) {
    const W = c.v === 'kid' ? (EN ? [['rabbit', 'rabit'], ['school', 'scohol'], ['teacher', 'taecher'], ['because', 'becuase']] : [['토끼', '토기'], ['학교', '학꾜'], ['떡볶이', '떡복이'], ['일기장', '일기짱'], ['선생님', '선샌님']])
      : EN ? [['report', 'reprot'], ['meeting', 'meetnig'], ['budget', 'budegt'], ['invoice', 'invocie'], ['urgent', 'urgnet'], ['approve', 'appprove'], ['deadline', 'deadlien']]
      : [['확인', '확안'], ['결재', '결제'], ['보고서', '보고사'], ['매출', '메출'], ['회의록', '회의룩'], ['검토', '검도'], ['첨부', '첨뷰'], ['기획안', '기획인'], ['예산', '에산']];
    const [ok, bad] = c.pick(W), cols = EN ? (c.lv > 0 ? 4 : 3) : c.lv > 1 && c.hh < 55 ? 5 : 4, rows = c.hh > 55 ? 5 : c.lv > 0 ? 4 : 3, n = cols * rows, at = Math.random() * n | 0;
    const w = (c.hw * 2 - 8) / cols, h = Math.min(20, (c.hh * 2 - 14) / rows);
    const cells = Array.from({ length: n }, (_, i) => { const e = c.el('word', i === at ? bad : ok, i); c.put(e, (i % cols - (cols - 1) / 2) * w, ((i / cols | 0) - (rows - 1) / 2) * h + 4, w - 2, h - 2.5); return e; });
    return { hand: [-w * (cols - 1) / 2, 4, w * (cols - 1) / 2, 4], tap(k, e) { if (+k === at) { e.classList.add('circled'); c.win(); } else { e.classList.add('wrong'); c.cut(0.22); } }, end(win) { if (!win) cells[at].classList.add('circled'); } };
  } },

  /* 흩어진 서류: 쪽수 순서대로 */
  order: { name: '쪽수 맞추기', how: 'tap', cmd: () => tr('쪽수 순서대로!'), rule: () => tr('1쪽부터 차례로 눌러요'), time: 5.4, make(c) {
    const n = [5, 6, 6, 7, 7][c.lv], cols = 4, rows = c.hh > 55 ? 3 : 2, spots = c.shuffle(Array.from({ length: cols * rows }, (_, i) => i)).slice(0, n);
    const w = (c.hw * 2 - 10) / cols, h = Math.min(36, (c.hh * 2 - 10) / rows), pages = []; let next = 1;
    spots.forEach((s, i) => { const e = c.el('page', `<i></i><i></i><b>${i + 1}</b><small>${tr('쪽')}</small>`, i + 1); pages.push(e); c.put(e, (s % cols - (cols - 1) / 2) * w + c.rand(-1.5, 1.5), ((s / cols | 0) - (rows - 1) / 2) * h + 2, w - 5, h - 4, `rotate(${c.rand(-9, 9).toFixed(1)}deg)`); });
    return { hand: [pages[0]._x, pages[0]._y], late: tr('다 못 모았다…'), tap(k, e) { if (+k < next) return; if (+k === next) { e.classList.add('done'); c.sound.fx('pip', next); if (next++ === n) c.win(); } else { e.classList.add('wrong'); setTimeout(() => e.classList.remove('wrong'), 200); c.cut(0.15); } } };
  } },

  /* PPT: 가운데에서 멈추기 */
  center: { name: '그래프 맞추기', how: 'timing', cmd: () => tr('빨간 칸에 딱!'), rule: () => tr('그래프가 빨간 칸에 들어왔을 때 눌러요'), time: 6, make(c) {
    const slide = c.el('slide', `<b>${tr('시너지 창출 방안')}</b><i></i>`); c.put(slide, 0, 4, Math.min(112, c.hw * 2 - 8), 62);
    const goal = c.el('guide'), item = c.el('chart', ART.chart); let left = 2, x = -40, dir = 1, v = 72 + c.lv * 11, stop = 0, slip = 0;      // 한 번은 봐 줌 (시간이 깎임)
    const tol = 7 - c.lv * 0.5;
    c.put(goal, 0, 9, 36 + tol, 40); c.put(item, x, 9, 36, 36);
    return { hand: [0, 9], late: tr('칸은 비어 있었다'), pose(on) { x = on ? 0 : -40; this.update(0); },
      update(dt) { if (stop > 0) { if ((stop -= dt) > 0) return; x = -40; dir = 1; v *= 1.25; } x += dir * v * dt; if (Math.abs(x) > 40) { x = 40 * dir; dir = -dir; } c.put(item, x, 9); goal.classList.toggle('in', c.lv < 1 && Math.abs(x) <= tol); },
      down() { if (stop > 0) return; if (Math.abs(x) <= tol) { c.put(item, 0, 9); item.classList.add('ok'); c.sound.fx('pip', 6); if (--left) { stop = 0.35; setTimeout(() => item.classList.remove('ok'), 300); } else c.win(); } else { goal.classList.add('wrong'); if (slip++) c.lose(tr('칸을 벗어났다')); else { c.cut(0.2); setTimeout(() => goal.classList.remove('wrong'), 250); } } },
    };
  } },

  /* 메일: 받는 사람 얼굴 고르기 (떠다니는 얼굴들) */
  faces: { name: '받는 사람 고르기', how: 'tap', cmd: c => { c.who1 = c.pick(WHO); return trf('{n}한테만 보내!', { n: names[c.who1] }); }, rule: c => trf('떠다니는 얼굴 중 {n} 얼굴을 눌러요', { n: names[c.who1] }), time: 4.2, make(c) {
    const list = c.shuffle([...WHO, ...(c.lv > 0 ? WHO : []), ...(c.lv > 2 ? WHO : [])]), size = list.length > 8 ? 24 : list.length > 4 ? 28 : 36, v = 26 + c.lv * 9;
    c.el('mailhead', tr('받는 사람 선택'));
    const X = c.hw - size / 2, Y = c.hh - size / 2, balls = list.map((who, i) => { const e = c.el('ball', `<img src="${c.faces[who][Math.random() < 0.5 ? 'yes' : 'no']}" alt="">${c.lv < 1 ? `<b>${names[who]}</b>` : ''}`, who); const a = c.rand(0, 6.3);
      return { e, who, x: (list.length > 4 ? (i % 4 - 1.5) * 27 : (i - 1.5) * 28), y: list.length > 4 ? ((i / 4 | 0) - (list.length > 8 ? 1 : 0.5)) * 27 : 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v }; });
    const place = b => c.put(b.e, b.x, b.y, size, size); balls.forEach(place);
    return { hand: [-c.hw + 24, 0, c.hw - 24, 0], update(dt) { for (const b of balls) { b.x += b.vx * dt; b.y += b.vy * dt; if (Math.abs(b.x) > X) { b.x = Math.sign(b.x) * X; b.vx *= -1; } if (Math.abs(b.y) > Y) { b.y = Math.sign(b.y) * Y; b.vy *= -1; } place(b); } },
      tap(k, e) { const b = balls.find(o => o.who === c.who1 && Math.hypot(o.x - c.p.x, o.y - c.p.y) < size * 0.45);     // 겹쳐 있으면 맞는 얼굴 쪽으로 쳐 줌
        (b ? b.e : e).classList.add(b ? 'right' : 'wrong'); b ? c.win() : c.lose(tr('엉뚱한 사람이 받았다')); } };
  } },

  /* 프린터: 때려서 고치기 */
  printer: { name: '프린터 고치기', how: 'mash', cmd: () => tr('때려!!'), rule: () => tr('종이가 나올 때까지 프린터를 마구 눌러요'), time: 4.4, make(c) {
    const need = 15 + (c.lv >> 1), p = c.el('printer', ART.printer, 'hit'), paper = c.el('sheet', ''); let n = 0, jolt = 0;
    c.put(p, 0, 6, 74, 58); c.put(paper, 0, -14, 34, 10); stageBack(paper);
    return { hand: [0, 6], late: tr('종이가 아직 걸려 있다'), down() { n++; jolt = 1; c.sound.fx('thud'); const s = c.el('pow', c.pick(EN ? ['BAM', 'POW', 'WHACK'] : ['퍽', '쾅', '빡'])); c.put(s, c.p.x + c.rand(-6, 6), c.p.y - 8, 0, 0, `rotate(${c.rand(-25, 25)}deg)`); setTimeout(() => s.remove(), 260); if (n >= need) { p.classList.add('fixed'); c.win(); } },
      update(dt) { jolt *= Math.exp(-dt * 12); c.put(p, Math.sin(n * 2.4) * 4 * jolt, 6 + jolt * 2, 0, 0, `rotate(${Math.sin(n * 1.7) * 5 * jolt}deg) scale(${1 + jolt * 0.05}, ${1 - jolt * 0.08})`); const k = Math.min(1, n / need); c.put(paper, 0, -18 - 12 * k, 34, 6 + 24 * k); } };
  } },

  /* 도장: 지나가는 서류에 쾅 */
  stamp: { name: '도장 찍기', how: 'timing', cmd: () => tr('도장 찍어!'), rule: () => tr('서류가 도장 밑에 왔을 때 눌러요'), time: 7, make(c) {
    const v = 58 + c.lv * 11, tol = 10.5 - c.lv * 0.4, docs = Array.from({ length: 7 }, (_, i) => { const e = c.el('doc', `<b>${tr(c.pick(['견적서', '영수증', '품의서', '계약서']))}</b><i></i><i></i><u></u>`); return { e, x: 0, done: false }; }); let X = 62; const xs = docs.map((_, i) => X += i ? c.rand(40, 62) : 0);      // 간격이 들쭉날쭉
    docs.forEach((d, i) => { d.x = xs[i]; });
    const st = c.el('stamper', ART.stamp); let hit = 0, bad = 0, y = 0; const need = 4;
    const cnt = c.el('count', `0/${need}`); c.put(cnt, -c.hw + 16, -c.hh + 12, 30, 10); c.el('belt');
    const place = d => c.put(d.e, d.x, 12, 34, 42); docs.forEach(place); c.put(st, 0, -16, 24, 30);
    return { hand: [0, 12], late: tr('도장이 모자란다'), pose(on) { docs.forEach((d, i) => { d.x = xs[i] - (on ? 62 : 0); }); this.update(0); }, update(dt) { for (const d of docs) { d.x -= v * dt; place(d); d.e.classList.toggle('in', c.lv < 1 && !d.done && Math.abs(d.x) < tol); if (!d.done && d.x < -26) { d.done = true; if (++bad >= 3) return c.lose(tr('서류가 그냥 지나갔다')); } } y *= Math.exp(-dt * 11); c.put(st, 0, -16 + y, 24, 30); },
      down() { y = 26; const d = docs.find(k => !k.done && Math.abs(k.x) < tol); c.sound.fx('thud');
        if (d) { d.done = true; d.e.classList.add('stamped'); cnt.textContent = `${++hit}/${need}`; if (hit >= need) c.win(); } else { c.shake(); c.sound.fx('bad'); if (++bad >= 3) c.lose(tr('책상에 찍었다')); } } };
  } },

  /* 서버실 불 끄기 */
  fires: { name: '불 끄기', how: 'tap', cmd: () => tr('불 꺼!'), rule: () => tr('불난 칸을 전부 눌러요'), time: 5.2, make(c) {
    const cols = 4, rows = c.hh > 55 ? 4 : 3, w = (c.hw * 2 - 10) / cols, h = Math.min(24, (c.hh * 2 - 14) / rows), n = [8, 8, 9, 9, 9][c.lv]; let left = n;
    const cells = Array.from({ length: cols * rows }, (_, i) => { const e = c.el('rack', '<s></s><s></s><s></s>', i); c.put(e, (i % cols - (cols - 1) / 2) * w, ((i / cols | 0) - (rows - 1) / 2) * h + 4, w - 2, h - 2); return e; });
    const wait = c.shuffle(cells.slice()).slice(0, Math.min(n, cells.length)); let at = 0;
    const light = () => { const e = wait.pop(); if (e) { e.classList.add('fire'); e.insertAdjacentHTML('beforeend', ART.fire); } };
    const first = wait.at(-1); left = wait.length; light(); light(); light();
    return { hand: [first._x, first._y], late: tr('다 타 버렸다'), update(dt) { if ((at += dt) > 0.34 / c.speed) { at = 0; light(); } }, tap(k, e) { if (!e.classList.contains('fire')) return; e.classList.remove('fire'); e.classList.add('out'); e.querySelector('svg')?.remove(); c.sound.fx('hiss'); if (--left <= 0) c.win(); } };
  } },

  /* 커피: 꾹 눌러 선까지만 */
  coffee: { name: '커피 따르기', how: 'hold', cmd: () => tr('커피 따라!'), rule: () => tr('꾹 누르다가 파란 칸에서 손을 떼요'), time: 6, make(c) {
    const lo = 0.66 + c.rand(-0.12, 0.08), size = 0.112 - c.lv * 0.007, cup = c.el('cup', '<i class="liq"></i><i class="band"></i><b></b>'), pour = c.el('pour'), pot = c.el('pot', ART.pot); let f = 0, on = false;
    c.put(cup, 4, 12, 40, 46); c.put(pot, -14, -26, 40, 26); c.put(pour, 4, -12, 3, 40); pour.style.opacity = 0;
    cup.querySelector('.band').style.cssText = `bottom:${lo * 100}%;height:${size * 100}%`;
    const liq = cup.querySelector('.liq'), judge = () => f >= lo && f <= lo + size;
    return { hand: [4, 14], pose(show) { liq.style.height = `${show ? (lo + size * 0.6) * 100 : 0}%`; }, down() { on = true; }, up() { on = false; if (judge()) c.win(); }, timeout: () => judge() || tr('잔이 덜 찼다'),
      update(dt) { pour.style.opacity = on ? 1 : 0; c.put(pot, -14, -26, 40, 26, `rotate(${on ? 24 : 0}deg)`); if (!on) return; f += dt * (0.5 + c.lv * 0.07); liq.style.height = `${Math.min(1, f) * 100}%`; if (f > lo + size + 0.02) { cup.classList.add('over'); c.lose(tr('넘쳤다!')); } } };
  } },

  /* 죄송합니다: 글자를 순서대로 */
  sorry: { name: '사과하기', how: 'tap', cmd: () => tr('사과해!'), rule: () => tr('맨 위 글자를 순서대로 눌러요'), time: 6, make(c) {
    const text = EN ? (c.lv > 0 ? 'SO SORRY' : 'SORRY').replace(' ', '') : c.lv > 2 ? '대단히죄송합니다' : c.lv > 0 ? '정말죄송합니다' : '죄송합니다', fake = c.shuffle(EN ? ['B', 'A', 'N', 'E'] : ['송', '렵', '함', '니', '재', '숑']).filter(k => !text.includes(k)).slice(0, 1 + (c.lv > 1));      // 섞인 가짜 글자
    let first; const want = c.el('want', [...text].map(() => '<b></b>').join('')); c.put(want, 0, -c.hh + 18, 110, 14); let i = 0;
    const ps = c.shuffle(Array.from({ length: 12 }, (_, k) => [(k % 4 - 1.5) * 27, ((k / 4 | 0) - 1) * 18 + 12])).slice(0, text.length + fake.length);
    fake.forEach((ch, k) => c.put(c.el('tile', ch, ch), ps[text.length + k][0], ps[text.length + k][1], 18, 16, `rotate(${c.rand(-12, 12)}deg)`));
    [...text].forEach((ch, k) => { const e = c.el('tile', ch, ch); c.put(e, ps[k][0] + c.rand(-4, 4), ps[k][1] + c.rand(-1.5, 1.5), 18, 16, `rotate(${c.rand(-12, 12)}deg)`); if (!k) first = e; });
    want.children[0].classList.add('now'); want.dataset.ghost = text; [...text].forEach((ch, k) => { want.children[k].textContent = ch; });
    return { hand: [first._x, first._y], late: tr('사과가 늦었다'), tap(k, e) { if (e.classList.contains('used')) return; if (k === text[i]) { e.classList.add('used'); want.children[i].className = 'on'; c.sound.fx('pip', i + 1); if (++i === text.length) c.win(); else want.children[i].classList.add('now'); } else c.cut(0.15); } };
  } },

  /* 팝업 다 닫기 */
  popups: { name: '팝업 닫기', how: 'tap', cmd: () => tr('팝업 다 닫아!'), rule: () => tr('빨간 ✕를 눌러요. 확인을 누르면 더 떠요'), time: 5.4, make(c) {
    const T = ['지금 업데이트하시겠습니까?', '메신저 읽지 않음 247개', '보안 프로그램 13개 설치', '비밀번호가 만료됐습니다', '당신은 100만 번째 직원입니다!', '화상회의가 곧 시작됩니다', '저장 공간이 부족합니다'].map(tr);
    let left = 0, z = 1, top; const add = (x, y) => { left++; const e = c.el('popup', `<header><span>${c.pick(T)}</span><button data-k="x">✕</button></header><p>${tr('정말요?')}</p><button class="ok" data-k="ok">${tr('확인')}</button>`); e.style.zIndex = z++; c.put(e, x, y, 62, 34); top = e; };
    for (let i = 0; i < 5 + Math.min(2, c.lv); i++) add(c.rand(-c.hw + 33, c.hw - 33), c.rand(-c.hh + 24, c.hh - 18));
    let more = 2;
    return { hand: [top._x + 24, top._y - 11], late: tr('팝업에 파묻혔다'), tap(k, e) { const p = e.closest('.popup'); if (k === 'x') { p.remove(); c.sound.fx('pip', 8 - left); if (--left <= 0) c.win(); } else if (k === 'ok' && more-- > 0) { add(c.rand(-24, 24), c.rand(-14, 16)); c.shake(); c.sound.fx('bad'); } } };
  } },

  /* 건배: 윗사람 잔보다 낮게, 바닥엔 닿지 않게. '짠' 할 때마다 검사 */
  cheers: { name: '건배', how: 'move', cmd: c => { c.senior = c.who === '대표' || c.who === '팀장' ? c.who : c.pick(['대표', '팀장']); return trf('{n} 잔보다 낮게!', { n: names[c.senior] }); }, rule: () => tr('왼쪽 내 잔을 위아래로 움직여요. 바닥에 닿으면 쏟아요'), time: 5.8, make(c) {
    const H = 26, floor = c.hh - 14, beat = 1.7 / (1 + (c.speed - 1) * 0.75), clinks = 3; let by = -14, to = -14, my = 0, n = 0, t0 = 0, meet = 0, t = 0;
    const rim = c.el('rim'), boss = c.el('glass boss', `${ART.glass}<b>${names[c.senior]}</b>`), me = c.el('glass me', `${ART.glass}<b>${tr('나')}</b>`), table = c.el('table'), who = c.el('bossface', `<img src="${c.faces[c.senior].yes}" alt="">`), tip = c.el('tipline'), cnt = c.el('clinks', '<i></i>'.repeat(clinks));
    c.put(table, 0, c.hh - 4, c.hw * 2 + 4, 16); c.put(who, Math.min(c.hw - 16, 46), -c.hh + 22, 34, 34); c.put(cnt, 0, -c.hh + 10, 40, 8); c.p.y = 10;
    const bad = () => my + H / 2 > floor ? tr('쏟았다!') : my < by + 5 ? trf('{n} 잔보다 높다!', { n: names[c.senior] }) : '';
    const draw = () => { c.put(boss, 24 - meet * 11, by, 18, H, `rotate(${-10 * meet}deg)`); c.put(me, -24 + meet * 11, my, 18, H, `rotate(${10 * meet}deg)`); c.put(rim, 0, by + 5 - H / 2, c.hw * 2, 0.8); c.put(tip, -24, my - H / 2 - 6, 60, 8);
      const high = my < by + 5, low = my + H / 2 > floor; me.classList.toggle('risk', high || low); me.classList.toggle('fine', !high && !low); tip.textContent = high ? tr('▼ 더 낮게') : low ? tr('▲ 바닥!') : tr('좋아'); };
    my = 10; draw();
    return { hand: [-24, 4, -24, 16],
      update(dt) { my += (Math.max(-c.hh + H / 2, c.p.y) - my) * Math.min(1, dt * 18); by += (to + Math.sin((t += dt) * (3 + c.lv * 0.5)) * (2 + c.lv * 0.6) - by) * Math.min(1, dt * 7);      // 윗사람 손이 흔들림
        t0 += dt; const k = t0 / beat; meet = k > 0.82 ? Math.sin((k - 0.82) / 0.18 * Math.PI) : 0; draw();
        if (k >= 0.91 && !me._c) { me._c = true; const b = bad(); if (b) return c.lose(b); cnt.children[n++].className = 'on'; c.sound.fx('clink'); const s = c.el('pow clink', tr('짠')); c.put(s, 0, by, 0, 0); setTimeout(() => s.remove(), 300); if (n >= clinks) return c.win(); }
        if (k >= 1) { t0 -= beat; me._c = false; const low = floor - H / 2 - 16.5 + c.lv * 0.4; to = n === clinks - 1 ? low : Math.min(low, by + c.rand(9, 14)); } },
      timeout: () => n >= clinks };
  } },

  /* 대표님 농담에 웃기: 끝나자마자, 먼저 웃으면 안 됨 */
  laugh: { name: '대표님 농담', how: 'timing', cmd: () => tr('농담 끝나면 웃어!'), rule: () => tr('버튼이 ‘하하하!’로 바뀌는 순간 눌러요'), time: 6, fixed: true, make(c) {
    const J = (EN ? [['Why did the', 'spreadsheet', 'go to therapy?', 'Too many issues!'], ['My wife says', 'I never listen.', 'Or something', 'like that!'], ['What do you call', 'a CEO', 'on vacation?', 'Still your boss!']]
      : [['내가 말이야…', '왕년에…', '말이…', '많았네!'], ['자네, 그거 아나…', '커피가…', '식으면…', '냉커피일세!'], ['요즘 젊은이들은…', '회식을…', '싫어한다며…', '회식하세!'], ['내가 웃긴 얘기…', '하나 할까…', '잘 듣게…', '연봉 동결!']]);
    const j = c.pick(J), face = c.el('bigface', `<img src="${c.faces.대표.no}" alt="">`), bub = c.el('bubble', ''), btn = c.el('haha wait', tr('참아…'), 'ha');
    const side = c.hh < 55; c.put(face, side ? -30 : 0, side ? 4 : -22, 56, 56); c.put(bub, side ? 28 : 0, side ? -14 : 22, 58, 24); c.put(btn, side ? 28 : 0, side ? 20 : 50, 50, 20);
    const lines = c.lv > 1 && Math.random() < 0.6 ? [j[0], j[1], '……', j[2], j[3]] : c.shuffle([0, 1])[0] ? j : [j[0], j[2], j[3]], at = []; let t0 = 0.1; for (let i = 0; i < lines.length; i++) { at.push(t0); t0 += c.rand(0.55, 1.15) / (1 + (c.speed - 1) * 0.5); }
    const punch = at.at(-1), win = 0.66 - c.lv * 0.05; let i = -1; c.p.x = btn._x; c.p.y = btn._y;      // 키보드는 버튼 위에서 시작
    return { hand: [btn._x, btn._y], pose(on) { btn.textContent = tr(on ? '하하하!' : '참아…'); btn.className = `haha ${on ? 'go' : 'wait'}`; }, update(dt, t) { while (i + 1 < at.length && t >= at[i + 1]) { i++; bub.textContent = lines[i]; bub.className = `bubble pop${i === lines.length - 1 ? ' punch' : ''}`; if (i === lines.length - 1) { face.firstChild.src = c.faces.대표.yes; btn.textContent = tr('하하하!'); btn.className = 'haha go'; c.sound.fx('pip', 7); } else c.sound.fx('tok'); } if (t > punch + win) c.lose(tr('너무 늦게 웃었다')); },
      tap() { if (i < lines.length - 1) c.lose(tr('농담이 안 끝났다!')); else { btn.classList.add('ok'); c.win(); } } };
  } },

  /* 초3 수학 숙제 */
  math: { name: '초3 숙제', how: 'tap', cmd: c => tr(c.v === 'sum' ? '암산해!' : '초3 숙제 풀어!'), rule: () => tr('맞는 답을 눌러요'), time: 6.4, make(c) {
    let left = 2; const q = c.el('blackboard'), row = [0, 1, 2].map(i => { const e = c.el('ans', '', i); c.put(e, (i - 1) * 37, 24, 33, 22); return e; }); c.put(q, 0, -8, 104, 32); let good = 0;
    const next = () => { const hard = c.lv > 0; const a = 2 + (Math.random() * (hard ? 14 : 8) | 0), b = 3 + (Math.random() * 7 | 0), plus = c.v === 'sum' || Math.random() < 0.35, x = plus ? a * 7 + 8 : a, r = plus ? x + b * 6 : a * b; q.textContent = plus ? `${x} + ${b * 6} = ?` : `${a} × ${b} = ?`;
      const opts = c.shuffle([r, r + c.pick([-1, 1, 10]), r + c.pick([2, -2, -10])]); good = opts.indexOf(r); row.forEach((e, i) => { e.textContent = opts[i]; e.classList.remove('right'); }); };
    next(); return { hand: [-37, 24, 37, 24], tap(k, e) { if (+k === good) { c.sound.fx('pip', 5); if (--left <= 0) { e.classList.add('right'); c.win(); } else next(); } else { e.classList.add('wrong'); row[good].classList.add('right'); c.lose(tr('초3도 아는 건데…')); } } };
  } },

  /* 점심 룰렛: 국밥에서 멈추기 */
  roulette: { name: '점심 룰렛', how: 'timing', cmd: () => tr('국밥에서 멈춰!'), rule: () => tr('국밥 칸이 화살표 밑에 왔을 때 눌러요'), time: 5, make(c) {
    const M = EN ? ['SOUP', 'salad', 'diet', 'skip it', 'leftovers', 'crackers'] : ['국밥', '샐러드', '도시락', '굶기', '편의점', '구내식당'], n = M.length, R = 34;
    const seg = M.map((m, i) => { const a = i / n * 360, r = Math.PI / 180, p = d => [50 + 48 * Math.sin((a + d) * r), 50 - 48 * Math.cos((a + d) * r)].map(v => v.toFixed(2)).join(' '); return `<path d="M50 50L${p(-30)}A48 48 0 0 1 ${p(30)}Z" fill="${i ? (i % 2 ? '#f4f1eb' : '#DAD6CF') : '#E3B25A'}" stroke="#1d1d1f" stroke-width="1"/><text x="50" y="17" transform="rotate(${a} 50 50)" text-anchor="middle" font-size="${EN ? 7 : 8.5}">${m}</text>`; }).join('');
    const wheel = c.el('wheel', `<svg viewBox="0 0 100 100">${seg}<circle cx="50" cy="50" r="6" fill="#1d1d1f"/></svg>`), pin = c.el('pin'); c.put(wheel, 0, 7, R * 2, R * 2); c.put(pin, 0, 7 - R - 1, 7, 8);
    let a = c.rand(60, 300), v = 280 + c.lv * 34, stop = false; wheel.firstChild.style.transform = `rotate(${a}deg)`;
    const off = () => ((a + 180) % 360 + 360) % 360 - 180;
    return { hand: [0, 7], late: tr('점심시간이 끝났다'), pose(on) { a = on ? 0 : c.rand(60, 300); this.update(0); }, update(dt) { if (stop) return; const p = a; a += v * dt; pin.classList.toggle('in', c.lv < 1 && Math.abs(off()) <= 30); if (Math.floor(p / 60) !== Math.floor(a / 60)) c.sound.fx('tok'); wheel.firstChild.style.transform = `rotate(${a}deg)`; }, down() { if (stop) return; stop = true; Math.abs(off()) <= 30 ? c.win() : c.lose(trf('점심은 {m}', { m: M[Math.round(((-a % 360) + 360) % 360 / 60) % n] })); } };
  } },

  /* 이삿짐 쌓기 */
  boxes: { name: '짐 쌓기', how: 'timing', cmd: () => tr('안 무너지게 쌓아!'), rule: () => tr('짐이 트럭 위에 왔을 때 눌러서 떨어뜨려요'), time: 6.4, make(c) {
    const L = (c.v === 'files' ? ['2019년 자료', '2020년 자료', '2021년 자료', '2022년 자료'] : ['냉장고', '소파', '책장', '피아노']).map(tr), h = 15, base = c.hh - 12, truck = c.el('truck'); c.put(truck, 0, base + 6, 56, 9); let n = 0, w = 34 - c.lv * 2, x = -36, dir = 1, y = -c.hh + 20, fall = false, top = { x: 0, w: 56 }; const need = 3, v = 68 + c.lv * 12, safe = 0.38; let b;
    const mk = () => { b = c.el(`crate c${n % 3}`, L[n % L.length]); x = Math.random() < 0.5 ? -40 : 40; dir = -Math.sign(x); y = -c.hh + 20; fall = false; c.put(b, x, y, w, h); }; const line = c.el('drop'); mk();
    return { hand: [0, 0], late: tr('트럭이 그냥 출발했다'), pose(on) { x = on ? 0 : -40; dir = 1; this.update(0); }, down() { if (!fall) { fall = true; c.sound.fx('tok'); } }, update(dt) { if (!fall) { x += dir * v * dt; if (Math.abs(x) > 42) { x = Math.sign(x) * 42; dir = -dir; } } else { y += 190 * dt; const land = base - 6 - n * h; if (y >= land) { y = land; const off = Math.abs(x - top.x); if (off > (n ? w * safe : 22)) { c.put(b, x + Math.sign(x - top.x) * 10, y + 8, w, h, `rotate(${Math.sign(x - top.x) * 50}deg)`); c.lose(tr('와르르…')); return; } c.sound.fx('thud'); c.shake(); top = { x, w }; n++; c.put(b, x, y, w, h); if (n >= need) return c.win(); return mk(); } } c.put(b, x, y, w, h); const to = base - 6 - n * h, from = y + h / 2; line.classList.toggle('in', c.lv < 1 && Math.abs(x - top.x) <= (n ? w * safe : 22)); c.put(line, x, (from + to + h / 2) / 2, w, Math.max(1, to + h / 2 - from)); } };
  } },

  /* 회의 중 졸지 않기: 눈꺼풀이 내려온다 */
  droop: { name: '졸음 참기', how: 'mash', cmd: () => tr('졸지 마!'), rule: () => tr('마구 눌러서 눈을 계속 떠요'), time: 5, fixed: true, make(c) {
    const [title, body] = c.v === 'kid' ? ['7단을 외워 봅시다', '칠일은 칠, 칠이 십사, 칠삼 이십일, 칠사 이십팔, 칠오 삼십오…'] : ['제4장 시너지의 시너지', '본 장에서는 시너지를 낼 시너지에 대해 약 두 시간 동안 살펴본다.'];
    const s = c.el('slide long', `<b>${tr(title)}</b><p>${tr(body)}</p><i></i><i></i><i></i>`); c.put(s, 0, 4, c.hw * 2 - 8, c.hh * 2 - 16);
    const up = c.el('lid up'), dn = c.el('lid dn'); let o = 0.85; const rate = 0.57 + c.lv * 0.027;
    const draw = () => { const k = (1 - o) * 52; up.style.height = dn.style.height = `${k}%`; s.style.filter = `blur(${((1 - o) * 5).toFixed(1)}px)`; }; draw();
    return { hand: [0, 4], down() { o = Math.min(1, o + 0.13); c.sound.fx('tok'); }, update(dt) { o -= rate * dt * (0.7 + 0.6 * Math.abs(Math.sin(performance.now() / 700))); draw(); if (o <= 0.02) c.lose(tr('잠들었다. Zzz…')); }, timeout: () => true };
  } },

  /* 시선 피하기 (거절한 뒤): 여기저기서 눈이 뜨인다. 내 시선(커서)이 눈에 닿으면 끝 */
  eyes: { name: '시선 피하기', how: 'move', cmd: () => tr('눈 마주치지 마!'), rule: () => tr('노란 점이 내 시선이에요. 뜬 눈을 피해 움직여요'), time: 4.8, fixed: true, bare: true, make(c) {
    const list = []; let at = 0; const every = 0.48 - c.lv * 0.04, R = 13; c.p.x = 0; c.p.y = 10;
    const spawn = () => { const near = Math.random() < 0.6, a = c.rand(0, 6.3); const x = Math.max(-c.hw + R, Math.min(c.hw - R, near ? c.p.x + Math.cos(a) * 9 : c.rand(-c.hw, c.hw))), y = Math.max(-c.hh + R + 6, Math.min(c.hh - R, near ? c.p.y + Math.sin(a) * 9 : c.rand(-c.hh, c.hh)));
      const e = c.el('eye', ART.eye); c.put(e, x, y, R * 2.3, R * 1.5); list.push({ e, x, y, t: 0, wake: 0.72 / (1 + (c.speed - 1) * 0.6), live: c.rand(0.9, 1.5) }); };
    let sample; return { pose(on) { if (!on) return sample?.forEach(e => e.remove()); sample = [c.el('eye open', ART.eye), c.el('beware', tr('닿으면 끝!'))]; c.put(sample[0], 34, 0, R * 2.3, R * 1.5); c.put(sample[1], 34, 14); }, update(dt) { if ((at -= dt) <= 0) { at = every; spawn(); }
      for (const k of [...list]) { k.t += dt; const open = k.t >= k.wake; if (open && !k.on) { k.on = true; k.e.classList.add('open'); c.sound.fx('tok'); }
        const dx = c.p.x - k.x, dy = c.p.y - k.y, d = Math.hypot(dx / 1.25, dy); if (open) { const g = k.e.querySelector('.iris'); g.style.transform = `translate(${(dx / (d + 6) * 9).toFixed(1)}px, ${(dy / (d + 6) * 5).toFixed(1)}px)`; }
        if (open && d < R * 0.62 + 1) { k.e.classList.add('caught'); return c.lose(tr('눈이 마주쳤다…')); }
        if (k.t > k.wake + k.live) { k.e.classList.remove('open'); if (k.t > k.wake + k.live + 0.15) { k.e.remove(); list.splice(list.indexOf(k), 1); } } } }, timeout: () => true };
  } },

  /* 월급 루팡: 꾹 누르면 쉬고, 볼 때는 떼기 */
  slack: { name: '월급 루팡', how: 'hold', cmd: () => tr('꾹 눌러 딴짓!'), rule: () => tr('누르는 동안 쉬어요. 누가 쳐다보면 바로 손을 떼요'), time: 9.5, fixed: true, make(c) {
    const web = c.el('web', `<header>5bunman.kr/dont-push</header><button></button><b>0</b>`), xls = c.el('xls', '<i></i>'.repeat(60)), bar = c.el('rest', `<span>${tr('휴식')}</span><u><i></i></u>`), who = c.pick(['대표', '팀장', '팀장']);
    c.peek.innerHTML = `<img src="${c.faces[who].angry}" alt="">`; c.put(bar, 0, c.hh - 7, c.hw * 2 - 16, 8);
    let on = false, st = 'away', t = c.rand(1.3, 2), n = 0, grace = 0; const max = 7, show = v => { web.style.visibility = v ? 'visible' : 'hidden'; }; show(false);
    return { hand: [0, 0], down() { on = true; }, up() { on = false; }, update(dt) { show(on);
      if ((t -= dt) <= 0) { if (st === 'away') { st = Math.random() < 0.3 ? 'fake' : 'hint'; t = 0.45 / (1 + (c.speed - 1) * 0.5); c.peek.className = 'peek hint'; c.sound.fx('step'); } else if (st === 'hint') { st = 'look'; t = c.rand(0.9, 1.4); grace = 0.12; c.peek.className = 'peek look'; c.say(tr('쳐다본다! 손 떼!')); c.sound.fx('stare'); } else { st = 'away'; t = c.rand(0.7, 1.9); c.say(tr('꾹 눌러 딴짓!')); c.peek.className = 'peek'; } }
      if (st === 'look' && on && (grace -= dt) < 0) { c.peek.className = 'peek look caught'; return c.lose(tr('들켰다!!')); }
      if (on) { c.value += dt; c.onSlack?.(dt); n += dt * 9; web.querySelector('b').textContent = n | 0; web.classList.toggle('press', (n | 0) % 2 === 0); bar.querySelector('u i').style.transform = `scaleX(${Math.min(1, c.value / max)})`; } }, timeout: () => c.value > 1.5 || tr('쉬지도 못했다') };
  } },
};
function stageBack(n) { n.style.zIndex = -1; }
