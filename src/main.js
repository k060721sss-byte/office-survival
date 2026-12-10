import * as THREE from 'three';
import { buildOffice } from './scene/office.js';
import { buildCast } from './scene/cast.js';
import { buildFloor, DOOR } from './scene/floor.js';
import { createLook } from './look.js';
import { createTalk } from './talk.js';
import { optimizeScene } from './scene/optimize.js';
import { createGame } from './game.js';
import { createHud, createAsk } from './ui.js';
import { createEnding, ENDING } from './ending.js';
import { createRank } from './rank.js';
import { EYES } from './scene/people.js';
import { createSound } from './sound.js';
import { makePortraits } from './scene/portraits.js';

/* renderer: 시안과 같은 톤 (r128, sRGB 출력, ACES 톤매핑) */
const canvas = document.getElementById('c');
// high-performance: 그래픽카드가 둘인 노트북에서 내장 그래픽 대신 외장을 쓰게 함
// 고해상도 화면(배율 1.5 이상)은 픽셀이 촘촘해 계단이 잘 안 보이므로 안티에일리어싱(무거움)을 끔
const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 1.5, powerPreference: 'high-performance' });
// 해상도는 상한을 두고, 프레임이 밀리면 아래(adaptRes)에서 자동으로 낮춘다
const RES = { max: Math.min(devicePixelRatio, 1.5), min: 0.75 };
let pixelRatio = RES.max;
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // 그림자는 움직이는 게 있을 때만 다시 그림 (tick에서)
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1c20);
scene.fog = new THREE.Fog(0x1b1c20, 6, 14);
const cam = new THREE.PerspectiveCamera(62, 1, 0.02, 40);

const floor = buildFloor(scene);
const office = buildOffice(scene);
// 대표·팀장·대리·인턴. 평소엔 안 보이고, "말 걸기" 이벤트 때만 한 명씩 옆에 선다.
const cast = buildCast(scene);

// 역광: 서 있는 사람 머리 뒤 천장 쪽 빛. 따로 조명을 두면 무거워서, 거의 같은 자리에 있는 rim 조명을 마주볼 때 세게 함
const base = { fill: office.lights.fill.intensity, key: office.lights.key.intensity, rim: office.lights.rim.intensity };

optimizeScene(scene);   // 다 만든 뒤 같은 재질 조각 합치기 (렉 줄이기)

const look = createLook(cam, canvas);
const talk = createTalk({ look, cam });

// 말 거는 사람이 서는 자리와 오는 길 (출입문 → 내 옆 복도 → 오른쪽 옆)
const VISIT = {
  spot: { x: 0.95, z: 0.35, rotY: -Math.PI / 2 - 0.42 },
  path: [[DOOR.x, DOOR.out], [2.05, 5.6], [1.95, 1.5], [1.4, 0.8]],
};

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* 안내 문구: 한 번 크게 둘러보면 사라짐 */
const hint = document.getElementById('hint');
if (matchMedia('(pointer: coarse)').matches) hint.textContent = '화면을 좌우로 드래그해 둘러보기';
let hintDone = false;
const hideHint = () => { hintDone = true; hint.classList.add('gone'); };

/* 흐름: 시작 화면(title) → 근무(play) → 엔딩 장면·결과 카드(end) → 다시 출근
   근무 중: 쉬는 시간 → 말 걸기(카드 한 장) → 말풍선·버튼 → 고르면 게이지 반영 → 돌려보냄 */
let game = createGame();
let mode = 'title';
let endIn = -1;       // 게이지가 꽉 찬 뒤 마지막 반응을 보여주고 엔딩으로 넘어가기까지
const hud = createHud();
const callUi = document.getElementById('call');
const FLICKER = [[0.12, 0.17], [0.24, 0.3], [1.05, 1.12], [1.6, 1.63]];   // 거절 직후 조명이 뚝 꺼지는 구간 (초)
const REACT_HOLD = 0.8; // 고른 뒤 표정을 더 보여주는 시간 (초). 이 동안은 근무 시계·게이지가 멈춰 난이도엔 영향 없음
let hold = 0;
const FIRST_TALK = 2.5; // 출근 후 첫 부탁까지 (초). 짧게: 시작하자마자 바로 말 걸림
let nextTalk = FIRST_TALK, card = null, hideAskIn = -1, forced = null;
const sound = createSound(document.getElementById('bSound'));
const ask = createAsk(choice => {
  sound.play(choice);                                  // yes = 한숨, no = 도장 쾅, timeout = 삐
  if (choice !== 'yes') sound.play('stare', { delay: 0.3 });
  const moved = game.answer(card, choice);
  const feel = game.feel(card, choice, moved);                               // 눈치가 얼마나 오르내리나에 따라 표정 세기·한마디가 달라짐
  const shown = game.react + REACT_HOLD;
  refused = choice === 'no' ? feel.power : 0; refuseT = 0;
  talk.react(choice, feel.line, shown, feel.power);              // 표정·한마디 → 잠시 뒤 돌아서 감
  sound.mood(choice, feel.power, shown);                         // 표정에 깔리는 소리
  if (feel.heavy) { look.slam(choice); sound.slam(choice); }     // 큰 데미지: 줌 쾅·흔들림/눌림·낮은 쿵·화면 가장자리가 조여 듦
  hold = game.ending ? 0 : REACT_HOLD;                           // 그동안 시계·게이지는 멈춤 (난이도는 그대로)
  if (game.ending) endIn = shown - 0.05;
  hideAskIn = 0.35;       // 고른 버튼을 잠깐 보여준 뒤 말풍선을 치움
}, () => sound.play('tick'));
talk.on('call', () => { sound.play('jolt'); sound.play('call', { delay: 0.08 }); });
talk.on('face', () => {
  callUi.classList.remove('on'); callUi.classList.add('gone');   // 부름 자막 → 말풍선으로 바뀜
  ask.show(card, game.limit);
});
talk.on('leave', () => { nextTalk = game.nextGap(); });
let clockMin = -1;

const portraits = makePortraits(renderer, cast);   // 결과 화면 동료 한 줄 평에 쓸 얼굴 (시작할 때 한 번 찍어 둠)
resize();
const rank = createRank();
const ending = createEnding({ look, cam, canvas, cast, portraits, onCard: r => rank.offer(r) });

function finish(kind) {
  mode = 'end'; endIn = -1; hideAskIn = -1;
  ask.hide(); talk.reset(); hideHint();
  ending.start(game.result(kind));
  sound.stop(); sound.room(false);
  if (ending.kind === 'success') {   // 문 열고 나가는 때에 맞춤 (ENDING.exit)
    sound.play('door', { delay: ENDING.exit.call + 0.4 });
    sound.play('success', { delay: ENDING.exit.fade[0] });
  } else sound.play(ending.kind);
}
function start() {
  ending.reset(); rank.reset(); talk.reset(); ask.hide(); look.reset();
  sound.unlock(); sound.stop(); sound.room(true);
  game = createGame(); card = null; forced = null; hud.reset();
  nextTalk = FIRST_TALK; endIn = hideAskIn = -1; dread = 0; refused = 0; hold = 0; slam = 0;
  mode = 'play';
  document.body.classList.remove('title');
  document.getElementById('title').hidden = true;
  document.activeElement?.blur();
}
document.getElementById('bStart').addEventListener('click', start);
document.getElementById('bAgain').addEventListener('click', start);

/* 휙 돌 때 가로 모션 블러 + 마주볼 때 역광 번짐·비네트 */
const blur = document.getElementById('whipBlur');
const blurOk = !matchMedia('(pointer: coarse)').matches;   // 폰에선 캔버스 필터가 버벅일 수 있어 끔
const fx = document.documentElement.style;
let refused = 0, refuseT = 0;   // 거절 반응 중이면 그 세기(0~1): 조명이 끊기듯 깜빡이고, 가장자리가 조이고, 사무실 사람들이 일제히 쳐다봄
let blurOn = false, lastTalkFx = '', dread = 0, unease = 0, lastUnease = '', slam = 0, lastSlam = '';   // dread: 반응하는 동안 주변이 어두워지는 정도 0~1

/* 렉 줄이기: 그림자는 말 거는 사람이 있을 땐 매 프레임, 아니면 3프레임에 한 번 (멀리 걷는 동료 그림자용)
   해상도는 최근 프레임 시간을 보고 자동 조절 (느리면 낮추고, 한참 여유 있으면 조금 올림) */
/* 그래픽 가속 안내: 브라우저가 그래픽카드 없이(소프트웨어로) 그리고 있거나, 해상도를 최저로 내려도 계속 느릴 때 한 번만 */
const perfTip = document.getElementById('perfTip');
let perfTipShown = false, slowFor = 0;
function showPerfTip() {
  if (perfTipShown) return; perfTipShown = true;
  perfTip.classList.remove('gone');
  setTimeout(() => perfTip.classList.add('gone'), 9000);
}
{
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = `${gl.getParameter(gl.RENDERER)} ${ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''}`;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) setTimeout(showPerfTip, 1500);
}
let shadowTick = 0, slowAvg = 16.7, resCool = 3;   // 처음 3초(셰이더 준비로 끊김)는 보지 않음
function adaptRes(ms) {
  if (ms > 80) return;                     // 탭 전환·일시 멈춤 같은 튐은 무시
  slowAvg += (ms - slowAvg) * 0.05;
  // 해상도를 최저로 내렸는데도 초당 25장 아래인 상태가 5초 쌓이면 그래픽 가속 안내 (절전 모드 30장 제한은 걸리지 않게)
  if (pixelRatio === RES.min && slowAvg > 40 && (slowFor += ms / 1000) > 5) showPerfTip();
  if ((resCool -= ms / 1000) > 0) return;
  let next = pixelRatio;
  if (slowAvg > 22 && pixelRatio > RES.min) next = Math.max(RES.min, pixelRatio - 0.25);
  else if (slowAvg < 14 && pixelRatio < RES.max) next = Math.min(RES.max, pixelRatio + 0.25);
  if (next !== pixelRatio) { pixelRatio = next; renderer.setPixelRatio(next); resize(); resCool = 2; slowAvg = 16.7; }
}

let last = performance.now(), simNow = 0;
function tick(dt) {
  simNow += dt * 1000; const now = simNow;

  if (mode === 'play') {
    if (hold > 0) hold -= dt;
    else if (!game.ending) game.update(dt);
    if (endIn >= 0) { if ((endIn -= dt) < 0) finish(); }
    else if (game.ending === 'success') finish();          // 18:00 = 하던 말은 끊고 퇴근
    else if (talk.ready) {
      nextTalk -= dt;
      if (nextTalk <= 0) {
        const who = forced || game.pickWho(); forced = null;
        card = game.draw(who);
        talk.start(cast[who], { ...VISIT, line: card.call });
        if (!hintDone) hideHint();
      }
    }
  }
  sound.heart(mode === 'play' ? Math.max(game.work, game.eye) / 100 : 0);   // 게이지 60%부터 심장박동, 찰수록 빨라짐
  ask.update(dt);
  if (hideAskIn >= 0 && (hideAskIn -= dt) < 0) ask.hide();
  hud.update(game.hour, game.work, game.eye);
  const min = Math.floor(game.hour * 60);
  if (min !== clockMin) { clockMin = min; floor.clock.set(game.hour); }

  talk.update(dt);
  look.update(dt, now);
  // 모니터를 보고 있을 때만 타자. 글자가 써지면 타자 소리 (근무 중에만)
  if (office.update(dt, Math.abs(look.yaw) < 0.25 && !look.locked) && mode === 'play') sound.play('key', { rate: 0.9 + Math.random() * 0.25, volume: 0.6 + Math.random() * 0.4 });
  floor.hideWalkers = ending.kind === 'success';
  floor.update(dt, now / 1000);
  talk.caller?.update(cam, dt);
  ending.update(dt);

  const marked = ending.kind === 'marked';       // 찍힘 장면은 마주볼 때와 같은 조명
  const f = marked ? 1 : talk.focus;
  const tense = marked || talk.state === 'react';
  dread += ((tense ? 1 : 0) - dread) * Math.min(1, dt * (tense ? 3.5 : 5));
  office.lights.rim.intensity = base.rim + (1.3 + 0.2 * dread) * f;
  office.lights.fill.intensity = base.fill * (1 - 0.6 * f) * (1 - 0.3 * dread);   // 내 쪽(앞)에서 오는 빛을 줄여 얼굴이 살짝 어둡게
  office.lights.key.intensity = base.key * (1 - 0.4 * f) * (1 - 0.2 * dread);    // 머리 위 빛도 줄여 이마가 덜 번쩍이게 (역광)
  // 눈치 분위기: 눈치 40%부터 서서히 시작해 100%에 가까울수록 조명이 가라앉고 가장자리가 어둡고 차가워지며, 동료들이 힐끔거림
  const want = mode === 'play' ? Math.max(0, Math.min(1, (game.eye - 40) / 60)) : 0;
  unease += (want - unease) * Math.min(1, dt * 1.5);
  EYES.u = unease;
  office.lights.fill.intensity *= 1 - 0.25 * unease;
  office.lights.key.intensity *= 1 - 0.2 * unease;
  // 거절 반응: 형광등이 지직거리듯 몇 번 뚝 꺼졌다 켜지고(색 번쩍임 X, 어두워지기만), 주변이 더 가라앉음
  const rf = talk.state === 'react' ? refused : 0;
  if (talk.state === 'react') refuseT += dt; else refused = 0;
  EYES.all += ((rf ? 1 : 0) - EYES.all) * Math.min(1, dt * (rf ? 6 : 1.5));
  const flick = rf && FLICKER.some(([a, b]) => refuseT >= a && refuseT < b) ? 1 - 0.75 * rf : 1;
  office.lights.key.intensity *= flick * (1 - 0.35 * rf);
  office.lights.fill.intensity *= flick * (1 - 0.35 * rf);
  slam += (Math.max(look.slamming, rf * 0.6) - slam) * Math.min(1, dt * (look.slamming > slam ? 14 : 2.2));   // 큰 데미지·거절: 가장자리가 까맣게 조여 듦
  renderer.toneMappingExposure = 1.05 - 0.1 * dread - 0.12 * unease - 0.12 * slam - 0.12 * rf;
  const sl = slam.toFixed(2);
  if (sl !== lastSlam) { lastSlam = sl; fx.setProperty('--slam', sl); }
  const us = (unease * unease * (3 - 2 * unease)).toFixed(3);
  if (us !== lastUnease) { lastUnease = us; fx.setProperty('--unease', us); }
  const fs = f.toFixed(3);
  if (fs !== lastTalkFx) { lastTalkFx = fs; fx.setProperty('--talk', fs); }   // 값이 그대로면 스타일 재계산을 건너뜀
  const b = Math.min(14, Math.max(0, look.speed - 2.5) * 2.2);
  if (blurOk && b > 0.3) { blur.setAttribute('stdDeviation', `${b.toFixed(1)} ${(b * 0.15).toFixed(1)}`); if (!blurOn) { canvas.classList.add('whip'); blurOn = true; } }
  else if (blurOn) { canvas.classList.remove('whip'); blurOn = false; }

  if (!hintDone && Math.abs(look.yaw) > 0.9 && !look.locked) hideHint();
}
function frame(now) {
  if (!window.__dev?.paused) tick(Math.min(0.05, (now - last) / 1000));
  if (document.visibilityState === 'visible') adaptRes(now - last);
  last = now;
  if (talk.busy || ending.kind === 'marked' || ++shadowTick % 3 === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, cam);
  ending.afterRender();
  requestAnimationFrame(frame);
}
// 개발 중 확인용 (빌드에는 안 들어감): 콘솔에서 __dev.start() 출근, __dev.call() 또는 __dev.call('대리') 로 바로 말 걸기, __dev.end('marked'|'burnout'|'success') 엔딩,
// __dev.step(초) 로 시간 빨리 감기, __dev.paused = true 로 멈춤
if (import.meta.env.DEV) window.__dev = { sound, talk, look, cast, get game() { return game; }, start, end: finish, get mode() { return mode; }, renderer, scene, showPerfTip, call: (who) => { forced = who || null; nextTalk = 0; },
  step: (sec) => { for (let i = 0; i < sec * 60; i++) tick(1 / 60); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); ending.afterRender(); },
  get res() { return { pixelRatio, slowAvg: +slowAvg.toFixed(1) }; } };
renderer.compile(scene, cam);   // 숨어 있는 인물까지 미리 준비 → 처음 나타나는 순간 끊기지 않게
document.getElementById('load').hidden = true;
requestAnimationFrame(frame);
