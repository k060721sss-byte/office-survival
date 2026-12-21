// 내 자리: 책상, 타자 치는 모니터, 내 팔, 주 조명 (시안 그대로). 방·다른 자리는 floor.js
import * as THREE from 'three';
import { tr } from '../lang.js';
import { M, box, cyl, sph, add } from './helpers.js';
import { buildPapers } from './papers.js';

const DOC_TEXT = tr('- 프로모션 시안은 다음 주까지 정리해서 공유드리겠습니다');

export function buildOffice(scene) {
  const A = (geo, mat, x, y, z) => add(geo, mat, x, y, z, scene);

  /* 내 칸막이에 붙은 메모 (방·칸막이·창문은 floor.js) */
  A(box(0.2, 0.22, 0.005), M(0xd9cc8e, 0.9), -0.9, 1.05, -0.715);
  A(box(0.24, 0.3, 0.005), M(0xeae7e0, 0.9), -0.6, 1.0, -0.715);

  /* desk */
  A(box(2.0, 0.04, 0.8), M(0x8a8174, 0.6), 0, 0.74, -0.3);
  for (const [x, z] of [[-0.95, -0.65], [0.95, -0.65], [-0.95, 0.05], [0.95, 0.05]]) A(box(0.04, 0.72, 0.04), M(0x3a3c42, 0.4, 0.6), x, 0.36, z);

  /* monitor: 캔버스에 회의록을 그려 화면 텍스처로 씀 */
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 576;
  const g = sc.getContext('2d');
  const tex = new THREE.CanvasTexture(sc); tex.encoding = THREE.sRGBEncoding;
  let typed = 0, typeClock = 0, lastKey = -1;
  function paintScreen() {
    g.fillStyle = '#f4f6f9'; g.fillRect(0, 0, 1024, 576);
    g.fillStyle = '#e3e7ee'; g.fillRect(0, 0, 1024, 44);
    g.fillStyle = '#4a4e58'; g.font = '22px "Noto Sans KR", sans-serif'; g.fillText(tr('회의록_최종_진짜최종.docx — 편집 중'), 24, 30);
    g.fillStyle = '#1f2430'; g.font = 'bold 36px "Noto Sans KR", sans-serif'; g.fillText(tr('12월 2주차 주간 회의록'), 60, 120);
    g.font = '24px "Noto Sans KR", sans-serif'; g.fillStyle = '#2e323c';
    ['1. 4분기 마케팅 성과 공유', '2. 연말 프로모션 일정 확정', '3. 협력사 미팅 일정 조율', '결정 사항'].map(tr).forEach((t, i) => g.fillText(t, 60, 190 + i * 46));
    const s = DOC_TEXT.slice(0, typed); g.fillText(s, 60, 374);
    const w = g.measureText(s).width;
    if (Math.floor(performance.now() / 500) % 2 === 0) g.fillRect(62 + w, 350, 3, 30);
    tex.needsUpdate = true;
  }
  const mon = new THREE.Group(); mon.position.set(0, 1.08, -0.5); scene.add(mon);
  add(box(0.66, 0.4, 0.03), M(0x111317, 0.4, 0.2), 0, 0, 0, mon);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.355), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.z = 0.016; mon.add(screen);
  add(box(0.05, 0.2, 0.04), M(0x5a5e66, 0.3, 0.7), 0, -0.27, -0.03, mon);
  add(box(0.24, 0.012, 0.16), M(0x4a4e56, 0.3, 0.7), 0, -0.355, -0.02, mon);
  const glow = new THREE.PointLight(0xcfe0ff, 0.5, 1.6); glow.position.set(0, 1.05, -0.3); scene.add(glow);
  A(box(0.09, 0.09, 0.004), M(0xd9cc8e, 0.9), 0.36, 1.22, -0.48).rotation.z = 0.1;

  /* keyboard, mouse, mug, paper */
  A(box(0.44, 0.02, 0.14), M(0x1c1e23, 0.5), 0, 0.77, -0.12);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) A(box(0.026, 0.008, 0.026), M(0x33373f, 0.6), -0.19 + k * 0.032, 0.784, -0.165 + r * 0.032);
  A(sph(0.025), M(0x2b2e35, 0.4), 0.33, 0.775, -0.1).scale.set(1, 0.5, 1.5);
  A(cyl(0.04, 0.036, 0.1), M(0xd8d4cc, 0.4), 0.62, 0.81, -0.3);
  A(cyl(0.036, 0.036, 0.005), M(0x3b2619, 0.3), 0.62, 0.858, -0.3);
  A(box(0.24, 0.01, 0.31), M(0xe5e2db, 0.9), -0.62, 0.765, -0.25).rotation.y = 0.15;

  /* 내 팔과 손 (키보드 위) */
  const sleeve = M(0x30343b, 0.95), myskin = M(0xc89c80, 0.55);
  const hands = [];   // 긴장하면 타자 치는 손이 빨라지고 떨림
  for (const s of [-1, 1]) {
    const arm = A(cyl(0.045, 0.05, 0.45), sleeve, 0.16 * s, 0.79, 0.15);
    arm.rotation.x = Math.PI / 2 - 0.15; arm.rotation.z = -0.25 * s;
    const hand = A(sph(0.045), myskin, 0.1 * s, 0.8, -0.09);
    hand.scale.set(1.1, 0.55, 1.3);
    hands.push({ hand, arm, s, hy: hand.position.y, hz: hand.position.z, ax: arm.rotation.x, az: arm.rotation.z });
  }
  let stress = 0, stressNow = 0, hit = 0, handClock = 0;

  /* lights */
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3a3530, 0.5));
  const key = new THREE.DirectionalLight(0xfff1dc, 1.1);
  key.position.set(0.6, 2.9, 0.3); key.target.position.set(0.5, 1.2, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);   // 2048은 무거움. 범위가 5m라 1024로도 충분
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
  scene.add(key); scene.add(key.target);
  const rim = new THREE.PointLight(0xfff6e6, 1.0, 4); rim.position.set(1.6, 2.6, 0.2); scene.add(rim);
  const fill = new THREE.PointLight(0xbfd2ff, 0.35, 2.5); fill.position.set(0.2, 1.1, 0.4); scene.add(fill);

  const papers = buildPapers(scene);

  return {
    lights: { key, rim, fill },
    setLoad: w => papers.set(w),          // 업무량이 아주 높으면 낱장이 흘러내림
    addPaper: n => papers.add(n),         // 수락: 서류 뭉치가 놓임
    addNote: () => papers.note(),         // 거절: 포스트잇이 붙음
    clearDesk: () => papers.clear(),
    setStress: v => { stress = Math.max(0, Math.min(1, v)); },   // 0~1: 높은 쪽 게이지. 클수록 타자가 급해지고 손이 떨림
    get speed() { return stressNow; },   // 업무량(0~100)에 따라 책상 위 서류가 쌓임
    // typing=true 일 때만 회의록이 한 글자씩 써진다
    // 돌려주는 값: 이번에 글자가 하나 써졌으면 true (타자 소리용)
    update(dt, typing) {
      papers.update(dt);
      stressNow += (stress - stressNow) * (1 - Math.exp(-dt * 2));
      const sn = Math.max(0, (stressNow - 0.3) / 0.7);          // 30%부터 급해짐
      let struck = false;
      if (typing) {
        typeClock += dt;
        const gap = 0.09 - 0.062 * sn + (sn > 0.5 ? (Math.random() - 0.5) * 0.03 * sn : 0);   // 0.09초 → 최대 0.03초, 급할수록 박자가 불규칙
        if (typeClock > gap) { typeClock = 0; hit = 1; typed = (typed + 1) % (DOC_TEXT.length + 12); struck = typed > 0 && typed <= DOC_TEXT.length; }
      }
      // 손: 한 글자마다 번갈아 톡톡 내려찍고, 급할수록 떨림
      handClock += dt * (8 + 30 * sn); hit = Math.max(0, hit - dt * (10 + 30 * sn));
      hands.forEach((h, i) => {
        const tap = typing ? Math.max(0, Math.sin(handClock + i * Math.PI)) * (0.006 + 0.01 * sn) : 0;
        const tremble = sn * 0.004 * Math.sin(handClock * 3.1 + i * 2);
        h.hand.position.y = h.hy - tap + Math.abs(tremble);
        h.hand.position.z = h.hz + (typing ? Math.sin(handClock * 0.5 + i) * 0.012 * (0.5 + sn) : 0);
        h.arm.rotation.x = h.ax + tremble * 3;
      });
      // 글자나 커서 깜빡임이 바뀔 때만 다시 그린다 (매 프레임 큰 캔버스를 올리면 무거움)
      const key = typed * 2 + (Math.floor(performance.now() / 500) % 2);
      if (key !== lastKey) { lastKey = key; paintScreen(); }
      return struck;
    },
  };
}
