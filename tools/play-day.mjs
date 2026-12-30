// 하루를 처음부터 끝까지 자동으로 돌리기: node tools/play-day.mjs [판 수]   (먼저 npx vite --port 4322)
//   완주: 게이지를 보고 고르고 업무는 대부분 해냄 → 18시 달리기까지 가서 퇴근하는지
//   마구: 아무 데나, 아무 때나, 아무 키나 누름 → 어디서든 엔딩까지 가는지 (30초 동안 아무 변화가 없으면 '멈춤')
//   끝나면 엔딩·시각·한 업무 수·방해·"하나만 더"·멈춤·오류를 적는다
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright'); }

const N = +process.argv[2] || 2, VP = { 폰: [375, 553], 폴드: [616, 716], PC: [1280, 720] };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function run(name, [w, h], mode, days, lang) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }); await c.route(/googletagmanager|5bunman\.kr|supabase/, r => r.abort());
  await c.addInitScript(l => { localStorage.setItem('5bunman.lang', l); }, lang);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await p.goto('http://localhost:4322/'); await p.waitForFunction(() => window.__dev && document.getElementById('load').hidden, null, { timeout: 90000 });
  const out = await p.evaluate(async ([mode, days, N]) => {
    const D = window.__dev; D.paused = true; const rows = [], R = Math.random, $ = id => document.getElementById(id);
    const vis = id => { const n = $(id); return n.checkVisibility() && getComputedStyle(n).pointerEvents !== 'none' && !n.disabled; };
    for (const day of days) for (let k = 0; k < N; k++) {
      D.start(day); const cards = [], seen = { jobs: 0, mess: 0, more: 0 }; let t = 0, still = 0, was = '', state = null, note = false, stuck = '', card = null, wait = 0.5;
      while (D.mode === 'play' && t < 900) {
        await D.step(0.1, false); t += 0.1; const g = D.game, s = D.micro.state;
        if (D.card !== card) { card = D.card; if (card && !card.pressed && !card.dealt) cards.push(card.id); }
        if (s && s !== state) { seen.jobs++; if (s.messKind) seen.mess++; } state = s;
        const n = D.micro.active && !s; if (n && !note && !document.querySelector('.scold-list li')) seen.more++; note = n;
        const sig = `${g.s.beat}|${s?.id}|${s?.phase}|${card?.text}|${g.s.log.length}|${n}|${D.run.on ? D.run.left.toFixed(2) : ''}`; still = sig === was ? still + 0.1 : 0; was = sig;
        if (still > 30) { stuck = sig; break; }
        if ((wait -= 0.1) > 0) continue;
        if (mode === '완주') {
          if (s?.phase === 'play' && s.t > 0.8) { if (s.id === 'slack') { if (s.t > 2.5) s.c.win(); else s.c.value = 2; } else if (R() < 0.93) s.c.win(); else s.c.lose('시험'); }
          else if (!s && vis('bYes')) { const c = D.card, h = g.hint(c), v = c.gift ? (c.type === 'bonus' || g.work > g.eye ? 'bYes' : 'bNo') : c.deal && h.deal === 2 && vis('bDeal') ? 'bDeal' : g.work + h.rounds * 13 <= g.eye + h.eye * 12 ? 'bYes' : 'bNo'; $(v).click(); wait = 0.4; }
          else if (D.run.on) { const st = D.run.state, r = st.rows.find(q => st.z - q.z > 0.4); if (r) { const bad = r.men.filter(m => !m.help).map(m => m.lane), free = [0, 1, 2].filter(l => !bad.includes(l)).sort((a, z) => Math.abs(a - st.lane) - Math.abs(z - st.lane))[0]; if (free !== st.lane) D.run.dodge(Math.sign(free - st.lane)); } }
        } else {
          for (let i = 0; i < 1 + R() * 3; i++) {
            const x = R() * innerWidth, y = R() * innerHeight, el = document.elementFromPoint(x, y) || document.body, o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1 };
            if (el.closest('.sound, a')) continue; const z = R();
            if (z < 0.55) { el.dispatchEvent(new PointerEvent('pointerdown', o)); if (R() < 0.8) el.dispatchEvent(new PointerEvent('pointerup', o)); el.click?.(); }
            else if (z < 0.75) el.dispatchEvent(new PointerEvent('pointermove', o));
            else if (z < 0.8) el.dispatchEvent(new PointerEvent('pointercancel', o));
            else { const key = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'Escape', '1', '2', '3'][R() * 10 | 0]; dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); if (R() < 0.8) dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true })); }
          }
          wait = R() * 0.7;
        }
      }
      const g = D.game; let end = stuck ? '멈춤 ' + stuck : g.ending || '시간 초과'; const at = `${Math.floor(g.hour)}시`, sc = g.score();
      if (!stuck) { await D.step(6, false); if ($('result').hidden) end += ' (결과 화면 안 뜸)'; if (D.micro.active || $('micro').querySelector('.stage').children.length) end += ' (업무 창이 남음)'; }
      rows.push(`${day + 1}일째 ${end} ${at} ${sc}점 · 업무 ${seen.jobs}(방해 ${seen.mess}, 하나 더 ${seen.more}) · 협상 ${g.s.deals} · 겹친 부탁 ${cards.length - new Set(cards).size} · ${Math.round(t)}초`);
    }
    return rows;
  }, [mode, days, N]).catch(e => [`실패 ${e}`]);
  await c.close(); return `== ${mode} · ${name} · ${lang}\n${out.join('\n')}${errs.length ? `\n오류: ${[...new Set(errs)].slice(0, 5).join(' / ')}` : ''}`;
}
const all = await Promise.all([run('폰', VP.폰, '완주', [0, 2, 4], 'ko'), run('PC', VP.PC, '완주', [1, 3], 'en'), run('폰', VP.폰, '마구', [0, 1, 4], 'ko'), run('폴드', VP.폴드, '마구', [2, 3], 'en')]);
console.log(all.join('\n')); await b.close();
