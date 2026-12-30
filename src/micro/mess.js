// 업무 도중의 방해: 2단계부터 가끔 하나가 붙는다. 같은 업무도 매번 다르게 어려워지게.
//   note 알림이 화면을 가림(누르면 닫힘) · poke 참견하며 마감을 당김 · stain 커피 얼룩 · legs 옆자리 다리 떨기 · power 절전 모드 · tilt 모니터가 기울어짐
//   게임 쪽 코드는 방해를 모른다. index.js 가 createMess 로 만들어 update·press 를 불러 줌
import { tr, LANG } from '../lang.js';
import { MEDDLE, PING } from '../lines.js';

const NAME = { note: '알림이 자꾸 옴', poke: '옆에서 참견함', stain: '커피를 쏟음', legs: '옆자리가 다리를 떪', power: '절전 모드가 켜짐', tilt: '모니터 목이 빠짐' };
// 이 업무엔 안 어울리는 방해 (이미 화면을 가리거나 흔드는 업무, 눈으로 때를 재는 업무)
const NOT = { droop: ['power', 'tilt'], punch: ['power'], tray: ['tilt', 'legs'], popups: ['note'], simon: ['power', 'note'], pairs: ['power'], photo: ['power'], laugh: ['power'], tamb: ['power'], aircon: ['poke'], stamp: ['tilt'], cheers: ['tilt'], erase: ['stain'], catch: ['note'] };
const LINE = ko => (LANG === 'en' ? ko[1] : ko[0]);
const pick = l => l[Math.random() * l.length | 0];
let last = null;

// chance: 난이도 1부터 조금씩, 5단계 이상이면 절반 넘게
export const messFor = (id, level, first) => {
  if (first || level < 2 || Math.random() > 0.16 + 0.09 * level) return null;
  const list = Object.keys(NAME).filter(k => k !== last && !NOT[id]?.includes(k));
  return last = pick(list);
};

export function createMess(kind, { c, pc, level, who, cutTime }) {
  const root = document.createElement('div'); root.className = `mess m-${kind}`; pc.append(root);
  const add = (cls, html = '') => { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; root.append(n); return n; };
  let t = 0, at = 0.7, n = 0, angle = 0, done = false;
  const dir = Math.random() < 0.5 ? -1 : 1;
  if (kind === 'stain') for (let i = 0; i < 3; i++) { const s = add('blot'), w = 26 + Math.random() * 16; s.style.cssText = `width:${w * c.u}px;left:${12 + i * 32 + Math.random() * 12}%;top:${20 + Math.random() * 60}%;rotate:${Math.random() * 360 | 0}deg`; }
  const make = {
    note() { const b = add('ping', '<b></b><span></span>'), l = pick(PING); b.firstChild.textContent = LINE(l[0]); b.lastChild.textContent = LINE(l[1]); b.style.left = `${26 + Math.random() * 48}%`; b.style.top = `${26 + Math.random() * 50}%`; c.sound.ding(); },
    poke() { const l = pick(MEDDLE[who] || MEDDLE.팀장), b = add('meddle', `<img src="${c.faces[who]?.no || c.faces.팀장.no}" alt=""><span></span>`); b.lastChild.textContent = LINE(l); b.classList.add(dir > 0 ? 'r' : 'l'); c.sound.fx('step'); cutTime(0.13); setTimeout(() => b.remove(), 1700); },
  };
  return {
    kind, name: tr(NAME[kind]), get angle() { return angle; },
    // 방해가 누르기를 가져가면 true (게임에는 안 들어감)
    press(x, y) { const b = [...root.querySelectorAll('.ping')].reverse().find(e => { const r = e.getBoundingClientRect(); return x > r.left - 6 && x < r.right + 6 && y > r.top - 6 && y < r.bottom + 6; }); if (!b) return false; b.remove(); c.sound.fx('tok'); return true; },
    update(dt) {
      if (done) return; t += dt;
      if (kind === 'note' && t > at && n < 2 + (level > 3)) { n++; at = t + 1.25; make.note(); }
      if (kind === 'poke' && t > 0.8 && !n) { n = 1; make.poke(); }
      if (kind === 'legs') { const k = Math.sin(t * 34) * Math.max(0, Math.sin(t * 1.7 + 0.4)); pc.style.translate = `${(k * (2.4 + level * 0.35)).toFixed(1)}px ${(Math.cos(t * 41) * k * 2).toFixed(1)}px`; }
      if (kind === 'power') root.style.opacity = (Math.max(0, Math.min(1, Math.sin(t * 3.1 - 1.2) * 3 - 0.6)) * (0.8 + level * 0.02)).toFixed(2);
      if (kind === 'tilt') { angle = dir * Math.min(1, t / 0.35) * (4 + level * 0.8 + Math.sin(t * 2.3) * 2.2); pc.style.rotate = `${angle.toFixed(2)}deg`; }
    },
    end() { done = true; angle = 0; root.remove(); pc.style.translate = pc.style.rotate = ''; },
  };
}
