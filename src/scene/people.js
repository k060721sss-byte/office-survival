// 배경 동료들: 자리에 앉아 일하는 사람, 복도를 걸어가는 사람.
// 핸드오프 기준 "뒷모습·멀리 있는 실루엣" 수준이라 얼굴은 코·눈썹 정도만 단순하게 넣는다.
// 기준 방향: 사람은 로컬 -z 를 바라본다. 원점 = 의자(앉은 사람) / 발밑(걷는 사람).
import * as THREE from 'three';
import { M, box, cyl, sph, add, seeded } from './helpers.js';

const Y = new THREE.Vector3(0, 1, 0);

// 눈치 분위기: u(0~1)가 오를수록 동료들이 자꾸 이쪽(내 자리)을 힐끔거리고 쳐다봄. main.js 가 매 프레임 u 를 정함
export const EYES = { u: 0, all: 0, snap: 0, pos: new THREE.Vector3(0, 1.15, 0.1) };   // snap > 0 이면 다들 홱 제자리로 (거절 장면 끝, 아무 일 없었다는 듯)
// 거절하면(EYES.all) 고개만 돌리는 게 아니라 의자째 홱 돌아 나를 정면으로 보고, 칸막이 뒤 사람(peek)은 몸을 일으켜 칸막이 위로 쳐다봄
export const STARE_POSE = { head: 1.1, rise: 0.28 };
// 무궁화꽃: 원한 품은 동료(watch)는 내가 안 볼 때만 슬금슬금 쳐다보고, 화면 가운데로 들어오면 들킴
// → 눈 마주침(look초, 3번째마다 longLook초) → 고개를 steps번 뚝뚝 끊어 돌림(turn초) → 혼자 미친 듯 타자(frantic초) → rest초 얌전히 → 다시 슬금슬금(creep초)
export const SNEAK = { look: 0.1, longLook: 1.1, longEvery: 3, turn: 0.25, steps: 3, frantic: 1.2, rest: [3, 5], creep: 2, caughtAt: 0.4, view: 0.7, away: 0.3 };   // caughtAt = 이만큼 돌아봤을 때부터 들킴, view = 화면 가운데 몇 %에 얼굴이 들어오면 들키나, away = 모니터에서 이만큼(라디안) 고개를 돌려야 들킴
const aim = new THREE.Vector3();
// root 기준 "앞(-z)"에서 몇 라디안 돌려야 내 자리가 보이는지
function toward(root, max) {
  aim.copy(EYES.pos); root.worldToLocal(aim);
  return Math.max(-max, Math.min(max, Math.atan2(-aim.x, -aim.z)));
}

// a → b 를 잇는 원기둥 (팔·다리)
function limb(parent, a, b, r1, r2, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = add(cyl(r2, r1, dir.length(), 14), mat, 0, 0, 0, parent);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  return m;
}
const v = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 머리 + 머리카락 ---------- */
// hairStyle: 'short' | 'bob' | 'long' | 'pony' | 'thin'
function buildHead(parent, o) {
  const R = 0.105 * (o.headScale || 1);
  const skin = M(o.skin, 0.62);
  const head = new THREE.Group(); parent.add(head);
  const h = add(sph(R, 32, 24), skin, 0, 0, 0, head); h.scale.set(0.82, 1, 0.92);
  for (const s of [-1, 1]) { const ear = add(sph(R * 0.2, 12, 8), skin, R * 0.82 * s, -0.005, 0.005, head); ear.scale.set(0.35, 1, 0.7); }
  // 얼굴은 아주 단순하게 (옆·멀리서 볼 때 덩어리처럼 보이지 않을 정도)
  add(sph(R * 0.16, 12, 8), skin, 0, -0.012, -R * 0.94, head).scale.set(0.7, 1, 1.1);       // 코
  const dark = M(0x2a1f1a, 0.6);
  for (const s of [-1, 1]) {
    add(sph(R * 0.07, 8, 6), dark, R * 0.3 * s, 0.012, -R * 0.83, head);                    // 눈
    add(box(R * 0.36, R * 0.06, R * 0.06), M(o.hair, 0.9), R * 0.32 * s, 0.035, -R * 0.83, head); // 눈썹
  }
  const hairM = M(o.hair, 0.88);
  const cap = (r, thetaLen, tilt, phiStart = 0, phiLen = Math.PI * 2) => {
    const m = add(new THREE.SphereGeometry(r, 32, 16, phiStart, phiLen, 0, thetaLen), hairM, 0, 0.004, 0.006, head);
    m.rotation.x = tilt; m.scale.set(0.86, 1, 0.97); return m;
  };
  // phi: 0=-x(왼), π/2=+z(뒤), π=+x(오른) → 앞(얼굴)을 비운 뒷머리 덮개
  const back = (thetaLen) => cap(R * 1.1, thetaLen, 0.15, -0.35, Math.PI + 0.7);
  switch (o.hairStyle) {
    case 'short': cap(R * 1.06, 1.75, 0.45); break;
    case 'bob': cap(R * 1.08, 1.5, 0.5); back(2.35); break;
    case 'long': {
      cap(R * 1.08, 1.5, 0.5); back(2.2);
      const p = add(box(R * 1.5, R * 2.6, R * 0.35), hairM, 0, -R * 1.25, R * 0.6, head); p.rotation.x = 0.12;
      break;
    }
    case 'pony': cap(R * 1.06, 1.7, 0.5); add(sph(R * 0.42, 16, 12), hairM, 0, R * 0.05, R * 1.08, head).scale.set(0.8, 1.2, 1); break;
    case 'thin': cap(R * 1.04, 1.1, 0.8).material = M(o.hair, 0.95); back(1.95).material = M(o.hair, 0.95); break;
  }
  if (o.glasses) {
    const metal = M(0x1f2124, 0.3, 0.6);
    for (const s of [-1, 1]) add(new THREE.TorusGeometry(R * 0.19, R * 0.025, 6, 20), metal, R * 0.3 * s, 0.01, -R * 0.95, head).scale.set(1.2, 0.85, 1);
  }
  return head;
}

/* ---------- 앉아서 일하는 사람 ---------- */
// o: { skin, hair, hairStyle, shirt, pants, build(0.9~1.15), glasses, seed }
export function seatedPerson(parent, o) {
  const rnd = seeded(o.seed || 11);
  const root = new THREE.Group(); root.userData.dynamic = true; parent.add(root);
  const W = o.build || 1;
  const shirt = M(o.shirt, 0.85), pants = M(o.pants || 0x2b2d33, 0.85), skin = M(o.skin, 0.6);

  // 다리 (고정)
  for (const s of [-1, 1]) {
    limb(root, v(0.09 * s, 0.52, 0.05), v(0.1 * s, 0.53, -0.36), 0.08 * W, 0.066 * W, pants);
    limb(root, v(0.1 * s, 0.5, -0.38), v(0.1 * s, 0.06, -0.42), 0.058, 0.048, pants);
    add(box(0.1, 0.06, 0.24), M(0x1a1a1c, 0.5), 0.1 * s, 0.03, -0.47, root);
  }

  // 상체 (엉덩이를 중심으로 기울어짐)
  const body = new THREE.Group(); body.position.set(0, 0.55, 0.06); root.add(body);
  const torso = add(cyl(0.17 * W, 0.15 * W, 0.52, 20), shirt, 0, 0.27, 0, body); torso.scale.z = 0.62;
  for (const s of [-1, 1]) add(sph(0.075 * W, 16, 12), shirt, 0.17 * W * s, 0.49, 0, body);
  add(cyl(0.045, 0.05, 0.09, 12), skin, 0, 0.57, 0, body);

  // 팔 (어깨를 중심으로 돌림 → 타자 칠 때 살짝 들썩)
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.18 * W * s, 0.48, 0); body.add(arm);
    limb(arm, v(0, 0, 0), v(0.02 * s, -0.26, -0.16), 0.056 * W, 0.048 * W, shirt);
    limb(arm, v(0.02 * s, -0.26, -0.16), v(-0.06 * s, -0.27, -0.46), 0.046 * W, 0.038, shirt);
    add(sph(0.036, 12, 8), skin, -0.065 * s, -0.27, -0.5, arm).scale.set(1, 0.6, 1.3);
    arms.push(arm);
  }

  const head = buildHead(body, o); head.position.set(0, 0.71, 0.0);

  // 가만히 있으면 마네킹 같아서: 타자 ↔ 잠깐 쉬기(기대기·두리번)를 번갈아 함
  let mode = 'type', timer = 2 + rnd() * 6, ph = rnd() * 10;
  let lean = 0, look = 0, lookT = 0;
  const baseRot = root.rotation.y, bodyY = body.position.y;
  let turn = null, swivel = 0, rise = 0;      // turn = 나를 정면으로 보려면 돌아야 하는 각 (처음 한 번 계산: 사람·내 자리 둘 다 고정)
  // 무궁화꽃 상태: st = creep(슬금슬금 쳐다봄, k 0→1) · look(들켜서 눈 마주침) · turn(뚝뚝 돌아섬) · busy(얌전히 일함)
  const g = { st: 'creep', k: 0, n: 0, t: 0, f: 0 };
  function sneak(p, dt) {
    if (EYES.all > 0.05 || EYES.snap > 0) { g.st = 'creep'; g.k = 1; g.f = 0; return 0.8; }   // 거절 장면 중·직후엔 대놓고 봄
    const S = SNEAK;
    if (g.st === 'creep') {
      g.k = Math.min(1, g.k + dt / S.creep);
      if (p.seen && g.k > S.caughtAt) { g.n++; g.st = 'look'; g.t = g.n % S.longEvery === 0 ? S.longLook : S.look; p.cue = 'caught'; }
      return 0.8 * g.k;
    }
    if (g.st === 'look') {
      if ((g.t -= dt) <= 0) { g.st = 'turn'; g.t = 0; p.cue = 'creak'; }
      return 0.8 * g.k;
    }
    if (g.st === 'turn') {
      g.t += dt;
      if (g.t >= S.turn) { g.st = 'busy'; g.k = 0; g.f = S.frantic; g.t = S.frantic + S.rest[0] + rnd() * (S.rest[1] - S.rest[0]); p.cue = 'frantic'; return 0; }
      const i = Math.min(S.steps, Math.floor(g.t / (S.turn / S.steps)) + 1);
      return 0.8 * g.k * (1 - i / S.steps);
    }
    g.f = Math.max(0, g.f - dt);
    if ((g.t -= dt) <= 0) g.st = 'creep';
    return 0;
  }
  return {
    root, head, shot: !!o.shot,    // shot = 거절 뒤 얼굴 컷에 나오는 사람 (내 자리에서 안 가리는 자리)
    watch: false,                  // 거절이 쌓이면 몇 명은 장면이 끝나도 이쪽을 봄 — 단, 내가 안 볼 때만 (SNEAK)
    seen: false,                   // main.js 가 매 프레임: 이 사람 얼굴이 화면 가운데쯤 보이는가
    cue: null,                     // main.js 가 가져가는 소리 신호: 'caught'(눈 마주침) · 'creak'(돌아섬) · 'frantic'(미친 타자)
    update(dt, t) {
      if (turn === null) turn = toward(root, Math.PI);
      const w = this.watch ? sneak(this, dt) : (g.st = 'creep', g.k = 0, g.n = 0, 0);
      const all = Math.max(EYES.all, w), hard = g.st === 'turn' && EYES.all < 0.05;   // 돌아설 땐 부드럽게 말고 뚝뚝
      const fast = EYES.snap > 0 && !this.watch;
      const sw = Math.sign(turn) * Math.max(0, Math.abs(turn) - STARE_POSE.head) * all;   // 고개로 못 돌리는 만큼 의자째
      swivel += (sw - swivel) * (hard ? 1 : Math.min(1, dt * (fast ? 16 : all > 0.5 ? 8 : 2)));
      root.rotation.y = baseRot + swivel;
      rise += ((o.peek ? STARE_POSE.rise : 0) * all - rise) * (hard ? 1 : Math.min(1, dt * (fast ? 16 : all > 0.5 ? 7 : 2)));
      body.position.y = bodyY + rise;
      timer -= dt;
      if (timer < 0) {
        mode = mode === 'type' ? (rnd() < EYES.u * 0.85 ? 'stare' : rnd() < 0.5 ? 'lean' : 'look') : 'type';   // 눈치가 높을수록 자주 쳐다봄
        timer = mode === 'type' ? 4 + rnd() * 9 * (1 - EYES.u * 0.6) : mode === 'stare' ? 1.8 + rnd() * 2.5 : 1.5 + rnd() * 3;
        lookT = (rnd() - 0.5) * 1.1;
      }
      const tl = mode === 'lean' ? -0.12 : 0.06;           // + = 모니터 쪽으로 숙임
      let tk = mode === 'stare' ? toward(root, 1.5) : mode === 'look' ? lookT : Math.sin(t * 0.4 + ph) * 0.06;
      if (all) tk += (toward(root, 1.5) - tk) * all;   // 거절하면 사무실 사람들이 일제히 돌아봄
      lean += (tl - lean) * Math.min(1, dt * 2.5);
      look += (tk - look) * (hard ? 1 : Math.min(1, dt * (fast ? 18 : all > 0.5 ? 9 : 3)));
      if (fast || (this.watch && g.st !== 'creep')) { mode = 'type'; timer = Math.max(timer, 3); }   // 홱 돌아서 바로 타자 / 들킨 뒤 얌전히
      body.rotation.x = -lean;
      head.rotation.y = look; head.rotation.x = mode === 'type' ? -0.03 : mode === 'stare' ? 0.02 : 0.05;
      const frozen = this.watch && (g.st === 'look' || g.st === 'turn');   // 눈 마주친 동안은 손도 멈춤
      const typing = frozen ? 0 : mode === 'type' ? 1 : mode === 'stare' ? 0.2 : 0;
      const fr = g.f > 0 ? 1 : 0;                                    // 들킨 직후: 아무 일 없다는 듯 과하게 빠른 타자
      arms[0].rotation.x = typing * Math.sin(t * (17 + 30 * fr) + ph) * (0.025 + 0.05 * fr);
      arms[1].rotation.x = typing * Math.sin(t * (15 + 33 * fr) + ph + 1) * (0.025 + 0.05 * fr);
      if (mode === 'lean') { arms[0].rotation.x = -0.5; arms[1].rotation.x = -0.5; }  // 손 내려놓고 기댐
    },
  };
}

/* ---------- 걸어 다니는 사람 ---------- */
export function walkingPerson(parent, o) {
  const root = new THREE.Group(); root.userData.dynamic = true; parent.add(root);
  const W = o.build || 1;
  const shirt = M(o.shirt, 0.85), pants = M(o.pants || 0x2b2d33, 0.85), skin = M(o.skin, 0.6);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0.1 * s, 0.9, 0); root.add(leg);
    limb(leg, v(0, 0, 0), v(0, -0.86, 0), 0.085 * W, 0.062, pants);
    add(box(0.1, 0.06, 0.25), M(0x1a1a1c, 0.5), 0, -0.87, -0.05, leg);
    legs.push(leg);
  }
  const torso = add(cyl(0.2 * W, 0.175 * W, 0.62, 20), shirt, 0, 1.2, 0, root); torso.scale.z = 0.62;
  for (const s of [-1, 1]) {
    add(sph(0.09 * W, 16, 12), shirt, 0.2 * W * s, 1.46, 0, root);
    const arm = new THREE.Group(); arm.position.set(0.235 * W * s, 1.45, 0); root.add(arm);
    limb(arm, v(0, 0, 0), v(0.02 * s, -0.56, 0), 0.06 * W, 0.05, shirt);
    add(sph(0.04, 12, 8), skin, 0.02 * s, -0.6, 0, arm).scale.set(0.8, 1.3, 0.9);
    arms.push(arm);
  }
  add(cyl(0.048, 0.054, 0.1, 12), skin, 0, 1.54, 0, root);
  if (o.carry) add(box(0.22, 0.3, 0.012), M(0xeeeeea, 0.9), -0.12, 1.05, -0.2, root).rotation.set(-0.6, 0, 0.1); // 서류
  const head = buildHead(root, o); head.position.set(0, 1.68, 0);

  // 경로: 점들을 순서대로 걸어가고, 끝나면 숨었다가 다시 처음부터.
  // 점 = [x, z] 또는 [x, z, 멈춤초] → 그 자리에 서서 잠깐 볼일(커피·복사)을 봄
  const path = o.path.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const holds = o.path.map(q => q[2] || 0);
  const speed = o.speed || 1.1;
  let seg = 0, wait = o.delay || 0, phase = 0, hold = 0, holdT = 0, gaze = 0;
  root.position.copy(path[0]); root.visible = false;
  const dir = new THREE.Vector3();
  return {
    root,
    update(dt) {
      if (wait > 0) { wait -= dt; root.visible = false; return; }
      root.visible = true;
      // 눈치가 높으면 지나가면서도 이쪽을 흘끔 (먼 사람은 그냥 걸음)
      const near = root.position.distanceTo(EYES.pos) < 7;
      gaze += ((near ? Math.max(EYES.u, EYES.all) : 0) * toward(root, 1.2) - gaze) * Math.min(1, dt * (EYES.all > 0.5 ? 9 : 3));
      head.rotation.y = gaze;
      if (hold > 0) {                                              // 서서 손을 앞으로 (컵·종이 만지작)
        hold -= dt; holdT += dt;
        const k = Math.min(1, dt * 6);
        for (const l of legs) l.rotation.x += (0 - l.rotation.x) * k;
        arms[0].rotation.x += (0.35 - arms[0].rotation.x) * k;
        arms[1].rotation.x += (0.75 + Math.sin(holdT * 3) * 0.08 - arms[1].rotation.x) * k;
        root.position.y = 0;
        return;
      }
      const b = path[seg + 1];
      dir.subVectors(b, root.position); dir.y = 0;
      const d = dir.length(), step = speed * dt;
      if (d <= step) {
        root.position.copy(b); seg++;
        hold = holds[seg]; holdT = 0;
        if (seg >= path.length - 1) { seg = 0; hold = 0; root.position.copy(path[0]); wait = o.rest || 10; }
        return;
      }
      dir.multiplyScalar(1 / d);
      root.position.addScaledVector(dir, step);
      const want = Math.atan2(-dir.x, -dir.z);                 // -z 를 앞으로 보도록
      let diff = want - root.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      root.rotation.y += diff * Math.min(1, dt * 8);
      phase += dt * speed * 5.2;
      const sw = Math.sin(phase);
      legs[0].rotation.x = sw * 0.45; legs[1].rotation.x = -sw * 0.45;
      arms[0].rotation.x = o.carry ? 0.5 : -sw * 0.35; arms[1].rotation.x = sw * 0.35;
      root.position.y = Math.abs(Math.cos(phase)) * 0.025;
    },
  };
}

