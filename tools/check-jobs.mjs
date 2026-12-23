// 부탁 카드마다 할 일이 모자라지 않은지 확인: node tools/check-jobs.mjs
// 카드의 일감 수(RULES.rounds)만큼 jobs.js 에 적혀 있고, 거기 적힌 게임이 정말 있는지 본다. 빠진 게 있으면 목록을 찍고 1로 끝난다.
import { createServer } from 'vite';

globalThis.localStorage = { getItem: () => 'ko', setItem() {} };
globalThis.document = { documentElement: {} }; globalThis.addEventListener = () => {};
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { DATA, RULES } = await vite.ssrLoadModule('/src/game.js'), { JOBS } = await vite.ssrLoadModule('/src/micro/jobs.js'), { GAMES } = await vite.ssrLoadModule('/src/micro/index.js');
const bad = [], used = {};
for (const c of DATA.cards) {
  const need = RULES.rounds[c.type][(c.level || 1) - 1], list = JOBS[c.id] || [];
  if (list.length < need) bad.push(`${c.id}: 일감 ${need}개인데 ${list.length}개만 적힘`);
  for (const [id, ko, en] of list) { used[id] = (used[id] || 0) + 1; if (!GAMES[id]) bad.push(`${c.id}: 없는 게임 ${id}`); if (!ko || !en) bad.push(`${c.id}: ${id} 문구가 빠짐`); }
}
for (const id in JOBS) if (!DATA.cards.some(c => c.id === id)) bad.push(`${id}: 없는 카드`);
for (const id in GAMES) if (!used[id] && id !== 'eyes' && id !== 'slack') bad.push(`${id}: 어떤 부탁에도 안 나오는 게임`);
console.log(Object.entries(used).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · '));
console.log(bad.length ? bad.join('\n') : `이상 없음 (카드 ${DATA.cards.length}장, 게임 ${Object.keys(GAMES).length}종)`);
await vite.close(); process.exitCode = bad.length ? 1 : 0;
