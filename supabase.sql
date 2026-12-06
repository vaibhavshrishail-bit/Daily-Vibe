-- Daily Vibe leaderboard. Applied to the Supabase project "daily-vibe" on 6 December 2026, in three steps:
-- the table and submit_score, then the round pattern and submit_run, then the 1,500-point daily limit.
-- One row per device, per day, per board ('daily' or 'endless').
create table public.scores (
  day date not null,
  mode text not null check (mode in ('daily', 'endless')),
  device uuid not null,
  name text not null check (char_length(name) between 1 and 20),
  score integer not null check (score >= 0 and score <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (day, mode, device)
);
alter table public.scores enable row level security;

-- The public key may read names and scores, never the device ids, and may not write to the table directly.
revoke all on public.scores from anon, authenticated;
grant select (day, mode, name, score, updated_at) on public.scores to anon, authenticated;
create policy "anyone can read the board" on public.scores for select to anon, authenticated using (true);

create view public.board with (security_invoker = on) as
  select day, mode, name, score, updated_at from public.scores;
revoke all on public.board from anon, authenticated;
grant select on public.board to anon, authenticated;

-- The only way to write. It checks the day, the name and the score,
-- keeps the first daily score and the best endless streak.
create or replace function public.submit_score(p_day date, p_mode text, p_device uuid, p_name text, p_score integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 20);
  v_today date := (now() at time zone 'utc')::date;
begin
  if p_mode is null or p_mode not in ('daily', 'endless') then raise exception 'unknown board'; end if;
  if p_device is null then raise exception 'device required'; end if;
  if p_day is null or p_day < v_today - 1 or p_day > v_today + 1 then raise exception 'day out of range'; end if;
  if v_name = '' then raise exception 'name required'; end if;
  if p_score is null or p_score < 0 or p_score > 5000 or (p_mode = 'daily' and p_score > 1500) then raise exception 'score out of range'; end if;
  if (select count(*) from public.scores where day = p_day and mode = p_mode) >= 5000 then raise exception 'board is full for this day'; end if;

  insert into public.scores as s (day, mode, device, name, score)
  values (p_day, p_mode, p_device, v_name, p_score)
  on conflict (day, mode, device) do update
    set name = excluded.name,
        score = case when s.mode = 'endless' then greatest(s.score, excluded.score) else s.score end,
        updated_at = case when s.mode = 'endless' and excluded.score > s.score then now() else s.updated_at end;
end;
$$;
revoke all on function public.submit_score(date, text, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.submit_score(date, text, uuid, text, integer) to anon, authenticated;

-- Round pattern. A daily run can carry six digits: how full each of the five rounds was (0, 1 or 2) and whether
-- the final clue was right (0 or 1). It holds no answers, and the leaderboard draws it as squares.
alter table public.scores add column detail text check (detail ~ '^[0-2]{5}[01]$');
grant select (detail) on public.scores to anon, authenticated;
create or replace view public.board with (security_invoker = on) as
  select day, mode, name, score, updated_at, detail from public.scores;

-- The game calls submit_run; submit_score stays for copies of the game that were loaded before it existed.
-- A perfect daily run is 1,500: five rounds of 100, a speed bonus of up to 50 on each, doubled by the wager.
create or replace function public.submit_run(p_day date, p_mode text, p_device uuid, p_name text, p_score integer, p_detail text default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 20);
  v_today date := (now() at time zone 'utc')::date;
  v_detail text := case when p_mode = 'daily' and p_detail ~ '^[0-2]{5}[01]$' then p_detail else null end;
begin
  if p_mode is null or p_mode not in ('daily', 'endless') then raise exception 'unknown board'; end if;
  if p_device is null then raise exception 'device required'; end if;
  if p_day is null or p_day < v_today - 1 or p_day > v_today + 1 then raise exception 'day out of range'; end if;
  if v_name = '' then raise exception 'name required'; end if;
  if p_score is null or p_score < 0 or p_score > 5000 or (p_mode = 'daily' and p_score > 1500) then raise exception 'score out of range'; end if;
  if (select count(*) from public.scores where day = p_day and mode = p_mode) >= 5000 then raise exception 'board is full for this day'; end if;

  insert into public.scores as s (day, mode, device, name, score, detail)
  values (p_day, p_mode, p_device, v_name, p_score, v_detail)
  on conflict (day, mode, device) do update
    set name = excluded.name,
        score = case when s.mode = 'endless' then greatest(s.score, excluded.score) else s.score end,
        detail = coalesce(s.detail, excluded.detail),
        updated_at = case when s.mode = 'endless' and excluded.score > s.score then now() else s.updated_at end;
end;
$$;
revoke all on function public.submit_run(date, text, uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.submit_run(date, text, uuid, text, integer, text) to anon, authenticated;
