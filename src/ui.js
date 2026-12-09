// 화면 위 글자·버튼 (HANDOFF 6장)
//   HUD : 왼쪽 위 시계 + 업무량/눈치 게이지 (바 + 퍼센트)
//   ask : 마주봤을 때 말풍선(이름·소속·부탁·제한시간 바) + 아래 좌우 버튼 (왼쪽 거절 회색 / 오른쪽 수락 파랑, 위치·색 고정)
// 정답·오답 표시는 절대 없음 (HANDOFF 2-4): 고른 뒤 바뀌는 건 게이지뿐.

const $ = id => document.getElementById(id);

// 9.0~18.0 → "오전 9:00"
export function formatTime(hour) {
  const h = Math.floor(hour), m = Math.floor((hour % 1) * 60);
  return `${h < 12 ? '오전' : '오후'} ${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`;
}

export function createHud() {
  const clock = $('hudClock'), work = $('gWork'), eye = $('gEye'), pWork = $('pWork'), pEye = $('pEye');
  let shown = '', shownW = -1, shownE = -1;
  return {
    update(hour, workV, eyeV) {
      const txt = formatTime(hour);
      if (txt !== shown) { clock.textContent = txt; shown = txt; }
      const w = Math.round(workV), e = Math.round(eyeV);        // 숫자는 퍼센트로도 보여 줌 (사용자 확정: 바만 있던 걸 바꿈)
      if (w !== shownW) { pWork.textContent = `${w}%`; shownW = w; }
      if (e !== shownE) { pEye.textContent = `${e}%`; shownE = e; }
      work.style.transform = `scaleX(${(workV / 100).toFixed(4)})`;
      eye.style.transform = `scaleX(${(eyeV / 100).toFixed(4)})`;
      work.parentElement.classList.toggle('high', workV > 75);
      eye.parentElement.classList.toggle('high', eyeV > 75);
    },
  };
}

// onTick: 제한시간이 얼마 안 남았을 때 째깍 (효과음용)
export function createAsk(onChoose, onTick) {
  const box = $('ask'), who = box.querySelector('.who'), text = box.querySelector('.text'), bar = box.querySelector('.time i');
  const btns = $('choices'), bNo = $('bNo'), bYes = $('bYes');
  let active = false, left = 0, limit = 1, age = 0, tickAt = 0;

  function choose(choice) {
    if (!active || (choice !== 'timeout' && age < 0.15)) return;   // 뜨자마자 실수로 눌리는 것 방지
    active = false;
    btns.classList.add('done');
    if (choice !== 'timeout') (choice === 'no' ? bNo : bYes).classList.add('picked');
    onChoose(choice);
  }

  bNo.addEventListener('click', () => choose('no'));
  bYes.addEventListener('click', () => choose('yes'));
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft') choose('no');
    else if (e.key === 'ArrowRight') choose('yes');
  });
  // 폰: 화면을 왼쪽/오른쪽으로 쓸어 넘겨도 고를 수 있음 (HANDOFF 5-1)
  let swipe = null;
  addEventListener('pointerdown', e => { swipe = active && e.pointerType !== 'mouse' ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  addEventListener('pointerup', e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) choose(dx < 0 ? 'no' : 'yes');
  });
  addEventListener('pointercancel', () => { swipe = null; });

  return {
    get active() { return active; },
    show(card, seconds) {
      who.textContent = `${card.person?.name ?? card.who} · ${card.person?.team ?? ''}`;
      text.textContent = card.text;
      bNo.querySelector('.label').textContent = card.no;
      bYes.querySelector('.label').textContent = card.yes;
      bNo.classList.remove('picked'); bYes.classList.remove('picked');
      btns.classList.remove('done');
      limit = left = seconds; age = 0; active = true;
      tickAt = Math.min(1.2, seconds * 0.6);
      bar.style.transform = 'scaleX(1)';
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
