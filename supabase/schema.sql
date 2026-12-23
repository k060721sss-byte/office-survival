-- 2026-12-23부터 규칙이 바뀌어 survived = 한 주 점수(0~500) × 0.6, margin = 퇴근한 요일 수(0~5)로 쓴다 (src/rank.js). 표는 그대로라 다시 실행할 필요 없음
-- 하겠습니다 랭킹 (Supabase SQL Editor 에 통째로 붙여넣고 Run)
-- 기록 한 판 = runs 한 줄. 랭킹은 "기기(player)별 최고 기록" 하나만 올라간다.

create table if not exists public.runs (
  id         bigint generated always as identity primary key,
  player     text   not null check (char_length(player) between 8 and 64),   -- 기기마다 자동으로 만든 무작위 값 (로그인 없음)
  nick       text   not null check (char_length(nick) between 1 and 12),
  survived   real   not null check (survived between 0 and 300),            -- 버틴 시간(초). 300 = 18시 퇴근
  margin     real   not null check (margin between -100 and 200),           -- 끝났을 때 여유 (200 - 업무량 - 눈치). 같은 시간일 때 순서
  ending     text   not null check (ending in ('success', 'burnout', 'marked')),
  title      text   not null check (char_length(title) <= 30),               -- 칭호
  rate       int    not null check (rate between 0 and 100),                -- 거절률
  created_at timestamptz not null default now()
);

alter table public.runs enable row level security;

-- 누구나 기록을 올릴 수 있고(수정·삭제는 불가), 읽는 건 아래 view/함수로만 한다
drop policy if exists "anyone can insert" on public.runs;
create policy "anyone can insert" on public.runs for insert to anon with check (true);

-- 기기별 최고 기록 (같은 시간이면 여유가 큰 쪽, 그래도 같으면 먼저 올린 쪽)
create or replace view public.best_runs as
  select distinct on (player) nick, survived, margin, ending, title, rate, created_at
  from public.runs
  order by player, survived desc, margin desc, created_at asc;

grant select on public.best_runs to anon;

-- 전체 현황: 출근 횟수와 엔딩별 횟수 (모든 판 기준)
create or replace function public.rank_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'total',   count(*),
    'players', count(distinct player),
    'success', count(*) filter (where ending = 'success'),
    'burnout', count(*) filter (where ending = 'burnout'),
    'marked',  count(*) filter (where ending = 'marked')
  ) from public.runs;
$$;
grant execute on function public.rank_stats() to anon;

-- 내 기록이 몇 위인지 (best_runs 기준)
create or replace function public.rank_of(p_survived real, p_margin real) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int + 1 from public.best_runs
  where survived > p_survived or (survived = p_survived and margin > p_margin);
$$;
grant execute on function public.rank_of(real, real) to anon;
