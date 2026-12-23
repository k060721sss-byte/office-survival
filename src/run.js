// 18시 칼퇴 달리기: 복도를 달려 엘리베이터까지. 옆 문에서 튀어나와 막아서는 동료들을 좌우로 피한다.
//   - 조작: ← → / 화면 왼쪽·오른쪽 누르기 / 좌우로 쓸기
//   - 부딪히면 붙잡혀서 눈치가 오르고 잠깐 느려짐 (판정은 main.js 의 onHit)
//   - 사이가 좋은 사람(rel ≥ HELP)은 막지 않고 벽에 붙어 길을 비켜 줌
//   - 도착하면 엘리베이터 안에서 뒤로 돌아 닫히는 문 사이로 네 사람을 본다 (퇴근 엔딩 장면)
import * as THREE from 'three';
import { HALL } from './scene/hall.js';
import { DATA, RULES } from './game.js';

const HELP = RULES.friend, ROW = 9, SEE = 17, TALK = 8.6;       // 비켜 주는 사이 / 줄 간격(m) / 이만큼 앞에서 튀어나옴 / 말을 검
const id = (cid, who) => { const c = DATA.cards.find(x => x.id === cid); return c && (who === '팀장' ? c.text : c[who]); };
// 모두 카드에 있는 대사 (음성 파일이 이미 있음)
const STOP = { 대표: ['x12', 'x15', 'm01'], 팀장: ['x11', 'x12', 'd01'], 대리: ['x11', 'x12', 'd01'], 인턴: ['x11', 'x10', 's05'] };
const GO = { 대표: ['t01'], 팀장: ['t01', 's16'], 대리: ['t01'], 인턴: ['t02'] };
const line = (t, who) => { const l = t[who].map(c => id(c, who)).filter(Boolean); return l[Math.random() * l.length | 0]; };

export function createRun({ hall, cam, cast, scene, sound, say, onHit }) {
  let on = false, st = null, res = null;
  const eul = new THREE.Euler(0, 0, 0, 'YXZ'), local = new THREE.Vector3();
  const WHO = Object.keys(cast), fogWas = { near: 0, far: 0, color: new THREE.Color() };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function start({ day, speed, rel }) {
    const n = 7 + Math.min(4, day);
    // 줄마다 막는 차선: 하나, 갈수록 둘
    const rows = []; let free = 1;
    for (let i = 0; i < n; i++) {
      const two = i > 1 && Math.random() < 0.35 + 0.1 * day;
      let block = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, two ? 2 : 1);
      if (!two && Math.random() < 0.75) block = [free];                    // 가만히 있으면 부딪히게
      free = [0, 1, 2].filter(l => !block.includes(l))[0]; if (!two && Math.random() < 0.5) free = [0, 1, 2].filter(l => !block.includes(l)).at(-1);
      rows.push({ z: -16 - i * ROW, lanes: block, men: [], hit: false, past: false });
    }
    let k = Math.random() * 4 | 0; for (const r of rows) for (const l of r.lanes) r.men.push({ who: WHO[k++ % 4], lane: l, t: -1, help: false });
    for (const r of rows) for (const m of r.men) m.help = rel[m.who] >= HELP && !r.men.some(o => o !== m && o.help);
    const end = rows.at(-1).z - 11;
    hall.lift.position.z = end; hall.doors(1); hall.root.visible = true;
    fogWas.near = scene.fog.near; fogWas.far = scene.fog.far; fogWas.color.copy(scene.fog.color);
    scene.fog.near = 12; scene.fog.far = 34; scene.fog.color.set(0x8d857a); scene.background.set(0x8d857a);
    for (const c of Object.values(cast)) { c.group.visible = false; c.lowerCup?.(true); c.react(null); }
    st = { rows, end, z: 0, lane: 1, x: 0, v: 0, top: 6.4 * (1 + (speed - 1) * 0.42), t: 0, slow: 0, shake: 0, hits: 0, phase: 'run', helped: 0, roll: 0, stepAt: 0, last: WHO.reduce((a, b) => (rel[b] < rel[a] ? b : a)) };
    on = true;
    return new Promise(ok => { res = ok; });
  }
  function dodge(d) { if (on && st.phase === 'run') { const l = Math.max(0, Math.min(2, st.lane + d)); if (l !== st.lane) { st.lane = l; sound.fx('swish'); } } }

  addEventListener('keydown', e => { if (!on || e.repeat) return; if (e.key === 'ArrowLeft') dodge(-1); else if (e.key === 'ArrowRight') dodge(1); });
  addEventListener('pointerdown', e => { if (on && !e.target.closest?.('.sound')) dodge(e.clientX < innerWidth / 2 ? -1 : 1); });

  function face(c, x, z, dt, lean = 0, big = 1.55, grab = 0, wide) {   // 사람 한 명을 자리에 놓고 나를 보게. big = 멀리서도 표정이 보이게 머리만 키움
    const g = c.group; g.visible = true; g.position.x = HALL.x + x; g.position.z = z;
    const dx = cam.position.x - g.position.x, dz = cam.position.z - g.position.z;
    g.rotation.set(lean, Math.atan2(dx, dz), 0); g.updateMatrixWorld(true);
    c.update(cam, dt); c.head.scale.multiplyScalar(big); c.grab(grab, Math.sin(st.t * 11 + x * 3) * 0.12, wide);
    c.group.worldToLocal(local.copy(cam.position)).sub(c.head.position);
    c.head.rotation.set(Math.max(-0.4, Math.min(0.5, Math.atan2(-local.y, Math.hypot(local.x, local.z)))) + c.pose.hx, Math.max(-0.7, Math.min(0.7, Math.atan2(local.x, local.z))) + c.pose.hy, c.pose.hz);
  }

  function update(dt) {
    if (!on) return;
    const s = st; s.t += dt;
    if (s.phase === 'run') {
      s.slow = Math.max(0, s.slow - dt);
      const want = s.slow > 0 ? s.top * 0.35 : s.top;
      s.v += (want - s.v) * Math.min(1, dt * (s.slow > 0 ? 14 : 2.6)); s.z -= s.v * dt;
      const tx = (s.lane - 1) * HALL.lane, px = s.x; s.x += (tx - s.x) * (1 - Math.exp(-dt * 13));
      s.roll += ((reduce ? 0 : (px - s.x) / Math.max(dt, 1e-3) * 0.012) - s.roll) * Math.min(1, dt * 12);
      if ((s.stepAt -= s.v * dt) <= 0) { s.stepAt = 1.35; sound.fx('foot'); }
      hall.shadows.forEach(o => { o.visible = false; });
      const used = new Set(); let sh = 0;
      for (const r of s.rows) {
        const d = s.z - r.z;                                   // 남은 거리
        if (d > SEE) break;
        if (d < -1.2) { if (!r.past) { r.past = true; for (const m of r.men) if (!used.has(m.who)) cast[m.who].group.visible = false; } continue; }
        for (const m of r.men) {
          if (used.has(m.who)) continue; used.add(m.who);
          const c = cast[m.who], home = (m.lane - 1) * HALL.lane, wall = (home < 0 || (home === 0 && r.z % 2) ? -1 : 1) * (HALL.w / 2 - 0.32);
          if (m.t < 0) { m.t = 0; c.group.position.y = 0; c.react(null); c.react(m.help ? 'yes' : 'no', m.help ? 0.6 : 0.8); }
          if (!r.said && d < TALK) { r.said = true; say(m.who, line(m.help ? GO : STOP, m.who)); }
          m.t += dt; const k = Math.min(1, m.t / 0.38), e = 1 - (1 - k) ** 3;
          const x = m.help ? wall : wall + (home - wall) * e;
          c.walk(dt, 1.5, m.help ? 0 : 1 - k * 0.7); face(c, x, r.z, dt, m.help ? 0 : 0.16, 1.55, m.help ? 0 : k);
          const o = hall.shadows[sh++ % 4]; o.visible = true; o.position.x = x; o.position.z = r.z;
          if (!m.help && !r.hit && d < 0.75 && d > -0.5 && Math.abs(s.x - x) < 0.62) {
            r.hit = true; s.hits++; s.slow = 0.55; s.shake = 0.09; sound.fx('thud'); sound.slam('no'); onHit(m.who);
            if (!on) return;
          }
        }
        if (d < -0.3 && !r.counted) { r.counted = true; if (r.men.some(m => m.help)) s.helped++; if (!r.hit) sound.fx('swish'); }
      }
      const left = s.z - s.end; hall.doors(left > 12 ? 1 : Math.max(0.5, left / 12));      // 다가가면 문이 닫히기 시작 → 아슬아슬하게 들어감
      if (left < 6) s.lane = 1;
      if (left < -1.0) { s.phase = 'in'; s.t = 0; sound.fx('ding'); gather(); res({ hits: s.hits, helped: s.helped }); }
      s.shake *= Math.exp(-dt * 7);
      const bob = reduce ? 0 : Math.sin(s.z * 2.3);
      cam.position.set(HALL.x + s.x * (cam.aspect < 0.8 ? 0.8 : 1) + bob * 0.02, 1.5 + Math.abs(bob) * 0.05 - (s.slow > 0 ? 0.06 : 0), s.z);
      eul.set(-0.05 + s.shake * Math.sin(s.t * 70), s.shake * Math.sin(s.t * 53), s.roll + bob * 0.006);
    } else {                                                   // 엘리베이터 안: 뒤로 돌아 문이 닫히는 걸 봄
      const turn = Math.min(1, s.t / 0.75), e = turn * turn * (3 - 2 * turn), k = Math.max(0, 1 - Math.max(0, s.t - 1.5) / 1.5);
      cam.position.set(HALL.x + s.x * (1 - e), 1.5, s.end - 1.0 + 0.1 * e);
      eul.set(-0.03 * e, Math.PI * e, 0); hall.doors(k * 0.95);
      Object.values(cast).forEach((c, i) => face(c, (i - 1.5) * 0.36, s.end + 0.5 + (i % 2) * 0.2, dt, 0.2, 1.25, i % 3 ? 0 : 0.62, 0.25));
      if (s.t - dt < 0.7 && s.t >= 0.7) say(s.last, line(STOP, s.last));                          // 닫히는 문 사이로 마지막 한마디
      if (s.t - dt < 3 && s.t >= 3) sound.fx('thud');
    }
    cam.quaternion.setFromEuler(eul);
    // look.js 가 매 프레임 줌을 되돌려 놓으므로 여기서 다시 맞춤
    const tall = cam.aspect < 0.8; cam.clearViewOffset(); cam.fov = s.phase === 'run' ? (tall ? 84 : 72) : tall ? 78 : 56; cam.updateProjectionMatrix();
  }
  function gather() { for (const c of Object.values(cast)) { c.group.position.y = 0; c.react(null); c.react('no', 1); } hall.shadows.forEach(o => { o.visible = false; }); }
  function stop() {
    if (!on) return; on = false; hall.root.visible = false;
    for (const c of Object.values(cast)) { c.group.visible = false; c.group.rotation.set(0, 0, 0); c.head.scale.setScalar(1); c.lowerCup?.(false); c.grab(0); c.react(null); }
    scene.fog.near = fogWas.near; scene.fog.far = fogWas.far; scene.fog.color.copy(fogWas.color); scene.background.copy(fogWas.color);
    st = null;
  }
  return { start, update, stop, dodge, get on() { return on; }, get state() { return st; }, get left() { return st ? Math.max(0, (st.z - st.end) / -st.end) : 1; } };
}
