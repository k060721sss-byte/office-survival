// 말 거는 인물의 공용 틀: 깎은 얼굴 + 칠한 피부 + 따라보는 눈 + 표정 (사용자가 "좋다"고 한 김 팀장 시안 방식).
// 사람마다 다른 값(얼굴형·피부·머리·옷·소품)은 cast.js 의 spec 으로 받는다.
// 기준 방향: 인물 앞 = 로컬 +z, 원점 = 발밑.
import * as THREE from 'three';
import { M, box, cyl, sph, add, gauss, seeded } from './helpers.js';
import { createExpression } from './react.js';

export const R = 0.115;   // 머리 반지름 (몸 크기 차이는 spec.scale)
const EYE_Z = 0.0838;     // 눈알 깊이. 눈 자리 피부가 z≈0.0927 이라 이보다 뒤면 얼굴에 파묻힘

/* 구를 밀고 당겨 얼굴형을 깎는다 (이마, 눈두덩, 광대, 코, 입, 턱)
   wide 얼굴 폭 · jaw 아래턱 폭(+ 각짐 / - 갸름) · chin 턱 나옴 · nose 콧대 · cheek 광대 · hollow 볼 꺼짐 */
export function sculptHead(r, shape = {}) {
  const { wide = 0.8, jaw = 0.06, chin = 0.08, nose = 0.24, cheek = 0.06, hollow = 0 } = shape;
  const geo = new THREE.SphereGeometry(1, 96, 72);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let { x, y, z } = v; const fr = Math.max(0, z);
    const d = (ax, ay) => (x - ax) ** 2 + (y - ay) ** 2;
    let push = 0;
    push += 0.05 * gauss(x * x + (y - 0.3) ** 2 * 4, 0.35) * fr;
    for (const s of [-1, 1]) {
      push -= 0.1 * gauss(d(0.32 * s, 0.1), 0.11) * fr;
      push += cheek * gauss(d(0.5 * s, -0.12), 0.14) * fr;
      push -= hollow * gauss(d(0.52 * s, -0.42), 0.15) * fr;
    }
    const ramp = Math.min(1, Math.max(0, (0.22 - y) / 0.42));
    push += nose * gauss(x * x, 0.07) * gauss((y + 0.1) ** 2, 0.2) * ramp * fr;
    push += 0.06 * gauss(d(0, -0.28), 0.07) * fr;
    push += 0.035 * gauss(x * x * 0.5 + (y + 0.47) ** 2 * 3, 0.12) * fr;
    push += chin * gauss(x * x * 0.6 + (y + 0.82) ** 2 * 2, 0.14) * fr;
    if (y < -0.2) { const k = Math.min(1, (-0.2 - y) / 0.6); x *= 1 + jaw * k; z *= 1 - 0.05 * k * (z < 0 ? 1 : 0); }
    if (y < -0.7) { z += 0.06 * (-0.7 - y) * fr; }
    if (y > 0.55) { x *= 0.96; }
    v.set(x, y, z).normalize().multiplyScalar(1 + push);
    p.setXYZ(i, v.x * wide * r, v.y * r, v.z * 0.92 * r);
  }
  geo.computeVertexNormals(); return geo;
}

// 머리카락 덮개: keep(x, y, z) 인 부분만 남긴다 (좌표는 머리 반지름 = 1 기준).
// 경계에 걸친 삼각형은 경계선을 따라 잘라서 머리선이 계단지지 않게 함. 법선은 자르기 전 것을 이어받음
export function trimGeo(geo, r, keep) {
  geo.computeVertexNormals();
  const idx = geo.index.array;
  const names = ['position', 'normal', 'uv'], out = { position: [], normal: [], uv: [] };
  const vert = j => names.map(n => { const a = geo.attributes[n]; return Array.from(a.array.slice(j * a.itemSize, (j + 1) * a.itemSize)); });
  const inside = v => keep(v[0][0] / r, v[0][1] / r, v[0][2] / r);
  const lerp = (a, b, t) => a.map((arr, i) => arr.map((x, k) => x + (b[i][k] - x) * t));
  const edge = (a, b) => {       // a(남김) → b(버림) 사이의 경계점
    let lo = 0, hi = 1;
    for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (inside(lerp(a, b, m))) lo = m; else hi = m; }
    return lerp(a, b, lo);
  };
  for (let i = 0; i < idx.length; i += 3) {
    const tri = [0, 1, 2].map(k => vert(idx[i + k])), ok = tri.map(inside), poly = [];
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3;
      if (ok[k]) poly.push(tri[k]);
      if (ok[k] !== ok[n]) poly.push(ok[k] ? edge(tri[k], tri[n]) : edge(tri[n], tri[k]));
    }
    for (let k = 2; k < poly.length; k++) for (const v of [poly[0], poly[k - 1], poly[k]]) names.forEach((n, m) => out[n].push(...v[m]));
  }
  const cut = new THREE.BufferGeometry();
  for (const n of names) cut.setAttribute(n, new THREE.Float32BufferAttribute(out[n], geo.attributes[n].itemSize));
  geo.dispose();
  return cut;
}

/* 얼굴 텍스처. 가로 1024 중 C=256 이 얼굴 정면.
   spec.paint(f, tools) 는 한 번만 그리는 바탕(주름·수염 자국·홍조), 눈썹·입은 표정에 따라 다시 그린다. */
const C = 256;
const clamp01 = v => Math.max(0, Math.min(1, v));

function paintFace(spec) {
  const fc = document.createElement('canvas'); fc.width = 1024; fc.height = 512;
  const f = fc.getContext('2d');
  f.fillStyle = spec.skin; f.fillRect(0, 0, 1024, 512);
  const rnd = seeded(spec.seed);
  const grain = spec.grain ?? 0.05;
  for (let i = 0; i < 9000; i++) { f.fillStyle = `rgba(${rnd() < .5 ? 90 : 210},${rnd() < .5 ? 60 : 150},${rnd() < .5 ? 45 : 120},${grain})`; f.fillRect(rnd() * 1024, rnd() * 512, 2, 2); }
  const blob = (x, y, r, c) => { const gr = f.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = gr; f.beginPath(); f.arc(x, y, r, 0, 7); f.fill(); };
  f.lineCap = 'round';
  spec.paint(f, { C, blob, rnd });

  const baseImg = document.createElement('canvas'); baseImg.width = 1024; baseImg.height = 512;
  baseImg.getContext('2d').drawImage(fc, 0, 0);
  const t = new THREE.CanvasTexture(fc); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;

  const brow = { color: '#211813', thick: 9, inner: 5, y: 0, arch: 0, ...spec.brow };
  const lip = { upper: '#7d4b40', lower: '#8f5a4c', line: '#4a2820', w: 38, full: 0, ...spec.lip };

  function draw(e) {
    f.drawImage(baseImg, 0, 0);
    f.strokeStyle = brow.color; f.lineCap = 'round';
    // 기분에 따른 얼굴빛: 거무스름하게 달아오름(flush), 눈가·이마 그늘(shadow)
    const tint = (x, y, r, rgb, a) => {
      const g = f.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
      f.fillStyle = g; f.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const fl = clamp01(e.flush), sh = clamp01(e.shadow);
    if (fl > 0.02) tint(C, 230, 160, '120,15,10', 0.5 * fl);
    if (sh > 0.02) {
      tint(C, 130, 170, '25,18,35', 0.55 * sh);
      for (const sx of [-1, 1]) { tint(C + sx * 56, 238, 52, '35,10,20', 0.8 * sh); tint(C + sx * 56, 262, 30, '60,15,25', 0.55 * sh); tint(C + sx * 80, 325, 55, '40,20,25', 0.35 * sh); }
    }
    const bl = clamp01(e.blood);                      // 충혈: 눈가가 붉게 짓무름
    if (bl > 0.02) for (const sx of [-1, 1]) { tint(C + sx * 56, 252, 46, '150,20,22', 0.75 * bl); tint(C + sx * 58, 270, 26, '120,10,15', 0.6 * bl); }
    // 눈썹: 안쪽 끝(browIn +면 내려가며 가운데로), 전체 높이(browUp). 찌푸릴수록 바깥 끝이 치켜 올라가 V자
    f.strokeStyle = brow.color; f.lineCap = 'round';
    const up = -e.browUp * 12 + brow.y, din = e.browIn * 15, thick = 1 + 0.35 * Math.min(1, Math.abs(e.browIn));
    for (const sx of [-1, 1]) {
      f.save(); if (sx > 0) f.translate(e.off * 5, -e.off * 11);          // 한쪽 눈썹만 떠 있음
      const ix = C + sx * (22 - e.browIn * 4), iy = 214 + up + din;
      f.lineWidth = brow.thick * thick; f.beginPath(); f.moveTo(ix, iy); f.quadraticCurveTo(C + sx * 55, 202 - brow.arch + up + din * 0.1, C + sx * 92, 210 + up - din * 0.6); f.stroke();
      if (brow.inner) { f.lineWidth = brow.inner; f.beginPath(); f.moveTo(C + sx * (26 - e.browIn * 4), 210 + up + din); f.lineTo(C + sx * 60, 201 - brow.arch * 0.5 + up + din * 0.1); f.stroke(); }
      f.restore();
    }
    if (e.browIn > 0.2) {   // 찌푸리면 미간 주름이 깊어짐
      f.strokeStyle = `rgba(80,35,25,${Math.min(0.85, (e.browIn - 0.2) * 0.9)})`; f.lineWidth = 3.4;
      f.beginPath(); f.moveTo(C - 7, 190); f.lineTo(C - 4, 218); f.moveTo(C + 7, 190); f.lineTo(C + 4, 218); f.stroke();
    }
    // 입: 입꼬리(smile), 벌림(open), 삐죽(pout: 오므려 내밀며 한쪽으로), 악묾(grit)
    const pt = e.pout, M0 = C + pt * 13, sm = e.smile, o = Math.max(0, e.open), gn = Math.max(0, e.grin);
    const w = (lip.w + sm * (sm > 0 ? 13 : -3) + o * 4) * (1 - pt * 0.4), cyc = 337 - sm * 17 - pt * 4, mid = 340 + sm * 6 - pt * 11;
    const full = lip.full + pt * 11;
    f.lineJoin = 'round';
    f.save();   // 입이 덧붙인 것처럼 옆으로 밀리고 비뚤어짐 (off)
    f.translate(C + e.off * 15, 340 + e.off * 5); f.rotate(e.off * 0.17); f.scale(1 + e.off * 0.12, 1); f.translate(-C, -340);
    if (gn > 0.08) {                           // 귀까지 찢어지는 웃음: 가늘고 긴 입에 이가 빽빽
      const hw = lip.w + gn * 40, cy = 337 - gn * 30, top = 338 - gn * 4, bot = 346 + gn * 58;
      const shape = () => { f.beginPath(); f.moveTo(C - hw, cy); f.quadraticCurveTo(C, top, C + hw, cy); f.quadraticCurveTo(C, bot, C - hw, cy); f.closePath(); };
      shape(); f.fillStyle = '#1c0806'; f.fill();
      f.save(); shape(); f.clip();
      const upY = (cy + top) / 2, loY = (cy + bot) / 2;
      f.fillStyle = '#e6dfcc'; f.fillRect(C - hw, 290, hw * 2, upY + 10 - 290); if (gn > 0.7) f.fillRect(C - hw, loY - 8, hw * 2, 60);
      f.strokeStyle = 'rgba(60,25,20,0.8)'; f.lineWidth = 2; f.beginPath();
      for (let x = -66; x <= 66; x += 11) { f.moveTo(C + x, 295); f.lineTo(C + x, upY + 10); if (gn > 0.7) { f.moveTo(C + x + 5, loY - 8); f.lineTo(C + x + 5, loY + 40); } }
      f.stroke(); f.restore();
      shape(); f.strokeStyle = lip.line; f.lineWidth = 4.5; f.stroke();
      f.lineWidth = 3; for (const sx of [-1, 1]) { f.beginPath(); f.moveTo(C + sx * (hw - 2), cy + 8); f.quadraticCurveTo(C + sx * (hw + 9), cy, C + sx * (hw + 4), cy - 11); f.stroke(); }  // 패인 입꼬리
    } else if (e.grit > 0.5) {                        // 아래로 처진 입 모양 안에 악문 이
      const shape = () => { f.beginPath(); f.moveTo(C - 48, 357); f.quadraticCurveTo(C - 36, 320, C, 322); f.quadraticCurveTo(C + 36, 320, C + 48, 357); f.quadraticCurveTo(C, 340, C - 48, 357); f.closePath(); };
      shape(); f.fillStyle = '#efe9dc'; f.fill();
      f.save(); shape(); f.clip(); f.strokeStyle = 'rgba(70,35,30,0.75)'; f.lineWidth = 2.4;
      f.beginPath(); f.moveTo(C - 48, 352); f.quadraticCurveTo(C, 327, C + 48, 352);
      for (let x = -36; x <= 36; x += 12) { f.moveTo(C + x, 318); f.lineTo(C + x, 358); }
      f.stroke(); f.restore();
      shape(); f.strokeStyle = lip.line; f.lineWidth = 6; f.stroke();
    } else if (o > 0.08) {                     // 벌린 입: 어두운 입속 + 윗니 + 혀
      const top = mid - 4 - Math.max(0, -sm) * 18, bot = mid + o * 58;
      const shape = () => { f.beginPath(); f.moveTo(M0 - w, cyc); f.quadraticCurveTo(M0, top, M0 + w, cyc); f.quadraticCurveTo(M0, bot + Math.max(0, sm) * 14, M0 - w, cyc); f.closePath(); };
      shape(); f.fillStyle = '#2a0f0c'; f.fill();
      f.save(); shape(); f.clip();
      if (sm > 0) { f.fillStyle = '#f1ece0'; f.fillRect(M0 - w, 300, w * 2, (cyc + top) / 2 + 9 + o * 4 - 300); }
      tint(M0, (cyc + bot) / 2 + 6, 24, '205,85,85', 0.95);
      f.restore();
      shape(); f.strokeStyle = lip.lower; f.lineWidth = 6 + full * 0.4; f.stroke();
      shape(); f.strokeStyle = lip.line; f.lineWidth = 1.8; f.stroke();
    } else {
      f.fillStyle = lip.upper; f.beginPath(); f.moveTo(M0 - w, cyc); f.quadraticCurveTo(M0 - 14, 330 - sm * 2 - full, M0, 334 - full * 0.4); f.quadraticCurveTo(M0 + 14, 330 - sm * 2 - full, M0 + w, cyc); f.quadraticCurveTo(M0, mid + 6, M0 - w, cyc); f.fill();
      f.fillStyle = lip.lower; f.beginPath(); f.moveTo(M0 - w + 4, cyc + 1); f.quadraticCurveTo(M0, 356 - sm * 4 + full, M0 + w - 4, cyc + 1); f.quadraticCurveTo(M0, mid + 4, M0 - w + 4, cyc + 1); f.fill();
      f.strokeStyle = lip.line; f.lineWidth = 3; f.beginPath(); f.moveTo(M0 - w, cyc + pt * 7); f.quadraticCurveTo(M0, mid, M0 + w, cyc - pt * 5); f.stroke();
    }
    f.restore();
    if (Math.abs(sm) > 0.3) {    // 크게 웃거나 찡그리면 팔자주름이 진해짐
      f.strokeStyle = `rgba(95,55,42,${Math.min(0.65, Math.abs(sm) * 0.55) * (spec.fold ?? 1)})`; f.lineWidth = 3;
      for (const sx of [-1, 1]) { f.beginPath(); f.moveTo(C + sx * 32, 296); f.quadraticCurveTo(C + sx * 62, 322, C + sx * 56, 352); f.stroke(); }
    }
    const sm2 = clamp01(e.smear);                     // 얼굴 그림이 영상 깨지듯 가로 띠로 어긋남
    if (sm2 > 0.05) for (let i = 0; i < 3 + sm2 * 5; i++) {
      const y = 170 + Math.random() * 220, h = 6 + Math.random() * 26, dx = (Math.random() * 2 - 1) * 70 * sm2;
      f.drawImage(fc, 0, y, 1024, h, dx, y, 1024, h);
    }
    t.needsUpdate = true;
  }
  return { tex: t, draw };
}

/* 머리카락 텍스처: base → base2 바탕 + 결. extra(h) 로 흰머리 같은 것을 덧그림 */
export function hairTex({ base, base2, strand, alpha = 0.15, dx = 2, dy = 6, extra }) {
  const hc = document.createElement('canvas'); hc.width = 512; hc.height = 256; const h = hc.getContext('2d');
  const gr = h.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, base); gr.addColorStop(1, base2); h.fillStyle = gr; h.fillRect(0, 0, 512, 256);
  const rnd = seeded(3);
  for (let i = 0; i < 4000; i++) {
    const x = rnd() * 512, y = rnd() * 256;
    h.strokeStyle = `rgba(${strand[0] + rnd() * 60 | 0},${strand[1] + rnd() * 50 | 0},${strand[2] + rnd() * 40 | 0},${alpha})`;
    h.beginPath(); h.moveTo(x, y); h.lineTo(x + dx, y + dy); h.stroke();
  }
  extra?.(h);
  const t = new THREE.CanvasTexture(hc); t.encoding = THREE.sRGBEncoding;
  return t;
}

const UPPER = 0.29, LOWER = 0.29;

// spec = { key, style, scale, shoulder, ball(어깨 둥근 부분 크기), skin, skinHex, seed, shape, paint, brow, lip, eye, glasses, hair(head),
//          sleeve, legs, shoes, body(P), arms: {'-1': {x, elbow, y, z}, '1': ...}, hold(parts), base(평소 표정), thumbArm }
export function buildCharacter(scene, spec) {
  const face = paintFace(spec);
  const skin = new THREE.MeshStandardMaterial({ map: face.tex, roughness: 0.62 });
  // 목·귀·손·눈꺼풀: 얼굴 텍스처(sRGB)와 같은 색으로 보이게 변환 (안 하면 허옇게 뜸)
  const skinPlain = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.skinHex).convertSRGBToLinear(), roughness: 0.62 });

  const P = new THREE.Group(); P.scale.setScalar(spec.scale || 1); scene.add(P);
  P.userData.noMerge = true;   // 표정·눈 조각을 실행 중에 움직이므로 합치지 않음 (optimize.js)
  const sleeve = M(spec.sleeve, 0.75);

  /* 다리는 엉덩이(y=0.86)를 축으로 흔들리게 그룹으로 감쌈 (걸어오기) */
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0.1 * s, 0.86, 0); P.add(leg);
    add(cyl(0.065, 0.055, 0.86), M(spec.legs, 0.8), 0, -0.43, 0, leg);
    add(box(0.12, 0.05, 0.26), M(spec.shoes ?? 0x111111, 0.4), 0, -0.835, 0.04, leg);
    legs.push(leg);
  }

  /* 팔: 어깨 그룹 → 위팔 → 팔꿈치 그룹 → 아래팔·손. 각도 x - = 앞으로 올림 */
  const arms = {};
  const sw = spec.shoulder || 1;
  for (const s of [-1, 1]) {
    const a = spec.arms?.[s] || {};
    const rest = { x: a.x ?? 0, elbow: a.elbow ?? 0, y: a.y ?? 0, z: a.z ?? 0.08 * s };
    add(sph(spec.ball ?? 0.09), sleeve, 0.215 * sw * s, spec.ball ? 1.44 : 1.45, 0, P);
    const sh = new THREE.Group(); sh.position.set(0.222 * sw * s, 1.44, 0); sh.rotation.set(rest.x, rest.y, rest.z); P.add(sh);
    add(cyl(0.052 * sw, 0.048 * sw, UPPER), sleeve, 0, -UPPER / 2, 0, sh);
    const el = new THREE.Group(); el.position.y = -UPPER; el.rotation.x = rest.elbow; sh.add(el);
    add(sph(0.048 * sw, 16, 12), sleeve, 0, 0, 0, el);
    add(cyl(0.048 * sw, 0.043 * sw, LOWER), sleeve, 0, -LOWER / 2, 0, el);
    const hand = add(sph(0.044 * (spec.hand || 1)), skinPlain, 0, -LOWER - 0.025, 0.005, el); hand.scale.set(0.8, 1.25, 0.9);
    arms[s] = { sh, el, hand, rest };
  }

  add(cyl(0.058 * (spec.neck || 1), 0.065 * (spec.neck || 1), 0.12), skinPlain, 0, 1.55, 0.005, P);
  spec.body(P);

  const head = new THREE.Group(); head.position.set(0, 1.7, 0.02); P.add(head);
  add(sculptHead(R, spec.shape), skin, 0, 0, 0, head);

  /* eyes */
  const eyeO = { size: 1, iris: 0x3a2418, lid: 0.42, white: 0xe9e2d8, ...spec.eye };
  const eyes = [], lids = [];
  const white = new THREE.MeshStandardMaterial({ color: eyeO.white, roughness: 0.25 });   // 거절 때 검게 물들어서 따로 만듦
  const whiteBase = white.color.clone(), whiteVoid = new THREE.Color(0x060404), whiteBlood = new THREE.Color(0xd9867a);
  for (const s of [-1, 1]) {
    const k = eyeO.size;
    const e = new THREE.Group(); e.position.set(0.028 * s, 0.011, EYE_Z); e.scale.setScalar(k); head.add(e);
    add(sph(0.0118), white, 0, 0, 0, e);
    const iris = add(new THREE.CircleGeometry(0.0052, 32), M(eyeO.iris, 0.35), 0, 0, 0.0119, e);
    add(new THREE.CircleGeometry(0.0024, 24), M(0x080606, 0.2), 0, 0, 0.012, e);
    iris.castShadow = false; eyes.push(e);
    const lid = add(new THREE.SphereGeometry(0.0128 * k, 32, 16, 0, Math.PI * 2, 0, 1.25), skinPlain, 0.028 * s, 0.011, EYE_Z, head); lid.rotation.x = eyeO.lid;
    if (eyeO.lash) {   // 속눈썹: 윗눈꺼풀 가장자리를 따라 눈과 함께 움직임
      const l = add(new THREE.TorusGeometry(0.0128 * k * Math.sin(1.25), 0.00075, 6, 24, Math.PI), M(0x140d0a, 0.7), 0, 0.0128 * k * Math.cos(1.25), 0, lid);
      l.rotation.x = Math.PI / 2; l.castShadow = false;
    }
    const low = add(new THREE.SphereGeometry(0.0126 * k, 32, 16, 0, Math.PI * 2, 2.35, 0.8), skinPlain, 0.028 * s, 0.011, EYE_Z, head); low.rotation.x = -0.1;
    lids.push({ lid, low });
    const ear = add(sph(0.022), skinPlain, (spec.earX ?? 0.093) * s, 0.002, -0.004, head); ear.scale.set(0.35, 1.05, 0.7); ear.rotation.y = 0.35 * s;
  }

  /* glasses: y 를 낮추면 안경 너머로 보는 모양 */
  if (spec.glasses) {
    const g = { color: 0x2a2c30, y: 0.01, z: 0.1, r: 0.019, sx: 1.25, sy: 0.85, ...spec.glasses };
    const metal = M(g.color, 0.3, 0.7);
    for (const s of [-1, 1]) {
      const rimG = add(new THREE.TorusGeometry(g.r, 0.0016, 8, 40), metal, 0.029 * s, g.y, g.z, head); rimG.scale.set(g.sx, g.sy, 1);
      const lens = add(new THREE.CircleGeometry(g.r, 32), new THREE.MeshStandardMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.12, roughness: 0.05 }), 0.029 * s, g.y, g.z - 0.001, head);
      lens.scale.set(g.sx, g.sy, 1); lens.castShadow = false;
      const arm = add(box(0.002, 0.002, g.z), metal, 0.054 * s, g.y + 0.002, g.z / 2, head); arm.rotation.y = -0.25 * s;
    }
    add(box(0.012, 0.0018, 0.002), metal, 0, g.y + 0.006 * g.sy, g.z + 0.004, head);
  }

  spec.hair(head);
  spec.hold?.({ P, arms, skin: skinPlain });

  const skinBase = skinPlain.color.clone(), skinDark = new THREE.Color(0x4a1a18).convertSRGBToLinear();

  const camWorld = new THREE.Vector3();
  let phase = 0, lift = 0;
  const expr = createExpression(spec.style);
  const base = spec.base || {};
  const e = {};                    // 평소 얼굴(base) + 지금 반응
  const mix = () => { for (const k in expr.cur) e[k] = expr.cur[k] + (base[k] || 0); };
  const drawn = {};                // 마지막으로 그린 표정 값 (바뀔 때만 텍스처를 다시 그림)
  mix(); face.draw(e); Object.assign(drawn, e);
  const pose = { hx: 0, hy: 0, hz: 0 };   // 표정에 딸린 고개 움직임 (talk.js가 고개 방향에 더함)
  const thumb = spec.thumbArm && arms[spec.thumbArm.side];

  return {
    key: spec.key,
    group: P, head,
    name: spec.name,
    headY: 1.7 * (spec.scale || 1),      // 발바닥 → 머리 중심 높이 (카메라가 올려다볼 곳)
    // 걷기 동작. amount 0 = 멈춰 섬, 1 = 걷는 중
    walk(dt, speed, amount) {
      phase += dt * speed * 5.2;
      const w = Math.sin(phase) * amount;
      legs[0].rotation.x = w * 0.42; legs[1].rotation.x = -w * 0.42;
      P.position.y = Math.abs(Math.cos(phase)) * 0.022 * amount + lift;
    },
    pose,
    // 머그컵 든 팔을 내리고 컵을 치움 (게임오버 장면에서 얼굴을 가리지 않게). 컵이 없는 사람은 아무 일도 없음
    lowerCup(on) {
      const cup = P.getObjectByName('cup'); if (!cup) return;
      const a = arms[-1], r = a.rest;
      a.sh.rotation.set(on ? 0 : r.x, on ? 0 : r.y, on ? -0.07 : r.z); a.el.rotation.x = on ? 0 : r.elbow;
      cup.visible = !on;
    },
    // 막아서기: 두 팔을 앞으로 벌려 붙잡으려 함 (복도 달리기). k 0~1. update() 가 팔을 다시 놓으므로 그 뒤에 부를 것. 0 이면 평소 팔로
    grab(k, wave = 0, wide = 0.62) {
      const cup = P.getObjectByName('cup');
      for (const s of [-1, 1]) {
        const a = arms[s], r = s < 0 && cup && !cup.visible ? { x: 0, y: 0, z: -0.07, elbow: 0 } : a.rest, to = (v, w) => v + (w - v) * k;   // 컵을 내린 팔은 내린 자리에서
        a.sh.rotation.set(to(r.x, -1.35 + wave * s), to(r.y, 0), to(r.z, wide * s)); a.el.rotation.x = to(r.elbow, -0.35);
      }
    },
    // 반응 표정: 'yes' | 'no' | 'timeout' | null(평소 얼굴로 서서히)
    react(kind, power) { expr.set(kind, power); },
    pickNo(i) { expr.pick(i); },   // 개발 확인용: 다음 거절 조합 고정은 안 되고, 지금 반응을 i번 조합으로 바꿈
    // 눈이 카메라를 따라본다
    update(cam, dt = 1 / 60) {
      cam.getWorldPosition(camWorld);
      for (const g of eyes) g.lookAt(camWorld);
      expr.update(dt);
      mix();
      if (['browIn', 'browUp', 'smile', 'open', 'pout', 'grin', 'grit', 'flush', 'shadow', 'off', 'blood', 'smear'].some(k => Math.abs(e[k] - drawn[k]) > 0.02)) {
        face.draw(e); Object.assign(drawn, e);
      }
      for (const { lid, low } of lids) {
        lid.rotation.x = eyeO.lid + e.squint * 0.22;     // 윗눈꺼풀이 내려옴 (- 면 눈이 커짐)
        low.rotation.x = -0.1 - e.cheek * 0.2;          // 아랫눈꺼풀이 올라옴
      }
      const o = clamp01(e.off);                          // 짝짝이: 한쪽 눈은 크고 높게, 다른 쪽은 시선이 딴 데로
      const sw = clamp01(e.swell), sd = clamp01(e.slide);
      for (let i = 0; i < 2; i++) {
        // swell: 한쪽(0번) 눈만 부풀어 오름 / slide: 다른 쪽(1번) 눈이 얼굴 위로 흘러내림
        const size = (1 + (i ? -0.1 : 0.24) * o) * (i ? 1 : 1 + 0.85 * sw), y = 0.011 + (i ? -0.002 : 0.0045) * o + (i ? -0.05 * sd : 0.004 * sw);
        const x = 0.028 * (i ? 1 : -1) * (1 + (i ? 0.25 * sd : 0.2 * sw));
        const z = EYE_Z + (i ? 0.03 * sd : 0.003 * sw);      // 흘러내린 눈이 볼 속에 파묻히지 않게 앞으로
        for (const m of [eyes[i], lids[i].lid, lids[i].low]) { m.position.set(x, y, z); m.scale.setScalar(size * (m === eyes[i] ? eyeO.size : 1)); }
      }
      eyes[1].rotateY(0.55 * o); eyes[1].rotateX(-0.2 * o);
      const rl = clamp01(e.roll), sl = clamp01(e.slit);
      for (const g of eyes) {                            // 눈동자(홍채·동공)가 점처럼 작아짐
        if (rl) g.rotateX(-1.25 * rl);                   // 눈동자가 위로 뒤집혀 흰자만 남음
        const v = clamp01(e.void), k = 1 - 0.55 * clamp01(e.pin);
        g.children[1].scale.set((k + v * 0.9) * (1 - 0.45 * sl), (k + v * 0.9) * (1 + 0.35 * sl), 1);
        g.children[2].scale.set((k + v * 4.2) * (1 - 0.75 * sl), (k + v * 4.2) * (1 + 1.6 * sl), 1);   // 거절: 동공이 번져 눈을 덮음 / 세로로 찢어진 동공
      }
      white.color.copy(whiteBase).lerp(whiteBlood, clamp01(e.blood) * 0.7).lerp(whiteVoid, clamp01(e.void) * 0.92);
      skinPlain.color.copy(skinBase).lerp(skinDark, clamp01(e.flush) * 0.25 + clamp01(e.shadow) * 0.15);
      head.position.z = 0.02 + e.lunge; head.position.y = 1.7 - e.lunge * 0.3;   // 얼굴 들이밀기
      const st = clamp01(e.stretch); head.scale.set(1 - 0.05 * st, 1 + 0.14 * st, 1);          // 얼굴이 세로로 늘어남
      if (thumb) {                                       // 엄지척: 팔을 들어 올리고 엄지를 세움
        const k = e.thumb, r = thumb.rest, to = spec.thumbArm;
        thumb.sh.rotation.x = r.x + (to.x - r.x) * k;
        thumb.sh.rotation.z = r.z + (to.z - r.z) * k;
        thumb.sh.rotation.y = r.y * (1 - k);
        thumb.el.rotation.x = r.elbow + (to.elbow - r.elbow) * k;
        if (to.finger) {
          to.finger.visible = k > 0.3;
          to.finger.quaternion.copy(thumb.sh.quaternion).multiply(thumb.el.quaternion).invert();   // 팔 각도와 상관없이 위를 향함
        }
      }
      pose.hx = e.hx; pose.hy = e.hy; pose.hz = e.hz; lift = e.lift;
    },
  };
}
