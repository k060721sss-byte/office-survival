// 이 기기에 남는 기록: 요일별 최고 점수·퇴근 여부, 모은 칭호. 로그인 없음
import { DATA } from './data.js';
import { DAYS } from './game.js';

const KEY = 'hs_week';
export const TITLES = Object.keys(DATA.results.titles);

export function createMeta() {
  const best = [], clear = [], titles = new Set();
  // 저장된 기록 읽기. 5분만 계정에서 다른 기기 기록을 받아 왔을 때도 다시 부름
  function load() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 저장소 막힘·깨진 값 */ }
    DAYS.forEach((_, i) => { best[i] = Math.max(0, Math.min(100, +d.best?.[i] || 0)); clear[i] = !!d.clear?.[i]; });
    titles.clear(); (Array.isArray(d.titles) ? d.titles : []).filter(t => TITLES.includes(t)).forEach(t => titles.add(t));
  }
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ best, clear, titles: [...titles] })); } catch { /* 저장 못 해도 진행 */ } };
  return {
    best, clear, titles, load,
    get week() { return best.reduce((a, b) => a + b, 0); },
    get cleared() { return clear.filter(Boolean).length; },
    open: i => i === 0 || clear[i - 1],                       // 앞 요일을 퇴근해야 열림
    get today() { const i = clear.indexOf(false); return i < 0 ? DAYS.length - 1 : i; },
    // 한 판 끝: 기록을 반영하고 결과 화면에 쓸 값을 덧붙임
    add(res) {
      const record = res.score > best[res.day], fresh = !titles.has(res.titleKey);
      best[res.day] = Math.max(best[res.day], res.score); if (res.ending === 'success') clear[res.day] = true;
      titles.add(res.titleKey); save();
      return { ...res, record, fresh, titles: titles.size, week: this.week, cleared: this.cleared };
    },
  };
}
