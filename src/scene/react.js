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
// 안 적은 값은 0.

export const NEUTRAL = { browIn: 0, browUp: 0, smile: 0, open: 0, squint: 0, cheek: 0, hx: 0, hy: 0, hz: 0, lift: 0, pout: 0, thumb: 0, grin: 0, grit: 0, pin: 0, shadow: 0, flush: 0, lunge: 0, off: 0 };

// 느낌 조절: 잘 만든 공포가 아니라 "AI 영상이 어설프게 만들어진 것 같은" 이상함 (사용자 확정)
export const FEEL = {
  step: 0.13,      // 표정·고개가 이 간격(초)으로 뚝뚝 끊겨 바뀜. 클수록 투박
  off: 0.9,        // 수락·거절 때 얼굴이 어긋나는 정도 0~1
  // 아래는 STYLES 값에 곱하는 세기 (1 = 대놓고 무서움)
  scale: { grin: 0.5, shadow: 0.3, pin: 0.35, flush: 0.35, lunge: 0.65, hz: 0.85 },
  wide: 0.55,      // 눈 부릅뜨는 정도 (squint 음수에 곱함)
};

const ease = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const bump = (t, a, b) => Math.sin(Math.PI * Math.max(0, Math.min(1, (t - a) / (b - a))));   // a~b 동안 한 번 올라갔다 내려옴
const pop = (t, d = 0.22) => { const u = Math.min(1, t / d) - 1; return 1 + 3 * u * u * u + 2 * u * u; };  // 확 바뀌었다 살짝 되돌아옴
const quake = (t, a = 0.07) => a * Math.sin(t * 42) * Math.max(0, 1 - t / 1.6);                       // 부들부들
const twitch = (t, at, a) => (t >= at && t < at + 0.15 ? a : 0);                                      // 고개가 뚝 꺾였다 돌아옴

export const STYLES = {
  // 반응 방향: 기뻐도 싫어도 "살짝 무섭게". 눈은 웃지 않고(크게 뜬 채 작은 눈동자), 움직임은 느리다가 가끔 뚝.
  // 대표: 거절 → 그늘진 얼굴로 미동 없이 응시하며 서서히 다가옴 / 수락 → 눈은 그대로인데 입만 천천히 길게 웃음
  ceo: {
    no: t => {
      const k = ease(t, 0, 0.3), slow = ease(t, 0.2, 2.1);
      return { browIn: 0.5 * k, smile: -0.6 * k, squint: -0.8 * k, pin: k, shadow: k,
        hx: 0.2 * k, lunge: 0.09 * slow };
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
    no: t => {
      const k = pop(t, 0.12), slow = ease(t, 0.3, 1.8);
      return {
        squint: -0.9 * k, cheek: -0.4 * k, pin: k, shadow: 0.85 * k, smile: -0.15 * k, browUp: 0.15 * k,
        hz: -0.38 * slow + twitch(t, 1.5, -0.12), lunge: 0.06 * slow,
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
    no: t => {
      const k = ease(t, 0, 0.35), slow = ease(t, 0.3, 1.9);
      return {
        browIn: -0.7 * k, smile: -0.8 * k, open: 0.3 * slow, squint: -k, cheek: -0.4 * k, pin: k, shadow: k,
        hx: 0.3 * slow, hz: 0.12 * slow + quake(t, 0.025), lunge: 0.04 * slow,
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
    no: t => {
      const k = pop(t), slow = ease(t, 0.1, 1.8);
      return {
        browIn: 1.25 * k, smile: -0.8 * k, grit: k, squint: -0.9 * k, pin: k, shadow: 0.9 * k, flush: 0.8 * slow,
        hx: 0.16 * k, hz: quake(t, 0.05) + twitch(t, 1.4, 0.14), lunge: 0.04 * k + 0.07 * slow,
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

// 지금 표정 상태를 부드럽게 따라가게 하는 도우미. 인물 파일에서 만들어 매 프레임 update.
export function createExpression(style) {
  const cur = { ...NEUTRAL };
  let kind = null, t = 0, fade = 0, power = 1;
  return {
    cur,
    get kind() { return kind; },
    // kind = 'yes' | 'no' | 'timeout' | null(평소 얼굴로). pow = 세기 0~1 (0.3 = 가볍게 / 1 = 최대. 거절이 눈치에 미치는 정도만큼 표정이 썩음)
    set(k, pow = 1) { if (k) { kind = k; t = 0; fade = 1; power = pow; } else fade = 0; },
    update(dt) {
      t += dt;
      const strong = kind === 'yes' || kind === 'no';
      const at = Math.floor(t / FEEL.step) * FEEL.step;             // 끊어 읽기 → 뚝뚝 바뀜
      const target = kind ? STYLES[style][kind](at) : NEUTRAL;
      const k = fade ? 1 : Math.min(1, dt * 3);                     // 나타날 땐 중간 과정 없이 툭, 돌아올 땐 서서히
      for (const key in cur) {
        let v = (target[key] ?? 0) * (FEEL.scale[key] ?? 1) * (strong ? 0.4 + 0.6 * power : 1);
        if (key === 'squint' && v < 0) v *= FEEL.wide;
        if (key === 'off') v = strong && at > 0 ? FEEL.off * (Math.floor(at / FEEL.step) % 5 === 3 ? 0.55 : 1) : 0;  // 가끔 제자리로 튀었다 다시 어긋남
        cur[key] += (v * fade - cur[key]) * k;
      }
      if (!fade && Object.values(cur).reduce((a, v) => a + Math.abs(v), 0) < 0.02) kind = null;
    },
  };
}
