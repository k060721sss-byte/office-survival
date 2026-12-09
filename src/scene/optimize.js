// 장면을 다 만든 뒤 한 번 돌리는 최적화: 같은 재질 조각을 한 덩어리로 합쳐 그리는 횟수(draw call)를 줄인다.
//   - 움직이지 않는 물체(책상·칸막이·벽·소품): 월드 좌표로 구워서 재질별로 하나로 합침
//   - 움직이는 사람(userData.dynamic): 같은 부모(팔·다리·머리 그룹) 안에서만 합침 → 애니메이션 그대로
//   - userData.noMerge 가 붙은 것(김 팀장)은 건드리지 않음
//   - 그림자: 주 조명 그림자가 닿는 내 자리 근처(NEAR)의 정적 물체만 그림자를 만든다
// 주의: 합친 뒤에는 원래 조각 메시가 사라진다. 실행 중에 특정 조각을 움직이거나 재질을 바꿔야 하면
//       그 조각을 그룹으로 감싸고 userData.noMerge = true 를 붙일 것.
import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';   // r128: 클래스의 static 함수

const NEAR = { x0: -2.4, x1: 3.3, z0: -2.8, z1: 2.8 };   // office.js 주 조명(key) 그림자 범위
const sig = g => Object.keys(g.attributes).sort().join(',') + (g.index ? '|i' : '|n');
const ok = m => m.isMesh && !m.isSkinnedMesh && m.visible && m.children.length === 0 && !Array.isArray(m.material);

function mergeGroup(list, parent, world) {
  const geos = list.map(m => m.geometry.clone().applyMatrix4(world ? m.matrixWorld : m.matrix));
  const geo = BufferGeometryUtils.mergeBufferGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!geo) return;
  const merged = new THREE.Mesh(geo, list[0].material);
  merged.castShadow = list[0].castShadow; merged.receiveShadow = list[0].receiveShadow;
  merged.renderOrder = list[0].renderOrder;
  parent.add(merged);
  for (const m of list) { m.parent.remove(m); m.geometry.dispose(); }
}

export function optimizeScene(scene) {
  scene.updateMatrixWorld(true);
  const statics = new Map();      // key → 메시 목록
  const dynParents = [];
  const c = new THREE.Vector3();

  (function walk(o, dyn) {
    if (o.userData.noMerge) return;
    const d = dyn || !!o.userData.dynamic;
    if (!o.visible && !d) return;                 // 숨긴 정적 물체는 그대로 (걷는 사람은 숨어 있어도 합침)
    if (d) dynParents.push(o);
    for (const ch of [...o.children]) {
      if (!d && ok(ch) && ch.matrixWorld.determinant() > 0) {
        if (!ch.geometry.boundingSphere) ch.geometry.computeBoundingSphere();
        c.copy(ch.geometry.boundingSphere.center).applyMatrix4(ch.matrixWorld);
        ch.castShadow = ch.castShadow && c.x > NEAR.x0 && c.x < NEAR.x1 && c.z > NEAR.z0 && c.z < NEAR.z1;
        const key = `${ch.material.uuid}|${ch.castShadow}|${ch.receiveShadow}|${ch.renderOrder}|${sig(ch.geometry)}`;
        if (!statics.has(key)) statics.set(key, []);
        statics.get(key).push(ch);
      }
      walk(ch, d);
    }
  })(scene, false);

  for (const list of statics.values()) if (list.length > 1) mergeGroup(list, scene, true);

  for (const p of dynParents) {
    const groups = new Map();
    for (const ch of p.children) {
      if (!ok(ch) || ch.userData.noMerge) continue;
      ch.updateMatrix();
      if (ch.matrix.determinant() <= 0) continue;
      const key = `${ch.material.uuid}|${ch.castShadow}|${ch.receiveShadow}|${sig(ch.geometry)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(ch);
    }
    for (const list of groups.values()) if (list.length > 1) mergeGroup(list, p, false);
  }
}
