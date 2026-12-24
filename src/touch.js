// 손가락 오작동 막기: 누르려던 버튼이 아니면 눌리지 않게
//   폰 브라우저는 버튼 근처를 눌러도 가까운 버튼을 누른 것으로 쳐 주고(손가락 보정), 연타하던 손가락은 막 뜬 화면의 버튼을 눌러 버림
//   → 손가락이 그 버튼 위(여유 SLOP)에서, 버튼이 뜨고 FRESH 가 지난 뒤에 닿았을 때만 click 을 통과시킴. 마우스·키보드·화면 낭독기는 그대로
const SLOP = 6;       // px
const FRESH = 400;    // ms

let press = null;     // 마지막 손가락 { x, y, t }
const shownAt = new Map();
const isShown = n => n.id === 'choices' ? n.classList.contains('on') : !n.hidden;

export function guardTouch() {
  const boxes = document.querySelectorAll('.screen, #choices'), was = new Map([...boxes].map(n => [n, isShown(n)]));
  const seen = new MutationObserver(list => {
    for (const { target: n } of list) { const on = isShown(n); if (on && !was.get(n)) shownAt.set(n, performance.now()); was.set(n, on); }
  });
  boxes.forEach(n => seen.observe(n, { attributes: true, attributeFilter: ['hidden', 'class'] }));

  addEventListener('pointerdown', e => { press = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  addEventListener('click', e => {
    const p = press, b = e.target.closest?.('button, a'); press = null;
    if (!p || !b || !e.detail) return;                          // detail 0 = 키보드·코드로 누름
    const r = b.getBoundingClientRect(), box = b.closest('.screen, #choices');
    const on = p.x > r.left - SLOP && p.x < r.right + SLOP && p.y > r.top - SLOP && p.y < r.bottom + SLOP;
    if (on && p.t - (shownAt.get(box) ?? -FRESH) >= FRESH) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}
