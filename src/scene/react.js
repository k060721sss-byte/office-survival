// 반응 표정·몸짓 (HANDOFF 2-3). 정답 표시가 아니라 "그 사람의 기분"일 뿐이다.
// 인물마다 반응이 다르다 (HANDOFF 4장 표) → STYLES[스타일][yes|no|timeout] = 시간 t(초)를 받아 표정 값을 돌려주는 함수.
// 표정 값 (모두 0이 평소 얼굴):
//   browIn  눈썹 안쪽 끝이 내려감(+, 찌푸림) / 올라감(-, 난감)   browUp 눈썹 전체 높이
//   smile   입꼬리 올라감(+) / 내려감(-)      open  입 벌림(한숨)
//   squint  윗눈꺼풀 내려옴(째려봄)           cheek 아랫눈꺼풀·볼 올라감(웃는 눈)
//   pout    입 삐죽        thumb 엄지척 팔
//   grin    귀까지 찢어지는 웃음 (윗니·아랫니)     grit 이를 악묾(0.5 넘으면)
//   pin     눈동자가 점처럼 작아짐                 shadow 눈가·이마에 그늘
//   flush   얼굴이 거무스름하게 달아오름           lunge 얼굴을 들이밂 (m)
//   hx hy hz 고개 끄덕(+ = 숙임) · 돌림(+ = 그 사람 기준 왼쪽) · 갸웃   lift 어깨·몸이 들썩 (m)
//   off     얼굴이 어긋남: 짝짝이 눈·따로 노는 눈동자·비뚤게 붙은 입·눈썹
//   void    눈이 새까맣게 차오름 (흰자가 검어지고 동공이 번짐)     stretch 얼굴이 세로로 늘어남 (AI 왜곡)
//   roll    눈동자가 위로 뒤집혀 흰자만      slit 세로로 찢어진 동공      swell 한쪽 눈만 부풂
//   slide   한쪽 눈이 얼굴 위로 흘러내림     blood 충혈(눈가·흰자가 붉음) smear 얼굴 그림이 영상 깨지듯 띠로 어긋남
//   (거절 때만) off 를 직접 적으면 얼굴 어긋남 배율로 씀 (0 = 멀쩡한 얼굴, 웃는 척할 때)
// 안 적은 값은 0.

export const NEUTRAL = { browIn: 0, browUp: 0, smile: 0, open: 0, squint: 0, cheek: 0, hx: 0, hy: 0, hz: 0, lift: 0, pout: 0, thumb: 0, grin: 0, grit: 0, pin: 0, shadow: 0, flush: 0, lunge: 0, off: 0, void: 0, stretch: 0, roll: 0, slit: 0, swell: 0, slide: 0, blood: 0, smear: 0 };

// 느낌 조절: 잘 만든 공포가 아니라 "AI 영상이 어설프게 만들어진 것 같은" 이상함 (사용자 확정)
export const FEEL = {
  step: 0.13,      // 표정·고개가 이 간격(초)으로 뚝뚝 끊겨 바뀜. 클수록 투박
  off: 0.9,        // 수락·거절 때 얼굴이 어긋나는 정도 0~1
  // 아래는 STYLES 값에 곱하는 세기 (1 = 대놓고 무서움)
  scale: { grin: 0.5, shadow: 0.3, pin: 0.35, flush: 0.35, lunge: 0.65, hz: 0.85 },
  wide: 0.55,      // 눈 부릅뜨는 정도 (squint 음수에 곱함)
  // 거절: 호러 얼굴이 아니라 "현실에서 저러면 소름" 수준 (사용자 확정: 무서움은 얼굴보다 상황에서). 거절 때만 위 scale·wide 대신 이 값
  noScale: { grin: 0.6, shadow: 0.55, pin: 0.45, flush: 0.6, lunge: 1, hz: 1 },
  noWide: 0.8,
  noOff: 0.6,      // 거절 때 얼굴 어긋남
};

const ease = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const bump = (t, a, b) => Math.sin(Math.PI * Math.max(0, Math.min(1, (t - a) / (b - a))));   // a~b 동안 한 번 올라갔다 내려옴
const pop = (t, d = 0.22) => { const u = Math.min(1, t / d) - 1; return 1 + 3 * u * u * u + 2 * u * u; };  // 확 바뀌었다 살짝 되돌아옴
const quake = (t, a = 0.07) => a * Math.sin(t * 42) * Math.max(0, 1 - t / 1.6);                       // 부들부들
const twitch = (t, at, a) => (t >= at && t < at + 0.15 ? a : 0);                                      // 고개가 뚝 꺾였다 돌아옴
const frac = x => x - Math.floor(x);
const flash = (t, x) => Math.abs(t - x) < FEEL.step / 2;    // 딱 한 칸(약 0.13초)만 → 찰나에 다른 얼굴
// 프레임이 튀듯 가끔 엉뚱한 값으로 한 칸 튐 (t는 이미 FEEL.step 단위로 끊긴 값). p = 튀는 확률, from 초 뒤부터
const glitch = (t, a, p = 0.22, from = 0.3, seed = 1) => {
  if (t < from) return 0;
  const h = frac(Math.sin(Math.round(t / FEEL.step) * 91.7 + seed * 13.1) * 43758.5);
  return h < p ? (frac(h * 977.3) * 2 - 1) * a : 0;
};

export const STYLES = {
  // 반응 방향: 기뻐도 싫어도 "살짝 무섭게". 눈은 웃지 않고(크게 뜬 채 작은 눈동자), 움직임은 느리다가 가끔 뚝.
  // 대표: 거절 → 그늘진 얼굴로 미동 없이 응시하며 서서히 다가옴 / 수락 → 눈은 그대로인데 입만 천천히 길게 웃음
  ceo: {
    // 거절 → 웃음기 하나 없이 미동도 않고 응시, 눈이 서서히 새까맣게 차오르며 얼굴이 천천히 다가옴. 끝에 입꼬리만 비죽
    // 거절 → 웃음기 없이 미동도 않고 한참 응시하다가, 끝에 입꼬리만 살짝 비죽 (화내지 않아서 더 소름)
    no: t => {
      const k = ease(t, 0, 0.3), late = ease(t, 1.4, 2.2);
      return { browIn: 0.25 * k, smile: -0.35 * k + 0.6 * late, squint: -0.5 * k + 0.2 * late, shadow: 0.6 * k, hx: 0.12 * k, lunge: 0.06 * ease(t, 0.2, 2.2) };
    },
    yes: t => {
      const k = ease(t, 0.15, 1.4);
      return { grin: 0.7 * k, smile: 0.8 * k, squint: -0.7 * ease(t, 0, 0.3), pin: 0.8 * k, shadow: 0.7 * k,
        hx: 0.22 * bump(t, 0.5, 1.7) + 0.08 * k, hz: 0.1 * k, lunge: 0.05 * k };
    },
    timeout: t => {
      const k = ease(t, 0, 0.9);
      return { browUp: 0.6 * k, smile: -0.2 * k, squint: 0.2 * k, hz: -0.07 * k };
    },
  },

  // 박 대리: 거절 → 표정이 싹 사라지고 고개가 천천히 옆으로 꺾임 / 수락 → 눈 크게 뜬 채 입만 웃으며 엄지척
  daeri: {
    // 거절 → 표정이 싹 지워지고, 목이 사람이 꺾일 수 없는 데까지 뚝뚝 끊기며 옆으로 꺾임. 꺾인 채 계속 응시
    // 거절 → 웃던 얼굴이 싹 지워지고, 고개를 살짝 갸웃한 채 말없이 쳐다봄
    no: t => {
      const k = pop(t, 0.12), tilt = ease(t, 0.3, 1);
      return { squint: -0.5 * k, cheek: -0.2 * k, shadow: 0.5 * k, smile: -0.15 * k, browUp: 0.25 * k, hz: -0.22 * tilt, hx: 0.06 * tilt, lunge: 0.04 * tilt };
    },
    yes: t => {
      const k = ease(t, 0, 0.9);
      return { thumb: ease(t, 0, 0.3), grin: 0.85 * k, smile: k, squint: -ease(t, 0, 0.25), cheek: -0.3 * k, pin: 0.85 * k,
        shadow: 0.4 * k, browUp: 0.6 * k, hz: 0.28 * k, lunge: 0.05 * k };
    },
    timeout: t => {
      const k = ease(t, 0, 0.3);
      return { browUp: 0.8 * k, open: 0.35 * k, smile: -0.2 * k, squint: -0.15 * k, hz: 0.16 * k };
    },
  },

  // 인턴: 거절 → 고개를 떨군 채 눈만 치켜뜸, 입이 벌어진 채 굳음 / 수락 → 점점 커지는 과한 웃음으로 바짝 다가옴
  intern: {
    // 거절 → 고개를 떨군 채 눈만 치켜뜨고, 입이 턱이 빠진 듯 점점 크게 벌어짐. 얼굴이 아래로 늘어지며 부들부들
    // 거절 → 고개를 떨군 채 눈만 치켜뜨고 입을 꾹 (울먹)
    no: t => {
      const k = ease(t, 0, 0.35), slow = ease(t, 0.3, 1.8);
      return { browIn: -0.8 * k, smile: -0.6 * k, pout: 0.6 * slow, squint: -0.4 * k, shadow: 0.4 * k, hx: 0.3 * slow, hz: 0.08 * slow + quake(t, 0.015) };
    },
    yes: t => {
      const k = ease(t, 0.05, 1.3);
      return {
        grin: 1.15 * k, smile: 1.2 * k, squint: -pop(t), cheek: -0.4 * k, pin: k, browUp: 1.1 * pop(t), shadow: 0.35 * k,
        hz: -0.16 * k + quake(t, 0.02), lunge: 0.1 * k,
      };
    },
    timeout: t => {
      const k = ease(t, 0, 0.3);
      return { browIn: -0.7 * k, browUp: 0.3 * k, open: 0.25 * k, smile: -0.3 * k, hx: 0.08 * k, hy: 0.1 * Math.sin(t * 5) * k };   // 눈치 보며 두리번
    },
  },

  // 김 팀장: 거절 → 이를 악물고 눈을 부릅뜬 채 들이밂 / 수락 → 이를 전부 드러내며 천천히 씩
  boss: {
    // 거절 → 이를 으스러지게 악물고 눈을 부릅뜬 채, 고개가 경련하듯 튀며 코앞까지 들이밂
    // 거절 → 이를 악물고 눈을 부릅뜬 채 노려보며 한 걸음 들이밂, 얼굴이 벌게짐
    no: t => {
      const k = pop(t), slow = ease(t, 0.1, 1.8);
      return { browIn: 1.1 * k, smile: -0.7 * k, grit: k, squint: -0.6 * k, shadow: 0.6 * k, flush: 0.8 * slow, hx: 0.12 * k, hz: quake(t, 0.03), lunge: 0.05 * k + 0.06 * slow };
    },
    yes: t => {
      const k = ease(t, 0.1, 1.5);
      return {
        grin: k, smile: 1.15 * k, squint: -0.75 * ease(t, 0, 0.3), cheek: -0.2 * k, pin: 0.9 * k, browUp: 0.5 * k, shadow: 0.65 * k,
        hx: 0.12 * k, hz: 0.24 * k + twitch(t, 1.65, 0.1), lunge: 0.075 * k,
      };
    },
    // 시간 안에 대답 안 함: 어이없다는 듯 고개를 갸웃, 입이 삐뚤
    timeout: t => {
      const k = ease(t, 0, 0.35);
      return {
        browIn: -0.5 * k, browUp: 0.5 * k, smile: -0.3 * k, open: 0.2 * bump(t, 0.4, 1.1),
        squint: 0.3 * k, cheek: 0, hx: -0.05 * k, hy: 0.12 * k, hz: -0.12 * k, lift: 0,
      };
    },
  },
};

// 거절 반응 추가 조합. 거절할 때마다 STYLES.no 와 아래 것들 중 하나가 무작위로 나옴 (같은 사람이면 직전 것은 피함)
// 전부 "현실에서 있을 법한" 표정: 웃다가 정색, 헛웃음, 한숨, 눈 피하기. 기괴한 얼굴 변형(흰자만·세로 동공·충혈 등)은 쓰지 않음
const FAKE = { smile: 0.7, cheek: 0.6, squint: 0.25, browUp: 0.35, off: 0 };   // 웃는 척 (멀쩡한 얼굴)
const blank = (t, from) => ({ smile: -0.1, squint: -0.45 * pop(t - from, 0.1), shadow: 0.5, browIn: 0.1 });   // 한 프레임에 정색
export const NO_MORE = {
  ceo: [
    // 허허 웃다가 한 프레임에 정색, 그대로 응시
    t => t < 0.6 ? { ...FAKE, hx: -0.05 } : { ...blank(t, 0.6), hx: 0.1, lunge: 0.05 * ease(t, 0.6, 2) },
    // 어이없다는 듯 코웃음 → 고개를 천천히 돌려 외면
    t => ({ smile: 0.3 * bump(t, 0, 0.7) - 0.2 * ease(t, 0.7, 1), browUp: 0.3, squint: 0.3, hy: 0.35 * ease(t, 0.6, 1.6), hx: -0.05, shadow: 0.4 }),
  ],
  boss: [
    // "허…" 헛웃음 → 고개를 뒤로 젖히며 한숨
    t => ({ smile: 0.35 * bump(t, 0, 0.8), open: 0.45 * bump(t, 0.6, 1.6), browIn: -0.4, browUp: 0.5, squint: 0.2, hx: -0.18 * bump(t, 0.5, 1.8), hz: 0.08, flush: 0.4 * ease(t, 0, 1.2) }),
    // 웃으며 듣다가 한 프레임에 정색 → 노려봄
    t => t < 0.55 ? { ...FAKE, smile: 0.9 } : { ...blank(t, 0.55), browIn: 0.9, grit: 0.6, flush: 0.5, lunge: 0.06 },
  ],
  daeri: [
    // 해맑게 웃다가 한 프레임에 정색
    t => t < 0.5 ? { ...FAKE, smile: 0.85, browUp: 0.6, hz: 0.1 } : { ...blank(t, 0.5), hz: -0.12 },
    // 입은 웃는데 눈은 안 웃음 ("아~ 네네~")
    t => { const k = ease(t, 0, 0.3); return { smile: 0.55 * k, cheek: -0.2 * k, squint: -0.35 * k, shadow: 0.4 * k, hz: 0.12 * k, hx: 0.05 * k }; },
  ],
  intern: [
    // 해맑게 웃다가 한 프레임에 굳음
    t => t < 0.5 ? { ...FAKE, smile: 0.85, browUp: 0.6, hz: 0.1 } : { ...blank(t, 0.5), browIn: -0.5, pout: 0.3 },
    // 시선을 피하며 입술을 깨묾
    t => { const k = ease(t, 0, 0.4); return { browIn: -0.7 * k, smile: -0.4 * k, pout: 0.5 * k, hy: -0.3 * ease(t, 0.3, 1), hx: 0.2 * k, squint: 0.2 * k }; },
  ],
};

// 화난 얼굴 (게임오버 엔딩용: 반응 kind 'angry'). 눈썹을 찌푸리고 이를 악물고 째려봄. 사람마다 세기만 조금씩 다름
const ANGRY_GRIT = { ceo: 0.9, boss: 1, daeri: 0.8, intern: 0.75 };
const angry = (style, t) => {
  const k = pop(t, 0.15);
  return { browIn: 1.2 * k, smile: -0.9 * k, grit: (ANGRY_GRIT[style] ?? 0.8) * k, squint: -0.5 * k, shadow: 0.55 * k, flush: 0.8 * ease(t, 0, 1.2),
    hx: 0.1 * k, hz: quake(t, 0.02), lunge: 0.04 * k };
};

// 지금 표정 상태를 부드럽게 따라가게 하는 도우미. 인물 파일에서 만들어 매 프레임 update.
export function createExpression(style) {
  const cur = { ...NEUTRAL };
  let kind = null, t = 0, fade = 0, power = 1;
  const noPool = [STYLES[style].no, ...(NO_MORE[style] || [])];
  let noFn = noPool[0], noLast = -1;
  return {
    cur,
    get kind() { return kind; },
    // kind = 'yes' | 'no' | 'timeout' | null(평소 얼굴로). pow = 세기 0~1 (0.3 = 가볍게 / 1 = 최대. 거절이 눈치에 미치는 정도만큼 표정이 썩음)
    set(k, pow = 1) {
      if (!k) { fade = 0; return; }
      kind = k; t = 0; fade = 1; power = pow;
      if (k === 'no') {                                           // 거절 조합 무작위 (직전 것 빼고)
        let i; do i = Math.floor(Math.random() * noPool.length); while (noPool.length > 1 && i === noLast);
        noLast = i; noFn = noPool[i];
      }
    },
    pick(i) { noLast = i; noFn = noPool[i]; },                    // 개발 확인용: 특정 조합 고정
    update(dt) {
      t += dt;
      const strong = kind === 'yes' || kind === 'no' || kind === 'angry';
      const at = Math.floor(t / FEEL.step) * FEEL.step;             // 끊어 읽기 → 뚝뚝 바뀜
      const target = kind === 'angry' ? angry(style, at) : kind === 'no' ? noFn(at) : kind ? STYLES[style][kind](at) : NEUTRAL;
      const k = fade ? 1 : Math.min(1, dt * 3);                     // 나타날 땐 중간 과정 없이 툭, 돌아올 땐 서서히
      const no = kind === 'no' || kind === 'angry', scale = no ? FEEL.noScale : FEEL.scale;
      for (const key in cur) {
        let v = (target[key] ?? 0) * (scale[key] ?? 1) * (strong && key !== 'thumb' ? (no ? 0.65 + 0.35 * power : 0.4 + 0.6 * power) : 1);   // 거절은 약해도 충분히 섬뜩하게
        if (key === 'squint' && v < 0) v *= no ? FEEL.noWide : FEEL.wide;
        if (key === 'off') v = strong && at > 0 ? (no ? FEEL.noOff * (target.off ?? 1) : FEEL.off) * (Math.floor(at / FEEL.step) % 5 === 3 ? 0.55 : 1) : 0;  // 가끔 제자리로 튀었다 다시 어긋남
        cur[key] += (v * fade - cur[key]) * k;
      }
      if (!fade && Object.values(cur).reduce((a, v) => a + Math.abs(v), 0) < 0.02) kind = null;
    },
  };
}
