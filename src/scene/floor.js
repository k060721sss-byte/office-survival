// 사무실 전체: 방 껍데기, 창문(늦은 오후), 다른 자리들 + 앉은 동료, 복도, 벽 소품, 벽시계.
// 내 자리(책상·모니터·손)는 office.js.
//
// 배치 (위에서 본 모습, 나는 (0, 0.45)에서 -z 를 봄, +x = 오른쪽)
//            x=-6.5                 x=0    x≈2      x=3.0  x=5.15  x=6.9   x=7.5
//   z=-4.4   ──────────────────── 창문 벽 (창가 수납장) ──────────────────────
//            ← 창가 통로 z≈-3.45 (걷는 사람) ──────────────────────────→
//   B열      서류함 [-4.3][-2.15][ 0 ]      │  │ 오른쪽 블록: 책상이 +x 를 향함 │ 벽쪽
//   z=-0.75  화이트보드 ──── 칸막이 ────    복 │ 1열 의자 x=3.0, 2열 x=5.15      │ 통로
//   A열            [-4.3][박대리][ 나 ]     도 │ z = -2.05, -0.15, 1.75, 3.65     │ (시계)
//   z≈1.1    복사기 (게시판 아래)              │
//   z 1.85~  탕비 공간 (pantry.js) ←── 커피 타러 오는 길 z≈3.25
//   z=4.6    회의실 유리벽 ────────┤기둥(-1.15)                         사물함
//   z=6.5    ──────────── 뒷벽 ─────────────[출입문 x=2.15]──────────────
//   걷는 사람은 모두 출입문 밖(z=7.2)에서 나타나 일을 보고 출입문으로 나간다 → 화면 안에서 갑자기 사라지지 않음
import * as THREE from 'three';
import { tr } from '../lang.js';
import { M, box, cyl, sph, add, seeded, canvasTex } from './helpers.js';
import { seatedPerson, walkingPerson } from './people.js';
import { buildPantry, SLOT } from './pantry.js';

const ROOM = { x0: -6.5, x1: 7.5, z0: -4.4, z1: 6.5, h: 3 };
export const DOOR = { x: 2.15, w: 1.1, h: 2.15, out: 7.2 };   // 뒷벽 출입문 (out = 문 밖, 걷는 사람이 숨는 곳)

// 동료 모니터 화면 4종 (엑셀 / 메일 / 슬라이드 / 메신저)
function screenTextures() {
  const base = (g, w, h, bar) => { g.fillStyle = '#eef1f5'; g.fillRect(0, 0, w, h); g.fillStyle = bar; g.fillRect(0, 0, w, 14); };
  return [
    canvasTex(256, 144, (g, w, h) => { base(g, w, h, '#1f7a4a'); g.strokeStyle = '#c9d0d8'; for (let x = 0; x < w; x += 22) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x, h); g.stroke(); } for (let y = 14; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#d8e8dc'; g.fillRect(0, 14, w, 9); }),
    canvasTex(256, 144, (g, w, h) => { base(g, w, h, '#2f5bd3'); g.fillStyle = '#dfe5ee'; g.fillRect(0, 14, 70, h); g.fillStyle = '#9aa3b0'; for (let y = 24; y < h; y += 14) { g.fillRect(80, y, 120 + (y * 7 % 50), 4); g.fillRect(8, y, 50, 4); } }),
    canvasTex(256, 144, (g, w, h) => { base(g, w, h, '#c4532c'); g.fillStyle = '#d5d9e0'; g.fillRect(0, 14, 46, h); g.fillStyle = '#fff'; g.fillRect(58, 26, 186, 106); g.fillStyle = '#c4532c'; g.fillRect(70, 40, 90, 10); g.fillStyle = '#b8bec8'; for (let i = 0; i < 4; i++) g.fillRect(70, 62 + i * 14, 150, 5); }),
    canvasTex(256, 144, (g, w, h) => { base(g, w, h, '#3c3f46'); g.fillStyle = '#2b2e35'; g.fillRect(0, 14, 60, h); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ffe14f'; const right = i % 2 === 0; g.fillRect(right ? 150 : 72, 24 + i * 19, 90, 12); } }),
  ];
}

function windowTex() {
  return canvasTex(1024, 160, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#9fb0be'); sky.addColorStop(0.55, '#d9c3a4'); sky.addColorStop(1, '#e7b98a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const rnd = seeded(21);
    for (let x = 0; x < w;) {                       // 먼 건물
      const bw = 30 + rnd() * 70, bh = 40 + rnd() * 70;
      g.fillStyle = `rgb(${120 + rnd() * 20 | 0},${126 + rnd() * 20 | 0},${136 + rnd() * 20 | 0})`;
      g.fillRect(x, h - bh, bw, bh); x += bw + rnd() * 6;
    }
    for (let x = 0; x < w;) {                       // 가까운 건물 + 창문
      const bw = 50 + rnd() * 90, bh = 25 + rnd() * 55;
      g.fillStyle = `rgb(${84 + rnd() * 16 | 0},${90 + rnd() * 16 | 0},${100 + rnd() * 16 | 0})`;
      g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = 'rgba(255,226,170,0.35)';
      for (let yy = h - bh + 6; yy < h - 4; yy += 9) for (let xx = x + 5; xx < x + bw - 6; xx += 10) if (rnd() < 0.35) g.fillRect(xx, yy, 5, 4);
      x += bw + rnd() * 10;
    }
  });
}

function carpetTex() {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4c4843'; g.fillRect(0, 0, w, h);
    const rnd = seeded(5);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? 40 : 120},${rnd() < 0.5 ? 38 : 112},${rnd() < 0.5 ? 34 : 100},0.12)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    // 카펫 타일 4x4: 한 칸씩 결 방향을 다르게
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(0,0,0,0.018)' : 'rgba(255,255,255,0.012)'; g.fillRect(i * 64, j * 64, 64, 64); }
    g.strokeStyle = 'rgba(30,28,25,0.16)'; g.lineWidth = 1;
    for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 5.5);   // 타일 한 칸 ≈ 0.5m
  return t;
}

function whiteboardTex() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#f1f1ee'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a4fae'; g.lineWidth = 4; g.lineCap = 'round';
    g.font = 'bold 30px "Noto Sans KR", sans-serif'; g.fillStyle = '#2a4fae'; g.fillText(tr('12월 마감 일정'), 24, 46);
    g.font = '22px "Noto Sans KR", sans-serif'; g.fillStyle = '#333';
    ['· 연말 프로모션 → 12/15', '· 4분기 보고 → 대표님', '· 협력사 정산 ASAP!!'].map(tr).forEach((s, i) => g.fillText(s, 30, 92 + i * 38));
    g.strokeStyle = '#c0392b'; g.beginPath(); g.ellipse(410, 150, 70, 40, -0.1, 0, 7); g.stroke();
    g.fillStyle = '#c0392b'; g.fillText('D-7', 388, 158);
  });
}

/* ---------- 벽시계 (7단계에서 게임 시계와 연결) ---------- */
function makeClock(parent, x, y, z, rotY) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  function draw(hours) {
    g.fillStyle = '#f3f1ec'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.fillStyle = '#222';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(-3, -112, 6, i % 3 ? 14 : 24); g.restore(); }
    const hand = (a, len, wdt) => { g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(-wdt / 2, -len, wdt, len + 14); g.restore(); };
    const m = (hours % 1) * 60;
    hand((hours % 12) / 12 * Math.PI * 2, 62, 9);
    hand(m / 60 * Math.PI * 2, 96, 6);
    g.beginPath(); g.arc(128, 128, 8, 0, 7); g.fill();
    tex.needsUpdate = true;
  }
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = rotY; parent.add(grp);
  add(cyl(0.2, 0.2, 0.05, 40), M(0x2a2b2e, 0.4, 0.3), 0, 0, 0, grp).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  face.position.z = 0.026; grp.add(face);
  draw(9);
  return { set: draw };
}

/* ---------- 자리 하나 (책상·모니터·의자·소품 + 사람) ---------- */
// 로컬: 원점 = 의자, 책상은 -z 쪽. width = 책상 가로
function workstation(scene, { x, z, rot = 0, width = 2.0, person = null, screen, seed = 1, screens }) {
  const rnd = seeded(seed);
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const A = (geo, mat, px, py, pz) => add(geo, mat, px, py, pz, g);
  A(box(width, 0.04, 0.8), M(0x8a8174, 0.6), 0, 0.74, -0.75);
  for (const sx of [-1, 1]) A(box(0.04, 0.72, 0.7), M(0x3a3c42, 0.4, 0.6), (width / 2 - 0.05) * sx, 0.36, -0.75);
  A(box(0.4, 0.6, 0.55), M(0x4a4d54, 0.6, 0.3), width / 2 - 0.3, 0.3, -0.85);     // 서랍장

  // 모니터 (사람이 없으면 꺼짐)
  const mon = new THREE.Group(); mon.position.set((rnd() - 0.5) * 0.2, 1.08, -0.98); g.add(mon);
  add(box(0.6, 0.36, 0.03), M(0x111317, 0.4, 0.2), 0, 0, 0, mon);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.57, 0.32),
    person ? new THREE.MeshBasicMaterial({ map: screens[screen ?? (seed % screens.length)] }) : M(0x0c0d10, 0.2, 0.4));
  scr.position.z = 0.016; mon.add(scr);
  add(box(0.05, 0.2, 0.04), M(0x5a5e66, 0.3, 0.7), 0, -0.27, -0.03, mon);
  add(box(0.24, 0.012, 0.16), M(0x4a4e56, 0.3, 0.7), 0, -0.355, -0.02, mon);
  A(box(0.44, 0.02, 0.14), M(0x1c1e23, 0.5), 0, 0.77, -0.55);                      // 키보드

  // 소품: 머그, 서류 더미, 작은 화분, 사진 액자 중 몇 개
  if (rnd() < 0.7) { A(cyl(0.04, 0.036, 0.1), M([0xd8d4cc, 0x2f5bd3, 0x7a3b2e, 0x4b4f58][seed % 4], 0.4), 0.55 * (rnd() < 0.5 ? -1 : 1), 0.81, -0.7); }
  if (rnd() < 0.7) { const n = 2 + (rnd() * 5 | 0); for (let i = 0; i < n; i++) A(box(0.24, 0.012, 0.31), M(0xe5e2db, 0.9), -width / 2 + 0.3, 0.77 + i * 0.013, -0.8).rotation.y = (rnd() - 0.5) * 0.3; }
  if (rnd() < 0.4) { A(cyl(0.05, 0.04, 0.08), M(0x8a5a3c, 0.8), width / 2 - 0.2, 0.8, -1.0); A(sph(0.08, 12, 8), M(0x3f5a34, 0.9), width / 2 - 0.2, 0.9, -1.0); }
  if (rnd() < 0.4) A(box(0.1, 0.13, 0.01), M(0x2b2b2b, 0.5), -0.45, 0.83, -1.05).rotation.x = -0.2;

  // 사무용 의자
  const ch = new THREE.Group(); g.add(ch);
  if (!person) { ch.position.set((rnd() - 0.5) * 0.3, 0, 0.15 + rnd() * 0.2); ch.rotation.y = (rnd() - 0.5) * 1.2; }
  const seatM = M(0x26282d, 0.85);
  add(box(0.48, 0.07, 0.46), seatM, 0, 0.46, 0.02, ch);
  add(box(0.46, 0.55, 0.06), seatM, 0, 0.8, 0.27, ch).rotation.x = 0.1;
  add(cyl(0.025, 0.025, 0.36), M(0x55585e, 0.3, 0.7), 0, 0.26, 0.02, ch);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const leg = add(box(0.03, 0.03, 0.3), M(0x2f3136, 0.4, 0.5), Math.sin(a) * 0.14, 0.06, 0.02 + Math.cos(a) * 0.14, ch); leg.rotation.y = a; }
  if (!person && rnd() < 0.6) add(box(0.44, 0.5, 0.08), M([0x3b3f47, 0x6b5a48, 0x2d3a4a][seed % 3], 0.95), 0, 0.85, 0.31, ch).rotation.x = 0.12; // 걸어둔 겉옷

  let p = null;
  if (person) p = seatedPerson(g, { seed, ...person });
  return p;
}

// 칸막이 (천 + 위 레일). 길이 방향 = axis('x' 또는 'z')
function partition(scene, axis, a0, a1, c, h) {
  const len = a1 - a0, mid = (a0 + a1) / 2;
  const fabric = M(0x6c7480, 1), rail = M(0x3d434c, 0.5, 0.3);
  if (axis === 'x') { add(box(len, h, 0.06), fabric, mid, h / 2, c, scene); add(box(len, 0.05, 0.09), rail, mid, h + 0.01, c, scene); }
  else { add(box(0.06, h, len), fabric, c, h / 2, mid, scene); add(box(0.09, 0.05, len), rail, c, h + 0.01, mid, scene); }
}

/* ---------- 전체 ---------- */
export function buildFloor(scene) {
  const A = (geo, mat, x, y, z) => add(geo, mat, x, y, z, scene);
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, cx = (ROOM.x0 + ROOM.x1) / 2, cz = (ROOM.z0 + ROOM.z1) / 2;

  /* 바닥·천장·벽 */
  const floor = A(box(W, 0.02, D), new THREE.MeshStandardMaterial({ map: carpetTex(), roughness: 0.97 }), cx, 0, cz);
  floor.castShadow = false;
  A(box(W, 0.05, D), M(0xcfc9bf, 1), cx, ROOM.h, cz).castShadow = false;
  const wall = M(0xb8b0a3, 0.95), base = M(0x4a4640, 0.7);
  A(box(W, ROOM.h, 0.1), wall, cx, ROOM.h / 2, ROOM.z0);
  // 뒷벽은 출입문 자리를 비우고 세 조각으로
  const dL = DOOR.x - DOOR.w / 2, dR = DOOR.x + DOOR.w / 2;
  A(box(dL - ROOM.x0, ROOM.h, 0.1), wall, (ROOM.x0 + dL) / 2, ROOM.h / 2, ROOM.z1);
  A(box(ROOM.x1 - dR, ROOM.h, 0.1), wall, (dR + ROOM.x1) / 2, ROOM.h / 2, ROOM.z1);
  A(box(DOOR.w, ROOM.h - DOOR.h, 0.1), wall, DOOR.x, (ROOM.h + DOOR.h) / 2, ROOM.z1);
  A(box(0.1, ROOM.h, D), wall, ROOM.x0, ROOM.h / 2, cz);
  A(box(0.1, ROOM.h, D), wall, ROOM.x1, ROOM.h / 2, cz);
  A(box(W, 0.08, 0.02), base, cx, 0.04, ROOM.z0 + 0.06);
  A(box(dL - ROOM.x0, 0.08, 0.02), base, (ROOM.x0 + dL) / 2, 0.04, ROOM.z1 - 0.06);
  A(box(ROOM.x1 - dR, 0.08, 0.02), base, (dR + ROOM.x1) / 2, 0.04, ROOM.z1 - 0.06);
  A(box(0.02, 0.08, D), base, ROOM.x0 + 0.06, 0.04, cz); A(box(0.02, 0.08, D), base, ROOM.x1 - 0.06, 0.04, cz);

  // 천장 조명 패널 (격자)
  const panelM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 1.2 });
  for (const x of [-3.6, -1, 1.6, 4.2, 6.6]) for (const z of [-3.2, -0.6, 2, 4.6]) A(box(1.2, 0.03, 0.6), panelM, x, 2.97, z).castShadow = false;
  // 기둥 (회의실 유리벽 모서리)
  A(box(0.5, ROOM.h, 0.5), M(0xc2baad, 0.9), -1.15, ROOM.h / 2, 4.6);

  /* 출입문: 문틀 + 비상구 표시, 문 밖은 어두운 엘리베이터 홀 */
  const doorFrame = M(0x3a3c40, 0.4, 0.5);
  for (const x of [dL, dR]) A(box(0.08, DOOR.h, 0.16), doorFrame, x, DOOR.h / 2, ROOM.z1);
  A(box(DOOR.w + 0.08, 0.08, 0.16), doorFrame, DOOR.x, DOOR.h, ROOM.z1);
  A(box(0.36, 0.13, 0.03), new THREE.MeshStandardMaterial({ color: 0x2f9a55, emissive: 0x2f9a55, emissiveIntensity: 0.6 }), DOOR.x, DOOR.h + 0.25, ROOM.z1 - 0.07);
  const hall = M(0x5a5650, 0.95);
  A(box(2.6, 0.02, 2.0), M(0x3e3b37, 0.9), DOOR.x, 0, ROOM.z1 + 1.0);
  A(box(2.6, ROOM.h, 0.1), hall, DOOR.x, ROOM.h / 2, ROOM.z1 + 2.0);
  for (const s of [-1, 1]) A(box(0.1, ROOM.h, 2.0), hall, DOOR.x + 1.3 * s, ROOM.h / 2, ROOM.z1 + 1.0);
  A(box(2.6, 0.05, 2.0), M(0x8a857c, 1), DOOR.x, ROOM.h, ROOM.z1 + 1.0);

  /* 창문 벽: 늦은 오후 하늘 + 건물, 블라인드는 반쯤 내림 */
  const win = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.8, 1.7), new THREE.MeshBasicMaterial({ map: windowTex() }));
  win.position.set(cx, 1.75, ROOM.z0 + 0.06); scene.add(win);
  const frame = M(0x3a3c40, 0.4, 0.5);
  A(box(W - 0.8, 0.06, 0.08), frame, cx, 0.9, ROOM.z0 + 0.08); A(box(W - 0.8, 0.06, 0.08), frame, cx, 2.6, ROOM.z0 + 0.08);
  for (let x = ROOM.x0 + 0.4; x <= ROOM.x1 - 0.39; x += (W - 0.8) / 8) A(box(0.06, 1.7, 0.08), frame, x, 1.75, ROOM.z0 + 0.08);
  const slat = M(0xd8dde0, 0.6);
  const rnd = seeded(9);
  for (let i = 0; i < 8; i++) {                                    // 칸마다 블라인드 높이가 다름
    const x0 = ROOM.x0 + 0.4 + i * (W - 0.8) / 8, wdt = (W - 0.8) / 8 - 0.08;
    const n = 4 + (rnd() * 12 | 0);
    for (let k = 0; k < n; k++) A(box(wdt, 0.03, 0.05), slat, x0 + wdt / 2 + 0.04, 2.56 - k * 0.085, ROOM.z0 + 0.14).castShadow = false;
  }
  // 창가 낮은 수납장 + 화분
  A(box(W - 1, 0.75, 0.45), M(0x8f887d, 0.7), cx, 0.375, ROOM.z0 + 0.3);
  for (const x of [-5.4, -1.2, 3.4, 6.6]) {
    A(cyl(0.13, 0.1, 0.25), M(0xe2ddd3, 0.6), x, 0.875, ROOM.z0 + 0.3);
    for (let k = 0; k < 5; k++) { const l = A(sph(0.12, 10, 8), M(0x3d5734, 0.9), x + (rnd() - 0.5) * 0.2, 1.08 + rnd() * 0.2, ROOM.z0 + 0.3 + (rnd() - 0.5) * 0.15); l.scale.set(1, 1.4, 1); }
  }

  /* 자리들 + 동료 */
  const screens = screenTextures();
  const people = [];
  const P = (o) => { if (o) people.push(o); };
  const skin = [0xc89c80, 0xbf9478, 0xd1a88c, 0xb58a6e, 0xc4977a];

  // A열 (내 줄): 박 대리(바로 왼쪽), 그 옆 동료
  P(workstation(scene, { x: -2.15, z: 0.45, seed: 2, screens, screen: 1,
    person: { skin: skin[2], hair: 0x2a1c16, hairStyle: 'bob', shirt: 0xa89880, pants: 0x3a3a40, build: 0.92, peek: true, shot: true } }));   // 박 대리 (가디건)
  P(workstation(scene, { x: -4.3, z: 0.45, seed: 3, screens,
    person: { skin: skin[0], hair: 0x1b1612, hairStyle: 'short', shirt: 0x2e3a52, build: 1.08, peek: true } }));
  // B열 (칸막이 너머, 창가 쪽)
  P(workstation(scene, { x: 0, z: -1.75, seed: 4, screens, screen: 2,
    person: { skin: skin[1], hair: 0x3a281c, hairStyle: 'pony', shirt: 0xe9e6e0, build: 0.9, peek: true } }));
  workstation(scene, { x: -2.15, z: -1.75, seed: 5, screens });                                                         // 빈자리
  P(workstation(scene, { x: -4.3, z: -1.75, seed: 6, screens, screen: 0,
    person: { skin: skin[3], hair: 0x5a534c, hairStyle: 'thin', shirt: 0x6d6f74, build: 1.12, peek: true } }));
  partition(scene, 'x', -5.4, 1.05, -0.75, 1.31);    // A열 앞 (내 앞 칸막이 포함)
  partition(scene, 'x', -5.4, 1.05, -2.95, 1.31);    // B열 앞
  for (const px of [-1.05, -3.2, -5.4]) { partition(scene, 'z', -0.75, 0.35, px, 1.2); partition(scene, 'z', -2.95, -1.85, px, 1.2); }

  // 오른쪽 블록: 책상이 오른쪽 벽을 향함 → 내 쪽에선 등이 보임
  const R1 = [
    { skin: skin[0], hair: 0x16110e, hairStyle: 'short', shirt: 0x9fb6cf, build: 1.0, shot: true },
    { skin: skin[2], hair: 0x241813, hairStyle: 'long', shirt: 0x26272b, build: 0.9 },
    null,
    { skin: skin[4], hair: 0x1d1714, hairStyle: 'short', shirt: 0x5b2f36, build: 1.1, glasses: true, shot: true },
  ];
  const R2 = [
    { skin: skin[1], hair: 0x6b4a32, hairStyle: 'bob', shirt: 0xd9d0c2, build: 0.9, peek: true },
    { skin: skin[3], hair: 0x201a16, hairStyle: 'short', shirt: 0x4f5d6e, build: 1.05, glasses: true, peek: true },
    { skin: skin[0], hair: 0x8a8178, hairStyle: 'thin', shirt: 0xeceae6, build: 1.12, peek: true, shot: true },
    null,
  ];
  const zs = [-2.05, -0.15, 1.75, 3.65];
  zs.forEach((z, i) => {
    P(workstation(scene, { x: 3.0, z, rot: -Math.PI / 2, width: 1.85, seed: 20 + i, screens, person: R1[i] }));
    P(workstation(scene, { x: 5.15, z, rot: -Math.PI / 2, width: 1.85, seed: 30 + i, screens, person: R2[i] }));
  });
  partition(scene, 'z', -3.0, 4.6, 4.2, 1.31);
  partition(scene, 'z', -3.0, 4.6, 6.35, 1.31);
  for (const z of [-3.0, -1.1, 0.8, 2.7, 4.6]) { partition(scene, 'x', 3.0, 4.2, z, 1.2); partition(scene, 'x', 5.15, 6.35, z, 1.2); }

  /* 왼쪽 벽: 서류함, 화이트보드, 게시판(복사기 위). 그 뒤로 탕비 공간 */
  for (let i = 0; i < 3; i++) {
    A(box(0.45, 1.1, 0.95), M(0x8d9096, 0.5, 0.4), ROOM.x0 + 0.28, 0.55, -2.3 + i * 1.0);
    for (let k = 0; k < 3; k++) A(box(0.02, 0.02, 0.2), M(0x3a3c40, 0.3, 0.6), ROOM.x0 + 0.51, 0.25 + k * 0.33, -2.3 + i * 1.0);
  }
  const wb = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ map: whiteboardTex(), roughness: 0.3 }));
  wb.position.set(ROOM.x0 + 0.07, 1.75, -1.3); wb.rotation.y = Math.PI / 2; scene.add(wb);
  A(box(0.03, 0.96, 1.86), M(0x9a9da2, 0.3, 0.6), ROOM.x0 + 0.06, 1.75, -1.3);
  A(box(0.03, 0.8, 1.2), M(0x9b7b56, 0.9), ROOM.x0 + 0.06, 1.65, 1.4);                   // 코르크 게시판
  for (let i = 0; i < 7; i++) A(box(0.01, 0.16 + rnd() * 0.1, 0.14 + rnd() * 0.1), M([0xf2efe6, 0xe9d98c, 0xbfd4e6][i % 3], 0.9), ROOM.x0 + 0.08, 1.45 + rnd() * 0.4, 0.95 + rnd() * 0.9);
  buildPantry(scene);
  // 큰 화분 (창가 왼쪽 구석, 출입문 양옆)
  for (const [x, z] of [[ROOM.x0 + 0.4, -3.8], [DOOR.x + 1.1, ROOM.z1 - 0.4], [-0.6, ROOM.z1 - 0.5]]) {
    A(cyl(0.2, 0.16, 0.45), M(0x3b3a38, 0.6), x, 0.225, z);
    for (let k = 0; k < 9; k++) { const l = A(sph(0.16, 10, 8), M(k % 2 ? 0x3d5734 : 0x4a6a3c, 0.9), x + (rnd() - 0.5) * 0.35, 0.6 + rnd() * 0.9, z + (rnd() - 0.5) * 0.35); l.scale.set(0.8, 1.5, 0.8); }
  }

  /* 뒤쪽 왼편: 회의실 (앞 유리벽 + 옆 유리벽·문, 테이블·의자) */
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfd0d8, transparent: true, opacity: 0.22, roughness: 0.1 });
  const band = M(0xe8e8e4, 0.8);                                                         // 반투명 띠
  A(box(5.0, 2.6, 0.04), glass, -3.9, 1.3, 4.6).castShadow = false;
  A(box(5.0, 0.18, 0.05), band, -3.9, 1.35, 4.6);
  for (const x of [-6.4, -4.9, -3.4]) A(box(0.05, 2.6, 0.06), frame, x, 1.3, 4.6);
  A(box(0.04, 2.6, 1.6), glass, -1.15, 1.3, 5.65).castShadow = false;
  A(box(0.05, 0.18, 1.6), band, -1.15, 1.35, 5.65);
  A(box(0.06, 2.1, 0.85), M(0x7a6650, 0.7), -1.15, 1.05, 5.75);                          // 회의실 문
  A(box(0.08, 0.03, 0.14), M(0xb8bcc0, 0.2, 0.8), -1.1, 1.0, 5.42);                       // 손잡이
  A(box(2.4, 0.05, 0.8), M(0x6b5d4f, 0.6), -3.9, 0.74, 5.55);                            // 테이블
  for (const x of [-4.8, -3.0]) A(box(0.08, 0.7, 0.5), M(0x3a3c42, 0.4, 0.6), x, 0.36, 5.55);
  const mSeat = M(0x2f3238, 0.85);
  for (const x of [-4.7, -3.9, -3.1]) for (const [z, s] of [[4.97, -1], [6.13, 1]]) {
    A(box(0.44, 0.06, 0.42), mSeat, x, 0.46, z);
    A(box(0.42, 0.42, 0.05), mSeat, x, 0.74, z + 0.21 * s).rotation.x = 0.08 * s;
    A(cyl(0.025, 0.025, 0.42), M(0x55585e, 0.3, 0.7), x, 0.22, z);
  }
  /* 뒤쪽 오른편: 사물함 */
  A(box(0.5, 1.9, 0.6), M(0x55585e, 0.7), 6.9, 0.95, 5.9);

  /* 오른쪽 벽: 시계 */
  const clock = makeClock(scene, ROOM.x1 - 0.06, 2.3, 0.2, -Math.PI / 2);

  /* 오가는 사람: 출입문 밖에서 나타나 볼일을 보고 다시 문으로 나간다. [x, z, 멈춰 있는 초] */
  const out = [DOOR.x, DOOR.out], st = SLOT.stand, cp = SLOT.copier;
  const walkers = [
    // 서류 들고 오른쪽 블록을 한 바퀴 (내 옆 복도 → 창가 → 벽쪽 통로)
    walkingPerson(scene, { skin: skin[1], hair: 0x1a1512, hairStyle: 'short', shirt: 0x3c4250, build: 1.05, carry: true,
      path: [out, [2.05, 5.6], [2.0, -3.45], [6.9, -3.45], [6.9, 5.15], [2.5, 5.15], out], speed: 1.05, delay: 3, rest: 9 }),
    // 탕비 공간에서 커피 타고 돌아감
    walkingPerson(scene, { skin: skin[2], hair: 0x2b1d15, hairStyle: 'long', shirt: 0x8a6f5a, build: 0.9,
      path: [out, [2.2, 3.25], [st.x, st.z, 7], [1.9, 3.55], out], speed: 0.95, delay: 12, rest: 14 }),
    // 복사기에서 출력물 챙겨 감
    walkingPerson(scene, { skin: skin[4], hair: 0x231a14, hairStyle: 'short', shirt: 0xb9b2a4, pants: 0x34363c, build: 1.0,
      path: [out, [2.1, 2.6], [cp.x + 0.6, cp.z, 5], [1.8, 2.9], out], speed: 1.0, delay: 26, rest: 18 }),
  ];

  /* 멀리까지 밝히는 보조 조명 (그림자 없음).
     원래 천장 점조명 4개였는데, 점조명은 화면의 모든 픽셀마다 계산돼 무거워서 은은한 전체 조명 하나로 바꿈 */
  scene.add(new THREE.AmbientLight(0xfff1de, 0.13));
  const sun = new THREE.DirectionalLight(0xffc48a, 0.28);     // 창으로 들어오는 늦은 오후 햇빛
  sun.position.set(-3, 3.2, -9); sun.target.position.set(1, 0, 2); scene.add(sun); scene.add(sun.target);

  let hideWalkers = false;   // 퇴근 길에 동료가 카메라를 뚫고 지나가지 않게
  return {
    clock,
    people,      // 앉아 있는 동료들 ({ root, head }). 거절하면 일제히 쳐다보는 장면에 씀 (main.js STARE)
    set hideWalkers(v) { hideWalkers = v; },
    update(dt, t) {
      for (const p of people) p.update(dt, t);
      for (const w of walkers) { w.update(dt); if (hideWalkers) w.root.visible = false; }
    },
  };
}
