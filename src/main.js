import * as THREE from 'three';
import { buildOffice } from './scene/office.js';
import { buildCast } from './scene/cast.js';
import { buildFloor, DOOR } from './scene/floor.js';
import { createLook, WHIP, CUT, SLAM } from './look.js';
import { createTalk } from './talk.js';
import { optimizeScene } from './scene/optimize.js';
import { createGame, RULES, DATA } from './game.js';
import { LANG, tr, applyStaticLang } from './lang.js';
import { createHud, createAsk } from './ui.js';
import { createEnding, ENDING } from './ending.js';
import { createRank } from './rank.js';
import { EYES, SNEAK } from './scene/people.js';
import { createSound } from './sound.js';
import { makePortraits } from './scene/portraits.js';

applyStaticLang();   // index.html의 고정 글자를 현재 언어로 (아래에서 글자를 읽어 가는 코드보다 먼저)
if (LANG === 'en') document.querySelector('#title h1 span').textContent = "I'll Do It";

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
if (matchMedia('(pointer: coarse)').matches) hint.textContent = tr('화면을 좌우로 드래그해 둘러보기');
let hintDone = false;
const hideHint = () => { hintDone = true; hint.classList.add('gone'); };

/* 흐름: 시작 화면(title) → 근무(play) → 엔딩 장면·결과 카드(end) → 다시 출근
   근무 중: 쉬는 시간 → 말 걸기(카드 한 장) → 말풍선·버튼 → 고르면 게이지 반영 → 돌려보냄 */
let game = createGame();
let mode = 'title';
let endIn = -1;       // 게이지가 꽉 찬 뒤 마지막 반응을 보여주고 엔딩으로 넘어가기까지
const hud = createHud();
const callUi = document.getElementById('call');
const FLICKER = [];   // 거절 직후 조명이 뚝 꺼지는 구간 (초). 호러 느낌이라 뺌 (무서움은 정적·시선으로)
// 거절하면 모두가 날 쳐다봄: 그 사람 표정이 썩음 → 사무실이 정적에 빠지고, 컷·컷·컷 동료들 얼굴(의자째 돌아보고 칸막이 위로 고개를 듦)
// → 사무실 전체를 휙 훑음(전부 날 보고 있음) → 다시 그 사람 얼굴 바짝 → 그제야 한마디. 이 동안 근무 시계·게이지는 멈춤 (난이도 영향 X)
export const STARE = {
  first: 0.5,               // 거절 뒤 첫 컷까지 (초)
  shots: 3, each: 0.3,      // 동료 얼굴 컷 개수·길이
  frame: 0.9,               // 동료 얼굴 컷에 담기는 높이 (m). 멀수록 더 당김
  pan: 0, panFov: 50,       // pan 0 = 훑기 없음(넓은 컷이 공포를 깨서 뺌. 다시 켜려면 0.85). 설명: 사무실 훑기 (왼쪽 박 대리 자리 → 앞 칸막이 → 오른쪽 블록. 그 사람은 안 지나가게)
  panFrom: new THREE.Vector3(-2.6, 1.35, 0.3), panTo: new THREE.Vector3(3.6, 1.3, -1.0),
  back: 0.55,               // 다시 그 사람 얼굴 (줌 = WHIP.fov × back)
  after: 2.5,              //돌아온 뒤 한마디를 보여주는 시간 (여운)
};
// 소름 뒤 웃음 한 박자: 장면이 끝나면 다들 아무 일 없었다는 듯 동시에 홱 돌아 타자, 가끔 사내 메신저 알림.
// 그 사람은 가끔 아무렇지 않은 척 웃으며 한마디 (reacts 의 noSmile)
export const AFTER = {
  smile: 0.4,               // 다시 얼굴을 잡을 때 웃는 척할 확률
  dm: { boss: 1, other: 1, two: 0.45, gap: 0.9, delay: 0.7, show: 3.2, cool: 8 },   // 메신저: 누구에게 거절해도 늘 뜸. 연달아 너무 자주 오지 않게 cool초
};
// 거절이 쌓이면 장면이 끝나도 계속 이쪽을 보고 있는 동료가 하나씩 늘어남
export const GRUDGE = { every: 2, max: 4 };
const stareLen = () => STARE.first + STARE.shots * STARE.each + STARE.pan + STARE.after;
const REACT_HOLD = 0.8; // 고른 뒤 표정을 더 보여주는 시간 (초). 이 동안은 근무 시계·게이지가 멈춰 난이도엔 영향 없음
let hold = 0;
const FIRST_TALK = 2.5; // 출근 후 첫 부탁까지 (초). 짧게: 시작하자마자 바로 말 걸림
let nextTalk = FIRST_TALK, card = null, hideAskIn = -1, forced = null, forcedId = null, shootLimit = null;   // forcedId·shootLimit = 촬영 모드(tools/shoot) 전용
let pressIn = -1, pressCard = null, pressTime = 0;   // 협상이 안 통함·미선택 → 화난 얼굴을 잠깐 보여주고 더 세게 다시 물음
let stare = null;                     // 거절 뒤 모두가 쳐다보는 장면 진행 상태
let refusals = 0, dmAt = -99;
const dmUi = document.getElementById('dm');
const pick = list => list[Math.random() * list.length | 0];
const dmUi2 = dmUi.cloneNode(true); dmUi2.id = 'dm2'; dmUi2.classList.add('dm2'); dmUi.after(dmUi2);   // 두 번째 알림 칸 (위에 겹쳐 쌓임)
function showDm(who) {
  const G = DATA.gossip; if (!G) return;
  const now = simNow / 1000;
  const chance = who === '대표' || who === '팀장' ? AFTER.dm.boss : AFTER.dm.other;
  if (now - dmAt < AFTER.dm.cool || Math.random() > chance) return;
  dmAt = now;
  const own = G[who] || [], lines = [...own, ...own, ...G.any];    // 그 사람 얘기를 조금 더 자주
  const n = Math.random() < AFTER.dm.two ? 2 : 1, froms = [...G.from].sort(() => Math.random() - 0.5), used = [];
  for (let i = 0; i < n; i++) {
    const ui = i ? dmUi2 : dmUi, at = AFTER.dm.delay + i * AFTER.dm.gap;
    let line; do { line = pick(lines); } while (used.includes(line) && used.length < lines.length);
    used.push(line);
    ui.querySelector('.from').textContent = froms[i % froms.length];
    ui.querySelector('.msg').textContent = line;
    setTimeout(() => { if (mode !== 'play' || !['idle', 'leave'].includes(talk.state)) return; ui.classList.add('on'); sound.ding(); }, at * 1000);
    setTimeout(() => ui.classList.remove('on'), (at + AFTER.dm.show) * 1000);
  }
}
const headAt = new THREE.Vector3();
const sound = createSound(document.getElementById('bSound'));
const ask = createAsk(choice => {
  if (choice === 'deal') return negotiate();
  if (choice === 'timeout' && !card.pressed) return ignored();
  sound.play(choice);                                  // yes = 한숨, no = 도장 쾅, timeout = 삐
  const moved = game.answer(card, choice);
  if (game.ending) { finish(); return; }               // 게이지가 꽉 참: 그 사람 반응·한마디 없이 바로 둘러싸는 엔딩
  if (choice !== 'yes') sound.play('stare', { delay: 0.3 });
  if (choice === 'yes') office.addPaper(card.type === 'big' ? 2 : 1); else office.addNote();   // 책상에 흔적이 남음
  const feel = game.feel(card, choice, moved);                               // 눈치가 얼마나 오르내리나에 따라 표정 세기·한마디가 달라짐
  const no = choice === 'no';
  const shown = no ? Math.max(game.react + REACT_HOLD, stareLen()) : game.react + REACT_HOLD;
  refused = no ? feel.power : 0; refuseT = 0;
  talk.react(choice, no ? null : feel.line, shown, feel.power);  // 표정·한마디 → 잠시 뒤 돌아서 감 (거절은 한마디를 모두가 쳐다본 뒤에)
  if (no) {
    stare = { t: 0, step: 0, line: feel.line, who: card.who, shots: pickStares() }; sound.hush(true);
    if (++refusals % GRUDGE.every === 0 && floor.people.filter(p => p.watch).length < GRUDGE.max) {
      const calm = floor.people.filter(p => !p.watch);
      if (calm.length) pick(calm).watch = true;
    }
  }
  sound.mood(choice, feel.power, shown);                         // 표정에 깔리는 소리
  if (feel.heavy) { look.slam(choice); sound.slam(choice); }     // 큰 데미지: 줌 쾅·흔들림/눌림·낮은 쿵·화면 가장자리가 조여 듦
  hold = game.ending ? 0 : shown - game.react;                   // 그동안 시계·게이지는 멈춤 (난이도는 그대로)
  if (game.ending) endIn = shown - 0.05;
  hideAskIn = 0.35;       // 고른 버튼을 잠깐 보여준 뒤 말풍선을 치움
}, () => sound.play('tick'));
// 협상: 통하면 일을 덜 받고 끝, 안 통하면 눈치가 바로 오르고 화난 얼굴로 더 세게 다시 물음 (버튼 둘, 짧은 제한시간)
function negotiate() {
  const r = game.deal(card);
  if (game.ending) { finish(); return; }
  hideAskIn = 0.35;
  const shown = game.react + REACT_HOLD;
  if (r.ok) {
    office.addPaper(1);
    sound.play('yes');
    talk.react('yes', r.line, shown, 0.35);
    sound.mood('yes', 0.35, shown);
    hold = game.ending ? 0 : REACT_HOLD;
    if (game.ending) endIn = shown - 0.05;
    return;
  }
  sound.play('jolt'); look.slam('no'); sound.slam('no');
  if (game.ending) {                       // 눈치가 꽉 참 → 다시 묻지도 않고 끝
    refused = 1; refuseT = 0;
    talk.react('no', r.line, shown, 1); sound.mood('no', 1, shown);
    endIn = shown - 0.05;
    return;
  }
  talk.press(r.line, 0.65);
  pressCard = r.press; pressIn = RULES.deal.wait; pressTime = game.pressLimit;
}
// 미선택: 벌점 + 화난 얼굴로 더 짧은 시간에 다시 물음
function ignored() {
  const r = game.ignore(card);
  sound.play('timeout');
  if (game.ending) { finish(); return; }
  hideAskIn = 0.35;
  sound.play('jolt'); look.slam('no'); sound.slam('no');
  talk.press(r.line, 0.85);
  pressCard = r.press; pressIn = RULES.ignore.wait; pressTime = game.ignoreLimit;
}
// 쳐다보는 장면에 쓸 동료 얼굴 몇 명 (무작위)
const ndc = new THREE.Vector3();
function inView(head) {   // 얼굴이 화면 가운데 70% 안에 보이는가 (가장자리에 걸친 건 "어? 보고 있었나?" 예고로 남겨 둠)
  head.getWorldPosition(ndc).project(cam);
  return ndc.z < 1 && Math.abs(ndc.x) < SNEAK.view &&Math.abs(ndc.y) < 0.9;
}
function pickStares() {
  const list = floor.people.filter(p => p.shot).sort(() => Math.random() - 0.5);
  return list.slice(0, STARE.shots).map(p => p.head);
}
function runStare(dt) {
  if (talk.state !== 'react') { stare = null; sound.hush(false); return; }
  stare.t += dt;
  const S = STARE, cuts = [];
  for (let i = 0; i < S.shots; i++) cuts.push(S.first + i * S.each);
  if (S.pan > 0) cuts.push(S.first + S.shots * S.each);   // 훑기 시작
  cuts.push(S.first + S.shots * S.each + S.pan);          // 다시 그 사람 얼굴
  while (stare.step < cuts.length && stare.t >= cuts[stare.step]) {
    const i = stare.step++;
    if (i < S.shots) {
      const h = stare.shots[i].getWorldPosition(headAt), d = Math.hypot(h.x, h.z - 0.45);
      look.glance(h, THREE.MathUtils.radToDeg(2 * Math.atan(S.frame / 2 / d)), { roll: (i % 2 ? 1 : -1) * 0.07 });
    }
    else if (S.pan > 0 && i === S.shots) look.glance(S.panFrom, S.panFov, { to: S.panTo, dur: S.pan, roll: 0.05 });
    else {
      const c = talk.caller;
      if (c) look.cutTo(headAt.set(VISIT.spot.x, c.headY - 0.1, VISIT.spot.z), null, WHIP.fov * S.back);
      const fake = DATA.reacts?.[stare.who]?.noSmile;
      if (c && fake && Math.random() < AFTER.smile) { c.react?.('yes', 0.3); talk.say(pick(fake)); }   // 아무렇지 않은 척 웃음
      else talk.say(stare.line);
    }
  }
}
talk.on('call', () => { dmUi.classList.remove('on'); dmUi2.classList.remove('on'); sound.play('jolt'); sound.play('call', { delay: 0.08 }); });
const keyOfName = name => Object.keys(DATA.people).find(k => DATA.people[k].name === name);
talk.on('say', (name, line) => sound.speak(keyOfName(name), line));   // 자막 = 음성
talk.on('face', () => {
  dmUi.classList.remove('on'); dmUi2.classList.remove('on');   // 다음 사람 얼굴이 뜨면 알림은 바로 치움 (얼굴 가림 방지)
  callUi.classList.remove('on'); callUi.classList.add('gone');   // 부름 자막 → 말풍선으로 바뀜
  ask.show(card, shootLimit ?? game.limit);
  sound.speak(card.who, card.text);   // 부탁 말풍선도 읽음
});
talk.on('leave', () => {
  nextTalk = game.nextGap();
  if (stare) {                             // 거절 장면 끝: 다들 동시에 홱 돌아 타자 → 메신저 알림
    EYES.all = 0; EYES.snap = 0.9;
    sound.typing(); showDm(stare.who);
  }
  stare = null; sound.hush(false);
});
let clockMin = -1;

const portraits = makePortraits(renderer, cast);   // 결과 화면 동료 한 줄 평에 쓸 얼굴 (시작할 때 한 번 찍어 둠)
resize();
const rank = createRank();
const ending = createEnding({ look, cam, canvas, cast, portraits, onCard: r => rank.offer(r) });

function finish(kind) {
  mode = 'end'; endIn = -1; hideAskIn = -1; pressIn = -1; stare = null; dmUi.classList.remove('on');
  ask.hide(); talk.reset(); hideHint();
  ending.start(game.result(kind));
  sound.stop(); sound.room(false);
  if (ending.kind === 'success') {   // 문 열고 나가는 때에 맞춤 (ENDING.exit)
    sound.play('door', { delay: ENDING.exit.call + 0.4 });
    sound.play('success', { delay: ENDING.exit.fade[0] });
  } else {
    sound.play(ending.kind);
    // 노려보는 동안(장면 내내) 소리가 끊기지 않게: 낮은 불협 웅웅·이명·숨소리 + 쿵. 번아웃은 파일이 짧아 쿵을 한 박자 늦게 한 번 더
    sound.mood('no', 1, ENDING.hold[ending.kind]);
    sound.slam('no');
    if (ending.kind === 'burnout') setTimeout(() => { if (mode === 'end') sound.slam('no'); }, 1800);
  }
}
function start() {
  ending.reset(); rank.reset(); talk.reset(); ask.hide(); look.reset();
  sound.unlock(); sound.stop(); sound.room(true);
  game = createGame(); card = null; forced = null; hud.reset(); office.clearDesk();
  nextTalk = FIRST_TALK; endIn = hideAskIn = pressIn = -1; stare = null;
  refusals = 0; dmAt = -99; floor.people.forEach(p => { p.watch = false; }); dmUi.classList.remove('on'); dread = 0; refused = 0; hold = 0; slam = 0;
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
  if (ms > 80 || window.__fixedRes) return;                     // 탭 전환·일시 멈춤 같은 튐은 무시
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
        card = game.draw(who, forcedId); forcedId = null;
        talk.start(cast[who], { ...VISIT, line: card.call });
        if (!hintDone) hideHint();
      }
    }
  }
  sound.heart(mode === 'play' ? Math.max(game.work, game.eye) / 100 : 0);   // 게이지 60%부터 심장박동, 찰수록 빨라짐
  ask.update(dt);
  if (hideAskIn >= 0 && (hideAskIn -= dt) < 0) ask.hide();
  if (pressIn >= 0 && (pressIn -= dt) < 0 && mode === 'play' && talk.state === 'face') {
    card = pressCard; sound.play('call');
    callUi.classList.remove('on'); callUi.classList.add('gone');   // 화난 한마디 → 더 세게 묻는 말풍선으로
    ask.show(card, pressTime);
  }
  if (stare) runStare(dt);
  hud.update(game.hour, game.work, game.eye);
  office.setStress(mode === 'play' ? Math.max(game.work, game.eye) / 100 : 0);
  office.setLoad(mode === 'title' ? 0 : game.work);   // 업무량만큼 책상 위에 서류가 쌓임
  const min = Math.floor(game.hour * 60);
  if (min !== clockMin) { clockMin = min; floor.clock.set(game.hour); }

  talk.update(dt);
  look.update(dt, now);
  // 모니터를 보고 있을 때만 타자. 글자가 써지면 타자 소리 (근무 중에만)
  if (office.update(dt, Math.abs(look.yaw) < 0.25 && !look.locked) && mode === 'play') sound.play('key', { rate: 0.9 + Math.random() * 0.25 + 0.35 * Math.max(0, (office.speed - 0.3) / 0.7), volume: (0.6 + Math.random() * 0.4) * (1 + 0.8 * Math.max(0, (office.speed - 0.3) / 0.7)) });
  floor.hideWalkers = ending.kind === 'success';
  // 무궁화꽃: 원한 동료 얼굴이 화면 가운데쯤 들어오면 들킴. 모니터를 보고 일하는 중엔 안 침 (모니터 너머 사람이 늘 들키지 않게)
  const sneakOk = mode === 'play' && !look.locked && !stare && Math.abs(look.yaw) > SNEAK.away;
  for (const p of floor.people) if (p.watch) p.seen = sneakOk && inView(p.head);
  floor.update(dt, now / 1000);
  for (const p of floor.people) {
    if (!p.cue) continue;
    if (p.cue === 'caught') sound.cut(0.35);                       // 눈 마주친 순간 사무실 소리가 한 박자 끊김
    else if (p.cue === 'creak') sound.creak();                     // 돌아서며 의자 삐걱
    else if (p.cue === 'frantic') sound.typing(SNEAK.frantic, { volume: 0.45, gap: 0.022 });   // 혼자 미친 듯 타자
    p.cue = null;
  }
  talk.caller?.update(cam, dt);
  ending.update(dt);

  const marked = ending.kind === 'marked' || ending.staring;       // 찍힘 장면은 마주볼 때와 같은 조명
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
  if (EYES.snap > 0) { EYES.snap -= dt; EYES.all = 0; }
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

  if (!hintDone && (look.locked || Math.abs(look.yaw) > 0.9)) hideHint();   // 말이 걸리면 안내는 바로 치움 (말풍선·버튼과 겹침)
}
function frame(now) {
  if (!window.__dev?.paused) tick(Math.min(0.05, (now - last) / 1000) * (window.__dev?.timeScale ?? 1));
  if (document.visibilityState === 'visible') adaptRes(now - last);
  last = now;
  if (talk.busy || ending.kind === 'marked' || ending.staring || ++shadowTick % 3 === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, cam);
  ending.afterRender();
  requestAnimationFrame(frame);
}
// 개발 중 확인용 (빌드에는 안 들어감): 콘솔에서 __dev.start() 출근, __dev.call() 또는 __dev.call('대리') 로 바로 말 걸기, __dev.end('marked'|'burnout'|'success') 엔딩,
// __dev.step(초) 로 시간 빨리 감기, __dev.paused = true 로 멈춤
if (import.meta.env.DEV) window.__dev = { office, sound, talk, look, cast, floor, STARE, get game() { return game; }, start, end: finish, get mode() { return mode; }, renderer, scene, showPerfTip, call: (who, id) => { forced = who || null; forcedId = id || null; nextTalk = 0; },
  timeScale: 1, CUT, SLAM, ask, hud, ending, ENDING, shoot: (work, eye, t, limit) => { game.shoot(work, eye, t); shootLimit = limit ?? null; }, get STARE_() { return STARE; },
  step: (sec) => { for (let i = 0; i < sec * 60; i++) tick(1 / 60); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); ending.afterRender(); },
  get res() { return { pixelRatio, slowAvg: +slowAvg.toFixed(1) }; } };
renderer.compile(scene, cam);   // 숨어 있는 인물까지 미리 준비 → 처음 나타나는 순간 끊기지 않게
document.getElementById('load').hidden = true;
requestAnimationFrame(frame);
