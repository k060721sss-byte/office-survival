// 화면 위 글자·버튼 (HANDOFF 6장)
//   HUD : 왼쪽 위 시계 + 업무량/눈치 게이지 (바 + 퍼센트)
//   ask : 마주봤을 때 말풍선(이름·소속·부탁·제한시간 바) + 아래 버튼 (왼쪽 거절 회색 / 가운데 협상 노랑 / 오른쪽 수락 파랑, 위치·색 고정)
//         협상 버튼은 카드에 deal 문구가 있을 때만 (협상이 안 통해 다시 물을 땐 버튼 둘뿐)
// 정답·오답 표시는 없음. 대신 고르기 전에 값(눈치 오르는 정도·일감 수·협상이 통할 정도)을 버튼에 작게 보여 줌 → 찍지 않고 저울질하게

import { LANG, tr } from './lang.js';

const $ = id => document.getElementById(id);

// 9.0~18.0 → "오전 9:00"
export function formatTime(hour) {
  const h = Math.floor(hour), m = Math.floor((hour % 1) * 60);
  const mm = String(m).padStart(2, '0'), h12 = h > 12 ? h - 12 : h;
  return LANG === 'en' ? `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}` : `${h < 12 ? '오전' : '오후'} ${h12}:${mm}`;
}

// 게이지 연출: 값이 확 바뀌면 바가 번쩍·튀고 옆에 +N% 가 떠오름. 위급할수록(50%부터) 바가 빛나고 맥박이 빨라지며,
// 75%부터 줄이 덜덜 떨리고 90%부터는 HUD 판 전체가 붉게 울렁임. 세기는 HUD_FX
export const HUD_FX = {
  from: 50,        // 이 값부터 위급 연출 시작 (%)
  shake: 3.2,      // 100%일 때 떨림 폭 (px)
  pulse: [2, 9],   // 맥박 빠르기 (위급 0 → 1, 초당 라디안/π)
  jump: 3,         // 한 번에 이만큼(%) 넘게 바뀌면 튀는 연출
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches && !(import.meta.env.DEV && /motion/.test(location.search + location.hash));

export function createHud() {
  const clock = $('hudClock'), work = $('gWork'), eye = $('gEye'), pWork = $('pWork'), pEye = $('pEye'), panel = $('hud');
  let shown = '', dayName = '';
  const rows = [
    { bar: work, num: pWork, row: work.closest('.gauge'), v: -1, shown: -1 },
    { bar: eye, num: pEye, row: eye.closest('.gauge'), v: -1, shown: -1 },
  ];

  function pop(r, delta) {
    r.row.classList.remove('hit', 'ease'); void r.row.offsetWidth;          // 연달아 와도 다시 튀게
    r.row.classList.add(delta > 0 ? 'hit' : 'ease');
    const f = document.createElement('span');
    f.className = 'gfloat ' + (delta > 0 ? 'up' : 'down');
    f.textContent = (delta > 0 ? '+' : '−') + Math.round(Math.abs(delta));
    r.row.appendChild(f);
    setTimeout(() => f.remove(), 1100);
  }

  function paint(r, value, now) {
    if (r.v >= 0 && Math.abs(value - r.v) > HUD_FX.jump) pop(r, value - r.v);
    r.v = value;
    const p = Math.round(value);
    if (p !== r.shown) { r.num.textContent = p; r.shown = p; }
    r.bar.style.transform = `scaleX(${Math.min(1, value / 100).toFixed(4)})`;
    const d = Math.max(0, Math.min(1, (value - HUD_FX.from) / (100 - HUD_FX.from)));   // 위급도 0~1
    const speed = HUD_FX.pulse[0] + (HUD_FX.pulse[1] - HUD_FX.pulse[0]) * d;
    const beat = d > 0 ? Math.pow(Math.abs(Math.sin(now / 1000 * Math.PI * speed / 2)), 6) : 0;  // 쿵·쿵 하는 맥박
    r.row.style.setProperty('--d', d.toFixed(3));
    r.row.style.setProperty('--beat', (beat * d).toFixed(3));
    const amp = calm ? 0 : HUD_FX.shake * Math.max(0, (d - 0.5) / 0.5) ** 1.5;          // 75%부터 떨림
    r.row.style.translate = amp ? `${((Math.random() - 0.5) * 2 * amp).toFixed(1)}px ${((Math.random() - 0.5) * amp).toFixed(1)}px` : '';
    r.row.classList.toggle('high', value > 75);
    return d;
  }

  return {
    update(hour, workV, eyeV) {
      const txt = `${dayName} ${formatTime(hour)}`;
      if (txt !== shown) { clock.textContent = txt; shown = txt; }
      const now = performance.now();
      const d = Math.max(paint(rows[0], workV, now), paint(rows[1], eyeV, now));   // 숫자는 퍼센트로도 보여 줌 (사용자 확정)
      const alarm = Math.max(0, (d - 0.8) / 0.2);                                     // 90%부터 판 전체가 울렁임
      panel.style.setProperty('--grow', d.toFixed(3));                               // 위급할수록 상황판이 커짐
      panel.style.setProperty('--alarm', (alarm * (0.5 + 0.5 * Math.sin(now / 1000 * 9))).toFixed(3));
    },
    day(name) { dayName = LANG === 'en' ? name.slice(0, 3) : name[0]; },
    // 새 판: 튀는 연출 없이 바로 맞춤
    reset() { rows.forEach(r => { r.v = -1; r.row.style.translate = ''; }); },
  };
}

// onTick: 제한시간이 얼마 안 남았을 때 째깍 (효과음용)
export function createAsk(onChoose, onTick) {
  const box = $('ask'), who = box.querySelector('.who'), text = box.querySelector('.text'), bar = box.querySelector('.time i');
  const btns = $('choices'), bNo = $('bNo'), bYes = $('bYes'), bDeal = $('bDeal');
  const button = { no: bNo, yes: bYes, deal: bDeal };
  let active = false, left = 0, limit = 1, age = 0, tickAt = 0;

  function choose(choice) {
    if (!active || (choice !== 'timeout' && age < 0.15)) return;   // 뜨자마자 실수로 눌리는 것 방지
    if (choice === 'deal' && bDeal.hidden) return;
    active = false;
    btns.classList.add('done');
    if (choice !== 'timeout') button[choice].classList.add('picked');
    onChoose(choice);
  }

  bNo.addEventListener('click', () => choose('no'));
  bYes.addEventListener('click', () => choose('yes'));
  bDeal.addEventListener('click', () => choose('deal'));
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft') choose('no');
    else if (e.key === 'ArrowRight') choose('yes');
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') choose('deal');
  });
  // 폰: 화면을 왼쪽/오른쪽으로 쓸어 넘겨도 고를 수 있음 (HANDOFF 5-1). 위로 쓸어 올리면 협상
  let swipe = null;
  addEventListener('pointerdown', e => { swipe = active && e.pointerType !== 'mouse' ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  addEventListener('pointerup', e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) choose(dx < 0 ? 'no' : 'yes');
    else if (dy < -60 && -dy > Math.abs(dx) * 1.5) choose('deal');
  });
  addEventListener('pointercancel', () => { swipe = null; });

  return {
    get active() { return active; },
    // hint = game.hint(card)
    show(card, seconds, hint) {
      const mark = (b, t, n) => { const c = b.querySelector('.cost'); c.textContent = t; c.dataset.n = n; };
      if (hint) {
        mark(bNo, hint.eye ? `${tr('눈치')} ${'▲'.repeat(hint.eye)}` : tr('눈치 그대로'), hint.eye);
        mark(bYes, hint.rounds ? `${tr('일감')} ${'■'.repeat(hint.rounds)}` : tr('일감 없음'), hint.rounds);
        mark(bDeal, tr(['거의 안 통함', '반반', '잘 통함'][hint.deal]), hint.deal);
      }
      who.textContent = `${card.person?.name ?? card.who} · ${card.person?.team ?? ''}`;
      if (hint?.mood) { const m = document.createElement('b'); m.className = hint.mood > 0 ? 'ally' : 'foe'; m.textContent = tr(hint.mood > 0 ? '내 편' : '앙심'); who.append(m); }
      text.textContent = card.text;
      bNo.querySelector('.label').textContent = card.no;
      bYes.querySelector('.label').textContent = card.yes;
      bDeal.hidden = !card.deal;
      if (card.deal) bDeal.querySelector('.label').textContent = card.deal;
      btns.classList.toggle('three', !!card.deal);
      box.classList.toggle('press', !!card.pressed);
      for (const b of [bNo, bYes, bDeal]) b.classList.remove('picked');
      btns.classList.remove('done');
      limit = left = seconds; age = 0; active = true;
      tickAt = Math.min(1.2, seconds * 0.6);
      bar.style.transform = 'scaleX(1)';
      box.style.setProperty('--ch', `${btns.offsetHeight}px`);          // 버튼이 두 줄이 돼도 말풍선이 가려지지 않게 그 위에 얹음
      box.classList.add('on'); btns.classList.add('on');
    },
    hide() {
      active = false;
      box.classList.remove('on'); btns.classList.remove('on');
    },
    update(dt) {
      if (!active) return;
      age += dt; left -= dt;
      bar.style.transform = `scaleX(${Math.max(0, left / limit).toFixed(4)})`;
      if (left <= 0) choose('timeout');
      else if (left <= tickAt) { tickAt -= 0.4; onTick?.(); }
    },
  };
}
