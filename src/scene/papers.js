// 책상 위 서류 더미: 업무량(0~100)이 오를수록 하나씩 나타나서 높아지고, 거의 꽉 차면 위태롭게 기운다.
// 업무량이 내려가면 도로 줄어든다. 모니터·키보드·내 손 자리는 피해 놓음.
import * as THREE from 'three';
import { M, box, seeded } from './helpers.js';

const TOP = 0.76;   // 책상 윗면 높이
const PAPER = [0xe8e4da, 0xdedad0, 0xefece4], FOLDER = [0xd8c28a, 0x3b5b8c, 0xa8473f, 0x4d7a5b, 0x2f3238];

// x, z: 자리 / at: 이 업무량부터 나타남 / h: 다 자랐을 때 높이(m) / w, d: 크기 / kind: 종이·폴더·바인더 칸
export const PILES = [
  { x: -0.82, z: -0.5,  at: 8,  h: 0.07, w: 0.26, d: 0.34, kind: 'paper' },
  { x: 0.78,  z: -0.5,  at: 14, h: 0.08, w: 0.24, d: 0.32, kind: 'folder' },
  { x: -0.55, z: -0.58, at: 22, h: 0.1,  w: 0.22, d: 0.28, kind: 'paper' },
  { x: 0.5,   z: -0.6,  at: 28, h: 0.07, w: 0.2,  d: 0.28, kind: 'folder' },
  { x: -0.85, z: -0.08, at: 34, h: 0.14, w: 0.26, d: 0.34, kind: 'paper' },
  { x: 0.86,  z: -0.12, at: 40, h: 0.16, w: 0.24, d: 0.32, kind: 'paper' },
  { x: -0.6,  z: -0.5,  at: 48, h: 0.2,  w: 0.2,  d: 0.28, kind: 'folder' },
  { x: 0.62,  z: -0.05, at: 54, h: 0.1,  w: 0.22, d: 0.3,  kind: 'paper' },
  { x: -0.5,  z: 0.0,   at: 62, h: 0.12, w: 0.2,  d: 0.28, kind: 'folder' },
  { x: 0.7,   z: -0.34, at: 70, h: 0.26, w: 0.22, d: 0.3,  kind: 'paper' },
  { x: -0.72, z: -0.3,  at: 76, h: 0.3,  w: 0.24, d: 0.32, kind: 'paper' },
  { x: 0.3,   z: -0.02, at: 84, h: 0.08, w: 0.2,  d: 0.28, kind: 'paper' },   // 키보드 옆까지 밀고 들어옴
  { x: -0.3,  z: 0.0,   at: 90, h: 0.07, w: 0.2,  d: 0.28, kind: 'paper' },
];
// 낱장으로 흩어진 종이 (업무량 at 부터). 책상 위 여기저기
const LOOSE = [
  [-0.38, -0.2, 6], [0.4, -0.22, 18], [-0.98, -0.3, 26], [0.2, -0.3, 38], [0.98, -0.28, 46], [-0.4, -0.35, 58], [0.45, -0.38, 66],
];

export function buildPapers(scene) {
  const root = new THREE.Group(); root.userData.noMerge = true; scene.add(root);   // 합치기 대상에서 뺌 (켜고 끄고 키움)
  const rnd = seeded(7);
  const piles = PILES.map((p, i) => {
    const g = new THREE.Group(); g.position.set(p.x, TOP, p.z); g.visible = false;
    const yaw = (rnd() - 0.5) * 0.5;
    g.rotation.y = yaw;
    const lean = (rnd() < 0.5 ? -1 : 1) * (0.015 + rnd() * 0.03);   // 평소 살짝 기운 정도
    const body = new THREE.Mesh(box(p.w, 1, p.d), M(p.kind === 'folder' ? FOLDER[i % FOLDER.length] : PAPER[i % PAPER.length], 0.9));
    body.castShadow = body.receiveShadow = true; g.add(body);
    // 종이 더미는 옆면에 줄무늬 느낌이 나게 얇은 판 두 장을 겹쳐 둠 (색 다른 윗장)
    const top = new THREE.Mesh(box(p.w * 0.96, 0.006, p.d * 0.96), M(PAPER[(i + 1) % PAPER.length], 0.95));
    top.castShadow = top.receiveShadow = true; top.rotation.y = (rnd() - 0.5) * 0.25; g.add(top);
    let tab = null;
    if (p.kind === 'folder') {   // 폴더: 색 있는 탭이 삐죽
      tab = new THREE.Mesh(box(p.w * 0.35, 0.01, 0.03), M(FOLDER[(i + 2) % FOLDER.length], 0.8));
      tab.castShadow = true; g.add(tab);
    }
    root.add(g);
    return { ...p, g, body, top, tab, lean, phase: rnd() * 6.28, grow: 0 };
  });
  const loose = LOOSE.map(([x, z, at], i) => {
    const m = new THREE.Mesh(box(0.21, 0.003, 0.297), M(PAPER[i % PAPER.length], 0.95));
    m.position.set(x, TOP + 0.0025 + i * 0.0004, z); m.rotation.y = (rnd() - 0.5) * 1.4; m.receiveShadow = true; m.visible = false;
    root.add(m);
    return { m, at, grow: 0 };
  });

  let target = 0, time = 0;
  return {
    set(work) { target = work; },
    update(dt) {
      time += dt;
      const k = 1 - Math.exp(-dt * 5);   // 부드럽게 쌓이고 줄어듦
      for (const p of piles) {
        const want = Math.min(1, Math.max(0, (target - p.at) / 24));
        p.grow += (want - p.grow) * k;
        const on = p.grow > 0.004;
        p.g.visible = on;
        if (!on) continue;
        const h = Math.max(0.004, p.h * p.grow);
        p.body.scale.y = h; p.body.position.y = h / 2;
        p.top.position.y = h + 0.003;
        if (p.tab) p.tab.position.set(p.w * 0.18, h * 0.55, p.d / 2 + 0.012);
        // 많이 쌓이면 위태롭게 기울고 흔들림 (75%부터)
        const danger = Math.max(0, (target - 75) / 25);
        p.g.rotation.z = p.lean * p.grow * (1 + danger * 2.2) + Math.sin(time * 1.3 + p.phase) * 0.006 * danger * p.grow;
      }
      for (const l of loose) {
        const want = target >= l.at ? 1 : 0;
        l.grow += (want - l.grow) * k;
        l.m.visible = l.grow > 0.5;
      }
    },
  };
}

// 눈치(0~100)가 오를수록 모니터 테두리와 칸막이 벽에 포스트잇이 하나씩 붙음 ("이거 확인 부탁", "??" 같은 휘갈김). 눈치가 내려가면 떼어짐.
// x, y, z: 위치(월드) / at: 나타나는 눈치 / s: 크기 / r: 기울기
const NOTE_COLORS = [0xf2dc5d, 0xf5a7b8, 0x9fd9a0, 0xf6b36b, 0x8fc8f0];
const NOTES = [
  { x: 0.3, y: 1.22, z: -0.481, at: 38, s: 0.07, r: 0.12 },    // 모니터 오른쪽 위 모서리 (기존 노란 메모 근처)
  { x: -0.31, y: 1.0, z: -0.481, at: 45, s: 0.07, r: -0.2 },   // 모니터 왼쪽 가장자리
  { x: -0.45, y: 1.2, z: -0.713, at: 52, s: 0.1, r: 0.1 },
  { x: 0.5, y: 1.1, z: -0.713, at: 58, s: 0.1, r: -0.15 },
  { x: 0.31, y: 0.95, z: -0.481, at: 64, s: 0.065, r: 0.3 },
  { x: -0.78, y: 1.25, z: -0.713, at: 70, s: 0.1, r: 0.2 },
  { x: 0.75, y: 1.3, z: -0.713, at: 75, s: 0.1, r: -0.08 },
  { x: -0.12, y: 1.285, z: -0.481, at: 80, s: 0.06, r: -0.35 }, // 화면 윗부분까지 침범
  { x: 0.12, y: 1.29, z: -0.481, at: 84, s: 0.06, r: 0.4 },
  { x: -0.95, y: 1.0, z: -0.713, at: 88, s: 0.09, r: -0.25 },
  { x: 0.95, y: 1.05, z: -0.713, at: 92, s: 0.09, r: 0.18 },
  { x: 0.0, y: 1.42, z: -0.713, at: 95, s: 0.1, r: 0.05 },
];

export function buildNotes(scene) {
  const root = new THREE.Group(); root.userData.noMerge = true; scene.add(root);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#6a6a72'; g.lineWidth = 3; g.lineCap = 'round';
  [[10, 18, 52], [10, 32, 44], [10, 46, 30]].forEach(([x, y, w]) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < w; i += 6) g.lineTo(x + i, y + (i % 12 ? -3 : 3)); g.stroke(); });   // 휘갈긴 글씨
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  const rnd = seeded(11);
  const mats = NOTE_COLORS.map(col => new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, map: tex }));
  const notes = NOTES.map((n, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mats[i % mats.length]);
    m.position.set(n.x, n.y, n.z); m.rotation.z = n.r; m.receiveShadow = true; m.visible = false;
    m.userData.base = n.s; m.userData.at = n.at; m.userData.grow = 0;
    root.add(m);
    return m;
  });
  let target = 0;
  return {
    set(eye) { target = eye; },
    update(dt) {
      const k = 1 - Math.exp(-dt * 8);
      for (const m of notes) {
        const u = m.userData, want = target >= u.at ? 1 : 0;
        u.grow += (want - u.grow) * k;
        m.visible = u.grow > 0.02;
        const pop = u.grow * (1 + 0.15 * Math.max(0, 1 - Math.abs(u.grow - 0.7) * 3));   // 붙을 때 살짝 튀어나왔다 가라앉음
        m.scale.setScalar(u.base * pop);
      }
    },
  };
}
