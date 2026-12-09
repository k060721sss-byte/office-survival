// 결과 화면 "동료들의 한 줄 평"에 쓸 얼굴 사진. 시작할 때 인물마다 웃는/싫은 표정을 한 번씩 찍어 둔다.
// 인물을 잠깐 사진관 장면으로 옮겨 찍고 원래 자리로 돌려놓는다. 부른 쪽에서 렌더러 크기를 다시 맞출 것(resize).
import * as THREE from 'three';

const SIZE = 192;

// → { 대표: { yes: canvas, no: canvas }, ... }
export function makePortraits(renderer, cast) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x8d877c);
  studio.add(new THREE.HemisphereLight(0xfff4e6, 0x4a4038, 0.75));
  const sun = new THREE.DirectionalLight(0xffeedd, 0.6); sun.position.set(0.8, 2.4, 2); studio.add(sun);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.02, 5);
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);

  const out = {};
  const run = (c, sec) => { for (let t = 0; t < sec; t += 1 / 30) c.update(cam, 1 / 30); };
  for (const [key, c] of Object.entries(cast)) {
    const parent = c.group.parent, visible = c.group.visible;
    studio.add(c.group);
    c.group.visible = true;
    c.group.position.set(0, 0, 0); c.group.rotation.set(0, 0, 0);
    cam.position.set(0, c.headY, 0.68);
    cam.lookAt(0, c.headY - 0.012, 0);
    out[key] = {};
    for (const mood of ['yes', 'no']) {
      c.react(mood); run(c, 1.2);
      c.head.rotation.set(c.pose.hx * 0.5, c.pose.hy * 0.5, c.pose.hz * 0.6);
      renderer.render(studio, cam);
      const shot = document.createElement('canvas'); shot.width = shot.height = SIZE;
      shot.getContext('2d').drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
      out[key][mood] = shot;
      c.react(null); run(c, 4);
    }
    c.head.rotation.set(0, 0, 0);
    parent.add(c.group);
    c.group.visible = visible;
  }
  renderer.setPixelRatio(ratio);
  return out;
}
