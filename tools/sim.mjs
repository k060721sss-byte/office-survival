// 난이도 시뮬레이션: node tools/sim.mjs [판 수] [again]
// 실제 src/game.js 규칙을 그대로 돌려 "플레이어 유형 × 요일"별 퇴근 성공률·점수를 낸다. 화면이 없는 부분(미니 업무·루팡·복도)은 솜씨에 따른 확률로 대신한다.
import { createServer } from 'vite';

const N = +process.argv[2] || 1000, AGAIN = process.argv[3] === 'again';   // again = 이미 퇴근해 본 요일로
globalThis.localStorage = { getItem: () => 'ko', setItem() {} };
globalThis.document = { documentElement: {} }; globalThis.addEventListener = () => {};
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { createGame, DAYS } = await vite.ssrLoadModule('/src/game.js');

// 솜씨: 미니 업무 성공률 = win - drop × 난이도² (사람처럼 실수하는 자동 플레이로 잰 값), 시선 피하기, 루팡(쉬는 초·들킬 확률), 복도에서 부딪히는 수
const SKILL = {
  서툼: { win: 0.88, drop: 0.025, eyes: 0.6, slack: 2.6, caught: 0.3, hits: 2.2 },
  보통: { win: 0.98, drop: 0.013, eyes: 0.78, slack: 3.6, caught: 0.15, hits: 1.2 },
  능숙: { win: 0.99, drop: 0.005, eyes: 0.92, slack: 4.6, caught: 0.05, hits: 0.4 },
};
// 판단: 언제나 수락 / 언제나 거절 / 아무거나 / 두 게이지를 저울질
const MIND = {
  '늘 수락': () => 'yes', '늘 거절': () => 'no', 아무거나: (g, c) => ['yes', 'no', c.deal ? 'deal' : 'yes'][Math.random() * 3 | 0],
  저울질(g, c) {
    if (c.gift) return c.type === 'bonus' || g.work > g.eye ? 'yes' : 'no';
    const h = g.hint(c), yes = g.work + h.rounds * 10, no = g.eye + h.eye * 9;
    if (c.deal && h.deal === 2 && h.rounds + h.eye >= 2) return 'deal';
    return yes <= no ? 'yes' : 'no';
  },
};
function play(day, k, mind) {
  const g = createGame(day, AGAIN), roll = p => Math.random() < p;
  while (!g.ending && g.now !== 'run') {
    if (g.now === 'slack') { g.slack(k.slack); if (roll(k.caught)) g.caught(); } else {
      let c = g.draw(g.pickWho()), v = mind(g, c);
      if (v === 'deal') { const r = g.deal(c); c = r.ok ? r.card : r.press; v = r.ok ? 'yes' : mind(g, c); if (v === 'deal') v = 'yes'; }
      if (!g.ending && v === 'no') { const r = g.refuse(c); if (r.dodge && !g.ending) g.dodged(c, roll(k.eyes)); }
      else if (!g.ending) {
        const job = () => { const ok = roll(Math.max(0.15, k.win - k.drop * g.level ** 2)); g.round(c, ok); return ok; };
        let all = true;
        for (let i = g.accept(c); i > 0 && !g.ending; i--) all = job() && all;
        if (all && !g.ending && g.extra(c)) g.extraDone(job());
      }
    }
    g.next();
  }
  for (let i = k.hits; i > 0 && !g.ending; i--) if (i >= 1 || roll(i)) g.hit();
  g.escape(); return g;
}
for (const [m, mind] of Object.entries(MIND)) for (const [s, k] of Object.entries(SKILL)) {
  const cells = DAYS.map((_, d) => { const all = Array.from({ length: N }, () => play(d, k, mind)), out = all.filter(g => g.ending === 'success').length, burn = all.filter(g => g.ending === 'burnout').length;
    return `${String(Math.round(out / N * 100)).padStart(3)}% (번${String(Math.round(burn / N * 100)).padStart(2)}) ${String(Math.round(all.reduce((a, g) => a + g.score(), 0) / N)).padStart(3)}점`; });
  console.log(`${m} · ${s}`.padEnd(12), cells.join('  | '));
}
await vite.close();
