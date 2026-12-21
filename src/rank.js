// 전체 랭킹 (Supabase). 로그인 없이 닉네임만 적고, 기기마다 자동으로 만든 값(player)으로 "내 최고 기록 하나"만 올라간다.
// 서버 주소·공개 키는 .env.local 의 VITE_SUPABASE_URL / VITE_SUPABASE_KEY (supabase/schema.sql 참고). 없으면 랭킹 기능 전체가 숨겨진다.
import { formatTime } from './ui.js';
import { tr, trf } from './lang.js';

const URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const KEY = import.meta.env.VITE_SUPABASE_KEY || '';
export const rankOn = !!(URL && KEY);

const NICK_KEY = 'hs_nick', PLAYER_KEY = 'hs_player';
const ENDING_NAME = { success: tr('퇴근'), burnout: tr('번아웃'), marked: tr('찍힘') };
const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

function playerId() {
  let id = store.get(PLAYER_KEY);
  if (!id) { id = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)); store.set(PLAYER_KEY, id); }
  return id;
}

async function api(path, opt = {}) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...opt, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...opt.headers },
  });
  if (!res.ok) throw new Error(`rank ${res.status}`);
  return res.status === 201 || res.status === 204 ? null : res.json();
}

// 버틴 시간(초) → 시계 (결과 카드와 같은 표기)
const clockOf = t => formatTime(9 + 9 * Math.min(1, t / 300));

export function createRank() {
  if (!rankOn) { document.querySelectorAll('[data-rank]').forEach(n => { n.hidden = true; }); return { offer() {}, reset() {} }; }

  const board = $('rankScreen'), list = $('rankList'), stats = $('rankStats'), bar = $('rankBar');
  const nickIn = $('rankNick'), send = $('rankSend'), msg = $('rankMsg');
  nickIn.value = store.get(NICK_KEY) || '';
  let res = null, sent = false, busy = false;

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  async function open() {
    board.hidden = false;
    document.body.classList.add('ranking');
    list.replaceChildren(el('li', 'empty', tr('불러오는 중…')));
    stats.textContent = '';
    $('rankClose').focus({ preventScroll: true });
    try {
      const [rows, st] = await Promise.all([
        api('best_runs?select=nick,survived,ending,title,rate&order=survived.desc,margin.desc,created_at.asc&limit=30'),
        api('rpc/rank_stats', { method: 'POST', body: '{}' }),
      ]);
      const me = (store.get(NICK_KEY) || '').trim();
      list.replaceChildren(...(rows.length ? rows.map((r, i) => {
        const li = el('li', r.nick === me ? 'me' : '');
        li.append(el('b', 'no', i + 1), el('span', 'nick', r.nick), el('span', `end ${r.ending}`, ENDING_NAME[r.ending]),
          el('span', 'at', r.ending === 'success' ? tr('18:00 정각') : clockOf(r.survived)), el('small', '', r.title));
        return li;
      }) : [el('li', 'empty', tr('아직 아무도 출근하지 않았어요.'))]));
      stats.textContent = trf('지금까지 {total}번 출근 · 퇴근 {s} · 번아웃 {b} · 찍힘 {m}', { total: st.total, s: st.success, b: st.burnout, m: st.marked });
    } catch {
      list.replaceChildren(el('li', 'empty', tr('랭킹을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.')));
    }
  }
  function close() { board.hidden = true; document.body.classList.remove('ranking'); }
  document.querySelectorAll('[data-rank-open]').forEach(b => b.addEventListener('click', open));
  $('rankClose').addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !board.hidden) close(); });

  async function submit() {
    const nick = nickIn.value.trim().slice(0, 12);
    if (!res || sent || busy) return;
    if (!nick) { msg.textContent = tr('닉네임을 적어 주세요.'); nickIn.focus(); return; }
    busy = true; send.disabled = true; msg.textContent = tr('등록하는 중…');
    try {
      const run = { player: playerId(), nick, survived: +res.t.toFixed(2), margin: +res.margin.toFixed(2), ending: res.ending, title: res.type.name.slice(0, 30), rate: res.rate };
      await api('runs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(run) });
      store.set(NICK_KEY, nick);
      sent = true;
      const [place, st] = await Promise.all([
        api('rpc/rank_of', { method: 'POST', body: JSON.stringify({ p_survived: run.survived, p_margin: run.margin }) }),
        api('rpc/rank_stats', { method: 'POST', body: '{}' }),
      ]);
      msg.textContent = trf('🏆 전체 {p}위 ({n}명 중)', { p: place, n: st.players });
      send.textContent = tr('랭킹 보기'); send.disabled = false; nickIn.hidden = true;
      send.onclick = open;
    } catch {
      msg.textContent = tr('등록하지 못했어요. 다시 눌러 주세요.'); send.disabled = false;
    }
    busy = false;
  }
  send.addEventListener('click', () => { if (!sent) submit(); });
  nickIn.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });

  return {
    // 결과 카드가 뜰 때: result = game.result()
    offer(result) {
      res = result; sent = false; busy = false;
      nickIn.hidden = false; send.disabled = false; send.textContent = tr('랭킹 등록'); send.onclick = null;
      msg.textContent = trf('{clock} · {end} 기록을 올려 보세요', { clock: clockOf(res.t), end: ENDING_NAME[res.ending] });
      bar.hidden = false;
    },
    reset() { res = null; bar.hidden = true; },
  };
}
