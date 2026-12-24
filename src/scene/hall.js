// 18시 칼퇴 달리기 무대: 사무실 문밖 긴 복도와 끝의 엘리베이터. 사무실에서 멀리 떨어진 곳(x = HALL.x)에 지어 두고 달릴 때만 켠다.
//   달리는 방향 = -z. 차선 3개 (x = -HALL.lane, 0, +HALL.lane)
import * as THREE from 'three';
import { box, canvasTex } from './helpers.js';
import { tr } from '../lang.js';

export const HALL = { x: 80, w: 3.7, h: 2.75, lane: 1.05, len: 130 };

const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });

export function buildHall(scene) {
  const root = new THREE.Group(); root.position.x = HALL.x; root.visible = false; root.userData.noMerge = true; scene.add(root);
  const { w, h, len } = HALL, mid = -len / 2 + 4;
  const put = (geo, m, x, y, z, p = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };

  const floorT = canvasTex(256, 256, (g, a, b) => { g.fillStyle = '#7c776e'; g.fillRect(0, 0, a, b); g.fillStyle = '#6f6a61'; g.fillRect(0, 0, a / 2, b / 2); g.fillRect(a / 2, b / 2, a / 2, b / 2); g.fillStyle = 'rgba(227,178,90,.55)'; g.fillRect(a / 3 - 2, 60, 4, 136); g.fillRect(a * 2 / 3 - 2, 60, 4, 136); });
  floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(1, len / 3.7);
  const fl = put(new THREE.PlaneGeometry(w, len), mat({ map: floorT, roughness: 0.5 }), 0, 0, mid); fl.rotation.x = -Math.PI / 2;
  const ce = put(new THREE.PlaneGeometry(w, len), mat({ color: 0xcfcac0 }), 0, h, mid); ce.rotation.x = Math.PI / 2;
  // 벽: 아래는 짙은 띠, 문틀이 되풀이됨 (문 한 칸 = 6m)
  // 문 세 칸마다 문패와 포스터가 바뀜
  const DOORS = ['회의실', '탕비실', '회의실 2'].map(tr), POSTER = ['열정!', '가족 같은 회사', '야근은 선택'].map(tr);
  const wallT = canvasTex(2304, 352, (g, a, b) => {
    g.fillStyle = '#c9c3b7'; g.fillRect(0, 0, a, b); g.fillStyle = '#8b98a8'; g.fillRect(0, b * 0.62, a, b * 0.38); g.fillStyle = '#5a5e66'; g.fillRect(0, b - 16, a, 16); g.fillStyle = '#f4f1eb'; g.fillRect(0, b * 0.62 - 5, a, 5);
    for (let i = 0; i < 3; i++) {
      const x = i * 768; g.textAlign = 'center';
      g.fillStyle = '#4a3f38'; g.fillRect(x + 250, 66, 132, b - 66); g.fillStyle = '#6b5a4e'; g.fillRect(x + 258, 74, 116, b - 74); g.fillStyle = '#d8c28a'; g.beginPath(); g.arc(x + 360, 220, 6, 0, 7); g.fill();
      g.fillStyle = '#f4f1eb'; g.fillRect(x + 276, 96, 80, 24); g.fillStyle = '#1d1d1f'; g.font = 'bold 17px "Noto Sans KR", sans-serif'; g.fillText(DOORS[i], x + 316, 114, 74);
      g.fillStyle = '#fbf8f2'; g.fillRect(x + 505, 66, 160, 100); g.fillStyle = ['#a8473f', '#1f7a4a', '#2F5BD3'][i]; g.fillRect(x + 505, 66, 160, 20); g.fillStyle = '#1d1d1f'; g.font = 'bold 24px "Noto Sans KR", sans-serif'; g.fillText(POSTER[i], x + 585, 134, 148);
    }
  });
  wallT.anisotropy = 8; wallT.wrapS = THREE.RepeatWrapping; wallT.repeat.set(len / 18, 1);
  for (const s of [-1, 1]) { const m = put(new THREE.PlaneGeometry(len, h), mat({ map: wallT }), s * w / 2, h / 2, mid); m.rotation.y = -s * Math.PI / 2; }
  // 천장 등
  const lampM = new THREE.MeshBasicMaterial({ color: 0xfff6e2 }), lamps = new THREE.InstancedMesh(box(1.1, 0.04, 0.5), lampM, Math.ceil(len / 6)), m4 = new THREE.Matrix4();
  for (let i = 0; i < lamps.count; i++) lamps.setMatrixAt(i, m4.makeTranslation(0, h - 0.02, 2 - i * 6)); root.add(lamps);

  // 엘리베이터 (문 두 짝이 좌우로 열림). lift 를 z 로 옮겨 도착 거리를 정함
  const lift = new THREE.Group(); root.add(lift);
  const steel = mat({ color: 0xb8bcc0, metalness: 0.55, roughness: 0.35 }), dark = mat({ color: 0x4a4d54 }), warm = new THREE.MeshBasicMaterial({ color: 0xf6d199 });
  const dw = 1.9, dh = 2.25;
  for (const s of [-1, 1]) put(box((w - dw) / 2, h, 0.2), mat({ color: 0xc9c3b7 }), s * (dw / 2 + (w - dw) / 4), h / 2, 0, lift);
  put(box(dw, h - dh, 0.2), mat({ color: 0xc9c3b7 }), 0, dh + (h - dh) / 2, 0, lift);
  for (const s of [-1, 1]) put(box(0.1, dh + 0.1, 0.26), dark, s * (dw / 2 + 0.05), dh / 2, 0, lift);
  put(box(dw + 0.2, 0.1, 0.26), dark, 0, dh + 0.05, 0, lift);
  put(new THREE.PlaneGeometry(dw, dh), warm, 0, dh / 2, -1.95, lift);                    // 안쪽 벽 (저녁빛)
  for (const s of [-1, 1]) { const m = put(new THREE.PlaneGeometry(1.9, dh), steel, s * dw / 2, dh / 2, -1, lift); m.rotation.y = -s * Math.PI / 2; }
  const lf = put(new THREE.PlaneGeometry(dw, 1.9), dark, 0, 0.012, -1, lift); lf.rotation.x = -Math.PI / 2;
  const lc = put(new THREE.PlaneGeometry(dw, 1.9), warm, 0, dh, -1, lift); lc.rotation.x = Math.PI / 2;
  const doors = [-1, 1].map(s => put(box(dw / 2, dh, 0.06), steel, s * dw / 4, dh / 2, -0.06, lift));
  const sign = put(new THREE.PlaneGeometry(1.2, 0.4), new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(384, 128, (g, a, b) => { g.fillStyle = '#121316'; g.fillRect(0, 0, a, b); g.fillStyle = '#ffb14a'; g.font = '76px "Do Hyeon", sans-serif'; g.textAlign = 'center'; g.fillText('▼ 18:00', a / 2, 90); }) }), 0, dh + 0.27, 0.13, lift);

  // 사람 발밑 그림자
  const shadowT = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.clearRect(0, 0, 64, 64); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const shadow = () => { const o = put(new THREE.PlaneGeometry(1, 0.8), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false }), 0, 0.015, 0); o.rotation.x = -Math.PI / 2; o.visible = false; return o; };

  return { root, lift, sign, shadows: [shadow(), shadow(), shadow(), shadow()],
    // 0 = 닫힘, 1 = 활짝
    doors(k) { doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * dw * (0.25 + 0.46 * k); d.visible = k < 0.98; }); } };
}
