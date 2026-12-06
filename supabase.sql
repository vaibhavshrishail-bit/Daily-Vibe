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

-- ====================================================================================================================
-- Added 6 December 2026: names, flooding and score checks, and friends boards. Everything below replaces what it redefines.

-- 1. Names. One rule for every way a name reaches the board: trimmed, at most 20 characters, and no slurs or strong profanity.
--    Matching is per word, with common letter swaps undone. Words that are also real names or parts of names are matched whole
--    or at the start of a word only, so "Akshit", "Nazir" and "Supaporn" pass. The game repeats this rule (source/src/board.js).
create or replace function public.clean_name(p_name text)
returns text language plpgsql immutable set search_path to '' as $$
declare
  v text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 20);
  n text := translate(lower(v), '013457@$!', 'oieastasi');
  tok text;
begin
  if v = '' then raise exception 'name required'; end if;
  foreach tok in array regexp_split_to_array(btrim(regexp_replace(n, '[^a-z ]', '', 'g')), ' +') loop
    if tok ~ '(fuck|cunt|nigg|faggot|rapist|whore|pussy|hitler|asshole|dickhead|cocksuck|motherf|bitch)'
       or tok ~ '^(shit|slut|twat|wank|retard)'
       or tok ~ '^(nazi|porn|kike|chink|cum|fag|spic|paki|kkk|tranny)$' then
      raise exception 'name not allowed';
    end if;
  end loop;
  return v;
end;
$$;
revoke all on function public.clean_name(text) from public, anon, authenticated;

-- 2. Flooding and impossible scores. Each row remembers a one-day fingerprint of the network it came from (never readable by
--    players, never the address itself, and different every day), so one network cannot fill a day's board with made-up players.
alter table public.scores add column if not exists src text;

create or replace function public.guard_score(p_day date, p_mode text, p_device uuid, p_score integer, p_detail text)
returns text language plpgsql set search_path to '' as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_ip text := nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), '');
  v_src text := case when v_ip is null then null else md5(v_ip || p_day::text) end;
  v_max integer := 0; v_min integer := 0; i integer; b integer; fin integer;
begin
  if p_mode is null or p_mode not in ('daily', 'endless') then raise exception 'unknown board'; end if;
  if p_device is null then raise exception 'device required'; end if;
  if p_day is null or p_day < v_today - 1 or p_day > v_today + 1 then raise exception 'day out of range'; end if;
  if p_score is null or p_score < 0 or (p_mode = 'daily' and p_score > 1500) or (p_mode = 'endless' and p_score > 2000) then raise exception 'score out of range'; end if;
  -- a daily score has to be reachable from its own round pattern: each round's band bounds its points, and the wager at most doubles the total
  if p_mode = 'daily' and p_detail ~ '^[0-2]{5}[01]$' then
    for i in 1..5 loop
      b := substr(p_detail, i, 1)::integer;
      v_max := v_max + case b when 2 then 150 when 1 then 134 else 39 end;
      v_min := v_min + case b when 2 then 85 when 1 then 40 else 0 end;
    end loop;
    fin := substr(p_detail, 6, 1)::integer;
    if p_score > v_max * (1 + fin) or (fin = 1 and p_score < v_min) then raise exception 'score does not match its rounds'; end if;
  end if;
  if (select count(*) from public.scores where day = p_day and mode = p_mode) >= 5000 then raise exception 'board is full for this day'; end if;
  if v_src is not null and not exists (select 1 from public.scores where day = p_day and mode = p_mode and device = p_device)
     and (select count(*) from public.scores where day = p_day and mode = p_mode and src = v_src) >= 40 then
    raise exception 'too many players from this network today';
  end if;
  return v_src;
end;
$$;
revoke all on function public.guard_score(date, text, uuid, integer, text) from public, anon, authenticated;

create or replace function public.submit_run(p_day date, p_mode text, p_device uuid, p_name text, p_score integer, p_detail text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v_name text := public.clean_name(p_name);
  v_detail text := case when p_mode = 'daily' and p_detail ~ '^[0-2]{5}[01]$' then p_detail else null end;
  v_src text := public.guard_score(p_day, p_mode, p_device, p_score, v_detail);
begin
  insert into public.scores as s (day, mode, device, name, score, detail, src)
  values (p_day, p_mode, p_device, v_name, p_score, v_detail, v_src)
  on conflict (day, mode, device) do update
    set name = excluded.name,
        score = case when s.mode = 'endless' then greatest(s.score, excluded.score) else s.score end,
        detail = coalesce(s.detail, excluded.detail),
        updated_at = case when s.mode = 'endless' and excluded.score > s.score then now() else s.updated_at end;
end;
$$;

create or replace function public.submit_score(p_day date, p_mode text, p_device uuid, p_name text, p_score integer)
returns void language plpgsql security definer set search_path to '' as $$
begin
  perform public.submit_run(p_day, p_mode, p_device, p_name, p_score, null);
end;
$$;

-- 3. Friends boards. A group is a name and an eight-character code. Whoever has the code (through an invite link) can join it
--    and read its board: the same scores as the main board, limited to the group's members. Tables are closed; functions are the only door.
create table if not exists public.groups (
  code text primary key check (code ~ '^[a-f0-9]{8}$'),
  name text not null check (char_length(name) between 1 and 30),
  owner uuid not null,
  created_at timestamptz not null default now()
);
create table if not exists public.members (
  code text not null references public.groups(code) on delete cascade,
  device uuid not null,
  joined_at timestamptz not null default now(),
  primary key (code, device)
);
create index if not exists members_device on public.members(device);
alter table public.groups enable row level security;
alter table public.members enable row level security;
revoke all on public.groups, public.members from anon, authenticated;

create or replace function public.create_group(p_name text, p_device uuid)
returns text language plpgsql security definer set search_path to '' as $$
declare
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 30);
  v_code text;
begin
  if p_device is null then raise exception 'device required'; end if;
  -- the name rule reads 20 characters at a time: check both ends of a longer name
  perform public.clean_name(left(v_name, 20)); perform public.clean_name(right(v_name, 20));
  if (select count(*) from public.groups where owner = p_device) >= 10 then raise exception 'too many groups'; end if;
  loop
    v_code := substr(md5(random()::text || clock_timestamp()::text || p_device::text), 1, 8);
    exit when not exists (select 1 from public.groups where code = v_code);
  end loop;
  insert into public.groups (code, name, owner) values (v_code, v_name, p_device);
  insert into public.members (code, device) values (v_code, p_device);
  return v_code;
end;
$$;

create or replace function public.join_group(p_code text, p_device uuid)
returns text language plpgsql security definer set search_path to '' as $$
declare v_name text;
begin
  if p_device is null then raise exception 'device required'; end if;
  select name into v_name from public.groups where code = lower(coalesce(p_code, ''));
  if v_name is null then raise exception 'no such group'; end if;
  if not exists (select 1 from public.members where code = lower(p_code) and device = p_device) then
    if (select count(*) from public.members where code = lower(p_code)) >= 200 then raise exception 'group is full'; end if;
    if (select count(*) from public.members where device = p_device) >= 20 then raise exception 'too many groups'; end if;
    insert into public.members (code, device) values (lower(p_code), p_device);
  end if;
  return v_name;
end;
$$;

create or replace function public.group_board(p_code text, p_day date, p_mode text)
returns table (name text, score integer, detail text, updated_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select s.name, s.score, s.detail, s.updated_at
  from public.scores s join public.members m on m.device = s.device
  where m.code = lower(coalesce(p_code, '')) and s.day = p_day and s.mode = p_mode
  order by s.score desc, s.updated_at asc
  limit 200;
$$;

revoke all on function public.submit_run(date, text, uuid, text, integer, text) from public;
revoke all on function public.submit_score(date, text, uuid, text, integer) from public;
revoke all on function public.create_group(text, uuid) from public;
revoke all on function public.join_group(text, uuid) from public;
revoke all on function public.group_board(text, date, text) from public;
grant execute on function public.submit_run(date, text, uuid, text, integer, text) to anon, authenticated;
grant execute on function public.submit_score(date, text, uuid, text, integer) to anon, authenticated;
grant execute on function public.create_group(text, uuid) to anon, authenticated;
grant execute on function public.join_group(text, uuid) to anon, authenticated;
grant execute on function public.group_board(text, date, text) to anon, authenticated;
