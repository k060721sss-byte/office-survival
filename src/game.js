// 게임 규칙 (HANDOFF 5장): 근무 시계, 게이지 2개, 카드 뽑기, 결과 반영. 화면(DOM)은 건드리지 않는다.
//   - 5분(300초) = 09:00 → 18:00
//   - 업무량(work): 수락하면 오름, 시간이 지나며 조금씩 줄어듦
//   - 눈치(eye):   거절하면 오름, 저절로는 안 줄어듦
//   - 업무량 100% = 번아웃, 눈치 100% = 찍힘, 18:00까지 버티면 퇴근 성공
// 엔딩·칭호·동료 한 줄 평 문구는 cards.json 의 results.
import DATA from './cards.json';

export const RULES = {
  length: 300,        // 게임 길이 (초)
  startHour: 9, endHour: 18,
  workDecay: 0.65,    // 업무량이 저절로 줄어드는 빠르기 (%/초)
  // 시간대별 흐름 (HANDOFF 5-4). until = 이 시각(초)까지, gap = 돌아선 뒤 다음 말 걸기까지(초), limit = 고르는 제한시간(초),
  // react = 고른 뒤 반응을 보여주는 시간(초), who = 말 거는 사람이 나오는 비율
  phases: [
    { until: 60,  gap: [5, 8],     limit: 3,   react: 2.2, types: ['normal', 'bonus'],
      who: { 팀장: 4, 대리: 3, 인턴: 3 } },
    { until: 180, gap: [4, 7],     limit: 2,   react: 2.0, types: ['normal', 'must', 'refuse', 'bonus'],
      who: { 대표: 1, 팀장: 4, 대리: 3, 인턴: 2 } },
    { until: 240, gap: [3, 5],     limit: 1.5, react: 1.8, types: ['normal', 'must', 'refuse', 'trap', 'bonus', 'drink'],
      who: { 대표: 2, 팀장: 4, 대리: 2, 인턴: 2 } },
    { until: 300, gap: [1, 1.6],   limit: 1,   react: 1.3, types: ['normal', 'must', 'refuse', 'trap', 'bonus', 'drink'],
      who: { 대표: 3, 팀장: 3, 대리: 2, 인턴: 2 } },
  ],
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
  if (of('must').filter(l => l.choice === 'no').length >= 2) return 'deadline';
  if (allYes(of('drink'), 2)) return 'drinker';
  if (rate <= 15 && ending === 'burnout') return 'autoyes';
  if (rate <= 15 && ending === 'success') return 'allround';
  if (allYes(of('bonus'), 3)) return 'pantry';
  if (ending === 'success' && rate >= 20 && rate < 55) return 'veteran';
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
  const s = { t: 0, work: 0, eye: 0, asked: 0, refused: 0, log: [], fail: null };
  const recent = [];        // 최근에 나온 카드 id (같은 부탁이 연달아 안 나오게)
  const lastWho = [];       // 최근에 말 건 사람 (한 사람이 세 번 연달아 오지 않게)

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
    get limit() { return phase().limit; },
    nextGap() { const [a, b] = phase().gap; return a + Math.random() * (b - a); },

    update(dt) {
      s.t = Math.min(RULES.length, s.t + dt);
      s.work = clamp(s.work - RULES.workDecay * dt);
    },

    // 이번에 말 걸 사람 (시간대별 비율대로)
    pickWho() {
      let list = Object.entries(phase().who);
      if (lastWho.length > 1 && lastWho[0] === lastWho[1]) list = list.filter(([k]) => k !== lastWho[0]);
      let r = Math.random() * list.reduce((a, [, n]) => a + n, 0);
      const who = (list.find(([, n]) => (r -= n) < 0) || list[0])[0];
      lastWho.unshift(who); lastWho.length = Math.min(2, lastWho.length);
      return who;
    },

    // 부탁 하나 뽑기. who = cards.json people 의 키
    draw(who) {
      const types = phase().types;
      // 팀장은 text 를 그대로 말하고, 다른 사람은 카드에 자기 말투(카드의 "대표"/"대리"/"인턴" 칸)가 있는 것만 말한다
      const says = c => (who === '팀장' ? c.text : c[who]);
      let pool = DATA.cards.filter(c => types.includes(c.type) && says(c));
      const fresh = pool.filter(c => !recent.includes(c.id));
      if (fresh.length) pool = fresh;
      const card = pool[Math.random() * pool.length | 0];
      recent.push(card.id); if (recent.length > 12) recent.shift();
      const type = DATA.types[card.type] || DATA.types.normal;
      const person = DATA.people[who];
      const calls = DATA.calls[who] || ['저기요~'];
      return {
        id: card.id, type: card.type, text: says(card), who, person, reactYes: card.reactYes, reactNo: card.reactNo,
        call: card.call || calls[Math.random() * calls.length | 0],
        no: card.no || type.no || DATA.types.normal.no,
        yes: card.yes || type.yes || DATA.types.normal.yes,
        fx: { yes: { ...type.fx.yes, ...card.fx?.yes }, no: { ...type.fx.no, ...card.fx?.no } },
      };
    },

    // 고른 뒤 그 사람의 한마디 (cards.json reacts). 카드에 reactYes/reactNo 가 있으면 그걸 씀
    reactLine(card, choice) {
      const own = choice === 'yes' ? card.reactYes : choice === 'no' ? card.reactNo : null;
      if (own) return own;
      const list = DATA.reacts?.[card.who]?.[choice];
      return list ? list[Math.random() * list.length | 0] : '';
    },

    // 고른 결과 반영. choice = 'yes' | 'no' | 'timeout'
    answer(card, choice) {
      const fx = choice === 'timeout' ? DATA.timeout : card.fx[choice];
      const w = choice === 'timeout' ? 1 : (card.person?.weight ?? 1);
      s.work = clamp(s.work + (fx.work || 0) * w);
      s.eye = clamp(s.eye + (fx.eye || 0) * w);
      s.asked++; if (choice === 'no') s.refused++;
      s.log.push({ id: card.id, type: card.type, text: card.text, who: card.who, choice, hour: this.hour });
      // 100%에 닿으면 바로 확정 (반응을 보여주는 동안 업무량이 줄어도 번복되지 않게)
      if (s.eye >= 100) s.fail = 'marked'; else if (s.work >= 100) s.fail = 'burnout';
    },

    // 결과 카드에 쓸 값
    result(ending = this.ending || 'success') {
      const rate = s.asked ? Math.round(s.refused / s.asked * 100) : 0;
      const { titles, endings } = DATA.results;
      // "오늘 거절한 요청" 한 줄: 거절이 나았던 황당한 부탁이 있으면 그것, 없으면 마지막으로 거절한 것
      const no = s.log.filter(l => l.choice === 'no');
      const pick = no.filter(l => l.type === 'refuse').pop() || no[no.length - 1];
      return {
        ending, ...endings[ending], rate, hour: this.hour, asked: s.asked,
        type: titles[pickTitle(s.log, ending, rate)],
        accepted: s.log.filter(l => l.choice === 'yes').length, refused: s.refused,
        comments: pickComments(s.log, ending, rate),
        refusedLine: pick ? `${DATA.people[pick.who].name}: “${pick.text}”` : null,
      };
    },
  };
}
