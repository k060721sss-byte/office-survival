// 게임 규칙. 화면(DOM)은 건드리지 않는다.
//   - 하루 = 부탁 12번 + 월급 루팡 타임 2번 + 18시 칼퇴 달리기. 시계는 한 박자(beat)가 끝날 때마다 앞으로 간다 → 가만히 버텨도 소용없음
//   - "하겠습니다"(수락) = 진짜로 해야 한다: 미니 업무(src/micro)를 일감 수만큼 한다. 해내면 피로가 조금, 망치면 많이 오르고 눈치까지 오름
//   - "안 하겠습니다"(거절) = 일은 없지만 눈치가 오른다. 세게 거절하면 쏟아지는 시선을 피해야 하고, 피하면 덜 오른다
//   - 협상 = 통하면 일감이 절반, 안 통하면 눈치가 오르고 다시 물음. 통할 확률은 그 사람과의 사이(rel)에 따라 달라짐
//   - 피로 100% = 번아웃, 눈치 100% = 찍힘, 18시까지 버티고 복도를 빠져나가면 퇴근
//   - 월~금 5일. 요일마다 빨라지고(speed) 게이지가 더 오른다(scale). 하루 점수 100점, 한 주 500점
//   - 편한 길만 반복하면 막힘: 거절할수록 다음 거절이 비싸지고(refuseMore), 협상은 통할수록 다음이 어려워짐(deal.tired)
//   - "아 참, 하나만 더": 화요일부터 일을 다 끝냈을 때 가끔 하나가 더 붙음 (extra). 해내면 눈치가 풀림
//   - 난이도 숫자를 바꾸면 tools/sim.mjs 로 요일별 퇴근율을 다시 볼 것
// 엔딩·칭호·동료 한 줄 평 문구는 cards.json 의 results, 거절한 뒷이야기는 after.js.
import { DATA } from './data.js';
import { tr } from './lang.js';
import { AFTER } from './after.js';
export { DATA };

export const DAYS = [
  { name: tr('월요일'), sub: tr('주말이 있었나요?'), speed: 1, scale: 1.1, extra: 0 },
  { name: tr('화요일'), sub: tr('갑자기 회식이 잡힘'), speed: 1.12, scale: 1.28, extra: 0.14, types: ['drink', 'drink', 'drink'] },
  { name: tr('수요일'), sub: tr('대표님이 심심하신 날'), speed: 1.24, scale: 1.45, extra: 0.18, who: { 대표: 4 } },
  { name: tr('목요일'), sub: tr('감사팀이 온 날'), speed: 1.36, scale: 1.62, extra: 0.22, types: ['scary', 'scary', 'scary'] },
  { name: tr('금요일'), sub: tr('다들 월요일에 줄 일을 지금 줌'), speed: 1.48, scale: 1.78, extra: 0.28, types: ['big', 'big'] },
];

export const RULES = {
  startHour: 9, endHour: 18,
  start: 20,                 // 출근할 때 이미 차 있는 피로·눈치 (%)
  plan: ['ask', 'ask', 'ask', 'ask', 'slack', 'ask', 'ask', 'ask', 'ask', 'slack', 'ask', 'ask', 'ask', 'ask'],
  rushFrom: 10,                    // 이 박자부터 "빨리빨리": 미니 업무가 확 빨라짐
  rest: { work: 2.4, eye: 1.5 },     // 한 박자 지날 때마다 저절로 가라앉는 양
  // 일감 하나: 해내면 win (2연속부터 streak 만큼, 3연속부터 두 배 덜 힘듦), 망치면 lose
  win: { work: 9 }, streak: 1.5, lose: { work: 18, eye: 6 },
  relief: 4, soothe: 5,            // 수락하면 눈치가 풀림 = relief + soothe × 눈치/100
  rounds: { half: [1, 1, 2], big: [2, 2, 3], scary: [1, 1, 2], drink: [1, 1, 1], trap: [0, 0, 0], bonus: [0, 0, 0] },   // 단계별 일감 수
  refuse: { half: [11, 14, 17], big: [8, 11, 14], scary: [21, 25, 29], drink: [15, 15, 17] },                           // 거절하면 오르는 눈치 (× 그 사람 배율)
  refuseMore: 0.05,                // 오늘 거절한 수만큼 다음 거절이 비싸짐 (한 번에 +5%)
  extra: { from: 2, soothe: 6 },   // 이 박자부터 "하나만 더"가 붙을 수 있음. 해내면 풀리는 눈치
  againScale: 1.06,                // 이미 퇴근해 본 요일은 게이지도 조금 더
  weight: { 대표: 1.35, 팀장: 1.15, 대리: 1, 인턴: 0.75 },
  dodge: { from: 17, ok: 0.6, fail: 1.15 },                       // 눈치가 이만큼 넘게 오를 거절이면 시선 피하기. 피하면 × ok, 눈이 마주치면 × fail
  gift: { bonus: { yes: { work: -18 }, no: { eye: 3 } }, trap: { yes: { work: -14, eye: 8 }, no: { work: 8, eye: -5 } } },
  giftMax: 2,                      // 공짜 카드(bonus·trap)는 하루에 이만큼까지만
  deal: { fail: 9, rel: 0.08, tired: 0.12 },   // tired = 오늘 통한 협상 하나마다 다음 확률이 깎임. 협상 실패 때 눈치, 사이가 1 좋아질 때마다 확률 +
  ignore: { eye: 11, more: 0.5 },  // 못 고르고 시간이 지남. 이어질수록 더
  slack: { rate: 5.5, caught: 15 },// 루팡: 1초에 빠지는 피로, 들켰을 때 눈치
  run: { hit: 8 },                 // 복도에서 붙잡힐 때마다 눈치
  limit: [7.5, 5],                 // 고르는 시간 (초): 아침 → 저녁. 요일 speed 로 나눔 (금요일에도 4초는 남게)
  limitMin: 4, pressLimit: 0.6,    // 다시 물을 때 = 지금 시간 × pressLimit
  friend: 1.5,                     // 사이가 이만큼 좋으면 내 편(복도에서 비켜 줌), 이만큼 나쁘면 앙심
  topicCool: 5,                    // 같은 주제(점심·저녁·퇴근)는 이만큼의 박자 동안 다시 안 나옴
  // 첫 출근 각본: 가장 단순한 일(프린터)부터, 세 번째에 대표까지
  opening: [{ who: '팀장', id: 'n10' }, { who: '대리', id: 'n17' }, { who: '대표', id: 'm01' }],
  // 시간대: until = 하루 진행률, types = 나오는 종류(여러 번 적으면 자주), levels = 단계 비율 (1 평범 / 2 짜증 / 3 빡침)
  phases: [
    { until: 0.3, types: ['half', 'half', 'half', 'big', 'bonus'], levels: { 1: 3, 2: 2 }, who: { 대표: 1, 팀장: 4, 대리: 3, 인턴: 3 } },
    { until: 0.65, types: ['half', 'half', 'big', 'scary', 'bonus', 'trap'], levels: { 1: 2, 2: 4, 3: 1 }, who: { 대표: 2, 팀장: 4, 대리: 3, 인턴: 2 } },
    { until: 1, types: ['half', 'big', 'scary', 'scary', 'drink', 'trap'], levels: { 1: 1, 2: 3, 3: 5 }, who: { 대표: 2, 팀장: 4, 대리: 2, 인턴: 3 } },
  ],
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const pickOne = list => list[Math.random() * list.length | 0];

// 오늘 한 행동 → 칭호 키 (cards.json results.titles). 위에서부터 먼저 맞는 것
function pickTitle(s, ending, rate) {
  const { log } = s, n = log.length, tries = s.wins + s.fails;
  const of = type => log.filter(l => l.type === type);
  const allYes = (list, min) => list.length >= min && list.every(l => l.choice === 'yes' || l.choice === 'deal');
  if (!n) return 'invisible';
  if (ending === 'success' && s.day === DAYS.length - 1) return 'weekend';
  if (log.filter(l => l.choice === 'timeout').length / n >= 0.3) return 'deaf';
  if (s.slack >= 40 && !s.caught) return 'lupin';
  if (tries >= 4 && s.wins / tries < 0.45) return 'butter';
  if (ending === 'marked' && rate >= 60) return 'quitter';
  if (rate >= 75) return 'firewall';
  if (ending === 'success' && s.peak >= 90) return 'brink';
  if (ending === 'success' && tries >= 10 && !s.fails) return 'hands';
  if (s.messed >= 4) return 'unshaken';
  if (s.extras >= 2) return 'encore';
  if (s.deals >= 4) return 'haggler';
  if (of('scary').filter(l => l.choice === 'no').length >= 3) return 'deadline';
  if (allYes(of('drink'), 2)) return 'drinker';
  if (rate <= 15 && ending === 'burnout') return 'autoyes';
  if (rate <= 15 && ending === 'success') return 'allround';
  if (allYes(of('bonus'), 2)) return 'pantry';
  if (ending === 'success') return rate >= 55 ? 'escape' : rate >= 25 ? 'veteran' : 'yesman';
  if (ending === 'burnout' && of('big').filter(l => l.choice === 'yes').length >= 3) return 'martyr';
  if (ending === 'burnout') return rate < 40 ? 'cortisol' : 'metafail';
  if (ending === 'marked') return rate < 30 ? 'unlucky' : s.day ? 'mz' : 'pariah';
  return 'survivor';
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

// 최근에 본 부탁: 요일이 바뀌어도 같은 부탁이 또 나오지 않게 이 기기에 남김
const SEEN = 'hs_seen', SEEN_MAX = 60;
function loadSeen() { try { const l = JSON.parse(localStorage.getItem(SEEN)); return Array.isArray(l) ? l.slice(-SEEN_MAX) : []; } catch { return []; } }
const saveSeen = l => { try { localStorage.setItem(SEEN, JSON.stringify(l)); } catch { /* 저장 못 해도 진행 */ } };

// again = 이 요일을 이미 퇴근해 본 사람인가 (처음부터 한 단계 어렵게)
export function createGame(day = 0, again = false) {
  const D = again ? { ...DAYS[day], scale: DAYS[day].scale * RULES.againScale } : DAYS[day], n = RULES.plan.length;
  const s = { day, beat: 0, hour: RULES.startHour, work: RULES.start, eye: RULES.start, wins: 0, fails: 0, streak: 0, refused: 0, deals: 0, extras: 0, messed: 0, peak: 0, idle: 0, gifts: 0,
    slack: 0, caught: 0, hits: 0, out: false, topics: {}, rel: { 대표: 0, 팀장: 0, 대리: 0, 인턴: 0 }, log: [], fail: null };
  const recent = loadSeen(), lastWho = [];      // 최근 카드 id (어제 본 것도 기억) / 최근 말 건 사람 (한 사람이 세 번 연달아 오지 않게)
  let asks = 0;

  const progress = () => s.beat / n;
  const phase = () => RULES.phases.find(p => progress() < p.until) || RULES.phases.at(-1);
  const lv = c => c.level || 1;
  const weight = who => RULES.weight[who] ?? 1;
  const rel = (who, d) => { s.rel[who] = clamp(s.rel[who] + d, -3, 3); };
  // 게이지 움직이기. 오르는 쪽만 요일 배율을 받음
  function move({ work = 0, eye = 0 }) {
    const up = v => v > 0 ? v * D.scale : v;
    s.work = Math.max(0, s.work + up(work)); s.eye = Math.max(0, s.eye + up(eye));
    s.peak = Math.max(s.peak, s.work, s.eye);
    if (!s.fail) s.fail = s.eye >= 100 ? 'marked' : s.work >= 100 ? 'burnout' : null;   // 100에 닿으면 바로 확정
  }
  const note = (card, choice) => {
    if (card.pressed && s.log.length) s.log.at(-1).choice = choice;      // 다시 물은 것: 같은 부탁 한 번으로 셈
    else s.log.push({ id: card.id, type: card.type, level: card.level, text: card.text, who: card.who, choice });
  };

  return {
    s, day, info: D,
    get work() { return s.work; },
    get eye() { return s.eye; },
    get hour() { return s.hour; },
    get rel() { return s.rel; },
    mood(who) { return s.rel[who] >= RULES.friend ? 1 : s.rel[who] <= -RULES.friend ? -1 : 0; },   // 1 내 편 / -1 앙심
    get progress() { return progress(); },
    // 끝났으면 'marked'(찍힘) | 'burnout'(번아웃) | 'success'(퇴근), 아니면 null
    get ending() { return s.fail || (s.out ? 'success' : null); },
    get now() { return RULES.plan[s.beat] || 'run'; },                   // 이번 박자에 할 일
    get rush() { return s.beat >= RULES.rushFrom; },
    get speed() { return D.speed * (1 + 0.14 * progress() + (this.rush ? 0.12 : 0)); },   // 미니 업무 빠르기
    // 미니 업무 난이도 0~6. 가장 쉬운 0은 첫 출근의 부탁 세 개까지만. 요일마다 +1, 하루가 지나면서 +2, 퇴근해 본 요일이면 +1
    // 잘하는 사람에겐 더 빨리 어려워짐: 3연속 통과마다 +1 (망치면 원래대로). 첫 월요일은 3까지
    get level() {
      const base = day || again || s.beat > 2 ? 1 : 0;
      return Math.min(day || again ? 6 : 3, base + Math.max(0, day - 1) + Math.floor(2 * progress()) + (again ? 1 : 0) + Math.floor(s.streak / 3));
    },
    get pace() { return Math.max(this.speed, 1 + this.level * 0.16); },   // 미니 업무에 넘기는 빠르기 = 요일 빠르기와 단계 중 빠른 쪽
    get limit() { const [a, b] = RULES.limit; return Math.max(RULES.limitMin, (a + (b - a) * progress()) / D.speed + (day === 0 && asks <= 2 ? 2.5 : 0)); },
    get pressLimit() { return this.limit * RULES.pressLimit; },

    // 보이는 시계를 지금 박자의 시각까지 부드럽게 옮김
    update(dt) {
      const to = RULES.startHour + (RULES.endHour - RULES.startHour) * progress();
      s.hour = Math.min(to, s.hour + Math.max(0.35, (to - s.hour) * 1.6) * dt);
    },
    // 한 박자 끝
    next() { s.beat = Math.min(n, s.beat + 1); s.work = Math.max(0, s.work - RULES.rest.work); s.eye = Math.max(0, s.eye - RULES.rest.eye); },

    pickWho() {
      const script = day === 0 && RULES.opening[asks];
      let who = script?.who;
      if (!who) {
        let list = Object.entries({ ...phase().who, ...D.who });
        if (lastWho.length > 1 && lastWho[0] === lastWho[1]) list = list.filter(([k]) => k !== lastWho[0]);
        let r = Math.random() * list.reduce((a, [, v]) => a + v, 0);
        who = (list.find(([, v]) => (r -= v) < 0) || list[0])[0];
      }
      lastWho.unshift(who); lastWho.length = Math.min(2, lastWho.length);
      return who;
    },

    // 부탁 하나 뽑기. forceId = 촬영·확인용 (그 카드를 그대로)
    draw(who, forceId) {
      const { levels } = phase();
      let types = [...phase().types, ...(progress() > 0.3 && D.types || [])];
      if (s.gifts >= RULES.giftMax) types = types.filter(t => !RULES.gift[t]);
      forceId ??= day === 0 && RULES.opening[asks]?.who === who ? RULES.opening[asks].id : null;
      asks++;
      const says = c => (who === '팀장' ? c.text : c[who]);              // 카드에 그 사람 말투가 있는 것만
      const tw = c => types.filter(t => t === c.type).length;
      const h = RULES.startHour + (RULES.endHour - RULES.startHour) * progress();
      const when = c => (c.from == null || h >= c.from) && (c.to == null || h <= c.to) && !(c.topic && s.beat - (s.topics[c.topic] ?? -99) < RULES.topicCool);
      let pool = DATA.cards.filter(c => tw(c) && levels[lv(c)] && says(c) && when(c));
      if (!pool.length) pool = DATA.cards.filter(c => tw(c) && says(c) && when(c));
      if (!pool.length) pool = DATA.cards.filter(c => says(c) && !c.from && !c.topic && !RULES.gift[c.type]);
      // 안 본 것 먼저. 다 봤으면 본 지 오래된 절반에서
      const at = c => recent.lastIndexOf(c.id), fresh = pool.filter(c => at(c) < 0);
      pool = fresh.length ? fresh : pool.sort((a, b) => at(a) - at(b)).slice(0, Math.ceil(pool.length / 2));
      // 카드 장수와 상관없이 types·levels 비율대로: 카드 무게 = 비율 / 그 칸의 장수
      const key = c => c.type + lv(c), count = {}; pool.forEach(c => { count[key(c)] = (count[key(c)] || 0) + 1; });
      const wt = c => (tw(c) || 1) * (levels[lv(c)] || 1) / count[key(c)];
      let r = Math.random() * pool.reduce((a, c) => a + wt(c), 0);
      const card = (forceId && DATA.cards.find(c => c.id === forceId)) || pool.find(c => (r -= wt(c)) < 0) || pool.at(-1);
      if (card.topic) s.topics[card.topic] = s.beat;
      if (RULES.gift[card.type]) s.gifts++;
      recent.push(card.id); if (recent.length > SEEN_MAX) recent.shift(); saveSeen(recent);
      const type = DATA.types[card.type] || DATA.types.half;
      const calls = DATA.calls[who] || [tr('저기요~')];
      const deal = card.deal === undefined ? (type.deal || null) : card.deal;
      return {
        id: card.id, type: card.type, level: lv(card), text: says(card) || card.text, who, person: DATA.people[who],
        reactYes: card.reactYes, reactNo: card.reactNo, call: card.call || pickOne(calls),
        no: card.no || type.no || DATA.types.half.no, yes: card.yes || type.yes || DATA.types.half.yes, deal,
        gift: !!RULES.gift[card.type], rounds: RULES.rounds[card.type]?.[lv(card) - 1] ?? 1,
      };
    },

    // 고르기 전에 보여 주는 값: 눈치가 얼마나 오르나(1~3) · 일감 수 · 협상이 통할 정도. 정답 표시가 아니라 값만
    refuseEye(card) { return card.gift ? 0 : (RULES.refuse[card.type] || RULES.refuse.half)[card.level - 1] * weight(card.who) * (1 + RULES.refuseMore * (card.nth ?? s.refused)); },
    hint(card) {
      const e = this.refuseEye(card), p = this.dealChance(card);
      return { mood: this.mood(card.who), eye: card.gift ? 0 : e < 13 ? 1 : e < 22 ? 2 : 3, rounds: card.rounds, deal: p >= 0.6 ? 2 : p >= 0.35 ? 1 : 0 };
    },
    dealChance(card) { return clamp((card.person?.deal ?? 0.5) + RULES.deal.rel * s.rel[card.who] - RULES.deal.tired * s.deals, 0.08, 0.95); },

    // 수락 → 할 일감 수
    accept(card) {
      s.idle = 0; note(card, card.dealt ? 'deal' : 'yes');
      if (card.gift) { move(RULES.gift[card.type].yes); rel(card.who, 0.5); return 0; }
      s.eye = Math.max(0, s.eye - RULES.relief - RULES.soothe * s.eye / 100);
      rel(card.who, card.dealt ? 0.5 : 1);
      return card.dealt ? Math.max(1, Math.floor(card.rounds / 2)) : card.rounds;
    },
    // 일감 하나의 결과. mess = 방해가 붙은 업무였나
    round(card, win, mess) {
      if (win && mess) s.messed++;
      if (win) { s.wins++; s.streak++; } else { s.fails++; s.streak = 0; rel(card.who, -0.5); }
      move(win ? { work: RULES.win.work - RULES.streak * Math.min(2, s.streak - 1) } : { work: RULES.lose.work, eye: RULES.lose.eye * weight(card.who) });
    },
    // 일을 다 끝냈는데 "아 참, 하나만 더"가 붙나 (방금 전부 해냈을 때만, 하루 세 번까지)
    extra(card) { const ok = !card.gift && !card.dealt && s.beat >= RULES.extra.from && s.extras < 3 && Math.random() < D.extra; if (ok) s.extras++; return ok; },
    extraDone(win) { if (win) s.eye = Math.max(0, s.eye - RULES.extra.soothe); },
    // 거절 → { dodge: 시선 피하기를 해야 하나, power: 표정 세기 }
    refuse(card) {
      s.idle = 0; note(card, 'no'); 
      if (card.gift) { move(RULES.gift[card.type].no); return { dodge: false, power: 0.3, eye: 3 }; }
      card.nth = s.refused; s.refused++; rel(card.who, -1);
      const eye = this.refuseEye(card), dodge = eye >= RULES.dodge.from;
      if (!dodge) move({ eye });
      else move({ eye: eye * RULES.dodge.ok });                          // 나머지는 시선 피하기 결과에 따라
      return { dodge, eye, power: eye < 13 ? 0.35 : eye >= 26 ? 1 : 0.7 };
    },
    dodged(card, ok) { if (!ok) move({ eye: this.refuseEye(card) * (RULES.dodge.fail - RULES.dodge.ok) }); },
    // 협상. 통하면 card.dealt 카드로 이어서 수락 처리, 안 통하면 다시 물을 카드(press)
    deal(card) {
      const ok = Math.random() < this.dealChance(card), L = DATA.deal, lines = k => L[k][card.who] || L[k].팀장;
      s.idle = 0;
      if (ok) { s.deals++; return { ok, line: pickOne(lines('ok')), card: { ...card, dealt: true } }; }
      move({ eye: RULES.deal.fail * weight(card.who) }); note(card, 'dealFail');
      return { ok, line: pickOne(lines('angry')), press: { ...card, task: card.text, text: pickOne(lines('press')), deal: null, pressed: true, no: L.buttons.no, yes: L.buttons.yes } };
    },
    // 못 고름: 벌점 + (처음이면) 다시 물을 카드
    ignore(card) {
      const I = DATA.ignore, lines = k => I[k][card.who] || I[k].팀장;
      move({ eye: RULES.ignore.eye * weight(card.who) * (1 + RULES.ignore.more * s.idle) }); s.idle++;
      note(card, 'timeout'); rel(card.who, -0.5);
      return { line: pickOne(lines('angry')), press: card.pressed ? null : { ...card, text: pickOne(lines('press')), deal: null, pressed: true, no: I.buttons.no, yes: I.buttons.yes } };
    },
    // 월급 루팡
    slack(sec) { const v = RULES.slack.rate * sec; s.slack += v; s.work = Math.max(0, s.work - v); },
    caught() { s.caught++; move({ eye: RULES.slack.caught }); },
    // 복도에서 붙잡힘 / 엘리베이터 도착
    hit() { s.hits++; move({ eye: RULES.run.hit }); },
    escape() { if (!s.fail) { s.out = true; s.hour = RULES.endHour; } },

    // 그 사람의 한마디 (cards.json reacts)
    line(card, kind) {
      const own = kind === 'yes' ? card.reactYes : kind === 'no' ? card.reactNo : null, R = DATA.reacts[card.who];
      let k = kind;
      if (kind === 'no') { const e = this.refuseEye(card); k = e < 13 ? 'noMild' : e >= 26 ? 'noHard' : 'no'; }
      if (kind === 'yes' && card.rounds >= 2) k = 'yesBig';
      return own || pickOne(R[k] || R[kind] || ['']);
    },

    // 하루 점수 (0~100): 버틴 만큼 40 + 퇴근하면 (퇴근 20 + 일 솜씨 20 + 여유 20: 더 찬 쪽 게이지가 낮을수록)
    score() {
      const tries = s.wins + s.fails, p = s.out ? 1 : progress();
      let v = 40 * p;
      if (s.out) v += 20 + 20 * (tries ? s.wins / tries : 0) * Math.min(1, tries / 6) + 20 * clamp(1 - Math.max(s.work, s.eye) / 85);
      return Math.round(v);
    },
    result(ending = this.ending || 'success') {
      const asked = s.log.length, rate = asked ? Math.round(s.refused / asked * 100) : 0;
      const { titles, endings } = DATA.results, key = pickTitle(s, ending, rate);
      // 거절한 뒷이야기: 센 부탁부터 셋
      const after = s.log.filter(l => l.choice === 'no' && AFTER[l.id]).sort((a, b) => b.level - a.level).slice(0, 3).map(l => AFTER[l.id]);
      return {
        ending, ...endings[ending], day, dayName: D.name, rate, hour: s.hour, asked, score: this.score(), titleKey: key, type: titles[key],
        accepted: s.log.filter(l => l.choice === 'yes' || l.choice === 'deal').length, refused: s.refused, wins: s.wins, tries: s.wins + s.fails,
        comments: pickComments(s.log, ending, rate), after,
      };
    },
  };
}
