// 탕비 공간: 왼쪽 벽 뒤편(A열 뒤 ~ 회의실 유리벽 앞)의 트인 코너 + 바로 앞 복사기 자리.
// 내 자리에서 고개를 왼쪽 끝까지 돌리면 보이는 곳이라, 커피 타러 온 사람이 배경 볼거리가 된다.
//
// 지금은 껍데기만: 바닥 타일, 조리대(싱크)·위 수납장, 임시 정수기·복사기(상자).
// 탕비실 작업 때는 이 파일만 채우면 된다.
//   - 기기는 SLOT 위치에 놓는다. 모두 왼쪽 벽(x=-6.45)에 등을 대고 +x 를 향함.
//   - 조리대 윗면 높이 = COUNTER_TOP. 커피머신·전자레인지는 그 위에.
//   - SLOT.stand = 걷는 사람이 커피 타며 멈추는 자리 (floor.js 걷는 사람 경로가 씀)
import * as THREE from 'three';
import { M, box, cyl, add, canvasTex } from './helpers.js';

export const PANTRY = { x0: -6.45, x1: -4.35, z0: 1.85, z1: 4.55 };   // 바닥 타일 영역
export const COUNTER_TOP = 0.9;
export const SLOT = {
  copier:   { x: -6.12, z: 1.12 },              // 복사기 (탕비 공간 바로 앞, 게시판 아래)
  purifier: { x: -6.25, z: 2.15 },              // 정수기
  counter:  { x: -6.15, z0: 2.45, z1: 3.8 },    // 조리대 (싱크는 z0 쪽, 나머지는 기기 자리)
  fridge:   { x: -6.1, z: 4.18 },               // 냉장고 자리 (비어 있음, 폭 0.7)
  stand:    { x: -5.45, z: 3.25 },              // 사람이 서서 커피 타는 자리
};

function tileTex() {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a766e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.03)'; g.fillRect(i * 128, j * 128, 128, 128); }
    g.strokeStyle = 'rgba(60,56,50,0.35)'; g.lineWidth = 2;
    for (let k = 0; k <= 256; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildPantry(scene) {
  const A = (geo, mat, x, y, z) => add(geo, mat, x, y, z, scene);
  const P = PANTRY, wx = P.x1 - P.x0, wz = P.z1 - P.z0;

  /* 바닥: 카펫 대신 비닐 타일 (칸 하나 ≈ 0.6m) */
  const tex = tileTex(); tex.repeat.set(wx / 1.2, wz / 1.2);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(wx, wz), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set((P.x0 + P.x1) / 2, 0.013, (P.z0 + P.z1) / 2); fl.receiveShadow = true;
  scene.add(fl);

  /* 조리대: 하부장 + 상판 + 싱크, 위 수납장 */
  const C = SLOT.counter, len = C.z1 - C.z0, cz = (C.z0 + C.z1) / 2;
  const doorM = M(0xc2bdb3, 0.6), lineM = M(0x6d6a64, 0.6);
  A(box(0.6, COUNTER_TOP - 0.04, len), doorM, C.x, (COUNTER_TOP - 0.04) / 2, cz);
  A(box(0.64, 0.04, len + 0.02), M(0x55524d, 0.45), C.x + 0.02, COUNTER_TOP - 0.02, cz);
  for (let z = C.z0 + 0.45; z < C.z1 - 0.1; z += 0.45) A(box(0.01, COUNTER_TOP - 0.12, 0.01), lineM, C.x + 0.305, (COUNTER_TOP - 0.04) / 2, z);
  const sinkZ = C.z0 + 0.35;
  A(box(0.4, 0.012, 0.45), M(0x8e9296, 0.25, 0.7), C.x + 0.02, COUNTER_TOP + 0.001, sinkZ);
  A(cyl(0.015, 0.015, 0.22, 10), M(0xb8bcc0, 0.2, 0.9), C.x - 0.2, COUNTER_TOP + 0.11, sinkZ);
  A(box(0.14, 0.02, 0.02), M(0xb8bcc0, 0.2, 0.9), C.x - 0.13, COUNTER_TOP + 0.21, sinkZ);
  A(box(0.35, 0.7, len), doorM, P.x0 + 0.225, 1.9, cz);                                 // 위 수납장
  for (let z = C.z0 + 0.45; z < C.z1 - 0.1; z += 0.45) A(box(0.01, 0.66, 0.01), lineM, P.x0 + 0.4, 1.9, z);

  /* 임시 기기 (탕비실 작업 때 교체) */
  const S = SLOT.purifier;                                                                // 정수기
  A(box(0.32, 1.0, 0.32), M(0xe8e6e1, 0.5), S.x, 0.5, S.z);
  A(cyl(0.13, 0.13, 0.36, 20), new THREE.MeshStandardMaterial({ color: 0x9ec4e6, transparent: true, opacity: 0.7, roughness: 0.1 }), S.x, 1.18, S.z);
  const K = SLOT.copier;                                                                  // 복사기
  A(box(0.65, 1.1, 1.0), M(0xd6d4cf, 0.6), K.x, 0.55, K.z);
  A(box(0.65, 0.06, 1.0), M(0x4a4d54, 0.5), K.x, 1.13, K.z);
}
