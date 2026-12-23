// 말 걸기 이벤트 (HANDOFF 2-2)
//   approach : 부탁할 사람이 출입문에서 걸어와 내 옆으로 온다 (모니터를 보고 있으면 안 보임)
//   call     : 가까워지면 부름 자막("저기, 잠깐만~") + 화면이 휙 그 사람 쪽으로 돌아감 (줌인·로우앵글·시점 잠금)
//   face     : 서서 나를 내려다봄. 말풍선·버튼은 main.js가 on('face')에서 띄운다
//   react    : 고른 뒤 그 사람이 반응 (표정·몸짓 + 한마디 자막). 시점은 아직 잠김. TALK.react초 뒤 저절로 leave
//   leave    : 시점이 모니터로 돌아오며 풀리고, 그 사람은 출입문으로 돌아간다
//
// 부탁하는 사람(caller)이 갖출 것: group(앞 = 로컬 +z), head, name, headY, walk(dt, speed, amount),
//   react(kind) (표정: 'yes'|'no'|'timeout'|null), pose {hx, hy, hz} (표정에 딸린 고개 움직임)
// spot = 내 옆 서는 자리 {x, z, rotY}, path = 출입문 → spot 직전까지 [x, z] 목록
import * as THREE from 'three';

export const TALK = {
  speed: 1.5,       // 걸어오는 빠르기 (m/s)
  callDist: 1.4,    // 남은 거리가 이만큼이면 부르면서 화면이 돌아감
  react: 2.2,       // 고른 뒤 반응을 보여주는 시간 (초). 그 뒤 돌아서 감
  jump: true,       // true = 공포 영화식 깜짝 등장 (걸어오는 모습 없이 컷으로 얼굴이 바로 뜸), false = 걸어와서 부르고 휙 돎
  jumpHold: 0.6,    // 깜짝 등장 뒤 말풍선이 뜨기까지 말없이 내려다보는 시간 (초)
};

const v3 = (x, z) => new THREE.Vector3(x, 0, z);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createTalk({ look, cam }) {
  const ui = document.getElementById('call');
  const uiName = ui.querySelector('.who'), uiLine = ui.querySelector('.line');

  let state = 'idle', who = null, route = [], seg = 0, t = 0, called = false;
  let focus = 0;        // 마주보는 정도 0~1 (조명·화면 효과가 따라감)
  let reactFor = TALK.react;
  const listeners = { call: [], face: [], leave: [], say: [] };
  const emit = (k, ...a) => listeners[k].forEach(f => f(...a));
  const dir = new THREE.Vector3(), aim = new THREE.Vector3(), camL = new THREE.Vector3();

  function remaining() {
    let d = route[seg + 1] ? who.c.group.position.distanceTo(route[seg + 1]) : 0;
    for (let i = seg + 1; i < route.length - 1; i++) d += route[i].distanceTo(route[i + 1]);
    return d;
  }

  // 경로를 따라 걷는다. 끝에 닿으면 true
  function walkAlong(dt) {
    const g = who.c.group, b = route[seg + 1];
    if (!b) return true;
    dir.subVectors(b, g.position); dir.y = 0;
    const d = dir.length(), step = TALK.speed * dt;
    if (d <= step) { g.position.x = b.x; g.position.z = b.z; seg++; return seg >= route.length - 1; }
    dir.multiplyScalar(1 / d);
    g.position.addScaledVector(dir, step);
    const want = Math.atan2(dir.x, dir.z);                       // 몸 앞(+z)이 가는 방향
    g.rotation.y += angDiff(want, g.rotation.y) * Math.min(1, dt * 9);
    who.c.walk(dt, TALK.speed, 1);
    return false;
  }

  function caption(name, line, side = false, by = who?.c.name) {     // side = 얼굴 옆 말풍선 (반응), 아니면 아래 가운데 (부름)
    ui.classList.toggle('side', side);
    uiName.textContent = name;
    uiLine.textContent = line;
    emit('say', by, line);   // 소리: 자막이 뜰 때 그 대사를 읽음
    ui.classList.remove('gone', 'on'); void ui.offsetWidth;   // 자막 튀어나오는 효과를 다시 재생
    ui.classList.add('on');
  }

  function end() {
    if (state !== 'face' && state !== 'react') return;
    state = 'leave'; seg = 0; t = 0;
    route = route.slice().reverse();
    ui.classList.remove('on'); ui.classList.add('gone');
    look.release();
    emit('leave', who.c);
  }

  function call() {
    called = true;
    emit('call');
    caption(who.c.name, who.line);
    // 서게 될 자리의 머리보다 조금 아래(턱 밑)를 겨눔 → 얼굴이 화면 가운데보다 위, 뒤로 천장 조명 (4단계 말풍선·버튼 자리를 비움)
    const { spot } = who;
    aim.set(spot.x, who.c.headY - 0.1, spot.z);
    look.aimAt(aim);
  }

  // 자리를 비움 (다음 사람이 바로 올 때, 게임이 끝날 때)
  function clear() {
    if (who) { who.c.group.visible = false; who.c.react?.(null); }
    who = null; state = 'idle'; called = false;
    ui.classList.remove('on'); ui.classList.add('gone');
  }

  return {
    get state() { return state; },
    // 다음 말 걸기를 시작해도 되는지: 비었거나, 앞사람이 돌아서 가고 시점이 풀린 뒤
    get ready() { return state === 'idle' || (state === 'leave' && t > 1); },
    reset() { clear(); focus = 0; },
    get busy() { return state !== 'idle'; },
    get focus() { return focus; },
    get caller() { return who && who.c; },
    on(k, f) { listeners[k].push(f); },

    // 말 걸기 시작. caller = 부탁할 사람, spot = 내 옆 설 자리, path = 출입문에서 오는 길, line = 부름 한마디
    start(caller, { spot, path, line }) {
      if (!this.ready) return false;
      clear();
      who = { c: caller, spot, line };
      route = [...path.map(([x, z]) => v3(x, z)), v3(spot.x, spot.z)];
      seg = 0; t = 0; called = false;
      const g = caller.group;
      g.position.copy(route[0]); g.rotation.y = Math.atan2(route[1].x - route[0].x, route[1].z - route[0].z);
      caller.head.rotation.set(0, 0, 0);
      caller.react?.(null);
      g.visible = true;
      state = 'approach';
      if (TALK.jump) {
        // 이미 옆에 서서 나를 내려다보고 있음 → 컷
        g.position.set(spot.x, 0, spot.z); g.rotation.y = spot.rotY;
        g.updateMatrixWorld(true);                                 // 고개 계산(worldToLocal)이 옮긴 자리 기준이 되게
        seg = route.length - 1;
        called = true; focus = 1; who.snapHead = true;
        caption(caller.name, line);
        emit('call');
        look.cutTo(aim.set(spot.x, caller.headY - 0.1, spot.z));
        state = 'settle';
      }
      return true;
    },

    // 고른 뒤 반응: kind = 'yes' | 'no' | 'timeout', line = 그 사람의 한마디 (없으면 자막 없음)
    react(kind, line, seconds = TALK.react, power = 1) {
      if (state !== 'face') return;
      state = 'react'; t = 0; reactFor = seconds;
      who.c.react?.(kind, power);
      look.jolt(kind);
      if (line) caption(who.c.name, line, true);
      else { ui.classList.remove('on'); ui.classList.add('gone'); }
    },

    // 협상이 안 통함: 그대로 선 채 화난 얼굴로 한마디하고 더 다가옴 (상태는 face 그대로 → 다시 물은 뒤 react)
    press(line, power = 0.6) {
      if (state !== 'face' || !who) return;
      who.c.react?.('no', power);
      look.jolt('no');
      if (line) caption(who.c.name, line, true);
    },

    // 반응 중에 한마디를 늦게 띄움 (거절 뒤 모두가 쳐다보는 장면이 끝나고)
    say(line) { if (who && line && state === 'react') caption(who.c.name, line, true); },

    // 말 걸기와 상관없이 자막만 (복도 달리기)
    caption(name, line) { caption(name, line, false, name); },

    // 반응 없이 바로 돌려보냄
    end,

    update(dt) {
      const c = who && who.c;
      const targetFocus = called && state !== 'leave' ? 1 : 0;
      focus += (targetFocus - focus) * Math.min(1, dt * (targetFocus ? 5 : 2.5));
      if (!c) return;

      if (state === 'approach') {
        const arrived = walkAlong(dt);
        if (!called && remaining() < TALK.callDist) call();
        if (arrived) { state = 'settle'; t = 0; }
      } else if (state === 'settle') {
        // 제자리에서 나를 향해 몸을 틀고 고개를 숙여 내려다봄
        t += dt;
        const k = Math.min(1, dt * 7);
        c.group.rotation.y += angDiff(who.spot.rotY, c.group.rotation.y) * k;
        c.walk(dt, TALK.speed * 0.5, TALK.jump ? 0 : Math.max(0, 1 - t * 4));
        if (!called) call();
        if (t > (TALK.jump ? TALK.jumpHold : 0.35)) { state = 'face'; t = 0; emit('face', c); }
      } else if (state === 'face') {
        t += dt;
        c.walk(dt, 0, 0);
      } else if (state === 'react') {
        t += dt;
        c.walk(dt, 0, 0);
        if (t > reactFor) end();
      } else if (state === 'leave') {
        t += dt;
        if (t > 0.25 && walkAlong(dt)) {                       // 잠깐 멈칫했다가 돌아서 감
          clear(); return;
        }
        if (t <= 0.25) c.walk(dt, 0, 0);
      }

      // 고개: 다가올 땐 앞을 보다가, 부른 뒤로는 앉은 나를 내려다봄
      let hx = 0, hy = 0;
      if (called && state !== 'leave') {
        c.group.worldToLocal(cam.getWorldPosition(camL));
        camL.sub(c.head.position);
        hy = Math.max(-0.7, Math.min(0.7, Math.atan2(camL.x, camL.z)));
        hx = Math.max(0, Math.min(0.5, Math.atan2(-camL.y, Math.hypot(camL.x, camL.z)))) + 0.04;
      }
      let hz = called && state !== 'leave' ? 0.05 : 0;                 // 고개를 살짝 갸웃
      if (c.pose) { hx += c.pose.hx; hy += c.pose.hy; hz += c.pose.hz; }   // 반응 몸짓 (끄덕·고개 돌림)
      const h = c.head.rotation, k = who.snapHead || state === 'react' ? 1 : Math.min(1, dt * 5);   // 반응 중엔 끊긴 값 그대로 (투박하게)
      who.snapHead = false;
      h.x += (hx - h.x) * k;
      h.y += (hy - h.y) * k;
      h.z += (hz - h.z) * k;
    },
  };
}
