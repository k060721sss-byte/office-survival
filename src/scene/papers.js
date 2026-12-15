// 책상에 남는 하루의 흔적.
//  서류: 부탁을 수락할 때마다 두 뭉치씩 놓이고, 게이지가 내려가도 그대로 있음 (다시 출근하면 치움).
//        사람이 서는 오른쪽은 비우고 왼쪽·모니터 뒤에만 낮게. 업무량이 아주 높을 때만 낱장이 흘러내림.
//  포스트잇: 거절(무응답 포함)할 때마다 모니터 테두리에 한 장씩 붙고 떼어지지 않음.
import * as THREE from 'three';
import { M, box, seeded } from './helpers.js';

const TOP = 0.76;   // 책상 윗면 높이
const PAPER = [0xe8e4da, 0xdedad0, 0xefece4], FOLDER = [0xd8c28a, 0x3b5b8c, 0xa8473f, 0x4d7a5b];
const LAYER = 0.024;   // 한 뭉치 두께 (m)

// 뭉치가 놓이는 자리 [x, z] — 차례대로 돌아가며 한 겹씩 쌓임
export const SPOTS = [[-0.62, -0.25], [-0.82, -0.48], [-0.82, -0.08], [-0.55, -0.57], [-0.54, -0.05], [0.5, -0.6]];
const PER = 2;    // 수락 한 번에 놓이는 뭉치 수 (큰 일은 그 두 배)
const MAX = 66;   // 뭉치 최대 수 (자리당 11겹)
// 흘러내린 낱장 [x, z, 이 업무량부터]
const LOOSE = [[-0.4, -0.22, 85], [-0.95, -0.28, 87], [-0.36, -0.42, 89], [-0.66, 0.04, 91], [-0.3, 0.02, 93], [-0.98, -0.6, 95]];
// 포스트잇 자리 [x, y, 기울기] (모니터 테두리). 화면 글씨는 가리지 않음
const NOTES = [
  [0.31, 1.22, 0.12], [-0.34, 1.03, -0.2], [-0.34, 1.2, 0.15], [0.31, 0.96, 0.28], [-0.13, 1.285, -0.25],
  [0.13, 1.29, 0.3], [-0.34, 0.91, -0.1], [0.32, 1.09, -0.18], [0.0, 1.295, 0.08], [-0.24, 0.875, 0.22],
];
const NOTE_COLORS = [0xf2dc5d, 0xf5a7b8, 0x9fd9a0, 0xf6b36b, 0x8fc8f0];

export function buildPapers(scene) {
  const root = new THREE.Group(); root.userData.noMerge = true; scene.add(root);   // 합치기 대상에서 뺌 (실행 중에 켜고 끔)
  const rnd = seeded(7);

  const SHEET = box(0.21, 0.003, 0.297), BUNDLE = box(1, LAYER * 0.92, 1);
  const bundles = Array.from({ length: MAX }, (_, i) => {
    const [x, z] = SPOTS[i % SPOTS.length], layer = Math.floor(i / SPOTS.length);
    const folder = i % 3 === 2;
    const m = new THREE.Mesh(BUNDLE, M(folder ? FOLDER[(i / 3 | 0) % FOLDER.length] : PAPER[i % PAPER.length], 0.9));
    m.scale.set(folder ? 0.22 : 0.2 + rnd() * 0.03, 1, folder ? 0.3 : 0.27 + rnd() * 0.03);
    m.position.set(x + (rnd() - 0.5) * 0.03, TOP + LAYER * (layer + 0.5), z + (rnd() - 0.5) * 0.03);
    m.rotation.y = (rnd() - 0.5) * 0.45;
    m.castShadow = m.receiveShadow = true; m.visible = false;
    root.add(m);
    return m;
  });

  const loose = LOOSE.map(([x, z, at], i) => {
    const m = new THREE.Mesh(SHEET, M(PAPER[i % PAPER.length], 0.95));
    m.position.set(x, TOP + 0.0025 + i * 0.0004, z); m.rotation.y = (rnd() - 0.5) * 2.4; m.visible = false;
    root.add(m);
    return { m, at };
  });

  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#6a6a72'; g.lineWidth = 3; g.lineCap = 'round';
  [[10, 18, 52], [10, 32, 44], [10, 46, 30]].forEach(([x, y, w]) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < w; i += 6) g.lineTo(x + i, y + (i % 12 ? -3 : 3)); g.stroke(); });   // 휘갈긴 글씨
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  const mats = NOTE_COLORS.map(col => new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, map: tex }));
  const NOTE = new THREE.PlaneGeometry(0.07, 0.07);
  const notes = NOTES.map(([x, y, r], i) => {
    const m = new THREE.Mesh(NOTE, mats[i % mats.length]);
    m.position.set(x, y, -0.481 + i * 0.0003); m.rotation.z = r; m.visible = false;
    root.add(m);
    return m;
  });

  let stacked = 0, stuck = 0;
  const popping = [];   // 방금 붙은 포스트잇 (척 하고 붙는 연출)
  return {
    add(n = 1) { for (let i = 0; i < n * PER && stacked < MAX; i++) bundles[stacked++].visible = true; },
    note() {
      if (stuck >= notes.length) return;
      const m = notes[stuck++]; m.visible = true; m.scale.setScalar(1.7);
      popping.push(m);
    },
    clear() {
      stacked = stuck = 0; popping.length = 0;
      for (const m of bundles) m.visible = false;
      for (const m of notes) m.visible = false;
    },
    set(work) { for (const l of loose) l.m.visible = work >= l.at; },
    update(dt) {
      for (let i = popping.length - 1; i >= 0; i--) {
        const m = popping[i], s = 1 + (m.scale.x - 1) * Math.exp(-dt * 14);
        m.scale.setScalar(s);
        if (s < 1.01) { m.scale.setScalar(1); popping.splice(i, 1); }
      }
    },
  };
}
