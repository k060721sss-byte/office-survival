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
  // 거절은 더 섬뜩하게 (사용자 요청): 거절 때만 위 scale·wide 대신 이 값
  noScale: { grin: 0.8, shadow: 1, pin: 1, flush: 0.8, lunge: 1.25, hz: 1.15 },
  noWide: 1,
  noOff: 1.15,     // 거절 때 얼굴 어긋남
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
    no: t => {
      const k = ease(t, 0, 0.3), slow = ease(t, 0.2, 2.3), late = ease(t, 1.3, 2.2);
      return { browIn: 0.35 * k, smile: -0.5 * k + 0.75 * late, squint: -0.9 * k, pin: k * (1 - slow), void: slow, shadow: k,
        hx: 0.24 * k, hz: glitch(t, 0.18, 0.12, 0.9, 1), lunge: 0.16 * slow, stretch: 0.5 * slow };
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
    no: t => {
      const k = pop(t, 0.12), snap = Math.min(1, Math.floor(ease(t, 0.25, 1.4) * 5) / 4);   // 네 번에 나눠 뚝, 뚝
      return {
        squint: -1 * k, cheek: -0.4 * k, pin: k, void: 0.55 * ease(t, 0.8, 1.8), shadow: k, smile: -0.1 * k, browUp: 0.2 * k,
        hz: -0.95 * snap + twitch(t, 1.6, 0.2) + glitch(t, 0.12, 0.15, 1.5, 2), hx: 0.12 * snap, lunge: 0.1 * snap,
      };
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
    no: t => {
      const k = ease(t, 0, 0.35), slow = ease(t, 0.3, 2.1);
      return {
        browIn: -0.8 * k, smile: -0.9 * k, open: 0.3 * k + 1.5 * slow, squint: -k, cheek: -0.4 * k, pin: k, void: 0.7 * ease(t, 0.6, 2), shadow: k,
        hx: 0.36 * slow, hz: 0.16 * slow + quake(t, 0.04) + glitch(t, 0.1, 0.18, 0.6, 3), lunge: 0.09 * slow, stretch: 0.8 * slow,
      };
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
    no: t => {
      const k = pop(t), slow = ease(t, 0.1, 1.8);
      return {
        browIn: 1.35 * k, smile: -0.9 * k, grit: k, squint: -k, pin: k, void: 0.3 * slow, shadow: k, flush: 1.1 * slow,
        hx: 0.2 * k + glitch(t, 0.12, 0.2, 0.4, 4), hz: quake(t, 0.08) + twitch(t, 1.1, 0.2) + glitch(t, 0.22, 0.22, 0.4, 5),
        lunge: 0.06 * k + 0.12 * slow, stretch: 0.25 * slow,
      };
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
const FAKE = { smile: 0.7, cheek: 0.6, squint: 0.25, browUp: 0.35, off: 0 };   // 웃는 척 (멀쩡한 얼굴)
export const NO_MORE = {
  ceo: [
    // 허허 웃다가 한 프레임에 정색 → 한쪽 눈만 천천히 부풀어 오름
    t => t < 0.55 ? { ...FAKE, hx: -0.05 } : {
      smile: -0.15, squint: -1, pin: 1, shadow: 1, browIn: 0.2, swell: ease(t, 0.7, 2), hx: 0.16, lunge: 0.06 * ease(t, 0.55, 2),
    },
    // 눈동자가 위로 뒤집혀 흰자만 남은 채, 입만 천천히 웃음
    t => {
      const k = ease(t, 0, 0.3), r = ease(t, 0.35, 1.1);
      return { squint: -0.6 * k, roll: r, smile: 0.4 * r, grin: 0.6 * ease(t, 0.9, 1.8), shadow: k, hx: 0.28 * k,
        lunge: 0.12 * ease(t, 0.3, 2), stretch: 0.35 * r, hz: glitch(t, 0.12, 0.12, 0.8, 8) };
    },
  ],
  boss: [
    // 눈이 시뻘겋게 충혈되며 이를 악묾. 얼굴 그림이 영상 깨지듯 지직
    t => {
      const k = pop(t), slow = ease(t, 0.1, 1.6);
      return { browIn: 1.2 * k, grit: k, smile: -0.8 * k, squint: -k, pin: k, blood: ease(t, 0, 0.8), shadow: 0.8 * k, flush: 0.9 * slow,
        smear: Math.abs(glitch(t, 1, 0.45, 0.25, 6)), hz: quake(t, 0.06), lunge: 0.04 * k + 0.1 * slow };
    },
    // 이 악물고 노려보다가 갑자기 눈 부릅뜬 채 활짝 웃음 (눈썹은 화난 그대로)
    t => t < 0.7
      ? { browIn: 1.3 * pop(t), grit: 1, smile: -0.9, squint: -1, pin: 1, shadow: 0.9, flush: 0.6, hz: quake(t, 0.06), off: 0.5 }
      : { grin: 1.1, smile: 1.1, squint: -1, pin: 1, blood: 0.7, browIn: 0.7, shadow: 0.9, lunge: 0.14, hz: 0.15 + twitch(t, 1.4, -0.15) },
  ],
  daeri: [
    // 고개를 살짝 꺾은 채 눈동자가 뒤집혀 흰자만. 사이사이 찰나에 찢어진 웃음
    t => (flash(t, 1.04) || flash(t, 1.69))
      ? { grin: 1.3, smile: 1.2, squint: -1, pin: 1, void: 0.8, shadow: 1, hz: -0.45, lunge: 0.12, off: 1.3 }
      : { squint: -0.8 * pop(t, 0.12), roll: ease(t, 0.3, 0.9), shadow: 1, smile: -0.1, hz: -0.45 * ease(t, 0.2, 0.8), hx: 0.08, lunge: 0.08 * ease(t, 0.2, 1.5) },
    // 눈을 크게 뜬 채 동공이 짐승처럼 세로로 찢어지고, 입은 살짝 흐뭇
    t => {
      const k = ease(t, 0, 0.25);
      return { squint: -0.7 * k, cheek: 0.9 * k, smile: 0.35 * k, slit: ease(t, 0.2, 0.8), blood: 0.35 * k, shadow: 0.8 * k, browUp: 0.5 * k,
        hx: 0.1 * k, hz: -0.15 * k + glitch(t, 0.12, 0.15, 0.6, 9), lunge: 0.1 * ease(t, 0.2, 2), off: 0.5 };
    },
  ],
  intern: [
    // 반달눈으로 웃는데 입은 턱 빠진 듯 벌어지고, 한쪽 눈이 줄줄 흘러내렸다가 뚝 제자리로
    t => {
      const k = ease(t, 0, 0.3), sl = t < 1.6 ? ease(t, 0.3, 1.5) : t < 1.75 ? 0 : 0.6 * ease(t, 1.75, 2.6);
      return { cheek: 1.2 * k, squint: 0.35 * k, open: 0.9 * ease(t, 0.2, 1.6), smile: 0.2 * k, slide: sl, shadow: 0.8 * k, browIn: -0.6 * k,
        hx: 0.2 * k, hz: 0.12 * k + quake(t, 0.03), stretch: 0.5 * ease(t, 0.3, 1.8) };
    },
    // 해맑게 웃다가 한 프레임에 정색 → 한쪽 눈이 부풀고 얼굴이 지직거림
    t => t < 0.5 ? { ...FAKE, smile: 0.85, browUp: 0.6, hz: 0.1 } : {
      smile: -0.2, squint: -1, pin: 1, void: 0.5 * ease(t, 0.8, 2), swell: ease(t, 0.6, 1.8), shadow: 1,
      smear: Math.abs(glitch(t, 0.8, 0.3, 0.6, 7)), hx: 0.25, lunge: 0.1 * ease(t, 0.5, 2),
    },
  ],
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
      const strong = kind === 'yes' || kind === 'no';
      const at = Math.floor(t / FEEL.step) * FEEL.step;             // 끊어 읽기 → 뚝뚝 바뀜
      const target = kind === 'no' ? noFn(at) : kind ? STYLES[style][kind](at) : NEUTRAL;
      const k = fade ? 1 : Math.min(1, dt * 3);                     // 나타날 땐 중간 과정 없이 툭, 돌아올 땐 서서히
      const no = kind === 'no', scale = no ? FEEL.noScale : FEEL.scale;
      for (const key in cur) {
        let v = (target[key] ?? 0) * (scale[key] ?? 1) * (strong ? (no ? 0.65 + 0.35 * power : 0.4 + 0.6 * power) : 1);   // 거절은 약해도 충분히 섬뜩하게
        if (key === 'squint' && v < 0) v *= no ? FEEL.noWide : FEEL.wide;
        if (key === 'off') v = strong && at > 0 ? (no ? FEEL.noOff * (target.off ?? 1) : FEEL.off) * (Math.floor(at / FEEL.step) % 5 === 3 ? 0.55 : 1) : 0;  // 가끔 제자리로 튀었다 다시 어긋남
        cur[key] += (v * fade - cur[key]) * k;
      }
      if (!fade && Object.values(cur).reduce((a, v) => a + Math.abs(v), 0) < 0.02) kind = null;
    },
  };
}
