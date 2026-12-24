// 결과 화면 "동료들의 한 줄 평"에 쓸 얼굴 사진. 시작할 때 인물마다 웃는/싫은 표정을 한 번씩 찍어 둔다.
// 인물을 잠깐 사진관 장면으로 옮겨 찍고 원래 자리로 돌려놓는다. 부른 쪽에서 렌더러 크기를 다시 맞출 것(resize).
import * as THREE from 'three';

const SIZE = 256;

// → { 대표: { yes: canvas, no: canvas }, ... }  +  cut = 배경을 뺀 얼굴 그림 주소 { 대표: { yes: 'data:…', no: … } } (미니 업무용)
const KEY = new THREE.Color(0, 1, 0), BG = new THREE.Color(0x8d877c);
// 초록 배경 지우기: 초록이 도드라지는 만큼 투명하게, 가장자리 초록빛도 뺌
function cutout(src) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.drawImage(src, 0, 0, SIZE, SIZE);
  const im = g.getImageData(0, 0, SIZE, SIZE), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 2]), k = d[i + 1] - m; if (k > 12) { d[i + 3] = Math.max(0, 255 - k * 1.6); d[i + 1] = m; } }
  g.putImageData(im, 0, 0); return c.toDataURL();
}
export function makePortraits(renderer, cast) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x8d877c);
  studio.add(new THREE.HemisphereLight(0xfff4e6, 0x4a4038, 0.75));
  const sun = new THREE.DirectionalLight(0xffeedd, 0.6); sun.position.set(0.8, 2.4, 2); studio.add(sun);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.02, 5);
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);

  const out = {}, cut = {};
  const run = (c, sec) => { for (let t = 0; t < sec; t += 1 / 30) c.update(cam, 1 / 30); };
  for (const [key, c] of Object.entries(cast)) {
    const parent = c.group.parent, visible = c.group.visible;
    studio.add(c.group);
    c.group.visible = true;
    c.group.position.set(0, 0, 0); c.group.rotation.set(0, 0, 0);
    cam.position.set(0, c.headY, 0.68);
    cam.lookAt(0, c.headY - 0.012, 0);
    out[key] = {}; cut[key] = {}; c.lowerCup?.(true);
    for (const mood of ['yes', 'no', 'angry']) {      // no 는 여러 표정 중 하나라 웃는 얼굴도 나옴 → 화난 게 분명해야 할 땐 angry
      c.react(mood); run(c, 1.2);
      c.head.rotation.set(c.pose.hx * 0.5, c.pose.hy * 0.5, c.pose.hz * 0.6);
      studio.background = KEY; renderer.render(studio, cam); cut[key][mood] = cutout(renderer.domElement);
      studio.background = BG; renderer.render(studio, cam);
      const shot = document.createElement('canvas'); shot.width = shot.height = SIZE;
      shot.getContext('2d').drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
      out[key][mood] = shot;
      c.react(null); run(c, 4);
    }
    c.head.rotation.set(0, 0, 0); c.lowerCup?.(false);
    parent.add(c.group);
    c.group.visible = visible;
  }
  renderer.setPixelRatio(ratio);
  out.cut = cut;
  return out;
}
