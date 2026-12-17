// 난이도 시뮬레이션: node tools/sim.mjs [판 수]
// 실제 src/game.js 규칙과 src/cards.json 을 그대로 써서 플레이어 유형별 퇴근 성공률을 낸다.
// 말 걸기 흐름 시간은 talk.js / main.js 기준 근사: 첫 부탁 2.5초 → 깜짝 등장 뒤 0.6초 말없이 → 고르기 → 반응 → 돌아섬 → max(쉬는 간격, 1초)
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
  const fx = g.effect(card, choice);
  return { work: g.work + fx.work, eye: g.eye + fx.eye };
}
// 잘하는 판단: 고른 뒤 더 높은 쪽 게이지가 낮아지는 쪽 (업무는 저절로 빠지니 조금 덜 무섭게 봄)
// 협상은 기대값으로: 통할 확률 × 통한 뒤 + 안 통할 확률 × (눈치 오른 뒤 다시 물을 때 더 나은 쪽)
const scoreOf = a => Math.max(a.work * 0.92, a.eye) + (a.work + a.eye) * 0.01;
function wise(g, card) {
  const score = c => scoreOf(after(g, card, c));
  const opts = { yes: score('yes'), no: score('no') };
  if (card.deal) {
    const p = card.person?.deal ?? 0.5, fail = g.failEye(card), press = { ...card, pressed: true };
    const retry = Math.min(...['yes', 'no'].map(c => { const fx = g.effect(press, c); return scoreOf({ work: g.work + fx.work, eye: g.eye + fail + fx.eye }); }));
    opts.deal = p * score('deal') + (1 - p) * retry;
  }
  return Object.entries(opts).sort((a, b) => a[1] - b[1])[0][0];
}
function wiseRetry(g, card) { return scoreOf(after(g, card, 'yes')) <= scoreOf(after(g, card, 'no')) ? 'yes' : 'no'; }
const randomPick = card => { const o = card.deal ? ['yes', 'no', 'deal'] : ['yes', 'no']; return o[Math.random() * o.length | 0]; };

const PLAYERS = {
  '정답만 고름 (늘 최선, 빠름)': { rt: [0.45, 0.8], miss: 0 },
  '꽤 잘함 (실수 10%)':        { rt: [0.5, 1.1], miss: 0.10 },
  '보통 실력 (가끔 틀림)':      { rt: [0.55, 1.3], miss: 0.25 },
  '거절 위주 (무서운 부탁만 수락)': { rt: [0.5, 0.9], rule: c => c.type === 'scary' ? 'yes' : 'no' },
  '거절 위주 (대표만 수락)':   { rt: [0.5, 0.9], rule: c => c.who === '대표' ? 'yes' : 'no' },
  '항상 수락':                  { rt: [0.5, 0.9], fixed: 'yes' },
  '항상 거절':                  { rt: [0.5, 0.9], fixed: 'no' },
};

function play(p) {
  const g = createGame();
  let dull = 0, early = RULES.length * 0.2, peak60 = 0, asked60 = 0, close = 0, wasClose = false, deals = 0, dealOk = 0; const count = {};   // 첫 1분 최고 게이지·부탁 수, 아슬아슬(85% 넘었다가 살아남) 횟수
  const step = sec => { for (let t = 0; t < sec && !g.ending; t += 0.05) {
    g.update(Math.min(0.05, sec - t));
    const top = Math.max(g.work, g.eye);
    if (g.t <= early) { peak60 = Math.max(peak60, top); if (top < 35) dull += 0.05; }
    if (top >= 85) wasClose = true; else if (wasClose && top < 60) { close++; wasClose = false; }
  } };
  step(2.5);
  while (!g.ending) {
    const card = g.draw(g.pickWho());
    step(0.6);
    if (g.ending) break;
    const limit = g.limit, rt = rand(...p.rt);
    let choice;
    if (rt > limit) { step(limit); choice = 'timeout'; }
    else {
      step(rt);
      choice = p.fixed || (p.rule ? p.rule(card) : Math.random() < p.miss ? randomPick(card) : wise(g, card));
    }
    if (g.ending) break;
    let moved = card;
    if (choice === 'deal') {
      const r = g.deal(card); deals++; if (r.ok) dealOk++;
      if (r.ok || g.ending) { if (g.t <= early) asked60++; if (g.ending) break; step(g.react); step(Math.max(g.nextGap(), 1)); continue; }
      step(RULES.deal.wait);
      if (g.ending) break;
      moved = r.press;
      const lim = g.pressLimit, rt2 = rand(...p.rt);
      if (rt2 > lim) { step(lim); choice = 'timeout'; }
      else { step(rt2); choice = Math.random() < p.miss ? (Math.random() < 0.5 ? 'yes' : 'no') : wiseRetry(g, moved); }
      if (g.ending) break;
    }
    count[choice] = (count[choice] || 0) + 1;
    g.answer(moved, choice);
    if (g.t <= early) asked60++;
    if (Math.max(g.work, g.eye) >= 85) wasClose = true;
    if (g.ending) break;
    step(g.react);
    step(Math.max(g.nextGap(), 1));
  }
  return { ending: g.ending, t: g.t, asked: g.result().asked, dull, peak60, asked60, close, deals, dealOk, count };
}

for (const [name, p] of Object.entries(PLAYERS)) {
  const c = { success: 0, marked: 0, burnout: 0 }; let tEnd = 0, asked = 0, peak = 0, dullSum = 0, a60 = 0, close = 0, dead60 = 0, deals = 0, dealOk = 0; const pick = {};
  for (let i = 0; i < N; i++) {
    const r = play(p); c[r.ending]++; tEnd += r.t; asked += r.asked;
    peak += r.peak60; dullSum += r.dull; a60 += r.asked60; close += r.close; if (r.t < RULES.length * 0.2) dead60++;
    deals += r.deals; dealOk += r.dealOk; for (const [k, v] of Object.entries(r.count)) pick[k] = (pick[k] || 0) + v;
  }
  const pct = k => (c[k] / N * 100).toFixed(1).padStart(5) + '%';
  console.log(`${name.padEnd(22)} 퇴근 ${pct('success')} · 찍힘 ${pct('marked')} · 번아웃 ${pct('burnout')} · 평균 ${(tEnd / N).toFixed(0)}초에 끝 · 부탁 ${(asked / N).toFixed(0)}번`);
  const tot = deals + Object.values(pick).reduce((a, b) => a + b, 0) - (deals - dealOk), pc = n => (n / Math.max(1, tot) * 100).toFixed(0) + '%';
  console.log(`${''.padEnd(24)}부탁 중: 끝내 수락 ${pc(pick.yes || 0)} · 끝내 거절 ${pc(pick.no || 0)} · 협상 시도 ${pc(deals)} (통함 ${deals ? (dealOk / deals * 100).toFixed(0) : 0}%)`);
  console.log(`${''.padEnd(24)}첫 20%(초반): 부탁 ${(a60 / N).toFixed(1)}번 · 최고 게이지 ${(peak / N).toFixed(0)}% · 초반에 끝 ${(dead60 / N * 100).toFixed(1)}% · 아슬아슬 ${(close / N).toFixed(1)}번/판 · 심심한(35%↓) 시간 ${(dullSum / N).toFixed(1)}초`);
}
