// 엔딩 3종 장면 (HANDOFF 5-5) + 결과 카드·이미지 저장·공유 (5-6). 문구는 cards.json 의 results.
//   marked  찍힘     : 네 사람이 한꺼번에 둘러싸고 째려봄
//   burnout 번아웃   : 바로 컷, 뒤로 젖혀진 시선에 네 사람이 내려다봄. 팀장이 화를 냄
//   success 퇴근 성공: 엘리베이터 문이 닫히는 사이로 네 사람이 노려봄 (장면은 run.js) → 저녁 햇빛 → 축하 화면
import * as THREE from 'three';
import { TITLES } from './meta.js';
import { formatTime } from './ui.js';
import { tr, trf, LANG } from './lang.js';

export const ENDING = {
  hold: { marked: 3.2, burnout: 5.2, success: 4.1 },   // 장면을 보여준 뒤 결과 카드가 뜨기까지 (초)
  // 둘러싸는 얼굴 배치 (두 게임오버 공통, 반원: 양끝 둘은 위, 가운데 둘은 아래).
  // [가로, 세로] = 화면 가운데가 0, 가장자리가 ±1
  faces: { 인턴: [-0.62, 0.3], 팀장: [-0.22, -0.13], 대표: [0.23, -0.15], 대리: [0.63, 0.28] },
  // 폰 세로 화면: 좁아서 반원 대신 2×2로 모아 상반신 위주로 크게 (줌을 넓히지 않음)
  // [가로, 세로, 얼굴을 가운데 쪽으로 트는 각(rad)] / near = 평소 거리 대비 얼굴까지 거리 (작을수록 화면에 가득)
  facesPortrait: { 인턴: [-0.7, 0.5, 0.3], 대리: [0.7, 0.3, -0.3], 팀장: [-0.72, -0.4, 0.3], 대표: [0.7, -0.5, -0.3] },
  near: 0.72,
  // 찍힘: 오른쪽을 올려다봄. dist = 얼굴까지 거리(m, 작을수록 크게), lean = 허리 숙이는 각(rad)
  marked: { look: [1.35, 1.52, 0.58], fov: 52, dist: 1.05, lean: 0.55 },
  // 번아웃: 쓰러지는 장면 없이 바로 컷. 뒤에서 네 명이 내려다봄. 팀장이 코앞
  burn: {
    look: [0.0, 1.7, 1.15], fov: 50,    // 올려다보는 자리·줌 (가로 화면 기준. 좁은 화면은 자동으로 넓힘)
    dist: 0.9, lean: 1.05,              // 얼굴까지 거리(m), 허리 숙이는 각(rad)
    tilt: 0.1,                          // 천천히 기울어지는 화면 (rad)
    who: tr('김 팀장'),
    lines: ['지금 자요?', '이거 다 언제 끝낼 거예요?', '일어나요. 아직 안 끝났어요.', '벌써 지쳤어요? 아직 한참 남았는데', '내가 이럴 줄 알았지…'].map(tr),
  },
  // 퇴근: 엘리베이터 문이 닫히는 동안(run.js) 햇빛이 화면을 채우기 시작·끝 (초)
  exit: { shot: 1.3, fade: [2.9, 4.0] },
  // 시작 화면: 네 사람이 웃으며 내려다봄
  title: { faces: { 인턴: [-0.74, 0.3], 팀장: [-0.26, 0.42], 대표: [0.25, 0.4], 대리: [0.74, 0.28] }, look: [0.0, 1.7, 1.15], fov: 54, dist: 0.95, lean: 0.95 },
};

const $ = id => document.getElementById(id);

export function createEnding({ look, cam, canvas, cast, portraits, onCard }) {
  let kind = null, left = 0, res = null, shot = null, image = null, wantShot = false;
  const crowd = [];
  const box = $('result'), bShare = $('bShare'), shareLabel = bShare.textContent;
  const aim = cam.position.clone(), local = cam.position.clone();
  const light = $('exitLight'), callUi = $('call');
  const smooth = x => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  let time = 0;

  // 퇴근: 카메라는 run.js 가 움직임. 여기선 저녁 햇빛으로 덮기만
  function sunset(dt) {
    const E = ENDING.exit, was = time; time += dt;
    if (was < E.shot && time >= E.shot) wantShot = true;           // 저장용 그림 = 닫히는 문 사이로 노려보는 네 사람
    light.style.opacity = smooth((time - E.fade[0]) / (E.fade[1] - E.fade[0])).toFixed(3);
  }

  // 카메라를 먼저 돌려 놓고, 화면의 정해진 자리에 네 얼굴이 오게 몸을 통째로 옮김
  const bounds = new THREE.Box3();
  function surround(S, mood = 'angry') {
    const portrait = cam.aspect < 0.75;
    const t = Math.tan(S.fov * Math.PI / 360) * (portrait ? 1 : Math.max(1, 1.2 / Math.max(0.7, cam.aspect)));
    const fov = Math.atan(t) * 360 / Math.PI;
    look.cutTo(aim.set(...S.look), null, fov);
    look.update(0, performance.now());
    const dist = portrait ? S.dist * ENDING.near : S.dist;
    const halfH = dist * t, halfW = halfH * cam.aspect;
    for (const [key, [x, y, turn = 0]] of Object.entries(portrait ? ENDING.facesPortrait : S.faces || ENDING.faces)) {
      const c = cast[key], g = c.group;
      const face = new THREE.Vector3(x * halfW, y * halfH, -dist).applyQuaternion(cam.quaternion).add(cam.position);
      g.rotation.order = 'YXZ';
      g.rotation.set(S.lean, Math.atan2(cam.position.x - face.x, cam.position.z - face.z) + (portrait ? turn : 0), 0);
      g.position.set(0, 0, 0); g.visible = true;
      c.react(null); c.react(mood); c.lowerCup?.(true);
      c.head.rotation.set(0, 0, 0);
      g.updateMatrixWorld(true);
      const mid = bounds.setFromObject(c.head).getCenter(local);   // 머리 가운데를 먼저 잰 뒤
      g.position.copy(face).sub(mid);                              // 그 자리에 오게 옮김
      crowd.push(c);
    }
  }

  // 번아웃: 컷. 뒤로 젖혀 올려다보는 시선에 네 명이 내려다봄
  function loom() {
    const B = ENDING.burn;
    surround(B);
    look.drift({ roll: B.tilt }, ENDING.hold.burnout);
  }

  function showCard() {
    $('rLine').textContent = res.line;
    $('rTime').textContent = `${res.dayName} ${formatTime(res.hour)} · ${res.title}`;
    $('rType').textContent = res.type.name;
    $('rTypeLine').textContent = res.type.line;
    $('rScore').textContent = res.score;
    $('rWeek').textContent = trf('이번 주 {n} / 500점', { n: res.week }) + (res.record ? ` · ${tr('새 기록!')}` : '');
    $('rRate').textContent = `${res.rate}%`;
    $('rAccepted').textContent = trf('{n}건', { n: res.accepted });
    $('rWork').textContent = `${res.wins}/${res.tries}`;
    $('rTitles').textContent = trf(res.fresh ? '새 칭호 획득! {n}/{m}' : '모은 칭호 {n}/{m}', { n: res.titles, m: TITLES.length });
    $('rTitles').classList.toggle('fresh', !!res.fresh);
    $('rAfter').replaceChildren(...res.after.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
    $('rAfterBox').hidden = !res.after.length;
    $('rComments').replaceChildren(...res.comments.map(commentItem));
    bShare.textContent = shareLabel;
    $('rCheer').hidden = kind !== 'success'; $('rCheer').textContent = tr(res.day === 4 ? '드디어 주말입니다' : '오늘도 수고하셨습니다');
    if (kind === 'burnout') { callUi.classList.remove('on'); callUi.classList.add('gone'); }
    box.hidden = false;
    document.body.classList.add('result');
    $('bAgain').focus({ preventScroll: true });
    onCard?.(res);
    // 결과 카드는 위(칭호)부터 보이게. 버튼 포커스·랭킹 줄 추가로 아래로 내려가 있는 것을 되돌림
    box.scrollTop = 0;
    requestAnimationFrame(() => { box.scrollTop = 0; });
    if (shot) buildImage(); else wantShot = true;     // 다음 화면을 그린 직후 장면을 찍어 저장용 그림을 만듦
  }

  // 댓글 한 칸: 얼굴 + 이름 + 한마디 + 좋아요
  function commentItem(c, i) {
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    const li = el('li'), body = el('div'), who = el('span', 'who', c.name);
    const face = el('img'); face.src = portraits[c.who][c.mood].toDataURL(); face.alt = '';
    if (i === 0) who.prepend(el('b', '', 'BEST'));
    body.append(who, el('p', 'text', c.text), el('small', '', `👍 ${c.likes}`));
    li.append(face, body);
    return li;
  }

  function buildImage() {
    const mine = shot;
    makeImage().then(b => { if (shot === mine) image = b; });
  }

  /* 저장·공유용 그림 (1080×1350): 위 = 엔딩 장면, 가운데 = 칭호, 아래 = 동료들의 한 줄 평 */
  async function makeImage() {
    // 한글 글꼴은 글자 묶음별로 나눠 받으므로, 그림에 쓸 글자를 모두 알려 줘야 중간에 다른 글꼴이 섞이지 않음
    const used = [res.title, res.type.name, res.type.line, ...res.comments.map(m => m.name + m.text), '동료들의 한 줄 평 하겠습니다 · 5분만 게임 거절률 점월화수목금요일 오전 오후 ' + tr('동료들의 한 줄 평') + tr('하겠습니다 · 5분만 게임') + tr('거절률')].join('');
    await Promise.all([document.fonts.load('80px "Do Hyeon"', used), document.fonts.load('700 30px "Noto Sans KR"', used)]).catch(() => {});
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const g = c.getContext('2d');
    g.fillStyle = '#f4f1eb'; g.fillRect(0, 0, 1080, 1350);
    // 장면: 가운데를 잘라 채움
    const H = 400, s = Math.max(1080 / shot.width, H / shot.height);
    g.save(); g.beginPath(); g.rect(0, 0, 1080, H); g.clip();
    g.drawImage(shot, (1080 - shot.width * s) / 2, (H - shot.height * s) / 2, shot.width * s, shot.height * s);
    g.restore();

    g.textBaseline = 'alphabetic';
    const write = (text, x, y, size, color, font = 'Do Hyeon', max = 1010 - x) => {
      const set = n => { g.font = `${font === 'Do Hyeon' ? '' : '700 '}${n}px "${font}", sans-serif`; };
      set(size);
      while (size > 18 && g.measureText(text).width > max) set(size -= 2);
      g.fillStyle = color; g.fillText(text, x, y);
    };
    write(trf('{day} {time} {title} · {s}점', { day: res.dayName, time: formatTime(res.hour), title: res.title, s: res.score }), 70, 465, 32, '#6b665e', 'Noto Sans KR');
    write(res.type.name, 70, 570, 100, '#1d1d1f');
    write(res.type.line, 70, 635, 36, '#4a4640', 'Noto Sans KR');
    g.fillStyle = '#fff'; g.fillRect(40, 675, 1000, 590);
    write(tr('동료들의 한 줄 평'), 70, 730, 38, '#1d1d1f');
    g.fillStyle = '#1d1d1f'; g.fillRect(70, 750, 940, 3);
    res.comments.forEach((m, i) => {
      const y = 770 + i * 122;
      g.save(); g.beginPath(); g.arc(120, y + 58, 48, 0, 7); g.clip();
      g.drawImage(portraits[m.who][m.mood], 72, y + 10, 96, 96);
      g.restore();
      write(`${i ? '' : 'BEST · '}${m.name}  👍 ${m.likes}`, 190, y + 44, 26, '#6b665e', 'Noto Sans KR');
      write(m.text, 190, y + 88, 32, '#1d1d1f', 'Noto Sans KR');
    });
    write(tr('하겠습니다 · 5분만 게임'), 70, 1318, 32, '#8a857c');
    return new Promise(done => c.toBlob(done, 'image/png'));
  }

  const FILE = tr('하겠습니다-결과.png');
  $('bSave').addEventListener('click', () => {
    if (!image) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(image); a.download = FILE; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  bShare.addEventListener('click', async () => {
    const text = trf('[하겠습니다] {day} {time} {title} · 나는 “{type}” ({s}점)', { day: res.dayName, time: formatTime(res.hour), title: res.title, type: res.type.name, s: res.score });
    const url = location.origin + location.pathname;
    try {
      const file = image && new File([image], FILE, { type: 'image/png' });
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${text}\n${url}` });
      else if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); bShare.textContent = tr('복사했어요'); }
    } catch (e) {
      if (e.name !== 'AbortError') bShare.textContent = tr('공유할 수 없어요');
    }
  });

  return {
    get kind() { return kind; },
    get staring() { return crowd.length > 0; },   // 사람들이 둘러선 장면 (찍힘·번아웃 후반)

    // 시작 화면 뒤에 네 사람을 세워 둠
    title() { this.reset(); surround(ENDING.title, 'yes'); },

    // result = game.result()
    start(result) {
      this.reset(); res = result; kind = res.ending; left = ENDING.hold[kind]; shot = image = null;
      document.body.classList.add('ending', kind);
      if (kind === 'marked') surround(ENDING.marked);
      else if (kind === 'burnout') loom();
      else time = 0;
    },

    update(dt) {
      for (const c of crowd) {
        c.update(cam, dt);
        c.group.worldToLocal(cam.getWorldPosition(local)).sub(c.head.position);
        const hy = Math.max(-0.7, Math.min(0.7, Math.atan2(local.x, local.z)));
        const hx = Math.max(-1.2, Math.min(0.5, Math.atan2(-local.y, Math.hypot(local.x, local.z)))) + 0.04;
        c.head.rotation.set(hx + c.pose.hx, hy + c.pose.hy, c.pose.hz);
      }
      if (!kind) return;
      if (kind === 'success') sunset(dt);
      if (left > 0 && (left -= dt) <= 0) showCard();
    },

    // 화면을 그린 직후에 부름 (같은 순간이 아니면 WebGL 화면은 읽히지 않음)
    afterRender() {
      if (!wantShot) return;
      wantShot = false;
      shot = document.createElement('canvas'); shot.width = canvas.width; shot.height = canvas.height;
      shot.getContext('2d').drawImage(canvas, 0, 0);
      if (!box.hidden) buildImage();
    },

    reset() {
      for (const c of crowd) { c.group.visible = false; c.react(null); c.lowerCup?.(false); c.group.rotation.set(0, 0, 0); c.group.rotation.order = 'XYZ'; }
      crowd.length = 0;
      document.body.classList.remove('ending', 'result', 'marked', 'burnout', 'success');
      box.hidden = true;
      light.style.opacity = 0;
      if (kind === 'success' || kind === 'burnout') { callUi.classList.remove('on'); callUi.classList.add('gone'); }
      kind = null; res = shot = image = null; wantShot = false;
    },
  };
}
