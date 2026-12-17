// 말 거는 사람 4명의 생김새 (HANDOFF 4장). 키 = cards.json people 의 키.
//   대표 : 50대 후반 남. 백발 올백, 마른 얼굴, 깊은 주름, 무표정, 코끝에 걸친 안경
//   팀장 : 40대 후반 남. 각진 턱, 금속테 안경, M자 이마 + 옆 흰머리, 수염 자국, 다크서클 (시안 얼굴 그대로)
//   대리 : 30대 여. 단발, 갸름한 얼굴, 가디건, 머그컵
//   인턴 : 20대 남. 앳된 둥근 얼굴, 앞머리, 사원증, 긴장한 표정
// 반응 몸짓은 react.js, 공용 만드는 법은 character.js.
import * as THREE from 'three';
import { M, box, cyl, sph, add } from './helpers.js';
import { buildCharacter, sculptHead, trimGeo, hairTex, R } from './character.js';
import DATA from '../cards.json';

const hairMat = (opts, rough = 0.85, side = THREE.FrontSide) =>
  new THREE.MeshStandardMaterial({ map: hairTex(opts), roughness: rough, side });

// 이마·눈가 주름 같은 선 긋기
const line = (f, pts) => { f.beginPath(); f.moveTo(pts[0], pts[1]); f.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); f.stroke(); };

/* ---------- 최 대표 ---------- */
const ceo = {
  key: '대표', style: 'ceo', scale: 1.02, shoulder: 0.95, neck: 0.88, ball: 0.078,
  seed: 21, skin: '#b79078', skinHex: 0xb79078, grain: 0.07,
  shape: { wide: 0.745, jaw: -0.06, chin: 0.07, nose: 0.28, cheek: 0.09, hollow: 0.085 },
  paint(f, { C, blob, rnd }) {
    for (const sx of [-1, 1]) {
      blob(C + sx * 70, 322, 52, 'rgba(80,48,40,0.45)');      // 꺼진 볼
      blob(C + sx * 56, 258, 30, 'rgba(90,55,48,0.4)');       // 눈 밑
      blob(C + sx * 56, 242, 26, 'rgba(70,42,36,0.35)');
      blob(C + sx * 112, 200, 40, 'rgba(95,60,45,0.22)');     // 관자놀이
    }
    for (let i = 0; i < 90; i++) { f.fillStyle = `rgba(110,70,45,${0.12 + rnd() * 0.2})`; f.beginPath(); f.arc(C + (rnd() - 0.5) * 230, 130 + rnd() * 190, 0.8 + rnd() * 2, 0, 7); f.fill(); }  // 검버섯
    f.strokeStyle = 'rgba(88,52,40,0.7)'; f.lineWidth = 2.6;
    for (const y of [138, 158, 178]) line(f, [C - 82, y + 4, C, y - 10, C + 82, y + 4]);
    line(f, [C - 9, 188, C - 5, 200, C - 7, 214]); line(f, [C + 9, 188, C + 5, 200, C + 7, 214]);
    for (const s of [-1, 1]) {
      line(f, [C + s * 28, 292, C + s * 56, 322, C + s * 54, 368]);                       // 팔자주름
      line(f, [C + s * 42, 340, C + s * 52, 358, C + s * 40, 384]);                       // 입가 주름
      line(f, [C + s * 32, 268, C + s * 55, 284, C + s * 82, 266]);                       // 눈 밑 주름
      for (const [dy, e] of [[-10, -18], [2, 0], [13, 17]]) line(f, [C + s * 86, 233 + dy, C + s * 100, 233 + dy, C + s * 114, 233 + e]);  // 눈가
      line(f, [C + s * 70, 292, C + s * 82, 320, C + s * 72, 346]);                       // 볼 세로 주름
    }
  },
  brow: { color: '#a7a29a', thick: 7, inner: 4, y: 2 },
  lip: { upper: '#87574c', lower: '#95645a', line: '#4d2c24', w: 36, full: -2 },
  eye: { size: 0.95, iris: 0x2e2622, lid: 0.36 },
  glasses: { color: 0x8a7650, y: -0.004, z: 0.112, r: 0.015, sx: 1.45, sy: 0.7 },
  earX: 0.087,
  hair(head) {
    // 올백: 이마를 다 드러내고 뒤로 넘김. 정수리 앞쪽이 살짝 솟음
    const geo = sculptHead(R * 1.045, ceo.shape);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / R, z = p.getZ(i) / R;
      if (y > 0.4) p.setY(i, p.getY(i) + R * 0.15 * Math.min(1, (y - 0.4) * 2) * Math.max(0, Math.min(1, z + 0.5)));
    }
    const cut = trimGeo(geo, R, (x, y, z) => {
      const front = z > 0.3 && y < 0.58 - 0.08 * Math.abs(x) + 0.026 * Math.sin(x * 27 + 1) + 0.016 * Math.sin(x * 61);   // 이마선이 곧지 않게
      const low = y < (z < 0 ? -0.35 : -0.05) || (z > -0.15 && y < 0.2);
      return !(front || low);
    });
    add(cut, hairMat({
      base: '#d6d2ca', base2: '#a9a59e', strand: [70, 70, 70], alpha: 0.28, dx: 1, dy: 16,
      extra: h => { for (let x = 6; x < 512; x += 17) { h.strokeStyle = 'rgba(255,253,248,0.45)'; h.lineWidth = 3; h.beginPath(); h.moveTo(x, 0); h.lineTo(x + 5, 150); h.stroke(); } },
    }, 0.6), 0, 0.003, -0.004, head);
  },
  sleeve: 0x1d1e22, legs: 0x18191d,
  body(P) {
    const suit = M(0x1d1e22, 0.7), shirt = M(0xe4e2dc, 0.6), vest = M(0x2c2d33, 0.75);
    add(cyl(0.2, 0.162, 0.64), suit, 0, 1.18, 0, P).scale.z = 0.58;
    add(box(0.1, 0.3, 0.02), shirt, 0, 1.34, 0.1, P);
    add(box(0.13, 0.17, 0.022), vest, 0, 1.22, 0.108, P);
    add(box(0.032, 0.17, 0.022), M(0x5a4a2a, 0.5), 0, 1.385, 0.112, P);
    for (const s of [-1, 1]) add(box(0.055, 0.27, 0.02), suit, 0.074 * s, 1.34, 0.117, P).rotation.z = -0.3 * s;
    add(box(0.05, 0.022, 0.012), shirt, -0.12, 1.34, 0.12, P);                   // 행커치프
    add(cyl(0.062, 0.062, 0.04), shirt, 0, 1.505, 0.005, P);
  },
  arms: { '-1': { z: -0.07 }, '1': { z: 0.07 } },
};

/* ---------- 김 팀장 (시안 값 그대로) ---------- */
const boss = {
  key: '팀장', style: 'boss',
  seed: 7, skin: '#b98d72', skinHex: 0xb98d72,
  shape: {},
  paint(f, { C, blob, rnd }) {
    blob(C - 80, 268, 55, 'rgba(176,96,80,0.35)'); blob(C + 80, 268, 55, 'rgba(176,96,80,0.35)');
    blob(C, 300, 40, 'rgba(150,90,70,0.3)');
    for (const sx of [-1, 1]) { blob(C + sx * 56, 258, 30, 'rgba(70,40,35,0.45)'); blob(C + sx * 56, 246, 24, 'rgba(60,35,30,0.35)'); } // 다크서클
    for (let i = 0; i < 5000; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()); const x = C + Math.cos(a) * 120 * r, y = 372 + Math.sin(a) * 70 * r; if (y < 318 && Math.abs(x - C) < 60) continue; f.fillStyle = 'rgba(40,30,28,0.22)'; f.fillRect(x, y, 1.6, 1.6); } // 수염 자국
    f.strokeStyle = 'rgba(95,60,48,0.55)'; f.lineWidth = 2.2;
    for (const y of [150, 166, 182]) line(f, [C - 70, y, C, y - 8, C + 70, y]); // 이마 주름
    f.beginPath(); f.moveTo(C - 8, 190); f.lineTo(C - 6, 206); f.moveTo(C + 8, 190); f.lineTo(C + 6, 206); f.stroke();
    for (const sx of [-1, 1]) { line(f, [C + sx * 30, 298, C + sx * 52, 330, C + sx * 48, 360]); line(f, [C + sx * 38, 272, C + sx * 56, 280, C + sx * 76, 274]); }
  },
  eye: { lid: 0.24 },
  glasses: {},
  hair(head) {
    // M자 이마 (앞·아래 삼각형을 잘라냄)
    const geo = trimGeo(sculptHead(R * 1.035), R, (x, y, z) => {
      const front = z > 0.3 && y < 0.62 - 0.25 * Math.abs(x) + 0.022 * Math.sin(x * 33 + 0.5) + 0.014 * Math.sin(x * 71);
      const low = y < -0.05 + (z < 0 ? -0.25 : 0) || (z > -0.2 && y < 0.15);
      return !(front || low);
    });
    add(geo, hairMat({
      base: '#1e1714', base2: '#2a201b', strand: [120, 110, 100],
      extra: h => { for (const cx of [0, 256, 512]) { const g = h.createRadialGradient(cx, 230, 0, cx, 230, 110); g.addColorStop(0, 'rgba(160,152,144,0.85)'); g.addColorStop(1, 'rgba(160,152,144,0)'); h.fillStyle = g; h.fillRect(0, 0, 512, 256); } },  // 옆머리 흰머리
    }), 0, 0.004, -0.004, head);
  },
  sleeve: 0x232a38, legs: 0x1c212b,
  body(P) {
    const suit = M(0x232a38, 0.7), shirt = M(0xd9dce2, 0.6);
    add(cyl(0.21, 0.17, 0.64), suit, 0, 1.18, 0, P).scale.z = 0.6;
    add(box(0.11, 0.3, 0.02), shirt, 0, 1.34, 0.105, P);
    add(box(0.04, 0.27, 0.022), M(0x4e1f27, 0.6), 0, 1.31, 0.117, P);
    for (const s of [-1, 1]) add(box(0.06, 0.24, 0.02), suit, 0.075 * s, 1.36, 0.118, P).rotation.z = -0.35 * s;
    add(cyl(0.07, 0.07, 0.035), shirt, 0, 1.505, 0.005, P);
    add(box(0.21, 0.3, 0.004), M(0xeeeeea, 0.9), -0.25, 1.0, 0.2, P).rotation.set(-0.5, 0.2, 0.1); // 든 서류
  },
};

/* ---------- 박 대리 ---------- */
const daeri = {
  key: '대리', style: 'daeri', scale: 0.945, shoulder: 0.84, neck: 0.8, ball: 0.062, hand: 0.88, fold: 0.25,
  seed: 33, skin: '#cda489', skinHex: 0xcda489, grain: 0.022,
  shape: { wide: 0.765, jaw: -0.17, chin: 0.075, nose: 0.17, cheek: 0.055 },
  paint(f, { C, blob }) {
    for (const sx of [-1, 1]) {
      blob(C + sx * 74, 286, 44, 'rgba(196,92,92,0.2)');          // 블러셔
      blob(C + sx * 56, 224, 34, 'rgba(120,70,62,0.3)');          // 눈 화장
      blob(C + sx * 56, 256, 22, 'rgba(110,70,60,0.18)');
    }
    blob(C, 306, 24, 'rgba(170,100,80,0.18)');
  },
  brow: { color: '#4a342a', thick: 5, inner: 0, y: -2, arch: 4 },
  lip: { upper: '#9c4a48', lower: '#ae5a55', line: '#5c2a2a', w: 33, full: 3 },
  eye: { size: 1.05, iris: 0x2c1a10, lid: 0.18, lash: true },
  earX: 0.086,
  hair(head) {
    // 턱선 단발: 귀 아래는 머리통을 따라 좁아지지 않고 그대로 떨어지다 끝이 살짝 안으로 말림. 옆가르마 앞머리
    const k = 1.1, r = R * k;
    const shell = () => {
      const geo = new THREE.SphereGeometry(1, 160, 120);
      const p = geo.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        let { x, y, z } = v;
        if (y < 0) {
          const h = Math.hypot(x, z) || 1, depth = -y;
          const flare = depth > 0.75 ? 1 - (depth - 0.75) * 0.7 : 1 + 0.04 * depth;
          x = x / h * flare; z = z / h * flare; y = -depth * 0.98;
          if (depth > 0.96) { x *= 0.86; z *= 0.86; }
        }
        p.setXYZ(i, x * 0.83 * r, y * r, z * 0.94 * r);
      }
      return geo;
    };
    // 앞머리 끝: 곧은 선이 아니라 머리카락 뭉치마다 들쭉날쭉 (곧게 잘리면 얼굴이 가면처럼 붙어 보임)
    const fringe = x => 0.5 + 0.28 * x + 0.05 * Math.sin(x * 17 + 0.6) + 0.03 * Math.sin(x * 31 + 2.1);
    const inFace = (x, y, z) => z > 0.28 && Math.abs(x) < 0.66 - Math.max(0, y) * 0.1;
    const cut = trimGeo(shell(), r, (x, y, z) => !(inFace(x, y, z) && y < fringe(x)) && y > -0.95);
    add(cut, hairMat({ base: '#2b1c15', base2: '#3d291e', strand: [110, 80, 60], alpha: 0.22, dx: 1, dy: 14 }, 0.55, THREE.DoubleSide), 0, 0.007, -0.008, head);
    // 앞머리 아래로 드리운 그림자 (이마에 머리가 얹힌 두께감): 연한 띠 두 겹
    for (const [h, a] of [[0.07, 0.22], [0.16, 0.12]]) {
      const band = trimGeo(shell(), r * 1.001, (x, y, z) => inFace(x, y, z) && y < fringe(x) && y > fringe(x) - h);
      const m = new THREE.MeshBasicMaterial({ color: 0x1a0f0b, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
      add(band, m, 0, 0.007, -0.008, head);
    }
    for (const s of [-1, 1]) add(sph(0.0045, 12, 8), M(0xcbb88a, 0.3, 0.7), 0.086 * s, -0.02, 0.0, head);   // 귀걸이
  },
  sleeve: 0x6e4f48, legs: 0x2f2d31, shoes: 0x2a1d18,
  body(P) {
    const cardi = M(0x6e4f48, 0.95), blouse = M(0xd8d2c8, 0.7);
    add(cyl(0.17, 0.14, 0.3), cardi, 0, 1.35, 0, P).scale.z = 0.62;
    add(cyl(0.14, 0.155, 0.34), cardi, 0, 1.03, 0, P).scale.z = 0.64;
    add(box(0.085, 0.27, 0.02), blouse, 0, 1.36, 0.098, P);
    for (const s of [-1, 1]) add(box(0.026, 0.36, 0.018), M(0x5c413b, 0.95), 0.055 * s, 1.31, 0.11, P).rotation.z = -0.13 * s;   // 가디건 앞섶
    for (const y of [1.14, 1.06, 0.98]) add(sph(0.008, 10, 8), M(0x3a2c28, 0.4), 0.012, y, 0.1, P);                               // 단추
    add(new THREE.TorusGeometry(0.05, 0.0016, 6, 40), M(0xcbb88a, 0.3, 0.7), 0, 1.5, 0.03, P).rotation.x = Math.PI / 2 + 0.5;    // 목걸이
  },
  // 오른손(-1)은 머그컵을 가슴 앞에, 왼손(+1)은 내려 두었다가 엄지척
  arms: { '-1': { x: -1.2, elbow: -2.45, y: 0.6, z: 0 }, '1': { z: 0.06 } },
  thumbArm: { side: 1, x: -1.3, elbow: -2.65, z: 0.1 },
  hold({ arms, skin }) {
    const cup = new THREE.Group(); cup.position.set(0, -0.32, 0.01); arms[-1].el.add(cup);
    cup.quaternion.copy(arms[-1].sh.quaternion).multiply(arms[-1].el.quaternion).invert();   // 팔을 꺾어도 컵은 똑바로
    const ceramic = M(0x56705f, 0.35);
    add(cyl(0.038, 0.034, 0.09), ceramic, 0, 0.03, 0.045, cup);
    add(cyl(0.033, 0.033, 0.004), M(0x2a160c, 0.2), 0, 0.074, 0.045, cup);
    add(new THREE.TorusGeometry(0.023, 0.007, 8, 24), ceramic, 0.04, 0.03, 0.045, cup);
    const finger = new THREE.Group(); finger.position.set(0, -0.31, 0.01); finger.visible = false; arms[1].el.add(finger);
    add(cyl(0.011, 0.014, 0.07, 12), skin, 0, 0.055, 0, finger);
    add(sph(0.011, 12, 8), skin, 0, 0.09, 0, finger);
    add(sph(0.03, 16, 12), skin, 0, 0, 0, finger);                      // 주먹
    this.thumbArm.finger = finger;
  },
};

/* ---------- 이 인턴 ---------- */
const intern = {
  key: '인턴', style: 'intern', scale: 0.985, shoulder: 0.86, neck: 0.84, ball: 0.067, fold: 0.15,
  seed: 55, skin: '#c99d80', skinHex: 0xc99d80, grain: 0.022,
  shape: { wide: 0.815, jaw: -0.07, chin: 0.045, nose: 0.17, cheek: 0.045 },
  paint(f, { C, blob, rnd }) {
    for (const sx of [-1, 1]) { blob(C + sx * 78, 288, 50, 'rgba(200,90,80,0.22)'); blob(C + sx * 56, 258, 22, 'rgba(120,80,70,0.15)'); }  // 상기된 볼
    blob(C, 300, 24, 'rgba(190,100,80,0.25)');
    for (let i = 0; i < 14; i++) { f.fillStyle = 'rgba(170,70,65,0.35)'; f.beginPath(); f.arc(C + (rnd() < .5 ? -1 : 1) * (40 + rnd() * 70), 150 + rnd() * 210, 1 + rnd() * 1.6, 0, 7); f.fill(); }  // 뾰루지
  },
  brow: { color: '#241a15', thick: 8, inner: 0, y: -1 },
  lip: { upper: '#9a5d52', lower: '#a96c60', line: '#58302a', w: 32 },
  eye: { size: 1.09, iris: 0x2a1a12, lid: 0.3 },
  earX: 0.098,
  base: { browIn: -0.4, browUp: 0.15, smile: -0.1 },   // 평소에도 긴장한 얼굴
  hair(head) {
    // 이마를 덮는 앞머리 + 짧게 친 옆머리
    const geo = sculptHead(R * 1.07, intern.shape);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / R;
      if (y > 0.5) p.setY(i, p.getY(i) + R * 0.07 * Math.min(1, (y - 0.5) * 2.5));     // 위는 볼륨
    }
    const cut = trimGeo(geo, R, (x, y, z) => {
      const fringe = 0.46 + 0.05 * Math.sin(x * 23) + 0.06 * Math.abs(x);              // 삐죽삐죽한 앞머리 끝
      const front = z > 0.35 && y < fringe;
      const low = y < (z < 0 ? -0.2 : 0.12) || (z > -0.1 && y < 0.26);
      return !(front || low);
    });
    add(cut, hairMat({ base: '#17110e', base2: '#241a15', strand: [90, 70, 55], alpha: 0.25, dx: 3, dy: 11 }, 0.7, THREE.DoubleSide), 0, 0.004, -0.003, head);
  },
  sleeve: 0x6f87a3, legs: 0x4a4438, shoes: 0x2b211a,
  body(P) {
    const shirt = M(0x6f87a3, 0.75), strap = M(0x1f4a8a, 0.7);
    add(cyl(0.18, 0.148, 0.64), shirt, 0, 1.18, 0, P).scale.z = 0.58;
    add(box(0.012, 0.5, 0.006), M(0x607690, 0.8), 0, 1.22, 0.1, P);                                // 단추선
    for (const s of [-1, 1]) add(box(0.062, 0.028, 0.012), shirt, 0.036 * s, 1.5, 0.066, P).rotation.set(0.4, 0.25 * s, -0.45 * s);  // 깃
    add(cyl(0.055, 0.058, 0.035), shirt, 0, 1.505, 0.005, P);
    // 사원증: 목걸이 끈 두 가닥 + 카드
    for (const s of [-1, 1]) add(box(0.014, 0.25, 0.004), strap, 0.036 * s, 1.37, 0.115, P).rotation.z = 0.27 * s;
    add(box(0.074, 0.1, 0.008), M(0xeeeeea, 0.5), 0, 1.2, 0.12, P);
    add(box(0.074, 0.022, 0.009), strap, 0, 1.24, 0.121, P);
    add(box(0.028, 0.034, 0.009), M(0x8a6a55, 0.7), -0.016, 1.201, 0.121, P);                      // 증명사진
    for (const y of [1.17, 1.158]) add(box(0.048, 0.005, 0.009), M(0x555555, 0.8), 0, y, 0.121, P);
  },
  // 두 손을 앞에 모으고 서 있음
  arms: { '-1': { x: -0.2, elbow: -0.55, z: 0.17 }, '1': { x: -0.2, elbow: -0.55, z: -0.17 } },
};

const SPECS = [ceo, boss, daeri, intern];

// → { 대표, 팀장, 대리, 인턴 }
export function buildCast(scene) {
  const cast = {};
  for (const spec of SPECS) {
    spec.name = DATA.people[spec.key].name;
    const c = buildCharacter(scene, spec);
    c.group.visible = false;
    cast[spec.key] = c;
  }
  return cast;
}
