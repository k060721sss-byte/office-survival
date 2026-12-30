import * as THREE from 'three';
import { buildOffice } from './scene/office.js';
import { buildCast } from './scene/cast.js';
import { buildFloor, DOOR } from './scene/floor.js';
import { createLook, WHIP, CUT, SLAM } from './look.js';
import { createTalk } from './talk.js';
import { optimizeScene } from './scene/optimize.js';
import { createGame, DAYS, DATA, RULES } from './game.js';
import { createMicro, pickJobs, GAMES } from './micro/index.js';
import { createRun } from './run.js';
import { createMeta, TITLES } from './meta.js';
import { AFTER } from './after.js';
import { MORE, SCOLD as SCOLD_MORE, SUBS, SLACK, say as inLang } from './lines.js';
import { buildHall } from './scene/hall.js';
import { LANG, tr, trf, applyStaticLang } from './lang.js';
import { createHud, createAsk } from './ui.js';
import { guardTouch } from './touch.js';
import { createEnding, ENDING } from './ending.js';
import { createRank } from './rank.js';
import { EYES, SNEAK } from './scene/people.js';
import { createSound } from './sound.js';
import { makePortraits } from './scene/portraits.js';

applyStaticLang();   // index.html의 고정 글자를 현재 언어로 (아래에서 글자를 읽어 가는 코드보다 먼저)
if (LANG === 'en') document.querySelector('#title h1').textContent = "I'll Do It";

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

const hall = buildHall(scene);  // 18시 칼퇴 달리기 복도 (평소엔 숨김)

optimizeScene(scene);   // 다 만든 뒤 같은 재질 조각 합치기 (렉 줄이기)

guardTouch();
const look = createLook(cam, canvas);
const talk = createTalk({ look, cam });

// 말 거는 사람이 서는 자리와 오는 길 (출입문 → 내 옆 복도 → 오른쪽 옆)
const VISIT = {
  spot: { x: 0.95, z: 0.35, rotY: -Math.PI / 2 - 0.42 },
  path: [[DOOR.x, DOOR.out], [2.05, 5.6], [1.95, 1.5], [1.4, 0.8]],
};

function resize() {
  document.documentElement.style.setProperty('--vh', `${innerHeight / 100}px`);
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

/* 흐름: 시작 화면(title) → 하루(play) → 엔딩 장면·결과 카드(end) → 다음 요일
   하루 = 박자(beat)의 줄 (game.js RULES.plan). 박자마다 부탁 하나 또는 월급 루팡 타임, 마지막은 복도 달리기.
   아래 함수들은 시간 순서대로 읽힌다: await wait(초), await visit(…), await micro.play(…).
   그만둘 때(엔딩·다시 출근)는 timers 를 비우고 기다리던 약속을 버리면 그 자리에서 멈춘다. */
const $ = id => document.getElementById(id);
const pick = list => list[Math.random() * list.length | 0];
const meta = createMeta();
let game = createGame(), mode = 'title', day = meta.today, card = null, forced = null;
let hideAskIn = -1;
const timers = [];
const wait = sec => new Promise(ok => { timers.push({ left: sec, ok }); });

const hud = createHud();
const callUi = $('call'), tip = $('tip'), splashUi = $('splash'), runbar = $('runbar');
const sound = createSound($('bSound'));
const portraits = makePortraits(renderer, cast);   // 미니 업무·결과 화면에 쓸 얼굴 (시작할 때 한 번 찍어 둠)
resize();
const micro = createMicro({ sound, faces: portraits.cut });
const caption = (who, line) => talk.caption(DATA.people[who].name, line, who);
const run = createRun({ hall, cam, cast, scene, sound, say: caption, onHit: () => { game.hit(); if (game.ending) finish(); } });
const rank = createRank();
const ending = createEnding({ look, cam, canvas, cast, portraits, onCard: r => { rank.offer(r); nextButton(r); } });

/* 화면 글자 */
let tipT = 0;
const hideTip = () => { clearTimeout(tipT); tip.classList.add('gone'); };
function showTip(text, sec = 4) { tip.textContent = text; tip.classList.remove('gone'); clearTimeout(tipT); tipT = setTimeout(hideTip, sec * 1000); }
async function splash(title, sub, sec = 1.5) {
  splashUi.querySelector('b').textContent = title; splashUi.querySelector('span').textContent = sub || '';
  splashUi.hidden = false; await wait(sec); splashUi.hidden = true;
}

/* 거절하면 모두가 날 쳐다봄: 표정이 썩음 → 사무실이 정적에 빠지고 컷·컷·컷 동료들 얼굴 → 다시 그 사람 얼굴.
   그날 첫 거절은 제대로(3컷), 그 뒤로는 센 거절에만 1컷 → 되풀이돼도 늘어지지 않게 */
export const STARE = { first: 0.45, each: 0.32, frame: 0.9, back: 0.55 };
// 거절이 쌓이면 장면이 끝나도 계속 이쪽을 보고 있는 동료가 하나씩 늘어남
const GRUDGE = { every: 2, max: 4 };
let refusals = 0, staring = false;
const headAt = new THREE.Vector3(), ndc = new THREE.Vector3();
function inView(head) {   // 얼굴이 화면 가운데 안에 보이는가
  head.getWorldPosition(ndc).project(cam);
  return ndc.z < 1 && Math.abs(ndc.x) < SNEAK.view && Math.abs(ndc.y) < 0.9;
}
const faceAt = c => headAt.set(VISIT.spot.x, c.headY - 0.1, VISIT.spot.z);
async function stareCuts(n) {
  staring = true; sound.hush(true); sound.play('stare', { delay: 0.1 });
  await wait(STARE.first);
  const list = floor.people.filter(p => p.shot).sort(() => Math.random() - 0.5).slice(0, n);
  for (const [i, p] of list.entries()) {
    const h = p.head.getWorldPosition(headAt), d = Math.hypot(h.x, h.z - 0.45);
    look.glance(h, THREE.MathUtils.radToDeg(2 * Math.atan(STARE.frame / 2 / d)), { roll: (i % 2 ? 1 : -1) * 0.07 });
    await wait(STARE.each);
  }
  look.cutTo(faceAt(talk.caller), null, WHIP.fov * STARE.back);
}

/* 사내 메신저: 거절한 뒷이야기(after.js)가 두 박자쯤 뒤에 옴. 없으면 가끔 뒷담화(gossip) */
const dmUi = $('dm'), news = [];
function showDm(from, text) {
  dmUi.querySelector('.from').textContent = from; dmUi.querySelector('.msg').textContent = text;
  dmUi.classList.add('on'); sound.ding();
}
async function mail() {
  const G = DATA.gossip, due = news.findIndex(n => game.s.beat >= n.at);
  if (due >= 0) showDm(pick(G.from), news.splice(due, 1)[0].text);
  else if (game.lastNo && Math.random() < 0.6) showDm(pick(G.from), pick([...(G[game.lastNo] || []), ...G.any]));
  else return wait(0.75);
  game.lastNo = null;
  await wait(2.6); dmUi.classList.remove('on');
}

/* 말 걸기: 얼굴이 뜰 때까지 / 고를 때까지 */
let onFace = null, onChoose = null;
talk.on('call', () => { dmUi.classList.remove('on'); sound.play('jolt'); sound.play('call', { delay: 0.08 }); });
talk.on('face', () => { const f = onFace; onFace = null; f?.(); });
const keyOfName = name => Object.keys(DATA.people).find(k => DATA.people[k].name === name);
talk.on('say', (name, line) => sound.speak(keyOfName(name), line));   // 자막 = 음성
talk.on('leave', () => { if (staring) { EYES.all = 0; EYES.snap = 0.9; sound.typing(); } staring = false; sound.hush(false); });
const ask = createAsk(c => { const f = onChoose; onChoose = null; f?.(c); }, () => sound.play('tick'));
// 앞사람 말이 끝난 뒤에 다음 사람이 말을 검 (목소리가 겹치거나 잘리지 않게, 길어도 2.5초)
async function hearOut() { for (let i = 0; i < 25 && sound.talking; i++) await wait(0.1); }
const visit = (who, line) => new Promise(ok => { onFace = ok; talk.start(cast[who], { ...VISIT, line }); hideHint(); });
const hideCall = () => { callUi.classList.remove('on'); callUi.classList.add('gone'); };
function choose(c, sec) {
  hideCall(); ask.show(c, sec, game.hint(c)); sound.speak(c.who, c.text);
  return new Promise(ok => { onChoose = v => { hideAskIn = 0.3; hideTip(); ok(v); }; });
}
async function leave() { talk.end(); await wait(0.35); }

/* 박자 하나: 부탁 */
async function askBeat() {
  const f = forced; forced = null;
  const who = f?.who || game.pickWho(); card = game.draw(who, f?.id);
  await hearOut(); await visit(who, card.call);
  if (day === 0 && !meta.clear[0]) { const n = game.s.beat; if (n < 3) showTip(tr(['수락하면 정말로 해야 하고, 거절하면 눈치가 쌓여요', '버튼 아래 표시를 보고 저울질하세요', '협상이 통하면 일감이 줄어요'][n]), 6); }
  for (let sec = game.limit; ;) {
    const c = await choose(card, sec);
    if (c === 'yes') return accept();
    if (c === 'no') return refuse();
    const r = c === 'deal' ? game.deal(card) : game.ignore(card);
    if (r.ok) { card = r.card; return accept(r.line); }
    sound.play(c === 'deal' ? 'jolt' : 'timeout'); look.slam('no'); sound.slam('no');
    if (game.ending) return;
    if (!r.press) { talk.react('timeout', r.line, 99, 0.9); await wait(1.3); return leave(); }
    talk.press(r.line, c === 'deal' ? 0.65 : 0.85);
    await wait(1); card = r.press; sound.play('call'); sec = game.pressLimit;
  }
}
/* 수락: 씩 웃고 돌아가면 → 일감 수만큼 미니 업무 → 망쳤으면 그 모니터 앞에서 바로 한 소리 */
// 망친 업무에 대한 한마디. 새 부탁으로 들리는 말(다시 해 와 등)은 쓰지 않음
const SCOLD = Object.fromEntries(Object.keys(SCOLD_MORE).map(who => [who, [...DATA.reacts[who].noHard.slice(...(who === '팀장' || who === '인턴' ? [1, 3] : [0, 2])), ...SCOLD_MORE[who].map(inLang)]]));
async function accept(line) {
  const c = card, was = game.mood(c.who), n = game.accept(c); sound.play('yes');
  const ally = was < 1 && game.mood(c.who) > 0;
  if (ally) showTip(trf('{n} 님은 이제 내 편! 퇴근길을 비켜 줘요', { n: DATA.people[c.who].name }), 2.6);
  const power = n >= 2 ? 1 : n ? 0.6 : 0.4;
  talk.react('yes', line || game.line(c, 'yes'), 99, power); sound.mood('yes', power, 1.2);
  if (n >= 2) { look.slam('yes'); sound.slam('yes'); }
  await wait((n ? 1.05 : 1.4) + (ally ? 0.7 : 0));
  if (game.ending) return;
  await leave(); hideTip();
  if (!n) return;
  office.addPaper(n);
  look.drift({ yaw: 0, pitch: 0, fov: 30, roll: 0, lean: 0 }, 0.3);
  const marks = [], rows = [], jobs = pickJobs(c, n, { first: day === 0 && game.s.beat < 3, played: micro.log });
  for (const job of jobs) {
    const r = await micro.play(job.id, { v: job.v, level: Math.max(0, game.level - (c.dealt ? 1 : 0)), speed: game.pace * (c.dealt ? 0.88 : 1), who: c.who, label: job.label, marks, total: n, streak: game.s.streak });
    game.round(c, r.win, r.mess); marks.push(r.win); rows.push({ label: job.label, win: r.win, why: r.why });
    if (game.ending) return;
  }
  if (marks.includes(false)) await micro.scold({ who: c.who, name: DATA.people[c.who].name, line: pick(SCOLD[c.who]), rows });
  else if (game.extra(c)) await oneMore(c, jobs);
  look.release();
}
// "아 참, 하나만 더": 다 끝냈더니 하나가 더 붙음. 해내면 눈치가 풀림
async function oneMore(c, done) {
  const line = inLang(pick(MORE[c.who])), name = DATA.people[c.who].name;
  await micro.scold({ who: c.who, name, line, rows: [], title: tr('아 참, 하나만 더'), more: true });
  const [job] = pickJobs(c, 1, { played: micro.log, skip: done.map(j => j.id) });
  const r = await micro.play(job.id, { v: job.v, level: game.level, speed: game.pace, who: c.who, label: job.label, total: 1, streak: game.s.streak });
  game.round(c, r.win, r.mess); if (game.ending) return;
  game.extraDone(r.win);
  if (!r.win) await micro.scold({ who: c.who, name, line: pick(SCOLD[c.who]), rows: [{ label: job.label, win: false, why: r.why }] });
}
/* 거절: 표정이 썩고 모두가 쳐다봄 → 세게 거절했으면 시선 피하기 → 한마디 */
async function refuse() {
  const c = card, r = game.refuse(c); sound.play('no'); office.addNote();
  if (c.gift) { talk.react('no', game.line(c, 'no'), 99, 0.3); await wait(1.3); return leave(); }
  refused = r.power;
  talk.react('no', r.dodge ? null : game.line(c, 'no'), 99, r.power); sound.mood('no', r.power, r.dodge ? 4 : 1.8);
  if (game.ending) return wait(0.5);
  if (AFTER[c.id]) news.push({ at: game.s.beat + 2, text: AFTER[c.id] });
  game.lastNo = c.who;
  if (++refusals % GRUDGE.every === 0 && floor.people.filter(p => p.watch).length < GRUDGE.max) { const calm = floor.people.filter(p => !p.watch); if (calm.length) pick(calm).watch = true; }
  if (r.power >= 1) { look.slam('no'); sound.slam('no'); }
  if (!r.dodge) { await wait(1.7); return leave(); }
  await stareCuts(refusals === 1 ? 3 : 1);
  const m = await micro.play('eyes', { level: game.level, speed: game.pace, who: c.who, label: tr('거절했더니 다들 쳐다보는 중') });
  game.dodged(c, m.win);
  if (game.ending) return;
  const fake = DATA.reacts[c.who].noSmile;
  if (m.win && fake) { talk.caller?.react('yes', 0.3); talk.say(pick(fake)); } else talk.say(game.line(c, 'no'));
  await wait(1.6); return leave();
}

/* 박자 하나: 월급 루팡 타임 */
async function slackBeat() {
  await splash(tr('월급 루팡 타임'), game.s.slack ? inLang(pick(SLACK)) : inLang(SLACK[0]), 1.4);
  look.drift({ yaw: 0, pitch: 0, fov: 30, roll: 0, lean: 0 }, 0.3);
  const r = await micro.play('slack', { level: game.level, speed: game.pace, label: tr('업무 중 (아마도)'), onSlack: dt => game.slack(dt) });
  look.release();
  if (!r.win && r.value > 0.1) game.caught();
}

/* 하루 */
async function workday() {
  sound.fx('ding'); await splash(DAYS[day].name, meta.clear[day] ? inLang(pick(SUBS[day])) : DAYS[day].sub, 1.7);
  while (game.now !== 'run') {
    await (game.now === 'slack' ? slackBeat() : askBeat());
    if (game.ending) return finish();
    game.next(); await mail();
    if (game.s.beat === RULES.rushFrom) { sound.jingle('ready', 1.5); await splash(tr('빨리빨리!'), tr('다들 퇴근 전에 떠넘기기 시작합니다'), 1.4); }
  }
  look.lock(); sound.fx('chime'); await splash('18:00', tr('칼퇴다. 뛰어!'), 1.7);
  callUi.classList.add('running'); runbar.hidden = false;
  showTip(tr(matchMedia('(pointer: coarse)').matches ? '화면 왼쪽·오른쪽을 눌러 피하세요' : '← → 로 피하세요'), 3);
  sound.tune('run', 40, game.speed);
  await run.start({ day, speed: game.speed, rel: game.rel });
  game.escape(); finish();
}
let clockMin = -1;

function clearAll() {
  timers.length = 0; onFace = onChoose = null; hideAskIn = -1; news.length = 0; staring = false; refused = 0; dread = 0; slam = 0;
  micro.cancel(); ask.hide(); talk.reset(); splashUi.hidden = true; runbar.hidden = true; dmUi.classList.remove('on'); hideTip();
  callUi.classList.remove('running'); hideCall(); sound.stop(); sound.hush(false);
}
function finish() {
  const kind = game.ending; clearAll(); mode = 'end'; hideHint(); sound.room(false);
  if (kind !== 'success') run.stop();
  ending.start(meta.add(game.result(kind)));
  if (kind === 'success') { sound.fx('ding'); sound.play('success', { delay: ENDING.exit.fade[0] }); return; }
  sound.play(kind);
  sound.mood('no', 1, ENDING.hold[kind]); sound.slam('no');   // 노려보는 동안 낮은 불협 웅웅 + 쿵
}
function start(d = day) {
  day = d; clearAll(); run.stop(); ending.reset(); rank.reset(); look.reset();
  sound.unlock(); sound.room(true);
  game = createGame(day, meta.clear[day]); card = null; hud.reset(); hud.day(DAYS[day].name); office.clearDesk();
  refusals = 0; floor.people.forEach(p => { p.watch = false; });
  mode = 'play'; document.body.classList.remove('title'); $('title').hidden = true;
  document.activeElement?.blur();
  workday();
}
/* 시작 화면: 네 사람이 내려다봄 + 요일 고르기 */
function home() {
  clearAll(); run.stop(); rank.reset(); look.reset(); ending.title();
  mode = 'title'; document.body.classList.add('title'); $('title').hidden = false; day = meta.today; paintWeek();
}
function paintWeek() {
  $('week').replaceChildren(...DAYS.map((D, i) => {
    const b = document.createElement('button'), open = meta.open(i); b.type = 'button'; b.disabled = !open; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === day);
    b.setAttribute('aria-label', D.name); b.className = `${i === day ? 'on' : ''} ${meta.clear[i] ? 'clear' : ''}`;
    const n = document.createElement('b'), s = document.createElement('small'); n.textContent = LANG === 'en' ? D.name.slice(0, 3) : D.name[0]; s.textContent = !open ? '🔒' : meta.best[i] || '–'; b.append(n, s);
    b.addEventListener('click', () => { day = i; paintWeek(); }); return b;
  }));
  $('bStart').textContent = trf('{d} 출근하기', { d: DAYS[day].name }); $('tCount').textContent = `${meta.titles.size}/${TITLES.length}`; $('dCount').textContent = drilled();
}
// 5분만 계정에서 다른 기기 기록을 받아 왔을 때 (홈 레포의 account.js가 저장값을 바꾼 뒤 보냄)
document.addEventListener('acct:changed', e => {
  if (e.detail && !e.detail.includes('office-survival')) return;
  meta.load(); micro.load(); rank.load();
  if (mode === 'title') { day = meta.today; paintWeek(); }
});
// 결과 화면 큰 버튼: 퇴근했으면 다음 요일, 아니면 같은 요일 다시
let after = 0;
function nextButton(r) {
  after = r.ending === 'success' ? (r.day + 1) % DAYS.length : r.day;
  $('bAgain').textContent = r.ending !== 'success' ? trf('{d} 다시 출근하기', { d: DAYS[after].name }) : r.day === DAYS.length - 1 ? tr('다음 주 월요일 출근하기') : trf('{d}도 출근하기', { d: DAYS[after].name });
}
$('bStart').addEventListener('click', () => start(day));
$('bAgain').addEventListener('click', () => start(after));
$('bHome').addEventListener('click', home);
/* 칭호 모음 */
function openTitles() {
  $('titlesList').replaceChildren(...TITLES.map(k => { const li = document.createElement('li'), t = DATA.results.titles[k], got = meta.titles.has(k); li.className = got ? 'got' : '';
    const n = document.createElement('b'), l = document.createElement('small'); n.textContent = got ? t.name : '???'; l.textContent = got ? t.line : tr('아직 못 모은 칭호'); li.append(n, l); return li; }));
  $('titlesCount').textContent = `${meta.titles.size}/${TITLES.length}`; $('titlesScreen').hidden = false; $('titlesClose').focus({ preventScroll: true });
}
const closeTitles = () => { $('titlesScreen').hidden = true; };
/* 업무 연습: 첫 화면에서 미니 업무 하나만 골라 해 보기. 이미 통과해 본 것은 2단계부터, 통과하면 다음 판이 한 단계 어려워짐 (창을 닫으면 처음부터) */
const drill = {}, drillLv = id => drill[id] ?? (micro.log[id]?.ok ? 1 : 0), drillIds = Object.keys(GAMES), drilled = () => `${drillIds.filter(id => micro.log[id]?.ok).length}/${drillIds.length}`;
function openDrill(focus) {
  $('drillList').replaceChildren(...drillIds.map(id => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), lv = drill[id] || 0; b.type = 'button'; b.className = micro.log[id]?.ok ? 'got' : '';
    n.textContent = tr(GAMES[id].name); s.textContent = lv ? trf('{n}단계', { n: lv + 1 }) : tr(micro.log[id]?.ok ? '통과함' : micro.log[id]?.n ? '도전 중' : '아직 안 해봄'); b.append(n, s); b.addEventListener('click', () => playDrill(id)); if (id === focus) setTimeout(() => b.focus({ preventScroll: true })); return b; }));
  $('drillCount').textContent = drilled(); $('drillScreen').hidden = false; if (!focus) $('drillClose').focus({ preventScroll: true });
}
async function playDrill(id) {
  const lv = drillLv(id); sound.unlock(); $('drillScreen').hidden = true; $('title').hidden = true; document.activeElement?.blur();
  const r = await micro.play(id, { level: lv, speed: 1 + lv * 0.16, who: pick(['대표', '팀장', '팀장', '대리']), label: tr('업무 연습'), total: 1 });
  if (mode !== 'title') return;
  drill[id] = r.win ? Math.min(6, lv + 1) : lv; $('title').hidden = false; paintWeek(); openDrill(id);
}
const closeDrill = () => { $('drillScreen').hidden = true; for (const id in drill) delete drill[id]; };
$('bDrill').addEventListener('click', () => openDrill()); $('drillClose').addEventListener('click', closeDrill);
$('bTitles').addEventListener('click', openTitles); $('rTitles').addEventListener('click', openTitles); $('titlesClose').addEventListener('click', closeTitles);
addEventListener('keydown', e => { if (e.key === 'Escape') { closeTitles(); closeDrill(); } });

/* 휙 돌 때 가로 모션 블러 + 마주볼 때 역광 번짐·비네트 */
const blur = document.getElementById('whipBlur');
const blurOk = !matchMedia('(pointer: coarse)').matches;   // 폰에선 캔버스 필터가 버벅일 수 있어 끔
const fx = document.documentElement.style;
let refused = 0;   // 거절 반응 중이면 그 세기(0~1): 조명이 가라앉고, 가장자리가 조이고, 사무실 사람들이 일제히 쳐다봄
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

  for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].left -= dt) <= 0) timers.splice(i, 1)[0].ok();
  if (mode === 'play') game.update(dt);
  sound.heart(mode === 'play' ? Math.max(game.work, game.eye) / 100 : 0);   // 게이지가 찰수록 심장박동이 빨라짐
  ask.update(dt); micro.update(dt);
  if (hideAskIn >= 0 && (hideAskIn -= dt) < 0) ask.hide();
  hud.update(game.hour, game.work, game.eye);
  office.setStress(mode === 'play' ? Math.max(game.work, game.eye) / 100 : 0);
  office.setLoad(mode === 'title' ? 0 : game.work);   // 피로가 아주 높으면 서류가 흘러내림
  const min = Math.floor(game.hour * 60);
  if (min !== clockMin) { clockMin = min; floor.clock.set(game.hour); }

  talk.update(dt);
  look.update(dt, now);
  run.update(dt);          // 달리는 동안엔 카메라를 직접 움직임
  if (run.on) runbar.style.setProperty('--run', (1 - run.left).toFixed(3));
  // 모니터를 보고 있을 때만 타자. 글자가 써지면 타자 소리 (근무 중에만)
  if (office.update(dt, Math.abs(look.yaw) < 0.25 && !look.locked) && mode === 'play' && !micro.active) sound.play('key', { rate: 0.9 + Math.random() * 0.25 + 0.35 * Math.max(0, (office.speed - 0.3) / 0.7), volume: (0.6 + Math.random() * 0.4) * (1 + 0.8 * Math.max(0, (office.speed - 0.3) / 0.7)) });
  floor.hideWalkers = run.on;
  // 무궁화꽃: 원한 동료 얼굴이 화면 가운데쯤 들어오면 들킴. 모니터를 보고 일하는 중엔 안 침 (모니터 너머 사람이 늘 들키지 않게)
  const sneakOk = mode === 'play' && !look.locked && !micro.active && Math.abs(look.yaw) > SNEAK.away;
  for (const p of floor.people) if (p.watch) p.seen = sneakOk && inView(p.head);
  floor.update(dt, now / 1000);
  for (const p of floor.people) {
    if (!p.cue) continue;
    if (micro.active || run.on) { p.cue = null; continue; }
    if (p.cue === 'caught') sound.cut(0.35);                       // 눈 마주친 순간 사무실 소리가 한 박자 끊김
    else if (p.cue === 'creak') sound.creak();                     // 돌아서며 의자 삐걱
    else if (p.cue === 'frantic') sound.typing(SNEAK.frantic, { volume: 0.45, gap: 0.022 });   // 혼자 미친 듯 타자
    p.cue = null;
  }
  talk.caller?.update(cam, dt);
  ending.update(dt);

  const marked = ending.kind === 'marked' || ending.staring;       // 찍힘 장면은 마주볼 때와 같은 조명
  const f = marked ? 1 : talk.focus;
  const tense = (marked && mode !== 'title') || talk.state === 'react';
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
  // 거절 반응: 주변이 더 가라앉음 (색 번쩍임 X)
  const rf = talk.state === 'react' ? refused : 0;
  if (talk.state !== 'react') refused = 0;
  EYES.all += ((rf ? 1 : 0) - EYES.all) * Math.min(1, dt * (rf ? 6 : 1.5));
  if (EYES.snap > 0) { EYES.snap -= dt; EYES.all = 0; }
  office.lights.key.intensity *= 1 - 0.35 * rf;
  office.lights.fill.intensity *= 1 - 0.35 * rf;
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
function frame(now) {   // 불러오기가 길면 첫 프레임의 now 가 last 보다 옛날이라 시간이 거꾸로 갈 수 있음 → 0 아래로는 안 감
  if (!window.__dev?.paused) tick(Math.max(0, Math.min(0.05, (now - last) / 1000)) * (window.__dev?.timeScale ?? 1));
  if (document.visibilityState === 'visible') adaptRes(now - last);
  last = now;
  shadowTick++;
  if (!run.on && (talk.busy || ending.staring || shadowTick % 3 === 0)) renderer.shadowMap.needsUpdate = true;
  // 미니 업무 창이 화면을 덮는 동안엔 뒤 배경을 가끔만 그림 (폰에서 부드럽게)
  if (!micro.active || micro.bare || shadowTick % 4 === 0) { renderer.render(scene, cam); ending.afterRender(); }
  requestAnimationFrame(frame);
}
// 개발 중 확인용 (빌드에는 안 들어감): __dev.start(요일) 출근, __dev.force('대리', 'x01') 다음 부탁, __dev.end('marked'|'burnout'|'success') 엔딩,
// __dev.jump(박자) 로 그 시각까지 건너뜀, await __dev.step(초) 로 시간 빨리 감기, __dev.paused = true 로 멈춤
if (import.meta.env.DEV) window.__dev = { office, sound, talk, look, cast, floor, micro, run, meta, ending, ask, hud, STARE, get game() { return game; }, get mode() { return mode; }, get card() { return card; },
  renderer, scene, cam, showPerfTip, timeScale: 1, start, home, finish, force: (who, id) => { forced = { who, id }; }, jump: n => { game.s.beat = n; }, set: (w, e) => { game.s.work = w; game.s.eye = e; },
  end: kind => { game.s.fail = kind === 'success' ? null : kind; if (kind === 'success') game.escape(); finish(); },
  step: async (sec, draw = true) => { for (let i = 0; i < sec * 60; i++) { tick(1 / 60); await null; await null; await null; await null; } if (draw) { renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); ending.afterRender(); } },
  get res() { return { pixelRatio, slowAvg: +slowAvg.toFixed(1) }; } };
hall.root.visible = true;
renderer.compile(scene, cam);   // 숨어 있는 인물까지 미리 준비 → 처음 나타나는 순간 끊기지 않게
hall.root.visible = false;
document.getElementById('load').hidden = true;
home();
requestAnimationFrame(frame);
