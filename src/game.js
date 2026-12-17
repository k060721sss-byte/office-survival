// 게임 규칙 (HANDOFF 5장): 근무 시계, 게이지 2개, 카드 뽑기, 결과 반영. 화면(DOM)은 건드리지 않는다.
//   - 4분(240초) = 09:00 → 18:00
//   - 업무량(work): 수락하면 오름, 시간이 지나며 조금씩 줄어듦
//   - 눈치(eye):   거절하면 오름, 수락하면 조금 풀림, 가만히 있으면 서서히 가라앉음
//   - 엇갈림: 바쁠수록 거절이 덜 아프고, 눈치 보일수록 수락이 더 크게 풀림 (RULES.busy·soothe)
//   - 흐름은 물결: 출근 러시 → 숨 돌림 → … → 칼퇴 러시 (RULES.phases). 첫 부탁 몇 개는 각본(RULES.opening)
//   - 회사엔 정답이 없다: 어느 쪽을 골라도 한쪽 게이지가 오른다. 카드마다 무게(half/big/scary)와 단계(level 1~3)만 다르다
//   - 업무량 100% = 번아웃, 눈치 100% = 찍힘, 18:00까지 버티면 퇴근 성공
// 엔딩·칭호·동료 한 줄 평 문구는 cards.json 의 results.
import DATA from './cards.json';

export const RULES = {
  length: 240,        // 게임 길이 (초). 웹게임은 4분: 심심한 구간을 줄이고 한 판이 가볍게
  start: 30,        // 출근할 때 업무량·눈치가 이미 차 있는 정도 (%)
  startHour: 9, endHour: 18,
  relief: 7,          // 수락하면 눈치가 조금 내려감 (그 사람 눈치 배율을 곱함: 대표 부탁을 받아주면 더 많이)
  workDecay: 1.6,     // 업무량이 저절로 줄어드는 빠르기 (%/초)
  eyeDecay: 0.7,      // 눈치도 가만히 있으면 서서히 가라앉음 (%/초). 변화량이 큰 만큼 숨 돌릴 틈이 있어야 오르내림이 살아남
  // 엇갈림: 지금 상태에 따라 같은 선택도 값이 달라진다 (게이지가 한쪽만 치솟다 끝나지 않고 아슬아슬하게 오가게)
  //   busy  = 업무량이 높을수록 거절해도 눈치가 덜 오름 ("바쁜 거 다 아니까"). 업무 100%면 눈치 상승 × (1 - busy)
  //   soothe = 눈치가 높을수록 수락하면 눈치가 더 많이 풀림 ("그래도 해 주네"). 눈치 100%면 relief + soothe
  busy: 0.3, soothe: 8,
  // 앙금: 거절이 쌓이면 사무실이 기억한다. 거절할 때마다 앙금이 1 쌓이고(시간이 지나면 풀림), 앙금 1당 거절 때 눈치 상승이 grudge.per 만큼 커짐 (거절만 계속하는 길을 막음)
  grudge: { per: 0.06, decay: 0.1, max: 5 },
  // 협상 (가운데 버튼): 통할 확률은 사람마다 (cards.json people 의 deal). 통하면 일을 덜 받고 눈치는 조금만,
  // 안 통하면 눈치가 바로 오르고 그 사람이 화난 얼굴로 더 세게 다시 묻는다 (짧은 제한시간, 버튼 둘뿐)
  deal: {
    work: 0.4,        // 통했을 때 받는 일 = 수락할 때 업무량 × 이 값
    eye: 4,           // 통했을 때도 눈치는 조금 오름 (× 그 사람 눈치 배율)
    fail: 10,         // 안 통하면 바로 오르는 눈치 (× 그 사람 눈치 배율)
    wait: 0.9,        // 안 통한 뒤 화난 얼굴을 보여주고 다시 묻기까지 (초)
    limit: 0.75,      // 다시 물을 때 제한시간 = 지금 제한시간 × 이 값
    minLimit: 0.9,
    no: 1.1,          // 협상이 안 통했는데 끝내 거절하면 눈치 상승 × 이 값
  },
  // 오프닝 각본: 첫 부탁 몇 개는 사람·종류를 정해 둔다 (첫 30초 안에 대표까지 나와서 바로 긴장되게)
  topicCool: 120,    // 같은 주제(점심·저녁·퇴근)는 한 번 나오면 이만큼(초) 동안 다시 안 나옴
  openingLimit: 4.5, // 각본 부탁은 고르는 시간을 넉넉히 (읽으면서 공감하고 웃을 틈)
  opening: [
    { who: '팀장', type: 'half' },
    { who: '대리', type: 'big' },
    { who: '대표', type: 'scary' },
  ],
  // 시간대별 흐름 (HANDOFF 5-4를 물결로): 아침 러시 → 숨 돌림 → 오후 → 점심 뒤 폭탄 → 오후 → 칼퇴 러시.
  // until = 이 시각(초)까지, gap = 돌아선 뒤 다음 말 걸기까지(초), limit = 고르는 제한시간(초),
  // react = 고른 뒤 반응을 보여주는 시간(초), who = 말 거는 사람이 나오는 비율,
  // types = 나오는 카드 종류(같은 종류를 두 번 적으면 두 배로 자주), levels = 단계별로 나오는 비율 (1 평범 / 2 짜증 / 3 빡침)
  phases: [
    { until: 48,  gap: [1.2, 1.6], limit: 2.5,   react: 1.5, types: ['half', 'big', 'scary'],                    // 출근하자마자 몰려듦
      levels: { 1: 4, 2: 5, 3: 1 }, who: { 팀장: 4, 대리: 3, 인턴: 3 } },   // 대표는 오프닝 각본에서 한 번만
    { until: 68,  gap: [2.2, 3.6], limit: 2.2, react: 1.8, types: ['trap', 'trap', 'half', 'scary'],            // 폭풍 전 정적: 쉬운 부탁 대신 미끼(trap)와 긴 침묵
      levels: { 1: 2, 2: 1 }, who: { 팀장: 3, 대리: 4, 인턴: 3 } },
    { until: 120, gap: [2, 3.5],   limit: 2,   react: 1.8, types: ['half', 'big', 'scary', 'trap'],
      levels: { 1: 3, 2: 5, 3: 2 }, who: { 대표: 1, 팀장: 4, 대리: 3, 인턴: 2 } },
    { until: 144, gap: [0.8, 1.5], limit: 1.8, react: 1.5, types: ['half', 'big', 'scary', 'scary', 'drink'],  // 점심 뒤 폭탄
      levels: { 1: 2, 2: 5, 3: 3 }, who: { 대표: 2, 팀장: 4, 대리: 2, 인턴: 2 } },
    { until: 192, gap: [2, 3.2],   limit: 1.5, react: 1.7, types: ['half', 'big', 'scary', 'trap', 'drink'],
      levels: { 1: 4, 2: 4, 3: 2 }, who: { 대표: 2, 팀장: 4, 대리: 2, 인턴: 2 } },
    { until: 240, gap: [1, 1.6],   limit: 1,   react: 1.3, types: ['half', 'big', 'scary', 'trap', 'drink'],
      levels: { 1: 2, 2: 3, 3: 5 }, who: { 대표: 3, 팀장: 3, 대리: 2, 인턴: 2 } },
  ],
  // 긴장 조절기 (한쪽으로만): 게이지가 낮아 편해 보이면 더 무거운 부탁이 더 자주 온다. 게이지가 높다고 쉬운 부탁을 주지는 않는다
  // (위기를 넘기는 건 게임이 아니라 플레이어의 선택). 높은 쪽 게이지 calm% 이하면 압박 최대, hot% 이상이면 0
  director: { calm: 25, hot: 60, levelBoost: 1.2, gapCut: 0.35 },
  // 정적: 위기(높은 쪽 게이지가 이 값 이상)를 넘기고 나면 아무도 말을 걸지 않는 몇 초. 심장 소리만 남는 긴장 (쉬운 부탁이 아니라 침묵으로 숨 돌림)
  lull: { at: 70, extra: 2.2 },
};

const clamp = v => Math.max(0, Math.min(100, v));
const pickOne = list => list[Math.random() * list.length | 0];

// 오늘 한 행동 → 칭호 키 (cards.json results.titles). 위에서부터 먼저 맞는 것
function pickTitle(log, ending, rate) {
  const n = log.length;
  const of = type => log.filter(l => l.type === type);
  const allYes = (list, min) => list.length >= min && list.every(l => l.choice === 'yes');
  if (!n) return 'invisible';
  if (log.filter(l => l.choice === 'timeout').length / n >= 0.35) return 'deaf';
  if (ending === 'marked' && rate >= 50) return 'quitter';
  if (rate >= 75) return 'firewall';
  if (of('scary').filter(l => l.choice === 'no').length >= 2) return 'deadline';
  if (allYes(of('drink'), 2)) return 'drinker';
  if (rate <= 15 && ending === 'burnout') return 'autoyes';
  if (rate <= 15 && ending === 'success') return 'allround';
  if (ending === 'success' && rate >= 20 && rate < 55) return 'veteran';
  if (ending === 'burnout' && of('big').filter(l => l.choice === 'yes').length >= 3) return 'martyr';
  if (ending === 'burnout') return rate < 40 ? 'cortisol' : 'metafail';
  if (ending === 'marked') return rate < 30 ? 'unlucky' : 'pariah';
  if (ending === 'success' && rate >= 55) return 'escape';
  if (rate >= 50) return 'mz';
  return rate < 20 ? 'yesman' : 'survivor';
}

// 동료 네 명의 한 줄 평. mood = 얼굴 표정 (그 사람 부탁을 더 많이 거절했으면 'no')
function pickComments(log, ending, rate) {
  const tag = ending !== 'success' ? ending : rate < 30 ? 'yes' : rate >= 55 ? 'no' : 'mid';
  return Object.entries(DATA.results.comments).map(([who, lines]) => {
    const mine = log.filter(l => l.who === who);
    const no = mine.filter(l => l.choice === 'no').length, yes = mine.filter(l => l.choice === 'yes').length;
    return { who, name: DATA.people[who].name, text: pickOne(lines[tag]),
      mood: ending !== 'success' || no > yes ? 'no' : 'yes', likes: 3 + (Math.random() * Math.random() * 990 | 0) };
  }).sort((a, b) => b.likes - a.likes);      // 좋아요 많은 순 (맨 위 = BEST)
}

export function createGame() {
  const s = { t: 0, work: RULES.start, eye: RULES.start, asked: 0, refused: 0, idle: 0, topics: {}, log: [], fail: null, lull: false, grudge: 0 };   // idle = 연속 무응답 횟수
  const recent = [];        // 최근에 나온 카드 id (같은 부탁이 연달아 안 나오게)
  const lastWho = [];       // 최근에 말 건 사람 (한 사람이 세 번 연달아 오지 않게)
  let opened = 0;           // 오프닝 각본에서 몇 번째까지 썼나

  // 압박 0~1: 높은 쪽 게이지가 낮을수록 1 (편해 보임). 오프닝 각본 동안은 쓰지 않음
  const pressure = () => {
    const D = RULES.director;
    return Math.max(0, Math.min(1, (D.hot - Math.max(s.work, s.eye)) / (D.hot - D.calm)));
  };
  const phase = () => RULES.phases.find(p => s.t < p.until) || RULES.phases[RULES.phases.length - 1];

  return {
    get t() { return s.t; },
    get work() { return s.work; },
    get eye() { return s.eye; },
    // 끝났으면 'marked'(찍힘) | 'burnout'(번아웃) | 'success'(퇴근), 아니면 null
    get ending() { return s.fail || (s.t >= RULES.length ? 'success' : null); },
    get react() { return phase().react; },
    // 지금 시각 (9.0 ~ 18.0)
    get hour() { return RULES.startHour + (RULES.endHour - RULES.startHour) * Math.min(1, s.t / RULES.length); },
    get limit() { return opened <= RULES.opening.length ? RULES.openingLimit : phase().limit; },   // opened 는 뽑을 때 올라감 → 각본 카드 3장 동안
    // 협상이 안 통해 다시 물을 때 제한시간
    get pressLimit() { return Math.max(RULES.deal.minLimit, phase().limit * RULES.deal.limit); },
    get pressure() { return pressure(); },
    // 방금 큰 위기를 넘겼나 (main.js 가 정적 연출에 씀). nextGap() 이 부르면 풀림
    get lull() { return s.lull; },
    nextGap() {
      const [a, b] = phase().gap, D = RULES.director;
      const gap = (a + Math.random() * (b - a)) * (1 - D.gapCut * pressure());
      const extra = s.lull ? RULES.lull.extra : 0;
      s.lull = false;
      return gap + extra;
    },

    update(dt) {
      s.t = Math.min(RULES.length, s.t + dt);
      s.grudge = Math.max(0, s.grudge - RULES.grudge.decay * dt);
      s.work = clamp(s.work - RULES.workDecay * dt);
      s.eye = clamp(s.eye - RULES.eyeDecay * dt);
    },

    // 이번에 말 걸 사람 (시간대별 비율대로)
    pickWho() {
      const script = RULES.opening[opened];
      if (script) { lastWho.unshift(script.who); lastWho.length = Math.min(2, lastWho.length); return script.who; }
      let list = Object.entries(phase().who);
      if (lastWho.length > 1 && lastWho[0] === lastWho[1]) list = list.filter(([k]) => k !== lastWho[0]);
      let r = Math.random() * list.reduce((a, [, n]) => a + n, 0);
      const who = (list.find(([, n]) => (r -= n) < 0) || list[0])[0];
      lastWho.unshift(who); lastWho.length = Math.min(2, lastWho.length);
      return who;
    },

    // 부탁 하나 뽑기. who = cards.json people 의 키
    draw(who) {
      let { types, levels } = phase();
      const press = opened >= RULES.opening.length ? pressure() : 0;
      const script = RULES.opening[opened++];
      if (script && script.who === who) { types = [script.type]; levels = { 1: 1 }; }
      // 팀장은 text 를 그대로 말하고, 다른 사람은 카드에 자기 말투(카드의 "대표"/"대리"/"인턴" 칸)가 있는 것만 말한다
      const says = c => (who === '팀장' ? c.text : c[who]);
      const lv = c => c.level || 1;
      const tw = c => types.filter(t => t === c.type).length;    // 종류 비율 (types 에 적힌 횟수)
      // 때가 맞는 카드만: from~to 시(생략하면 하루 종일), 같은 topic(점심·저녁·퇴근)은 한 번 나오면 TOPIC_COOL초 동안 안 나옴
      const h = this.hour;
      const when = c => (c.from == null || h >= c.from) && (c.to == null || h <= c.to) && !(c.topic && s.topics[c.topic] > s.t - RULES.topicCool);
      let pool = DATA.cards.filter(c => tw(c) && levels[lv(c)] && says(c) && when(c));
      if (!pool.length) pool = DATA.cards.filter(c => tw(c) && says(c) && when(c));
      if (!pool.length) pool = DATA.cards.filter(c => tw(c) && says(c) && !c.from && !c.topic);
      const fresh = pool.filter(c => !recent.includes(c.id));
      if (fresh.length) pool = fresh;
      // 종류·단계 비율이 카드 장수와 상관없이 types·levels 대로 나오게: 카드 무게 = 비율 / 그 칸의 장수
      const key = c => c.type + lv(c), count = {}; pool.forEach(c => { count[key(c)] = (count[key(c)] || 0) + 1; });
      const boost = c => 1 + RULES.director.levelBoost * press * (lv(c) - 1);   // 편할수록 2·3단계 쪽으로
      const wt = c => tw(c) * (levels[lv(c)] || 1) * boost(c) / count[key(c)];
      let r = Math.random() * pool.reduce((a, c) => a + wt(c), 0);
      const card = pool.find(c => (r -= wt(c)) < 0) || pool[pool.length - 1];
      if (card.topic) s.topics[card.topic] = s.t;
      recent.push(card.id); if (recent.length > 12) recent.shift();
      const type = DATA.types[card.type] || DATA.types.half;
      const fx = Array.isArray(type.fx) ? type.fx[Math.min(type.fx.length, lv(card)) - 1] : type.fx;
      const person = DATA.people[who];
      const calls = DATA.calls[who] || ['저기요~'];
      return {
        id: card.id, type: card.type, level: lv(card), text: says(card), who, person, reactYes: card.reactYes, reactNo: card.reactNo,
        call: card.call || calls[Math.random() * calls.length | 0],
        no: card.no || type.no || DATA.types.half.no,
        yes: card.yes || type.yes || DATA.types.half.yes,
        deal: card.deal === undefined ? (type.deal || null) : card.deal,   // 협상 버튼 문구 (없으면 버튼이 안 나옴)
        fx: { yes: { ...fx.yes, ...card.fx?.yes }, no: { ...fx.no, ...card.fx?.no } },
      };
    },

    // 고른 뒤 그 사람의 한마디 (cards.json reacts). 카드에 reactYes/reactNo 가 있으면 그걸 씀
    reactLine(card, choice) {
      const own = choice === 'yes' ? card.reactYes : choice === 'no' ? card.reactNo : null;
      if (own) return own;
      const list = DATA.reacts?.[card.who]?.[choice];
      return list ? list[Math.random() * list.length | 0] : '';
    },

    // 반응의 세기·한마디: 고른 쪽이 눈치(거절)·업무(수락)를 얼마나 움직이는지에 따라 달라진다. 정답 표시가 아니라 그 사람 기분일 뿐
    //   거절: 눈치가 조금 오름 = 가벼운 서운함("이 정도는 해줄 수 있는 거 아냐?") → 많이 오름 = 확 썩은 표정
    //   수락: 일이 크게 늘어날수록 더 크게 반김
    // 이 선택이 지금 상태에서 게이지를 실제로 얼마나 움직이나 (인물 배율 + 엇갈림 보정 포함)
    effect(card, choice) {
      if (choice === 'timeout') {   // 무응답이 이어질수록 더 세게: 1배 → 1.6배 → 2.2배 … (고르면 처음으로)
        const m = 1 + (DATA.timeout.streak ?? 0.6) * s.idle;
        return { work: (DATA.timeout.work || 0) * m, eye: (DATA.timeout.eye || 0) * m };
      }
      const w = card.person?.weight ?? {};
      if (choice === 'deal') {
        const yes = card.fx.yes;
        return { work: Math.max(0, (yes.work || 0) * (w.work ?? 1) * RULES.deal.work), eye: RULES.deal.eye * (w.eye ?? 1) };
      }
      const fx = card.fx[choice];
      let work = (fx.work || 0) * (w.work ?? 1), eye = (fx.eye || 0) * (w.eye ?? 1);
      if (choice === 'no' && eye > 0) eye *= 1 - RULES.busy * s.work / 100;
      if (choice === 'no' && card.pressed) eye *= RULES.deal.no;
      if (choice === 'no' && eye > 0) eye *= 1 + RULES.grudge.per * s.grudge;
      if (choice === 'yes' && card.type !== 'trap') eye -= (RULES.relief + RULES.soothe * s.eye / 100) * (w.eye ?? 1);
      return { work, eye };
    },

    feel(card, choice, fx = this.effect(card, choice)) {
      let tier = '', power = 0.8;
      if (choice === 'no') {
        const up = fx.eye;
        tier = up < 14 ? 'Mild' : up >= 30 ? 'Hard' : '';
        power = up < 14 ? 0.35 : up >= 30 ? 1 : 0.7;
      } else if (choice === 'yes') {
        const load = fx.work;
        tier = load >= 38 ? 'Big' : '';
        power = load >= 38 ? 1 : load >= 20 ? 0.7 : 0.45;
      }
      if (choice === 'timeout') {   // 연속 무응답: 2번째부터 더 날 선 말(timeoutMore), 3번째부터 표정도 최대
        if (s.idle >= 2) tier = 'More';
        power = s.idle >= 3 ? 1 : s.idle >= 2 ? 0.9 : 0.8;
      }
      const list = DATA.reacts?.[card.who]?.[choice + tier] || DATA.reacts?.[card.who]?.[choice];
      const own = choice === 'yes' ? card.reactYes : choice === 'no' ? card.reactNo : null;
      return { power, heavy: power >= 1 && choice !== 'timeout', line: own || (list ? pickOne(list) : this.reactLine(card, choice)) };
    },

    // 협상 시도: 통할 확률 = 그 사람의 deal. 반환 { ok, fx, line, press }
    //   ok    = 통함 → fx 만큼 반영하고 끝 (line = 그 사람 한마디)
    //   !ok   = 안 통함 → 눈치가 바로 오르고, line = 화난 한마디, press = 다시 물을 카드 (버튼 둘뿐, pressed)
    failEye(card) { return RULES.deal.fail * (card.person?.weight?.eye ?? 1) * (1 + RULES.grudge.per * s.grudge); },
    deal(card) {
      const chance = card.person?.deal ?? 0.5;
      const ok = Math.random() < chance;
      const fx = ok ? this.effect(card, 'deal') : { work: 0, eye: this.failEye(card) };
      if (!ok) s.grudge = Math.min(RULES.grudge.max, s.grudge + 1);
      s.work = clamp(s.work + fx.work);
      s.eye = clamp(s.eye + fx.eye);
      s.asked++; s.idle = 0;
      s.log.push({ id: card.id, type: card.type, level: card.level, text: card.text, who: card.who, choice: ok ? 'deal' : 'dealFail', hour: this.hour });
      s.lull = ok && Math.max(s.work, s.eye) >= RULES.lull.at;
      if (s.eye >= 100) s.fail = 'marked'; else if (s.work >= 100) s.fail = 'burnout';
      const D = DATA.deal || {}, lines = k => D[k]?.[card.who] || D[k]?.팀장 || [''];
      if (ok) return { ok, fx, line: pickOne(lines('ok')) };
      return { ok, fx, line: pickOne(lines('angry')),
        press: { ...card, text: pickOne(lines('press')), deal: null, pressed: true, no: D.buttons?.no || '그래도 안 됩니다', yes: D.buttons?.yes || '…하겠습니다' } };
    },

    // 고른 결과 반영. choice = 'yes' | 'no' | 'timeout'
    // 반환값 = 실제로 움직인 양 (feel 에 그대로 넘기면 반응 세기가 맞음)
    answer(card, choice) {
      const fx = this.effect(card, choice);
      s.work = clamp(s.work + fx.work);
      s.eye = clamp(s.eye + fx.eye);
      if (choice === 'no') { s.refused++; s.grudge = Math.min(RULES.grudge.max, s.grudge + 1); }
      s.idle = choice === 'timeout' ? s.idle + 1 : 0;
      if (card.pressed && s.log.length) s.log[s.log.length - 1].choice = choice;   // 협상 뒤 다시 물은 것: 같은 부탁 한 번으로 셈
      else { s.asked++; s.log.push({ id: card.id, type: card.type, level: card.level, text: card.text, who: card.who, choice, hour: this.hour }); }
      s.lull = Math.max(s.work, s.eye) >= RULES.lull.at && Math.max(s.work, s.eye) < 100;   // 위기를 넘기고 살아남음 → 정적
      // 100%에 닿으면 바로 확정 (반응을 보여주는 동안 업무량이 줄어도 번복되지 않게)
      if (s.eye >= 100) s.fail = 'marked'; else if (s.work >= 100) s.fail = 'burnout';
      return fx;
    },

    // 결과 카드에 쓸 값
    result(ending = this.ending || 'success') {
      const rate = s.asked ? Math.round(s.refused / s.asked * 100) : 0;
      const { titles, endings } = DATA.results;
      // "오늘 거절한 요청" 한 줄: 거절한 것 중 제일 빡치는 단계(level)의 마지막 것
      const no = s.log.filter(l => l.choice === 'no');
      const pick = no.reduce((a, l) => (!a || (l.level || 1) >= (a.level || 1) ? l : a), null);
      return {
        ending, ...endings[ending], rate, hour: this.hour, t: s.t, span: s.t / RULES.length, margin: 200 - s.work - s.eye, asked: s.asked,
        type: titles[pickTitle(s.log, ending, rate)],
        accepted: s.log.filter(l => l.choice === 'yes').length, refused: s.refused,
        comments: pickComments(s.log, ending, rate),
        refusedLine: pick ? `${DATA.people[pick.who].name}: “${pick.text}”` : null,
      };
    },
  };
}
