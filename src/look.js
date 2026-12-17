// 1인칭 자유 시점: 고개(목)를 중심으로 카메라를 돌린다.
// PC  : 마우스 위치 → 고개 방향. 화면 가운데 근처는 모니터를 보고, 가장자리로 갈수록 크게 돌아간다.
// 모바일: 드래그한 만큼 고개가 돌아간다.
// 말 걸기 이벤트(talk.js): aimAt()으로 휙 돌려 올려다보고 입력을 잠그고, release()로 모니터 쪽으로 돌아와 풀린다.
import * as THREE from 'three';

const NECK = new THREE.Vector3(0, 1.10, 0.53);      // 목 (회전 중심)
const EYE_OFFSET = new THREE.Vector3(0, 0.07, -0.08); // 목 → 눈 (고개를 돌리면 눈 위치도 살짝 움직임)
const BASE_PITCH = -0.105;  // 모니터를 내려다보는 기본 각도
const BASE_FOV = 62;

export const LOOK = {
  maxLeft: 1.75,    // 왼쪽 최대 ≈ 100°
  maxRight: 1.9,    // 오른쪽 최대 ≈ 109°
  pitchRange: 0.2,  // 위아래 ≈ ±11°
  deadZone: 0.2,    // 마우스가 가운데 이 범위 안이면 모니터를 계속 봄
  follow: 6,        // 따라가는 빠르기 (클수록 즉각적)
};

// 말 걸렸을 때 카메라 연출 값
export const WHIP = {
  dur: 0.42,        // 휙 도는 시간 (초)
  fov: 20,          // 줌인 (기본 62). 작을수록 얼굴이 크게 나옴
  faceYaw: 0.05,    // 얼굴이 화면 가운데 오도록 왼쪽으로 더 돌리는 각 (rad)
  roll: -0.035,     // 고개가 살짝 기울어짐
  sink: 0.05,       // 의자에 등을 기대며 눈높이가 내려감 → 더 올려다봄
  back: 0.04,       // 몸이 살짝 뒤로 빠짐
  returnDur: 0.9,   // 모니터로 돌아오는 시간
};

// 깜짝 등장(공포 영화식 컷) 연출 값: 돌아보는 과정 없이 컷으로 얼굴이 바로 화면을 채움
export const CUT = {
  punchFov: 13,     // 컷 순간 더 바짝 당긴 줌 (얼굴이 화면을 뚫고 나올 듯) → WHIP.fov로 풀림
  settle: 0.28,     // 줌이 풀리는 시간 (초). 짧을수록 '확' 하는 느낌
  shake: 0.035,     // 컷 순간 화면 흔들림 (rad)
  shakeDecay: 9,    // 흔들림이 잦아드는 빠르기
};

// 큰 데미지(거절하면 눈치가 확 오르는 / 수락하면 일이 크게 느는) 부탁의 반응 연출. 색 번쩍임 없이 카메라·소리·어둠으로만
export const SLAM = {
  no:  { punch: 0.24, shake: 0.06, beats: [[0.5, 0.12, 0.025], [1.05, 0.07, 0.015]] },   // 쾅 → 심장 뛰듯 두 번 더 쿵
  yes: { punch: 0.12, shake: 0.02, press: 0.07, beats: [[0.6, 0.06, 0.01]] },            // 어깨가 눌리듯 고개가 내려가고 눈높이가 가라앉음
  hold: 1.6,        // 눌림이 유지되는 시간 (초). 지나면 천천히 풀림
};

// 세로 화면(폰) 구도: 얼굴을 zoom 만큼 멀리(fov 배율 증가) 잡고 화면 높이의 shift 만큼 위로 올림 (아래는 말풍선·버튼 자리)
export const PORTRAIT = { zoom: 0.02, shift: 0.12, floor: 0.7 };   // floor = 아무리 당겨도 평소 마주본 줌의 이 비율보다 더 가까이는 안 감 (이마가 잘리지 않게)

// 거절 반응 카메라: 줌 배율(작을수록 바짝)·기울기 배율·걸리는 시간
export const DREAD = { fov: 0.72, roll: 4.5, dur: 2.3 };

const easeInOut = x => x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
const backOut = x => { const s = 1.1, u = x - 1; return 1 + (s + 1) * u * u * u + s * u * u; };  // 살짝 지나쳤다 돌아옴

export function createLook(cam, canvas) {
  // 동작 줄이기 설정이면 휙 돌지 않고 바로 넘어감 (개발 중 주소 끝에 #motion 을 붙이면 무시)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && !(import.meta.env.DEV && /motion/.test(location.search + location.hash));
  // 지금 상태 (yaw +: 왼쪽, pitch +: 위)
  const s = { yaw: 0, pitch: 0, fov: BASE_FOV, roll: 0, lean: 0 };   // fov는 아래 fit 뒤 update()가 대기 중 화면비에 맞춰 갱신
  let tYaw = 0, tPitch = 0;    // 마우스가 가려는 방향
  let locked = false;
  let anim = null;             // 강제 회전 중 { from, to, t, dur, ease, done }
  let drag = null;             // 터치 드래그 시작점
  let speed = 0;               // 방금 프레임의 회전 속도 (모션 블러용)
  let shake = 0, cutFrame = false;
  let viewShift = 0, viewAspect = 0;
  let pun = 0, press = 0, pressT = 0, slamT = -1, slamKind = null;   // 큰 데미지 연출: 줌 쾅(pun)·눌림(press)

  const clampYaw = y => Math.max(-LOOK.maxRight, Math.min(LOOK.maxLeft, y));
  const clampPitch = p => Math.max(-LOOK.pitchRange, Math.min(LOOK.pitchRange, p));
  const smooth = x => x * x * (3 - 2 * x);
  // 세로 화면(폰)은 좌우가 좁아 얼굴이 잘리므로 그만큼 덜 당김
  const fit = fov => cam.aspect >= 0.8 ? fov : 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 0.8 / cam.aspect));

  function fromMouse(clientX, clientY) {
    const o = (clientX / innerWidth - 0.5) * 2;   // -1(왼쪽 끝) ~ 1(오른쪽 끝)
    const a = Math.min(1, Math.max(0, (Math.abs(o) - LOOK.deadZone) / (1 - LOOK.deadZone)));
    const sg = Math.sign(o) * smooth(a);
    const max = o > 0 ? LOOK.maxRight : LOOK.maxLeft;
    tYaw = -sg * max - o * 0.04;                  // 가운데서도 아주 살짝 움직여 살아있는 느낌
    tPitch = clampPitch((0.5 - clientY / innerHeight) * 2 * LOOK.pitchRange);
  }

  canvas.addEventListener('pointermove', e => {
    if (locked) return;
    if (e.pointerType === 'mouse') fromMouse(e.clientX, e.clientY);
    else if (drag) {
      // 터치 드래그 감도 (화면 너비/높이만큼 끌 때 도는 양, 라디안)
      tYaw = clampYaw(drag.yaw + (e.clientX - drag.x) / innerWidth * 2.2);
      tPitch = clampPitch(drag.pitch + (e.clientY - drag.y) / innerHeight * 0.6);
    }
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' && !locked) drag = { x: e.clientX, y: e.clientY, yaw: tYaw, pitch: tPitch };
  });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointercancel', () => { drag = null; });

  // yawOnly: 지나쳤다 돌아오는 ease 는 좌우에만 (위아래까지 튀면 천장이 번쩍 보임)
  function tween(to, dur, ease, done, yawOnly = false) {
    if (reduce) dur = 0.001;
    anim = { from: { ...s }, to, t: 0, dur, ease, done, yawOnly };
  }

  const q = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), off = new THREE.Vector3();
  const dir = new THREE.Vector3();

  return {
    get yaw() { return s.yaw; },
    get locked() { return locked; },
    get speed() { return speed; },
    get slamming() { return slamT >= 0 ? Math.max(pun * 4, press * 12, slamT < SLAM.hold ? 0.6 : 0.3) : 0; },   // rad/s
    lock() { locked = true; drag = null; },
    unlock() { locked = false; },
    // 마우스 목표 방향만 바꿈 (잠기지 않음)
    turnTo(y, p = 0) { tYaw = clampYaw(y); tPitch = p; },

    // 말 걸기: 입력을 잠그고 point(월드 좌표)를 향해 휙 돌린다. 줌인·기울기·몸 뒤로 빼기 포함.
    aimAt(point, done) {
      locked = true; drag = null;
      dir.subVectors(point, NECK); dir.y += WHIP.sink;            // 몸이 내려간 뒤의 눈높이 기준
      const yaw = Math.atan2(-dir.x, -dir.z) + WHIP.faceYaw;
      const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) - BASE_PITCH;
      // 가는 방향이 지금보다 반 바퀴 넘게 돌면 짧은 쪽으로
      let y = yaw; while (y - s.yaw > Math.PI) y -= Math.PI * 2; while (y - s.yaw < -Math.PI) y += Math.PI * 2;
      tween({ yaw: y, pitch, fov: fit(WHIP.fov), roll: WHIP.roll, lean: 1 }, WHIP.dur, backOut, done, true);
    },

    // 깜짝 등장: 돌아보는 과정 없이 컷. 바짝 당긴 줌 + 흔들림으로 시작해 aimAt이 끝난 모습으로 가라앉음
    // fov = 컷 뒤에 남는 줌 (여럿을 한 화면에 담을 땐 크게)
    cutTo(point, done, fov = WHIP.fov) {
      locked = true; drag = null; anim = null;
      dir.subVectors(point, NECK); dir.y += WHIP.sink;
      s.yaw = Math.atan2(-dir.x, -dir.z) + WHIP.faceYaw;
      s.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) - BASE_PITCH;
      s.roll = WHIP.roll * 2.2; s.lean = 1;
      s.fov = fit(reduce ? fov : fov * CUT.punchFov / WHIP.fov);
      shake = reduce ? 0 : CUT.shake; cutFrame = true;
      tween({ ...s, fov: fit(fov), roll: WHIP.roll }, CUT.settle, x => 1 - (1 - x) ** 3, done);
    },

    // 거절 뒤 "모두가 날 본다" 장면: 컷으로 point 를 바로 봄 (망원 줌 fov). to 를 주면 dur 초 동안 거기로 천천히 훑음
    glance(point, fov, { to = null, dur = 0, roll = 0 } = {}) {
      locked = true; drag = null; anim = null; pun = 0;
      const aimOf = p => { dir.subVectors(p, NECK); dir.y += WHIP.sink;
        return { yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) - BASE_PITCH }; };
      const a = aimOf(point);
      Object.assign(s, { yaw: a.yaw, pitch: a.pitch, fov: fit(fov), roll });     // 컷이라 각을 감을 필요 없음
      cutFrame = true; shake = reduce ? 0 : CUT.shake * 0.5;
      if (to) {
        const b = aimOf(to);   // atan2 값 그대로 (-π~π): 내 앞쪽을 지나며 훑음 (등 뒤로 돌지 않게)
        tween({ ...s, yaw: b.yaw, pitch: b.pitch, roll: -roll }, dur, easeInOut);
      }
    },

    // 반응하는 동안 화면이 천천히 조여 듦 (수락·거절 똑같이. 색 번쩍임 없음: HANDOFF 2-4)
    jolt(kind) {
      if (reduce || !locked || (kind !== 'yes' && kind !== 'no')) return;
      if (kind === 'no') {   // 거절: 더 바짝, 화면이 비스듬히 기울며 조여 듦 (불안한 더치 앵글)
        shake = CUT.shake * 0.7;
        tween({ ...s, fov: fit(WHIP.fov * DREAD.fov), roll: WHIP.roll * DREAD.roll }, DREAD.dur, x => x * x * (3 - 2 * x));
      } else tween({ ...s, fov: fit(WHIP.fov * 0.92), roll: WHIP.roll * 1.4 }, 2, x => 1 - (1 - x) ** 2);
    },

    // 큰 데미지 반응: jolt 뒤에 덧붙임. 줌이 쾅 당겨지고 흔들리며(거절) / 몸이 눌림(수락), 잠시 뒤 박동처럼 한두 번 더
    slam(kind) {
      const c = SLAM[kind];
      if (reduce || !locked || !c) return;
      pun = c.punch; shake = Math.max(shake, c.shake);
      pressT = c.press || 0; slamT = 0; slamKind = kind;
    },

    // 엔딩용: 입력을 잠근 채 정해진 자세로 천천히 움직임 (yaw·pitch·fov·roll·lean 중 바꿀 것만)
    drift(to, dur) {
      locked = true; drag = null; shake = 0;
      tween({ ...s, ...to }, dur, easeInOut);
    },

    // 바로 모니터 앞으로 (다시 시작)
    reset() {
      Object.assign(s, { yaw: 0, pitch: 0, fov: fit(BASE_FOV), roll: 0, lean: 0 });
      pun = press = pressT = 0; slamT = -1;
      anim = null; locked = false; drag = null; shake = 0; tYaw = 0; tPitch = 0; cutFrame = true;
    },

    // 모니터 쪽으로 천천히 돌아오고 입력을 푼다
    release(done) {
      pressT = 0; slamT = -1;
      tween({ yaw: 0, pitch: 0, fov: fit(BASE_FOV), roll: 0, lean: 0 }, WHIP.returnDur, easeInOut, () => {
        locked = false; tYaw = 0; tPitch = 0; done && done();
      });
    },

    update(dt, now) {
      const prevYaw = s.yaw, prevPitch = s.pitch;
      if (anim) {
        anim.t = Math.min(1, anim.t + dt / anim.dur);
        const e = anim.ease(anim.t), lin = easeInOut(anim.t);
        s.yaw = anim.from.yaw + (anim.to.yaw - anim.from.yaw) * e;
        s.pitch = anim.from.pitch + (anim.to.pitch - anim.from.pitch) * (anim.yawOnly ? lin : e);
        // 줌·기울기·몸 움직임은 지나침 없이 부드럽게
        for (const k of ['fov', 'roll', 'lean']) s[k] = anim.from[k] + (anim.to[k] - anim.from[k]) * lin;
        if (anim.t >= 1) { const d = anim.done; anim = null; d && d(); }
      } else if (!locked) {
        s.fov = fit(BASE_FOV);                                   // 폴드 커버처럼 아주 길쭉한 화면·접고 펼 때도 모니터가 안 잘리게
        const k = reduce ? 1 : 1 - Math.exp(-dt * LOOK.follow);
        s.yaw += (tYaw - s.yaw) * k;
        s.pitch += (tPitch - s.pitch) * k;
      }
      speed = dt > 0 && !cutFrame ? Math.hypot(s.yaw - prevYaw, s.pitch - prevPitch) / dt : 0;   // 컷은 블러 없이
      cutFrame = false;
      if (slamT >= 0) {                                         // 큰 데미지: 박동 + 눌림 유지
        const c = SLAM[slamKind], prev = slamT; slamT += dt;
        for (const [at, p, sh] of c.beats) if (prev < at && slamT >= at) { pun = Math.max(pun, p); shake = Math.max(shake, sh); }
        if (slamT > SLAM.hold + 1.2) { slamT = -1; pressT = 0; }
        else if (slamT > SLAM.hold) pressT *= Math.exp(-dt * 2);
      }
      pun *= Math.exp(-dt * 7);
      press += (pressT - press) * Math.min(1, dt * (pressT > press ? 6 : 2.5));
      shake *= Math.exp(-dt * CUT.shakeDecay);
      const jx = shake * Math.sin(now * 0.091), jy = shake * Math.sin(now * 0.067 + 1.3);

      const bob = Math.sin(now / 900) * 0.002;                  // 숨쉬기
      const sway = locked && !anim ? Math.sin(now / 1300) * 0.004 : 0;   // 마주본 채 미세하게 흔들림 (긴장)
      eul.set(BASE_PITCH + s.pitch - press * 0.5 + sway * 0.5 + jx, s.yaw + sway + jy, s.roll);
      q.setFromEuler(eul);
      off.copy(EYE_OFFSET).applyQuaternion(q);
      cam.position.copy(NECK).add(off);
      cam.position.y += bob - WHIP.sink * s.lean - press * 0.35;
      cam.position.z += WHIP.back * s.lean;
      cam.quaternion.copy(q);
      // 세로 화면(폰): 말 걸린 동안 얼굴을 조금 멀리 잡고 화면 위쪽으로 올려, 아래의 말풍선·버튼과 안 겹치게
      const port = THREE.MathUtils.clamp((0.8 - cam.aspect) / 0.3, 0, 1) * Math.min(1, Math.max(0, s.lean));
      const closest = fit(WHIP.fov) * PORTRAIT.floor, base = s.fov + Math.max(0, closest - s.fov) * port;
      const fov = base * (1 - pun) * (1 + PORTRAIT.zoom * port), shift = PORTRAIT.shift * port;
      if (Math.abs(cam.fov - fov) > 0.01 || Math.abs(shift - viewShift) > 0.001 || cam.aspect !== viewAspect) {
        cam.fov = fov; viewShift = shift; viewAspect = cam.aspect;
        if (shift > 0.001) cam.setViewOffset(1000 * cam.aspect, 1000, 0, shift * 1000, 1000 * cam.aspect, 1000); else cam.clearViewOffset();
        cam.updateProjectionMatrix();
      }
    },
  };
}
