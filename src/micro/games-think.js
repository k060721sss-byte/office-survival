// 미니 업무 목록 (3/4): 보고 고르는 일. 쓰는 법은 games.js 맨 위 설명과 같다.
//   aim() = 지금 어디를 눌러야 하나 [x, y] (자동 시험 tools/play-micro.mjs 가 씀). 아직 누를 때가 아니면 null
import { tr, trf, LANG } from '../lang.js';
import { DATA } from '../data.js';

const EN = LANG === 'en';
const names = Object.fromEntries(Object.entries(DATA.people).map(([k, p]) => [k, p.name]));
const WHO = ['대표', '팀장', '대리', '인턴'];
const face = (c, who, mood = 'no') => `<img src="${c.faces[who][mood]}" alt="">`;
const at = e => [e._x, e._y];

/* 메일 분류: 스팸 / 업무 */
const SPAM = EN ? ['You won a free phone', 'Loan up to $500,000', 'Hair back in 3 days', "A prince's inheritance", 'Earn $10k from bed', 'Hot stock tip inside']
  : ['공짜 폰 당첨!!', '대출 한도 5억', '탈모 3일 완치', '왕자님의 유산 상속', '누워서 월 천만 원', '급등주 알려 드림'];
const REAL = EN ? ['Re: the quote', "Tomorrow's meeting", 'Tax invoice', 'Travel expenses', 'Contract review', 'Your payslip']
  : ['견적서 회신 건', '내일 회의 일정', '세금계산서 요청', '출장비 정산', '계약서 검토', '급여 명세서'];
/* 결재 순서: 낮은 직급부터 */
const RANKS = EN ? ['Intern', 'Staff', 'Senior', 'Manager', 'Director', 'VP', 'CEO'] : ['인턴', '사원', '대리', '과장', '차장', '부장', '대표'];
/* 법카로 살 것: [이름, 값(천 원)] */
const MENU = EN ? [['Coffee', 4], ['Gimbap', 3], ['Ramyeon', 5], ['Bibimbap', 9], ['Pork cutlet', 11], ['Dumplings', 6], ['Cake', 7], ['Pizza', 19]]
  : [['커피', 4], ['김밥', 3], ['라면', 5], ['비빔밥', 9], ['돈가스', 11], ['만두', 6], ['케이크', 7], ['피자', 19]];
const CARDS = (EN ? ['Hanbit Co.', 'Jackpot Inc.', 'Cosmos Corp', 'Gimbap Land', 'Maybe LLC'] : ['한빛 물산', '대박 상사', '우주 건설', '김밥 나라', '다나 상사']);
const POSTS = EN ? {
  대표: ['My morning golf', 'Up at 4 AM. You?', 'Passion beats pay', 'Me, on a mountain', 'My 37th quote'], 팀장: ['Overtime again', 'Coffee number six'], 대리: ['New haircut', 'Ugh. Mondays'], 인턴: ['First paycheck!', 'Lost my badge'],
} : {
  대표: ['새벽 골프 한 컷', '새벽 4시 기상', '열정은 연봉을 이긴다', '산에 오른 나', '나의 명언 37번'], 팀장: ['오늘도 야근 중', '커피 여섯 잔째'], 대리: ['머리 잘랐어요', '월요일 싫다'], 인턴: ['첫 월급 탔어요!', '사원증 잃어버림'],
};

export const THINK = {
  /* 메일 분류: 카드를 옆으로 넘기기 */
  sort: { name: '메일 분류', how: 'drag', cmd: () => tr('스팸은 왼쪽! 일은 오른쪽!'), rule: () => tr('메일을 옆으로 밀거나, 왼쪽·오른쪽 칸을 눌러요'), time: 9, make(c) {
    const need = [4, 5, 5, 6, 6][c.lv], half = Math.ceil(need / 2);
    const list = c.shuffle([...c.shuffle(SPAM).slice(0, half).map(t => [t, -1]), ...c.shuffle(REAL).slice(0, need - half).map(t => [t, 1])]).slice(0, need);
    const bin = (cls, text, s) => { const e = c.el(`bin ${cls}`, text, s); c.put(e, s * (c.hw - 15), 6, 26, Math.min(64, c.hh * 2 - 20)); return e; };
    const L = bin('spam', tr('스팸'), -1), R = bin('work', tr('업무'), 1), cnt = c.el('count', ''); c.put(cnt, 0, -c.hh + 8, 40, 9);
    let i = 0, card, x = 0, drag = null, gone = 0;
    const next = () => { card = c.el('letter', `<i>✉</i><b>${list[i][0]}</b>`); x = 0; c.put(card, 0, 6, 56, 36); cnt.textContent = `${i}/${need}`; };
    const send = s => {
      const ok = list[i][1] === s, bin = s < 0 ? L : R; drag = null; card.remove(); bin.classList.remove('good', 'wrong'); void bin.offsetWidth;
      if (!ok) { bin.classList.add('wrong'); return next(), c.cut(0.2); }
      bin.classList.add('good'); c.sound.fx('swish'); i++; gone = 0.08; if (i >= need) { cnt.textContent = `${need}/${need}`; c.win(); } else next();
    };
    next();
    return { hand: [0, 8, 34, 8], late: tr('메일함이 넘쳤다'), aim: () => (gone > 0 ? null : [list[i][1] * (c.hw - 15), 6]),
      tap(k) { if (Math.abs(c.p.x) > 30) send(+k); },
      down(px) { if (Math.abs(px - x) < 30) drag = px - x; }, up() { drag = null; x = 0; if (i < need) c.put(card, 0, 6); },
      move(px) { if (drag === null || i >= need) return; x = px - drag; c.put(card, x, 6, 0, 0, `rotate(${(x * 0.3).toFixed(1)}deg)`); if (Math.abs(x) > 21) send(Math.sign(x)); },
      update(dt) { gone -= dt; } };
  } },

  /* 부른 순서 기억하기 */
  simon: { name: '순서 기억하기', how: 'tap', cmd: () => tr('순서 외워!'), rule: () => tr('반짝인 얼굴을 순서대로 똑같이 눌러요'), time: 8.6, fixed: true, make(c) {
    const n = [3, 4, 4, 5, 6][c.lv], gap = 0.56 - c.lv * 0.045, w = Math.min(54, c.hw - 4), h = Math.min(38, c.hh - 8); let prev = -1;
    const seq = Array.from({ length: n }, () => { let k; do k = Math.random() * 4 | 0; while (k === prev); return prev = k; });
    const pads = WHO.map((who, i) => { const e = c.el(`pad p${i}`, face(c, who), i); c.put(e, (i % 2 ? 1 : -1) * (w / 2 + 1), ((i >> 1) ? 1 : -1) * (h / 2 + 1) + 5, w, h); return e; });
    const cnt = c.el('count', tr('잘 봐요')); c.put(cnt, 0, -c.hh + 6, 70, 9); let t = -0.25, shown = -1, i = 0;
    const flash = (k, note) => { pads[k].classList.remove('lit'); void pads[k].offsetWidth; pads[k].classList.add('lit'); c.sound.fx('pip', note); };
    const mine = () => t > n * gap + 0.1;
    return { late: tr('누구부터였더라…'), aim: () => (mine() ? at(pads[seq[i]]) : null),
      update(dt) { t += dt; const k = Math.floor(t / gap); if (k > shown && k < n) { shown = k; flash(seq[k], seq[k] * 2 + 1); } if (mine() && !cnt._c) { cnt._c = 1; cnt.textContent = `0/${n}`; } },
      tap(k) { if (!mine()) return; if (+k !== seq[i]) { pads[k].classList.add('wrong'); pads[seq[i]].classList.add('answer'); return c.lose(tr('순서가 틀렸다')); }
        flash(k, k * 2 + 1); cnt.textContent = `${++i}/${n}`; if (i >= n) c.win(); } };
  } },

  /* 내선 번호 누르기 */
  phone: { name: '내선 전화', how: 'tap', cmd: () => tr('번호 눌러!'), rule: c => tr(c.lv > 1 ? '번호가 금방 사라져요. 외워서 눌러요' : '위에 뜬 번호를 그대로 눌러요'), time: 6.2, make(c) {
    const n = [4, 5, 5, 6, 7][c.lv], num = Array.from({ length: n }, () => Math.random() * 10 | 0), h = Math.min(16, (c.hh * 2 - 22) / 4), w = Math.min(30, c.hw * 2 / 3 - 4);
    const lcd = c.el('lcd', num.map(d => `<b>${d}</b>`).join('')), hide = 1.7 - c.lv * 0.1; c.put(lcd, 0, -c.hh + 10, w * 3 + 4, 14); let i = 0;
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, null].map((d, k) => { if (d === null) return null; const e = c.el('key', d, d); c.put(e, (k % 3 - 1) * (w + 1.5), -c.hh + 19 + h * ((k / 3 | 0) + 0.5) + 1, w, h - 2); return e; }).filter(Boolean);
    const key = d => keys.find(e => e.dataset.k === String(d));
    return { hand: at(key(num[0])), late: tr('전화가 끊겼다'), aim: () => at(key(num[i])),
      update(dt, t) { if (c.lv > 1 && t > hide) lcd.classList.add('hide'); },
      tap(k, e) { if (+k === num[i]) { lcd.children[i].className = 'on'; c.sound.fx('pip', +k + 1); if (++i >= n) c.win(); } else { e.classList.add('wrong'); setTimeout(() => e.classList.remove('wrong'), 200); lcd.classList.remove('hide'); c.cut(0.18); } } };
  } },

  /* 규칙에 맞는 비밀번호 고르기 */
  pwd: { name: '비밀번호 바꾸기', how: 'tap', cmd: () => tr('되는 비밀번호는?'), rule: c => tr(c.lv > 1 ? '영문·숫자·특수문자 모두, 8자 이상, 123 금지' : '영문·숫자·특수문자가 모두 있고 8자 이상'), time: 7, make(c) {
    const W = c.shuffle(['kimchi', 'office', 'gimbap', 'payday', 'monday', 'coffee', 'salary']), d = k => Array.from({ length: k }, () => 4 + (Math.random() * 6 | 0)).join(''), s = () => c.pick(['!', '#', '%', '&', '*']);
    const good = c.pick([w => w + d(2) + s(), w => s() + w + d(2), w => w + s() + d(2)])(W[0]);
    const bad = [w => w + d(3), w => w.slice(0, 3) + d(2) + s(), w => w + s() + s() + s(), () => d(7) + s() + s()], extra = c.lv > 1 ? [w => `${w}123${s()}`] : [];
    const list = c.shuffle([good, ...[...extra, ...c.shuffle(bad)].slice(0, c.lv > 0 ? 4 : 3).map((f, i) => f(W[i + 1]))]), k0 = list.indexOf(good);
    const h = Math.min(17, (c.hh * 2 - 22) / list.length), head = c.el('policy', tr(c.lv > 1 ? '영문+숫자+특수문자 · 8자↑ · 123 금지' : '영문+숫자+특수문자 · 8자↑')); c.put(head, 0, -c.hh + 9, Math.min(116, c.hw * 2 - 4), 12);
    const rows = list.map((t, i) => { const e = c.el('answer code', '', i); e.textContent = t; c.put(e, 0, -c.hh + 17 + h * (i + 0.5) + 1, 90, h - 2.5); return e; });
    return { hand: [30, rows[0]._y, 30, rows.at(-1)._y], late: tr('계정이 잠겼다'), aim: () => at(rows[k0]),
      tap(k, e) { if (+k === k0) { e.classList.add('right'); c.win(); } else { e.classList.add('wrong'); c.lose(tr('사용할 수 없는 비밀번호')); } }, end(win) { if (!win) rows[k0].classList.add('right'); } };
  } },

  /* 상석 찾기: 문에서 가장 먼 자리 */
  seat: { name: '상석 찾기', how: 'tap', cmd: () => tr('대표님 자리는?'), rule: () => tr('문에서 가장 먼 자리가 상석이에요'), time: 6.4, make(c) {
    const rounds = [2, 3, 3, 4, 4][c.lv], X = Math.min(46, c.hw - 21), Y = Math.min(27, c.hh - 13); let left = rounds, best = 0, last = -1;
    c.put(c.el('desk2', ''), 0, 0, X * 2 - 20, Y * 2 - 18);
    const spots = [[-X + 2, 0], [X - 2, 0], [-X / 2.4, -Y + 2], [X / 2.4, -Y + 2], [-X / 2.4, Y - 2], [X / 2.4, Y - 2]], seats = spots.map(([x, y], i) => { const e = c.el('chair', '', i); c.put(e, x, y, 17, 15); return e; });
    const door = c.el('door2', tr('문')), D = c.hw - 6, DOORS = [[-D, -c.hh + 11], [D, -c.hh + 11], [-D, c.hh - 11], [D, c.hh - 11], [-D, 0], [D, 0]];
    const set = () => { let k; do k = Math.random() * DOORS.length | 0; while (k === last); last = k; const [dx, dy] = DOORS[k]; c.put(door, dx, dy, 10, 18);
      const far = spots.map(([x, y]) => Math.hypot(x - dx, y - dy)); best = far.indexOf(Math.max(...far)); };
    set();
    return { hand: [-X + 2, 0, X - 2, 0], late: tr('대표님이 서 계신다'), aim: () => at(seats[best]),
      tap(k, e) { if (+k !== best) { e.classList.add('wrong'); seats[best].innerHTML = face(c, '대표', 'yes'); return c.lose(tr('대표님을 문 앞에 앉혔다')); }
        c.sound.fx('pip', rounds - left + 3); e.innerHTML = face(c, '대표', 'yes'); if (--left <= 0) return c.win(); setTimeout(() => { e.innerHTML = ''; }, 160); set(); } };
  } },

  /* 화난 사람 세기 */
  count: { name: '눈치 세기', how: 'tap', cmd: () => tr('화난 사람 몇 명?'), rule: () => tr('화난 얼굴을 세서 맞는 숫자를 눌러요'), time: 6, make(c) {
    const n = [6, 8, 10, 12, 14][c.lv], bad = 2 + (Math.random() * Math.min(n - 3, 3 + c.lv) | 0), cols = n > 8 ? 5 : 4, rows = Math.ceil(n / cols), H = c.hh * 2 - 26, w = (c.hw * 2 - 6) / cols, size = Math.min(w, H / rows) - 1;
    c.shuffle(Array.from({ length: n }, (_, i) => i < bad)).forEach((mad, i) => { const e = c.el('mug2', face(c, c.pick(WHO), mad ? 'angry' : 'yes')); const inRow = Math.min(cols, n - (i / cols | 0) * cols);
      c.put(e, (i % cols - (inRow - 1) / 2) * w + c.rand(-1, 1), -c.hh + 3 + (H / rows) * ((i / cols | 0) + 0.5), size, size, `rotate(${c.rand(-12, 12).toFixed(0)}deg)`); });
    const from = Math.max(0, bad - (Math.random() * 3 | 0)), row = [0, 1, 2].map(i => { const e = c.el('ans', from + i, from + i); c.put(e, (i - 1) * 37, c.hh - 12, 33, 19); return e; }), good = row.find(e => +e.dataset.k === bad);
    return { hand: [-37, c.hh - 10, 37, c.hh - 10], late: tr('눈치 없는 사람이 됐다'), aim: () => at(good),
      tap(k, e) { if (+k === bad) { e.classList.add('right'); c.win(); } else { e.classList.add('wrong'); c.lose(trf('화난 사람은 {n}명이었다', { n: bad })); } }, end(win) { if (!win) good.classList.add('right'); } };
  } },

  /* 명함 짝 맞추기 */
  pairs: { name: '명함 짝 맞추기', how: 'tap', cmd: () => tr('같은 명함끼리!'), rule: () => tr('잠깐 보여 준 명함을 외웠다가 짝을 찾아 눌러요'), time: 9.5, fixed: true, make(c) {
    const n = c.lv > 2 ? 5 : c.lv > 0 ? 4 : 3, open = 1.9 - c.lv * 0.12, cols = n === 3 ? 3 : n === 4 ? 4 : 5, w = (c.hw * 2 - 6) / cols, h = Math.min(36, (c.hh * 2 - 8) / 2);
    const deck = c.shuffle(c.shuffle(CARDS).slice(0, n).flatMap((t, i) => [[t, i], [t, i]])), cards = deck.map(([t, i], k) => { const e = c.el(`namecard k${i} open`, `<b>${t}</b>`, k); c.put(e, (k % cols - (cols - 1) / 2) * w, ((k / cols | 0) - 0.5) * h, w - 2.5, h - 3); return { e, i, up: true, done: false }; });
    let hid = false, pick = null, left = n, wait = 0; const flip = (o, up) => { o.up = up; o.e.classList.toggle('open', up); };
    return { late: tr('누가 누군지 모르겠다'), aim: () => { if (!hid || wait > 0) return null; const o = pick ? cards.find(k => k !== pick && k.i === pick.i) : cards.find(k => !k.done); return at(o.e); },
      update(dt, t) { if (!hid && t > open) { hid = true; cards.forEach(o => flip(o, false)); c.sound.fx('swish'); } if (wait > 0 && (wait -= dt) <= 0) cards.forEach(o => { if (!o.done && o !== pick) flip(o, false); }); },
      tap(k) { const o = cards[+k]; if (!hid || o.done || o === pick || wait > 0) return; flip(o, true); c.sound.fx('tok'); if (!pick) { pick = o; return; }
        if (pick.i === o.i) { pick.done = o.done = true; pick.e.classList.add('got'); o.e.classList.add('got'); pick = null; c.sound.fx('pip', n - left + 3); if (--left <= 0) c.win(); } else { pick = null; wait = 0.45; c.cut(0.07); } } };
  } },

  /* 단톡·사내 게시판: 대표님 글에만 하트 */
  like: { name: '대표님 글에 하트', how: 'tap', cmd: () => tr('대표님 글에만 하트!'), rule: () => tr('올라가는 글 중에서 대표님 것만 눌러요'), time: 7.6, fixed: true, make(c) {
    const v = 26 + c.lv * 6.5, gap = 23, need = [3, 3, 4, 4, 5][c.lv], who = c.shuffle(['대표', '대표', ...c.shuffle(['팀장', '대리', '인턴'])]).concat(c.shuffle(['대표', '대표', ...c.shuffle(['팀장', '대리', '인턴']).slice(0, 2 - (c.lv > 1))]), c.shuffle(['대표', '팀장', '대리']));
    const seen = {}, posts = who.map((w, i) => { const l = POSTS[w], k = seen[w] = (seen[w] ?? -1) + 1, e = c.el('post', `${face(c, w, w === '대표' ? 'no' : 'yes')}<span><small>${names[w]}</small><b>${l[k % l.length]}</b></span><i>♡</i>`, i); return { e, w, y: 6 + i * gap, done: false }; });
    const cnt = c.el('count', `0/${need}`); c.put(cnt, c.hw - 14, -c.hh + 8, 24, 10); let n = 0;
    const draw = () => posts.forEach(o => c.put(o.e, 0, o.y, Math.min(100, c.hw * 2 - 14), 20)); draw();
    return { hand: [30, posts.find(o => o.w === '대표').y], late: tr('대표님이 서운해하신다'), aim: () => { const o = posts.find(k => k.w === '대표' && !k.done && Math.abs(k.y) < c.hh - 4); return o ? [0, o.y] : null; },
      update(dt) { for (const o of posts) o.y -= v * dt; draw(); },
      tap(k, e) { const o = posts[+k]; if (o.done) return; if (o.w !== '대표') { e.classList.add('wrong'); return c.lose(trf('{n} 글에 하트를 눌렀다', { n: names[o.w] })); } o.done = true; e.classList.add('liked'); e.querySelector('i').textContent = '♥'; cnt.textContent = `${++n}/${need}`; c.sound.fx('pip', n + 3); if (n >= need) c.win(); } };
  } },

  /* 회의 날짜 잡기: 모두 비는 요일 */
  meet: { name: '회의 날짜 잡기', how: 'tap', cmd: () => tr('다 되는 요일은?'), rule: () => tr('빨간 칸이 하나도 없는 요일을 눌러요'), time: 6.2, make(c) {
    const rows = [4, 5, 5, 6, 6][c.lv], cols = 5, good = Math.random() * cols | 0, X0 = -c.hw + 25, w = (c.hw * 2 - 28) / cols, h = Math.min(13, (c.hh * 2 - 20) / rows), top = -rows * h / 2 + 2;
    const people = [...WHO.map(k => names[k]), tr('정 주임'), tr('한 과장')].slice(0, rows), D = (EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] : ['월', '화', '수', '목', '금']);
    const busy = Array.from({ length: cols }, (_, x) => { const n = x === good ? 0 : c.lv > 2 ? 1 : 1 + (Math.random() * 2 | 0), s = c.shuffle(Array.from({ length: rows }, (_, i) => i)).slice(0, n); return s; });
    people.forEach((p, y) => c.put(c.el('pname', p), -c.hw + 12, top + h * (y + 0.5) + 3, 24, h - 1));
    const heads = D.map((d, x) => { const e = c.el('dayhead', d, x); c.put(e, X0 + w * (x + 0.5), top - 4, w - 1.5, 11); return e; });
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) { const e = c.el(`slot2 ${busy[x].includes(y) ? 'busy' : ''}`, busy[x].includes(y) ? tr(c.pick(['연차', '외근', '회의', '병원'])) : '', x); c.put(e, X0 + w * (x + 0.5), top + h * (y + 0.5) + 3, w - 1.5, h - 1.5); }
    return { hand: [X0 + w / 2, top - 2, X0 + w * 4.5, top - 2], late: tr('회의가 다음 달로 밀렸다'), aim: () => at(heads[good]),
      tap(k) { const ok = +k === good; stageCol(c, k, ok ? 'right' : 'wrong'); ok ? c.win() : c.lose(tr('그날 안 되는 사람이 있다')); }, end(win) { if (!win) stageCol(c, good, 'right'); } };
  } },

  /* 법카 한도 맞추기: 고른 것의 합이 딱 맞게 */
  budget: { name: '법카 한도 맞추기', how: 'tap', cmd: () => tr('한도에 딱 맞춰!'), rule: () => tr('고른 것의 합이 한도와 똑같아지게 눌러요'), time: 9, make(c) {
    const n = c.lv > 1 ? 6 : 5, k = c.lv > 2 ? 3 : 2, items = c.shuffle(MENU).slice(0, n), goal = items.slice(0, k).reduce((a, [, p]) => a + p, 0), list = c.shuffle(items), on = new Set(), cols = 3, w = (c.hw * 2 - 8) / cols, h = Math.min(25, (c.hh * 2 - 26) / 2);
    const won = v => (EN ? `$${v}` : v ? `${v},000` : '0'), head = c.el('policy', ''), sum = () => [...on].reduce((a, i) => a + list[i][1], 0), show = () => { const s = sum(); head.innerHTML = `${tr('한도')} <b>${won(goal)}</b> · ${tr('지금')} <b class="${s > goal ? 'over' : ''}">${won(s)}</b>`; }; show();
    c.put(head, 0, -c.hh + 10, Math.min(110, c.hw * 2 - 6), 14);
    const cells = list.map(([t, p], i) => { const e = c.el('dish', `<b>${t}</b><small>${won(p)}</small>`, i); c.put(e, (i % 3 - (Math.min(3, n - (i / 3 | 0) * 3) - 1) / 2) * w, -c.hh + 20 + h * ((i / 3 | 0) + 0.5) + 1, w - 3, h - 3); return e; });
    // 답은 하나가 아닐 수 있음. 시험은 처음에 정한 조합으로
    return { hand: [cells[0]._x, cells[0]._y, cells[2]._x, cells[2]._y], late: tr('법카가 정지됐다'), aim: () => { const i = list.findIndex((o, j) => items.indexOf(o) < k && !on.has(j)); return i < 0 ? null : at(cells[i]); },
      tap(i, e) { i = +i; on.has(i) ? on.delete(i) : on.add(i); e.classList.toggle('picked', on.has(i)); show(); const s = sum(); c.sound.fx(s > goal ? 'bad' : 'tok'); if (s === goal) c.win(); } };
  } },

  /* 결재 순서: 낮은 직급부터 */
  approve: { name: '결재 순서', how: 'tap', cmd: () => tr('낮은 직급부터 결재!'), rule: () => tr('인턴부터 대표까지, 낮은 순서로 눌러요'), time: 8.6, make(c) {
    const n = [4, 5, 5, 6, 6][c.lv], order = c.shuffle(RANKS.map((_, i) => i)).slice(0, n).sort((a, b) => a - b), cols = n > 4 ? (n > 6 ? 4 : 3) : 2, rows = Math.ceil(n / cols), w = (c.hw * 2 - 8) / cols, h = Math.min(28, (c.hh * 2 - 8) / rows); let i = 0;
    const cells = c.shuffle(order).map((r, k) => { const inRow = Math.min(cols, n - (k / cols | 0) * cols), e = c.el('rank2', `<b>${RANKS[r]}</b><i></i>`, r); c.put(e, (k % cols - (inRow - 1) / 2) * w, ((k / cols | 0) - (rows - 1) / 2) * h, w - 4, h - 4); return e; }), cell = r => cells.find(e => +e.dataset.k === r);
    return { hand: [cells[0]._x, cells[0]._y, cells[1]._x, cells[1]._y], late: tr('결재가 멈췄다'), aim: () => at(cell(order[i])),
      tap(k, e) { if (e.classList.contains('ok')) return; if (+k === order[i]) { e.classList.add('ok'); e.lastChild.textContent = tr('승인'); c.sound.fx('thud'); if (++i >= n) c.win(); } else { e.classList.add('wrong'); setTimeout(() => e.classList.remove('wrong'), 220); c.cut(0.2); } } };
  } },
};
function stageCol(c, x, cls) { c.stage.querySelectorAll(`[data-k="${x}"]`).forEach(e => e.classList.add(cls)); }
