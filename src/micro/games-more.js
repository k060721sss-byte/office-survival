// 미니 업무 목록 (2/2). 쓰는 법은 games.js 맨 위 설명과 같다.
import { tr, trf, LANG } from '../lang.js';
import { DATA } from '../data.js';
import { ART } from './art.js';

const EN = LANG === 'en';
const names = Object.fromEntries(Object.entries(DATA.people).map(([k, p]) => [k, p.name]));
const face = (c, who, mood = 'no') => `<img src="${c.faces[who][mood]}" alt="">`;

/* 살아남을 답장 고르기: [온 말, 맞는 답, 틀린 답, 틀린 답] */
const CHAT = EN ? {
  대표: [['Would this place survive without me?', 'Not for a day, sir', 'Yes, totally', 'Sorry, who is this?'], ['How is my golf photo?', 'I thought you were a pro', 'Where is the ball?', 'During work hours?'], ['Got a toast ready?', 'Rehearsed all night!', "What's a toast?", 'I quit drinking']],
  팀장: [['Any plans this weekend?', 'Yes, all booked!', 'Nope, totally free', 'Why, what now?'], ['Do I look tired today?', 'No, you are glowing', 'Yes, very', "Isn't that just your face?"], ['Funny joke, right?', "I'm still laughing", 'That was a joke?', 'Third time I heard it'], ['Did you see my email?', 'Reading it right now!', 'Nope', 'Thought it was spam']],
  대리: [['Did I gain weight?', 'No, you look slimmer', 'Maybe six pounds?', 'Ask your chair'], ["This wasn't my fault, right?", 'It happens to anyone', 'It was you', 'Let me ask the group chat'], ['Notice my haircut?', 'It really suits you!', 'When was that?', 'Glue it back']],
  인턴: [['Will I get hired full-time?', "You're doing great!", "I'm not even safe", 'Run while you can'], ['Did I mess up again…?', "It's okay, let's look", 'Yes, again', 'Is that number five?']],
  고객: [['Used it 3 years. Refund, please.', "We'll check and reply", 'Sounds like you liked it', 'I want a refund too'], ['Why is delivery so slow?', 'Checking right away', 'I wonder too', "He's walking"], ['Get me your boss!', 'Someone will call you soon', 'He already went home', "I AM the boss"], ["Why won't it turn on?", "Let's check the power", 'No idea either', 'It never does']],
} : {
  대표: [['나 없어도 회사 잘 돌아가지?', '대표님 없으면 안 됩니다', '네, 완전요', '누구세요?'], ['내 골프 사진 어떤가?', '프로 선수인 줄 알았습니다', '공은 어디 갔나요?', '근무 시간에요?'], ['건배사 준비됐나?', '밤새 준비했습니다!', '건배사가 뭐예요?', '저 술 끊었어요']],
  팀장: [['주말에 뭐 해?', '선약이 꽉 찼습니다!', '완전 한가해요', '왜요 또'], ['나 오늘 피곤해 보여?', '아뇨, 빛나십니다', '네, 심하게요', '원래 그러셨는데'], ['내 농담 재밌었지?', '아직도 웃고 있습니다', '농담이었어요?', '세 번째 듣는데요'], ['메일 봤어?', '지금 보고 있습니다!', '안 봤는데요', '스팸인 줄 알았어요']],
  대리: [['저 살찐 것 같죠?', '아뇨, 빠지신 줄요', '네, 3킬로쯤?', '의자한테 물어보세요'], ['이거 제 잘못은 아니죠?', '그럴 수도 있죠 뭐', '대리님 잘못인데요', '단톡에 물어볼까요?'], ['저 머리 자른 거 티 나요?', '진짜 잘 어울려요!', '언제요?', '다시 붙이세요']],
  인턴: [['저 정직원 될 수 있을까요?', '지금 잘하고 있어요!', '저도 불안한데요', '도망쳐요'], ['제가 또 잘못했나요…?', '괜찮아요, 같이 봐요', '네, 또요', '이번이 다섯 번째죠?']],
  고객: [['3년 쓰고 환불해 주세요', '확인 후 안내드릴게요', '잘 쓰셨네요', '저도 환불하고 싶네요'], ['배송이 왜 이렇게 늦어요?', '바로 확인하겠습니다', '저도 궁금해요', '걸어가는 중이래요'], ['사장 나오라고 해!', '담당자가 곧 연락드릴게요', '사장님 퇴근했어요', '제가 사장인데요?'], ['이거 왜 안 켜져요?', '전원부터 같이 볼게요', '저희도 몰라요', '원래 안 켜져요']],
};
/* 끄덕이며 듣는 말 */
const TALK = EN ? {
  대표: ['Back in my day…', 'We had no weekends…', 'I built this desk…', 'With my own hands…', 'Where was I…'], 팀장: ['So what I mean is…', 'Long story short…', "It's not THAT, but…", 'From the top again…', 'You get me, right?'],
  대리: ['And then he goes…', 'Can you believe it?', 'And I said nothing…', 'Anyway, the thing is…', 'Right? RIGHT?'], 인턴: ['So, um…', 'I just thought…', 'If I may, um…', 'Sorry, so…', 'What I mean is, um…'],
} : {
  대표: ['내가 자네 나이 땐…', '주말이 없었어…', '이 책상도 내가…', '맨손으로 말이야…', '어디까지 했더라…'], 팀장: ['그러니까 내 말은…', '짧게 얘기하면…', '그게 아니라 그게…', '처음부터 다시 하면…', '무슨 말인지 알지?'],
  대리: ['아니 근데 그분이요…', '이게 말이 돼요?', '제가 참았거든요…', '아무튼 그래서요…', '그쵸? 맞죠?'], 인턴: ['저 그게 그러니까…', '제 생각에는요…', '혹시나 해서요…', '죄송한데 그…', '무슨 말이냐면요…'],
};
/* 지울 글씨. 두 번째 값 = 들키면 안 되는 사람이 다가오는가 */
const INK = { boss: ['팀장 바보', 1], name: ['작성자: 나', 0], promo: ['승진 후보: 나', 0], team: ['담당자: 나', 0], deputy: ['범인은 박 대리', 1], intern: ['인턴이 그랬음', 1], leave: ['휴가 좀 줘라', 1], wall: ['공룡 크아앙', 0] };
/* 엑셀 칸: [이름, ####에 가려진 값] */
const SHEET = { sales: [['매출', '12억 8천'], ['목표', '99억 9천'], ['내 월급', '작년과 같음']], survey: [['만족', '2%'], ['불만족', '98%'], ['퇴사 고민', '100%']] };
/* 사다리 끝: [당첨, 꽝, 꽝] */
const PRIZE = { lunch: ['법카', '내 돈', '내 돈'], place: ['바닷가', '회사 옥상', '회의실 B'], dinner: ['소고기', '김밥', '라면'] };

export const MORE = {
  /* 최신 파일 찾기: 이름은 전부 최종인데 저장 시각은 다름 */
  latest: { name: '최신 파일 찾기', how: 'tap', cmd: () => tr('최신 파일 골라!'), rule: () => tr('이름 말고 시간! 가장 늦게 저장한 파일을 눌러요'), time: 5.8, make(c) {
    const N = EN ? ['final', 'FINAL', 'final_v2', 'real_final', 'final_final', 'final_ok', 'last_one', 'pls_final'] : ['최종', '최종_진짜', '진짜최종', '최종_수정', '최종_최종', '이게최종', '제발최종', '최종_ㅎㅎ'];
    const n = c.lv > 1 ? 5 : 4, gap = [1.3, 0.9, 0.6, 0.4, 0.3][c.lv], last = c.rand(15.5, 17.9), hhmm = t => `${String(t | 0).padStart(2, '0')}:${String((t % 1) * 60 | 0).padStart(2, '0')}`;
    const list = c.shuffle(Array.from({ length: n }, (_, i) => ({ good: !i, day: tr('오늘'), t: last - gap * i - (i ? c.rand(0, gap * 0.5) : 0) })));
    if (c.lv > 0) { const old = c.pick(list.filter(f => !f.good)); old.day = tr('어제'); old.t = 23.9; }      // 함정: 시각만 보면 제일 늦은 어제 파일
    const h = Math.min(18, (c.hh * 2 - 10) / n), nm = c.shuffle(N), rows = list.map((f, i) => { const e = c.el('file', `<i>P</i><span>${nm[i]}.ppt</span><b>${f.day} ${hhmm(f.t)}</b>`, i); c.put(e, 0, (i - (n - 1) / 2) * h + 1, Math.min(112, c.hw * 2 - 8), h - 2.5); return e; });
    const good = list.findIndex(f => f.good);
    return { hand: [34, rows[0]._y + 3, 34, rows[n - 1]._y + 3], tap(k, e) { if (+k === good) c.win(); else { e.classList.add('wrong'); c.lose(tr('옛날 파일을 보냈다')); } }, end() { rows[good].classList.add('right'); } };
  } },

  /* 찢어진 영수증: 조각을 끌어다 제자리에 */
  receipt: { name: '영수증 맞추기', how: 'drag', cmd: () => tr('영수증 맞춰!'), rule: () => tr('흩어진 조각을 끌어다 빈자리에 맞춰요'), time: 5.6, make(c) {
    const n = 4, W = 42, H = 66, far = Math.max(39, Math.min(48, c.hw - 23)), dy = 1, zig = Array.from({ length: n + 1 }, (_, k) => Array.from({ length: 9 }, (_, i) => k % n === 0 ? k / n * 100 : k / n * 100 + (i % 2 ? 1 : -1) * c.rand(0.8, 2.4)));
    const clip = i => `polygon(${[...zig[i].map((y, x) => `${x * 12.5}% ${y.toFixed(1)}%`), ...zig[i + 1].map((y, x) => `${x * 12.5}% ${y.toFixed(1)}%`).reverse()].join(',')})`;
    c.put(c.el('slot'), 0, dy, W, H); let left = n - 1, drag = null, z = 2;
    const bits = Array.from({ length: n }, (_, i) => { const e = c.el(`bit ${i ? '' : 'home'}`, `<div style="clip-path:${clip(i)}">${ART.receipt(EN)}</div>`, i || null), mid = ((i + 0.5) / n - 0.5) * H, side = i % 2 ? 1 : -1;
      const b = { e, x: 0, y: dy, home: !i, mid, tilt: 0 }; if (i) { b.x = side * far; b.y = (n === 4 ? [0, -17, 2, 18][i] : c.rand(-16, 16)) - mid; b.tilt = c.rand(-7, 7); } return b; });
    const place = b => { b.e.style.transformOrigin = `50% ${50 + b.mid / H * 100}%`; c.put(b.e, b.x, b.y, W, H, `rotate(${b.home || drag?.b === b ? 0 : b.tilt}deg)`); }; bits.forEach(place);
    const one = bits[1];
    return { hand: [one.x, one.y + one.mid, 0, dy + one.mid], late: tr('조각이 남았다'),
      tap(k) { const b = bits[+k]; if (!b || b.home) return; b.e.style.zIndex = ++z; drag = { b, dx: b.x - c.p.x, dy: b.y - c.p.y }; b.e.classList.add('held'); place(b); c.sound.fx('tok'); },
      move(x, y) { if (!drag) return; const { b } = drag; b.x = x + drag.dx; b.y = y + drag.dy; place(b); },
      up() { if (!drag) return; const { b } = drag; drag = null; b.e.classList.remove('held');
        if (Math.hypot(b.x, b.y - dy) < 8 - c.lv * 0.5) { b.home = true; b.x = 0; b.y = dy; b.e.classList.add('home'); b.e.style.zIndex = 1; place(b); c.sound.fx('pip', n - left + 2); if (--left <= 0) c.win(); return; }
        if (Math.abs(b.x) < 18) { c.sound.fx('bad'); c.shake(); b.x = Math.sign(b.x || 1) * far; b.y = c.rand(-14, 14) - b.mid; } place(b); } };
  } },

  /* 낙서·이름 지우기: 문지르면 지워짐 */
  erase: { name: '흔적 지우기', how: 'rub', cmd: c => tr(INK[c.v || 'boss'][1] ? '들키기 전에 지워!' : '싹 지워!'), rule: () => tr('글씨 위를 쓱쓱 문질러요'), time: 4, make(c) {
    const [text, sneak] = INK[c.v || 'boss'], art = !c.v || c.v === 'boss' ? 'scrawl' : c.v === 'wall' ? 'dino' : null, R = 7.2 - c.lv * 0.4, tall = c.hh > 55;
    const bw = Math.min(112, c.hw * 2 - 8), bh = Math.min(c.hh * 2 - 8, 92), board = c.el(`board ${c.v === 'wall' ? 'wall' : sneak ? '' : 'form'}`), ink = c.el('ink', tr(text)), cells = [];
    c.put(board, 0, 0, bw, bh); c.put(ink, 0, art ? -14 : 0); const fit = Math.min(1.25, (bw - 14) * c.u / ink.offsetWidth); ink.style.fontSize = `${parseFloat(getComputedStyle(ink).fontSize) * fit}px`;
    const area = (x, y, w, h) => { for (let a = x - w / 2 + 2; a <= x + w / 2 - 2; a += 4) for (let b = y - h / 2 + 2; b <= y + h / 2 - 2; b += 4) cells.push([a, b]); };
    area(0, ink._y, ink.offsetWidth / c.u, ink.offsetHeight / c.u * 0.8);
    if (art) { const d = c.el('scribble', ART[art]); c.put(d, 0, 16, 34, 34); area(0, 16, 26, 28); }
    const total = cells.length, cv = document.createElement('canvas'), wrap = c.el('wipe'), k = 1.5; wrap.append(cv); c.put(wrap, 0, 0, bw, bh); cv.width = bw * c.u * k; cv.height = bh * c.u * k;
    const g = cv.getContext('2d'); g.scale(c.u * k, c.u * k); g.translate(bw / 2, bh / 2); g.lineCap = g.lineJoin = 'round'; g.lineWidth = R * 2; g.strokeStyle = getComputedStyle(board).backgroundColor;
    const rag = c.el('rag'); c.put(rag, c.hw - 16, c.hh - 12, 20, 13); const boss = sneak ? c.el('comer', face(c, '팀장')) : null; let px = null, py = 0, swish = 0;
    const come = t => { if (boss) c.put(boss, c.hw + 18 - 26 * t, tall ? -c.hh + 22 : -14, 36, 36); }; come(0);
    return { hand: [-24, ink._y, 24, ink._y], late: tr(sneak ? '팀장님이 다 봤다' : '아직 다 보인다'), keyFast: true,
      move(x, y) { c.put(rag, x, y); if (px === null) { px = x; py = y; } const len = Math.hypot(x - px, y - py); if (len < 0.5) return;
        g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); const steps = Math.ceil(len / 4);
        for (let i = 1; i <= steps; i++) { const a = px + (x - px) * i / steps, b = py + (y - py) * i / steps; for (let j = cells.length - 1; j >= 0; j--) if (Math.hypot(cells[j][0] - a, cells[j][1] - b) < R) cells.splice(j, 1); }
        px = x; py = y; if ((swish += len) > 34) { swish = 0; c.sound.fx('swish'); } if (cells.length < total * 0.05) c.win(); },
      up() { px = null; }, update(dt, t) { come(Math.min(1, t / c.limit)); },
      end(win) { if (win) { g.fillStyle = g.strokeStyle; g.fillRect(-bw / 2, -bh / 2, bw, bh); if (boss) boss.innerHTML = face(c, '팀장', 'yes'); } else come(1.5); } };
  } },

  /* USB 꽂기: 언제나 반대. 세 번째에 들어감 */
  usb: { name: 'USB 꽂기', how: 'timing', cmd: () => tr('USB 꽂아!'), rule: () => tr('구멍 위에 왔을 때 눌러요. 원래 한 번에 안 들어가요'), time: 7, make(c) {
    const px = c.rand(-16, 16), Y = -c.hh + 26, base = c.hh - 16, tol = 6.5 - c.lv * 0.4, v = 60 + c.lv * 9; let x = -34, dir = 1, y = Y, st = 'swing', tries = 0, flip = 1, t0 = 0, aim = false;
    c.put(c.el('laptop'), 0, base + 6, c.hw * 2 + 4, 26); const port = c.el('port'), plug = c.el('plug', ART.usb), msg = c.el('pow note', ''); c.put(port, px, base - 6, 21, 9);
    const draw = () => c.put(plug, x, y, 20, 40, `scaleX(${flip})`); draw();
    const say = s => { msg.textContent = s; c.put(msg, px + (px > 0 ? -33 : 33), base - 24, 0, 0, 'rotate(-6deg)'); msg.style.opacity = 1; };
    return { hand: [px, base - 4], late: tr('아직도 못 꽂았다'), pose(on) { x = on ? px : -34; this.update(0); }, down() { if (st !== 'swing') return; st = 'down'; aim = Math.abs(x - px) <= tol; if (aim) x = px; },
      update(dt) { t0 += dt; port.classList.toggle('in', c.lv < 1 && st === 'swing' && Math.abs(x - px) <= tol);
        if (st === 'swing') { x += dir * v * dt; if (Math.abs(x) > 38) { x = 38 * dir; dir = -dir; } if (t0 > 0.7) msg.style.opacity = 0; }
        else if (st === 'down') { const land = aim && tries > 1 ? base - 22 : base - 31; y = Math.min(land, y + 230 * dt); if (y >= land) { t0 = 0;
          if (!aim) { say(tr('빗나감!')); st = 'back'; c.cut(0.1); } else if (tries++ < 2) { say(tr(tries === 1 ? '반대네?' : '또 반대?!')); st = 'flip'; c.sound.fx('thud'); } else { say(tr('쏙!')); c.sound.fx('thud'); draw(); return c.win(); } } }
        else { y = Math.max(Y, y - 190 * dt); if (st === 'flip') flip = (tries % 2 ? -1 : 1) * -Math.cos(Math.min(1, t0 / 0.25) * Math.PI); if (y <= Y && t0 > 0.25) { if (st === 'flip') flip = tries % 2 ? -1 : 1; st = 'swing'; } }
        draw(); } };
  } },

  /* 끄덕이기: 위아래로 움직이면 고개를 끄덕임 */
  nod: { name: '끄덕이기', how: 'nod', cmd: () => tr('끄덕여!'), rule: () => tr('위아래로 크게 왔다 갔다 하면 고개를 끄덕여요'), time: 5, make(c) {
    const who = c.who || '팀장', L = TALK[who], tall = c.hh > 55, need = [5, 6, 6, 7, 7][c.lv], img = c.el('bigface', face(c, who)), bub = c.el('bubble', L[0]), rail = c.el('rail'), me = c.el('myhead', `${ART.me}<b>${tr('나')}</b>`), cnt = c.el('count', '');
    let top = c.p.y, dir = 0, half = 0, view = 0, at = 0, line = 0, open = 0; c.p.y = 0; top = 0;
    const X = tall ? 16 : 6, FY = tall ? -20 : 4, draw = () => { c.put(img, X - (tall ? 0 : 8), FY - view * 0.22 + Math.sin(open) * 0.8, 52, 52); c.put(bub, tall ? 16 : Math.min(40, c.hw - 28), (tall ? 26 : -22) - view * 0.22, tall ? 74 : 54, 17); const y = Math.max(-24, Math.min(24, view)); c.put(me, -c.hw + 17, y, 22, 22, `rotate(${(y * 0.5).toFixed(1)}deg)`); };
    c.put(rail, -c.hw + 17, 0, 5, 62); c.put(cnt, -c.hw + 17, tall ? 42 : -c.hh + 5, 32, 9); cnt.textContent = `0/${need}`; draw();
    return { hand: [-c.hw + 21, -18, -c.hw + 21, 20], late: tr('안 듣는 거 들켰다'), keyFast: true,
      move(x, y) { const d = y - top; if (Math.abs(d) >= 11 && Math.sign(d) !== dir) { dir = Math.sign(d); half++; c.sound.fx('tok'); const n = half >> 1; cnt.textContent = `${Math.min(n, need)}/${need}`; if (n >= need) { img.innerHTML = face(c, who, 'yes'); bub.textContent = tr('역시 말이 통해!'); bub.classList.add('punch'); return c.win(); } }
        if (Math.sign(d) === dir) top = y; },
      update(dt) { view += (c.p.y - view) * Math.min(1, dt * 20); open += dt * 22; if ((at += dt) > 1) { at = 0; bub.textContent = L[++line % L.length]; } draw(); } };
  } },

  /* 엑셀 ####: 칸을 끌어서 넓히기 */
  widen: { name: '엑셀 #### 고치기', how: 'drag', cmd: () => tr('칸 늘려!'), rule: () => tr('노란 손잡이를 오른쪽으로 끌면 ####이 풀려요'), time: 3.7, make(c) {
    const n = 3, X0 = -Math.min(58, c.hw) + 9, goal = n === 3 ? 33 : 47, data = SHEET[c.v || 'sales'].slice(3 - n); let drag = null, left = n;
    c.put(c.el('gutter', Array.from({ length: 5 }, (_, i) => `<i>${i || ''}</i>`).join('')), X0 - 5, 0, 9, 66);
    const cols = data.map(([k, v]) => ({ w: n === 3 ? 18 : 22, v: tr(v), e: c.el('col', `<b>${tr(k)}</b><span>####</span><i></i><i></i><i></i>`), k: null, ok: false })); cols.forEach((o, i) => { o.k = c.el('knob', '↔', i); });
    const draw = () => { let x = X0; for (const o of cols) { c.put(o.e, x + o.w / 2, 0, o.w, 66); x += o.w; c.put(o.k, x, 17, 14, 14); } }; draw();
    return { hand: [cols[0].k._x, 18, cols[0].k._x + goal - cols[0].w, 18], late: tr('아직 ####이다'),
      tap(k) { const o = cols[+k]; if (o && !o.ok) { drag = { o, w: o.w, x: c.p.x }; o.k.classList.add('held'); c.sound.fx('tok'); } },
      move(x) { if (!drag) return; const { o } = drag; o.w = Math.max(12, Math.min(goal, drag.w + x - drag.x)); if (o.w >= goal - 1) { o.w = goal; o.ok = true; o.e.classList.add('ok'); o.e.querySelector('span').textContent = o.v; o.k.style.visibility = 'hidden'; drag = null; c.sound.fx('pip', n - left + 3); if (--left <= 0) c.win(); } draw(); },
      up() { drag?.o.k.classList.remove('held'); drag = null; } };
  } },

  /* 로고 더 크게 */
  logo: { name: '로고 더 크게', how: 'mash', cmd: () => tr('로고 더 크게!!'), rule: () => tr('대표님이 만족할 때까지 마구 눌러서 키워요'), time: 4.6, make(c) {
    const need = 16 + (c.lv >> 1), tall = c.hh > 55, L = ['로고 좀 키워 보게', '더.', '조금만 더.', '더 크게!', '더!!'].map(tr), slide = c.el('slide', `<b>${tr('신제품 소개')}</b><p>${tr('로고가 이 글을 가리면 성공입니다.')}</p>`), logo = c.el('logo', `<b>${tr('우리회사')}</b>`), boss = c.el('bossface', face(c, '대표')), bub = c.el('bubble', L[0]); let n = 0, pop = 0;
    c.put(slide, 0, tall ? 8 : 4, Math.min(112, c.hw * 2 - 8), tall ? 70 : 68); c.put(boss, -c.hw + 16, c.hh - 15, 30, 30); c.put(bub, -c.hw + 54, c.hh - 12, 44, 15);
    const draw = () => { const s = 12 + 62 * Math.min(1, n / need) + pop * 6; c.put(logo, 26 * (1 - n / need), (tall ? 10 : 8) * (1 - n / need) + 2, s * 1.35, s, `rotate(${(pop * 5 * (n % 2 ? 1 : -1)).toFixed(1)}deg)`); logo.style.fontSize = `${s * 0.27 * c.u}px`; }; draw();
    return { hand: [26, 11], late: tr('대표님 눈엔 아직 작다'), down() { n++; pop = 1; c.sound.fx('pip', 1 + n / need * 8 | 0); bub.textContent = L[Math.min(L.length - 1, n / need * L.length | 0)]; if (n >= need) { boss.innerHTML = face(c, '대표', 'yes'); bub.textContent = tr('완벽하군.'); draw(); c.win(); } }, update(dt) { pop *= Math.exp(-dt * 10); draw(); } };
  } },

  /* 고기 굽기: 노릇할 때 집기 */
  grill: { name: '고기 굽기', how: 'timing', cmd: () => tr('노릇할 때 집어!'), rule: () => tr('고기가 노릇해지면 눌러요. 까매지면 끝이에요'), time: 7.6, fixed: true, make(c) {
    const n = c.lv > 1 ? 5 : 4, sp = 1 + (c.speed - 1) * 0.5, two = n > 3, spots = c.shuffle(two ? [[-27, -14], [0, -14], [27, -14], [-14, 14], [14, 14]].slice(0, 5) : [[-29, 0], [0, 0], [29, 0]]).slice(0, n); let left = n;
    c.put(c.el('grillpan'), 0, 0, 108, Math.min(74, c.hh * 2 - 4)); const ok = (1.1 - c.lv * 0.06) / sp;
    const meat = spots.map(([x, y], i) => { const e = c.el('meat', `${ART.meat}<b>${tr('지금!')}</b>`, i); c.put(e, x, y + 1, 25, 21); return { e, t: 0, at: (1 + i * 0.6 + c.rand(0, 0.25)) / sp, st: 'raw' }; });
    return { hand: [meat[0].e._x, meat[0].e._y], late: tr('다 못 집었다'), pose(on) { meat[0].e.classList.toggle('ok', on); }, update(dt) { for (const m of meat) { if (m.st === 'out') continue; m.t += dt; m.e.style.setProperty('--cook', Math.min(1, m.t / m.at).toFixed(2));
          if (m.st === 'raw' && m.t >= m.at) { m.st = 'ok'; m.e.classList.add('ok'); c.sound.fx('hiss'); } else if (m.st === 'ok' && m.t >= m.at + ok) { m.e.className = 'meat burnt'; c.sound.fx('bad'); return c.lose(tr('새까맣게 탔다')); } else if (m.st === 'ok') m.e.classList.toggle('late', m.t > m.at + ok * 0.6); } },
      tap(k, e) { const m = meat[+k]; if (m.st === 'ok') { m.st = 'out'; e.classList.add('out'); c.sound.fx('pip', n - left + 2); if (--left <= 0) c.win(); } else if (m.st === 'raw') { e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); c.cut(0.08); } } };
  } },

  /* 탬버린: 줄어드는 원이 닿을 때 */
  tamb: { name: '탬버린', how: 'timing', cmd: () => tr('박자 맞춰 쳐!'), rule: () => tr('줄어드는 원이 탬버린에 딱 닿을 때 눌러요'), time: 7.5, fixed: true, make(c) {
    const beat = 4 * 60 / (138 * (1 + (c.speed - 1) * 0.6)) / 2, hits = 5, win = 0.135 - c.lv * 0.009, max = c.lv > 1 ? 1 : 2, tall = c.hh > 55, singer = c.who && c.who !== '인턴' ? c.who : '팀장', gap = c.lv > 2 ? [0, 1, 2, 2.5, 3.5] : c.lv > 0 ? [0, 1, 2, 3, 3.5] : [0, 1, 2, 3, 4];
    const cy = tall ? 16 : 6, drum = c.el('drum', ART.drum), sing = c.el('bigface', face(c, singer, 'yes')), note = c.el('notes', '♪ ♬ ♪'), cnt = c.el('clinks', '<i></i>'.repeat(hits)); let bad = 0, good = 0, jolt = 0, sway = 0;
    c.put(drum, tall ? 0 : 16, cy, 36, 36); c.put(cnt, tall ? 0 : 16, c.hh - 7, 50, 8); c.put(note, tall ? 28 : -36, tall ? -c.hh + 14 : -c.hh + 9, 40, 10);
    const X = drum._x, beats = gap.map(g => ({ t: (g + 2) * beat, e: c.el('ring'), st: 0 })); beats.forEach(b => { c.put(b.e, X, cy, 36, 36); b.e.style.opacity = 0; });
    const mark = (b, ok) => { b.st = 1; b.e.style.opacity = 0; cnt.children[beats.indexOf(b)].className = ok ? 'on' : 'off'; if (ok) good++; else if (++bad > max) { c.lose(tr('박자를 다 놓쳤다')); return; } if (good + bad >= hits) c.win(); };
    const face0 = () => c.put(sing, tall ? 0 : -36, (tall ? -c.hh + 28 : 8), 46, 46, `rotate(${(Math.sin(sway) * 7).toFixed(1)}deg)`); face0();
    return { hand: [X, cy], pose(on) { const { e } = beats[0]; e.style.opacity = on ? 1 : 0; e.classList.toggle('in', on); if (on) c.put(e, X, cy, 36, 36); }, down() { const now = this.t || 0, b = beats.find(k => !k.st && Math.abs(k.t - now) < win * 1.9); jolt = 1; c.sound.fx('clink'); if (!b) return; const ok = Math.abs(b.t - now) <= win, s = c.el('pow clink', tr(ok ? '찰랑!' : '엇박!')); c.put(s, X, cy - 22, 0, 0); setTimeout(() => s.remove(), 320); mark(b, ok); },
      update(dt, t) { this.t = t; sway = t / beat * Math.PI; face0(); jolt *= Math.exp(-dt * 11); c.put(drum, X, cy, 36, 36, `rotate(${(jolt * 16 * Math.sin(t * 60)).toFixed(1)}deg) scale(${1 + jolt * 0.12})`);
        for (const b of beats) { if (b.st) continue; const k = (b.t - t) / (beat * 1.7); if (k > 1) continue; b.e.style.opacity = Math.min(1, (1 - k) * 2.2); c.put(b.e, X, cy, 0, 0, `scale(${(1 + Math.max(-0.08, k) * 1.5).toFixed(3)})`); b.e.classList.toggle('in', c.lv < 1 && Math.abs(b.t - t) <= win); if (t > b.t + win) { mark(b, false); if (bad > max) return; } } },
      timeout: () => good >= 3 };
  } },

  /* 살아남을 답장 고르기 */
  reply: { name: '답장 고르기', how: 'tap', cmd: () => tr('살아남을 답장은?'), rule: () => tr('상대가 기분 좋아할 답장을 눌러요'), time: EN ? 7.4 : 6.6, make(c) {
    const who = c.v === 'client' ? '고객' : c.who || '팀장', [msg, ok, ...no] = c.pick(CHAT[who]), list = c.shuffle([ok, ...no]), tall = c.hh > 55, top = tall ? -c.hh + 24 : -c.hh + 15, h = tall ? 21 : 15, y0 = tall ? -14 : -6;
    const av = c.el('avatar', who === '고객' ? `<b>${tr('고객')}</b>` : face(c, who)), bub = c.el('bubble chat', msg); c.put(av, -c.hw + 16, top, 24, 24); c.put(bub, 13, top, 80, 20);
    const rows = list.map((s, i) => { const e = c.el('answer', s, i); c.put(e, tall ? 0 : 8, y0 + i * h, 96, h - 2.5); return e; }), good = list.indexOf(ok);
    return { hand: [40, y0 + 2, 40, y0 + 2 * h + 2], late: tr('읽씹이 돼 버렸다'), tap(k, e) { const win = +k === good; e.classList.add(win ? 'right' : 'wrong'); if (win) { if (who !== '고객') av.innerHTML = face(c, who, 'yes'); c.win(); } else c.lose(tr('분위기가 얼어붙었다')); }, end(win) { if (!win) rows[good].classList.add('right'); } };
  } },

  /* 사다리 타기: 당첨으로 이어지는 번호 고르기 */
  ladder: { name: '사다리 타기', how: 'tap', cmd: c => trf('{p} 나오는 번호는?', { p: tr(PRIZE[c.v || 'lunch'][0]) }), rule: () => tr('선을 따라 내려가다 가로줄을 만나면 옆으로 건너요'), time: 7.4, make(c) {
    const n = c.lv > 0 ? 4 : 3, rungs = [4, 5, 5, 6, 6][c.lv], gap = Math.min(36, (c.hw * 2 - 24) / (n - 1)), T = -c.hh + 19, B = c.hh - 17, X = i => (i - (n - 1) / 2) * gap, P = PRIZE[c.v || 'lunch'].map(tr); let prev = -1;
    const steps = Array.from({ length: rungs }, (_, i) => { let a; do a = Math.random() * (n - 1) | 0; while (a === prev && Math.random() < 0.8); prev = a; return { a, y: T + (B - T) * (i + 0.8) / (rungs + 0.6) }; });
    const walk = i => { const pts = [[X(i), T]]; for (const s of steps) if (s.a === i || s.a === i - 1) { pts.push([X(i), s.y]); i = s.a === i ? i + 1 : i - 1; pts.push([X(i), s.y]); } pts.push([X(i), B]); return { end: i, pts }; };
    const goal = Math.random() * n | 0, good = Array.from({ length: n }, (_, i) => i).find(i => walk(i).end === goal), line = pts => pts.map(p => p.join(',')).join(' ');
    const web = c.el('lad', `<svg viewBox="${-c.hw} ${-c.hh} ${c.hw * 2} ${c.hh * 2}"><g stroke="#1d1d1f" stroke-width="1.8" stroke-linecap="round" fill="none">${Array.from({ length: n }, (_, i) => `<path d="M${X(i)} ${T}V${B}"/>`).join('')}${steps.map(s => `<path d="M${X(s.a)} ${s.y}H${X(s.a + 1)}"/>`).join('')}</g><polyline fill="none" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/></svg>`); c.put(web, 0, 0, c.hw * 2, c.hh * 2);
    const tops = Array.from({ length: n }, (_, i) => { const e = c.el('num', i + 1, i); c.put(e, X(i), T - 5, 20, 15); return e; }); let miss = 0; const ends = Array.from({ length: n }, (_, i) => i === goal ? P[0] : P[1 + miss++ % 2]); ends.forEach((name, i) => { const e = c.el(`prize ${i === goal ? 'win' : ''}`, name); c.put(e, X(i), B + 6, Math.min(32, gap - 2), 12); });
    const trace = (i, color) => { const p = web.querySelector('polyline'); p.setAttribute('points', line(walk(i).pts)); p.setAttribute('stroke', color); p.classList.add('go'); };
    return { hand: [X(0), T - 3, X(n - 1), T - 3], late: tr('고르다가 점심시간이 갔다'), tap(k, e) { const win = +k === good; e.classList.add(win ? 'right' : 'wrong'); trace(+k, win ? '#2F5BD3' : '#d9402b'); win ? c.win() : c.lose(trf('{p} 당첨…', { p: ends[walk(+k).end] })); } };
  } },

  /* 화상회의: 시끄러운 사람만 음소거 */
  mute: { name: '화상회의 음소거', how: 'tap', cmd: () => tr('시끄러운 칸 음소거!'), rule: () => tr('빨갛게 떨리는 칸을 눌러요. 대표님은 누르면 안 돼요!'), time: 5.4, make(c) {
    const big = c.lv > 0, cols = big ? 3 : 2, need = c.lv > 1 ? 5 : 4, w = (c.hw * 2 - 6) / cols, h = Math.min((c.hh * 2 - 4) / 2, 52), noise = ['후루룩', '멍멍!', '드르렁', '쩝쩝', '응애!', '위이잉'].map(tr);
    const list = c.shuffle(['대표', '팀장', '대리', '인턴', ...(big ? ['정 주임', '한 과장'] : [])]), tiles = list.map((who, i) => { const real = !!names[who], e = c.el(`tile2 ${who === '대표' ? 'boss' : ''}`, `${real ? face(c, who, who === '대표' ? 'no' : 'yes') : '<s></s>'}<b>${real ? names[who] : tr(who)}</b><u></u>`, i); c.put(e, (i % cols - (cols - 1) / 2) * w, ((i / cols | 0) - 0.5) * h, w - 2, h - 2); return { e, who, on: false, done: false }; });
    let left = need, wait = 0.1; const boss = tiles.find(o => o.who === '대표'); boss.e.querySelector('u').textContent = tr('에… 그러니까');
    const loud = () => { const o = c.pick(tiles.filter(k => k !== boss && !k.on && !k.done)) || c.pick(tiles.filter(k => k !== boss && !k.on)); if (!o) return; o.on = true; o.done = false; o.e.className = 'tile2 loud'; o.e.querySelector('u').textContent = c.pick(noise); c.sound.fx('bad'); }; loud();
    const now = tiles.find(o => o.on);
    return { hand: [now.e._x, now.e._y], late: tr('회의가 아수라장이 됐다'), update(dt) { if (!tiles.some(o => o.on) && (wait -= dt) <= 0) loud(); },
      tap(k, e) { const o = tiles[+k]; if (o === boss) { e.classList.add('wrong'); return c.lose(tr('대표님을 음소거했다!!')); } if (!o.on) { if (!o.done) c.cut(0.1); return; } o.on = false; o.done = true; o.e.className = 'tile2 muted'; o.e.querySelector('u').textContent = tr('음소거'); c.sound.fx('pip', need - left + 3); wait = 0.3 / c.speed; if (--left <= 0) c.win(); } };
  } },
};
