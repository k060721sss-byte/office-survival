// 난이도 시뮬레이션: node tools/sim.mjs [판 수]
// 실제 src/game.js 규칙과 src/cards.json 을 그대로 써서 플레이어 유형별 퇴근 성공률을 낸다.
// 말 걸기 흐름 시간은 talk.js / main.js 기준 근사: 첫 부탁 6초 → 깜짝 등장 뒤 0.6초 말없이 → 고르기 → 반응 → 돌아섬 → max(쉬는 간격, 1초)
import { readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const cards = readFileSync(new URL('cards.json', root), 'utf8');
const src = readFileSync(new URL('game.js', root), 'utf8')
  .replace(/import DATA from '\.\/cards\.json';/, `const DATA = ${cards};`);
const { createGame, RULES } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const DATA = JSON.parse(cards);

const N = +process.argv[2] || 2000;
const rand = (a, b) => a + Math.random() * (b - a);

// 고른 뒤 게이지가 어떻게 될지 (인물 배율 포함)
function after(g, card, choice) {
  const fx = card.fx[choice], w = card.person?.weight ?? {};
  return { work: g.work + (fx.work || 0) * (w.work ?? 1), eye: g.eye + (fx.eye || 0) * (w.eye ?? 1) };
}
// 잘하는 판단: 고른 뒤 더 높은 쪽 게이지가 낮아지는 쪽 (업무는 저절로 빠지니 조금 덜 무섭게 봄)
function wise(g, card) {
  const score = c => { const a = after(g, card, c); return Math.max(a.work * 0.92, a.eye) + (a.work + a.eye) * 0.01; };
  return score('yes') <= score('no') ? 'yes' : 'no';
}

const PLAYERS = {
  '정답만 고름 (늘 최선, 빠름)': { rt: [0.45, 0.8], miss: 0 },
  '보통 실력 (가끔 틀림)':      { rt: [0.55, 1.3], miss: 0.25 },
  '항상 수락':                  { rt: [0.5, 0.9], fixed: 'yes' },
  '항상 거절':                  { rt: [0.5, 0.9], fixed: 'no' },
};

function play(p) {
  const g = createGame();
  const step = sec => { for (let t = 0; t < sec && !g.ending; t += 0.05) g.update(Math.min(0.05, sec - t)); };
  step(6);
  while (!g.ending) {
    const card = g.draw(g.pickWho());
    step(0.6);
    if (g.ending) break;
    const limit = g.limit, rt = rand(...p.rt);
    let choice;
    if (rt > limit) { step(limit); choice = 'timeout'; }
    else {
      step(rt);
      choice = p.fixed || (Math.random() < p.miss ? (Math.random() < 0.5 ? 'yes' : 'no') : wise(g, card));
    }
    if (g.ending) break;
    g.answer(card, choice);
    if (g.ending) break;
    step(g.react);
    step(Math.max(g.nextGap(), 1));
  }
  return { ending: g.ending, t: g.t, asked: g.result().asked };
}

for (const [name, p] of Object.entries(PLAYERS)) {
  const c = { success: 0, marked: 0, burnout: 0 }; let tEnd = 0, asked = 0;
  for (let i = 0; i < N; i++) { const r = play(p); c[r.ending]++; tEnd += r.t; asked += r.asked; }
  const pct = k => (c[k] / N * 100).toFixed(1).padStart(5) + '%';
  console.log(`${name.padEnd(22)} 퇴근 ${pct('success')} · 찍힘 ${pct('marked')} · 번아웃 ${pct('burnout')} · 평균 ${(tEnd / N).toFixed(0)}초에 끝 · 부탁 ${(asked / N).toFixed(0)}번`);
}
