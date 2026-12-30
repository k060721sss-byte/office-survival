// 미니 업무 자동 시험 (games-think.js · games-hands.js 의 aim() 을 따라 사람 빠르기로 해 봄).
//   npx vite --port 4322 를 켜 둔 채: node tools/play-micro.mjs [판 수] [게임,게임…]
//   단계(0·2·4·6)마다 통과율과 쓴 시간(제한시간 대비 %)을 찍는다. think = 보고 생각하는 시간(초)을 사람처럼 더함. 화면 밖으로 나간 조각도 알려 줌
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(`${execSync('npm root -g').toString().trim()}/playwright`); }
const N = +process.argv[2] || 12, only = process.argv[3]?.split(',');
const VPS = { 폰: [375, 553], 긴폰: [393, 760], PC: [1280, 760] };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function run([w, h], lang) {
  const c = await b.newContext({ viewport: { width: w, height: h } }); await c.route(/googletagmanager|5bunman\.kr|supabase/, r => r.abort());
  await c.addInitScript(l => { localStorage.setItem('5bunman.lang', l); }, lang);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://localhost:4322/'); await p.waitForFunction(() => window.__dev && document.getElementById('load').hidden, null, { timeout: 90000 });
  const out = await p.evaluate(async ([N, only]) => {
    const D = window.__dev; D.paused = true; const m = D.micro, root = document.getElementById('micro'), stage = root.querySelector('.stage'), res = {}, DT = 1 / 60;
    const { THINK } = await import('/src/micro/games-think.js'), { HANDS } = await import('/src/micro/games-hands.js');
    // 읽고 생각하는 시간(초): 처음 한 번 / 누를 때마다
    const think = { sort: [0.5, 0.45], simon: [0, 0.22], phone: [0.4, 0.12], pwd: [2.3, 0], seat: [0.5, 0.4], count: [2.2, 0], pairs: [0, 0.3], like: [0.4, 0.25], meet: [1.8, 0], budget: [2.6, 0.5], approve: [0.7, 0.35], cable: [0.4, 0.2], aircon: [0.3, 0.14], fly: [0.4, 0.2] };
    const seen = {}, LAG = ['tray', 'laser', 'catch'];      // 계속 따라가는 업무는 눈에서 손까지 0.18초 늦게
    for (const id of only || [...Object.keys(THINK), ...Object.keys(HANDS)]) for (const level of [0, 2, 4, 6]) {
      let win = 0, used = 0; const why = {};
      for (let k = 0; k < N; k++) {
        let r = null; m.log[id] = { n: 3, ok: 1 }; m.play(id, { level, speed: 1 + level * 0.16, who: '팀장', label: 'test', mess: false }).then(v => { r = v; });
        const s = m.state, { c, game } = s, [t0, t1] = think[id] || [0.35, 0.05]; let x = 0, y = 0, down = false, wait = t0 * (0.8 + Math.random() * 0.5), spent = 0; const q0 = [];
        const ev = (type) => { const q = stage.getBoundingClientRect(); const e = new PointerEvent(type, { bubbles: true, cancelable: true, clientX: q.left + q.width / 2 + x * c.u, clientY: q.top + q.height / 2 + y * c.u, pointerId: 1 }); (type === 'pointerup' ? window : root).dispatchEvent(e); };
        for (let i = 0; i < 60 * 16 && m.state === s && !r; i++) {
          if (s.phase === 'play') { spent += DT; wait -= DT;
            if (k === 0 && i % 20 === 0) for (const n of stage.children) { if (n.classList.contains('hand')) continue; const a = n.getBoundingClientRect(), q = stage.getBoundingClientRect(), o = Math.max(q.left - a.left, a.right - q.right) / c.u, oy = Math.max(q.top - a.top, a.bottom - q.bottom) / c.u; if ((o > 1.5 || oy > 1.5) && getComputedStyle(n).opacity > 0.1) { const key = `${id} .${n.className.split(' ')[0]}`; seen[key] = Math.max(seen[key] || 0, +Math.max(o, oy).toFixed(1)); } }
            let a = wait > 0 ? null : game.aim?.(); if (LAG.includes(id)) { q0.push(a); a = q0.length > 11 ? q0.shift() : null; }
            if (a) { const v = 210 * DT, d = Math.hypot(a[0] - x, a[1] - y), hold = a[2]; const q = Math.min(1, v / (d || 1)); if (d > 0.3) { x += (a[0] - x) * q + (hold ? (Math.random() - 0.5) * 0.9 : 0); y += (a[1] - y) * q + (hold ? (Math.random() - 0.5) * 0.9 : 0); ev('pointermove'); }
              if (hold === true && !down && d < 6) { down = true; ev('pointerdown'); } else if (hold === false && down) { down = false; ev('pointerup'); }
              else if (hold === undefined && d < 2) { x += (Math.random() - 0.5) * 3; y += (Math.random() - 0.5) * 3; ev('pointerdown'); ev('pointerup'); wait = 0.12 + t1 * (0.7 + Math.random() * 0.6); } } }
          m.update(DT); if (r) break; if (i % 30 === 0) await null;
        }
        for (let i = 0; i < 200 && !r; i++) { m.update(DT); await null; } if (down) ev('pointerup');
        if (r?.win) { win++; used += spent / s.limit; } else why[r?.why || '안 끝남'] = (why[r?.why || '안 끝남'] || 0) + 1; m.cancel();
      }
      (res[id] ??= []).push(`L${level} ${String(Math.round(win / N * 100)).padStart(3)}%/${win ? Math.round(used / win * 100) : '-'}%${win < N * 0.7 ? ` (${Object.entries(why).map(([a, q]) => `${a}${q}`).join(', ')})` : ''}`);
    }
    return { res, seen };
  }, [N, only]);
  await c.close(); return { ...out, errs };
}
const all = await Promise.all(Object.entries(VPS).map(async ([k, v]) => [k, await run(v, k === '긴폰' ? 'en' : 'ko')]));
for (const [k, r] of all) { console.log(`== ${k}`); for (const id in r.res) console.log(id.padEnd(8), r.res[id].join(' · ')); if (Object.keys(r.seen).length) console.log('무대 밖:', JSON.stringify(r.seen)); if (r.errs.length) console.log('오류:', [...new Set(r.errs)].slice(0, 5)); }
await b.close();
