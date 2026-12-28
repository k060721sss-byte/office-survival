// 전체 랭킹 (Supabase). 한 주 점수(요일별 최고 점수의 합, 500점)로 겨룬다.
//   서버 표는 옛 규칙(버틴 초) 그대로 쓴다: survived = 한 주 점수 × 0.6 (0~300), margin = 퇴근한 요일 수 (0~5 정수)
//   옛 기록은 margin 이 소수라서 margin=in.(0…5) 으로 걸러진다. player 도 새 키를 써서 옛 최고 기록에 가리지 않게 함
// 로그인 없이 닉네임만 적고, 기기마다 자동으로 만든 값(player)으로 "내 최고 기록 하나"만 올라간다.
// 서버 주소·공개 키는 .env.local 의 VITE_SUPABASE_URL / VITE_SUPABASE_KEY (supabase/schema.sql 참고). 없으면 랭킹 기능 전체가 숨겨진다.
import { tr, trf } from './lang.js';

const URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const KEY = import.meta.env.VITE_SUPABASE_KEY || '';
export const rankOn = !!(URL && KEY);

const NICK_KEY = 'hs_nick', PLAYER_KEY = 'hs_player2';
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

const NEW = 'margin=in.(0,1,2,3,4,5)', toScore = v => Math.round(v / 0.6);
// 조건에 맞는 최고 기록 수 (등수·인원). 서버 함수(rank_of)는 옛 기록까지 세므로 쓰지 않음
async function count(cond = '') {
  const res = await fetch(`${URL}/rest/v1/best_runs?select=nick&${NEW}${cond}&limit=1`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Prefer: 'count=exact' } });
  if (!res.ok) throw new Error(`rank ${res.status}`);
  return +(res.headers.get('content-range') || '').split('/')[1] || 0;
}

export function createRank() {
  if (!rankOn) { document.querySelectorAll('[data-rank]').forEach(n => { n.hidden = true; n.style.display = 'none'; }); return { offer() {}, reset() {}, load() {} }; }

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
        api(`best_runs?select=nick,survived,margin,title&${NEW}&order=survived.desc,created_at.asc&limit=30`),
        api('rpc/rank_stats', { method: 'POST', body: '{}' }),
      ]);
      const me = (store.get(NICK_KEY) || '').trim();
      list.replaceChildren(...(rows.length ? rows.map((r, i) => {
        const li = el('li', r.nick === me ? 'me' : '');
        li.append(el('b', 'no', i + 1), el('span', 'nick', r.nick), el('span', `end ${r.margin >= 5 ? 'success' : ''}`, r.margin >= 5 ? tr('한 주 완주') : trf('{n}일 퇴근', { n: r.margin })),
          el('span', 'at', trf('{n}점', { n: toScore(r.survived) })), el('small', '', r.title));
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
      const run = { player: playerId(), nick, survived: +(res.week * 0.6).toFixed(2), margin: res.cleared, ending: res.ending, title: res.type.name.slice(0, 30), rate: res.rate };
      await api('runs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(run) });
      store.set(NICK_KEY, nick);
      sent = true;
      const [place, st] = await Promise.all([
        count(`&survived=gt.${run.survived + 0.1}`), count(),
      ]);
      msg.textContent = trf('🏆 전체 {p}위 ({n}명 중)', { p: place + 1, n: st });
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
      msg.textContent = trf('이번 주 {n}점을 랭킹에 올려 보세요', { n: res.week });
      bar.hidden = false;
    },
    reset() { res = null; bar.hidden = true; },
    load() { nickIn.value = store.get(NICK_KEY) || ''; },   // 5분만 계정에서 닉네임을 받아 왔을 때
  };
}
