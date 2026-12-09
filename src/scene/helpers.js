// 장면을 짧게 쓰기 위한 도우미 (시안 코드에서 그대로 가져옴)
import * as THREE from 'three';

// 같은 색·거칠기·금속감이면 재질 하나를 같이 쓴다 (재질 수·전환을 줄임).
// 실행 중에 색을 바꿀 재질은 M() 말고 new THREE.MeshStandardMaterial 로 따로 만들 것.
const matCache = new Map();
export const M = (c, r = 0.8, m = 0) => {
  const k = `${c}|${r}|${m}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
  return matCache.get(k);
};
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r1, r2, h, s = 24) => new THREE.CylinderGeometry(r1, r2, h, s);
export const sph = (r, a = 32, b = 24) => new THREE.SphereGeometry(r, a, b);
export const gauss = (d2, s) => Math.exp(-d2 / (2 * s * s));

// 메시를 만들어 parent에 붙이고 그림자를 켠다
export function add(geo, mat, x, y, z, parent) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true;
  parent.add(o);
  return o;
}

// 같은 씨앗이면 늘 같은 값이 나오는 난수 (텍스처 얼룩이 매번 똑같이 그려지게)
export function seeded(seed) {
  let s = seed;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}

// 캔버스에 그린 그림을 텍스처로 (sRGB)
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return t;
}
