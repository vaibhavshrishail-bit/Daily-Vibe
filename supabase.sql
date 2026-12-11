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


-- ---------------------------------------------------------------- December 7: shared result cards
-- A shared daily result: the numbers its card picture is drawn from. Codes are a ring of 3,000, reused oldest first.
create table if not exists public.shares (
  code int primary key, device uuid, day date not null, n int not null, total int not null, rounds int[] not null, bonus int not null default 0,
  fin int, detail text not null, rank int, outof int, streak int, late boolean not null default false, created timestamptz not null default now());
alter table public.shares enable row level security; -- no policies: only new_share() and the card function (service role) reach it
create index if not exists shares_created_idx on public.shares (created);
create sequence if not exists public.share_seq;
create or replace function public.new_share(p_device uuid, p_day date, p_n int, p_total int, p_rounds int[], p_bonus int, p_fin int, p_detail text,
  p_rank int default null, p_of int default null, p_streak int default null, p_late boolean default false)
returns int language plpgsql security definer set search_path = public as $$
declare v_code int; v_recent int;
begin
  if p_total is null or p_total < 0 or p_total > 1500 or p_n is null or p_n < 1 or p_n > 100000 then raise exception 'out of range'; end if;
  if p_detail is null or p_detail !~ '^[0-2]{5}[01]$' then raise exception 'bad pattern'; end if;
  if array_length(p_rounds, 1) is distinct from 5 or exists (select 1 from unnest(p_rounds) v where v is null or v < 0 or v > 100) then raise exception 'bad rounds'; end if;
  if coalesce(p_bonus, 0) < 0 or coalesce(p_bonus, 0) > 250 or coalesce(p_fin, 0) < -1500 or coalesce(p_fin, 0) > 1500 then raise exception 'out of range'; end if;
  if (select coalesce(sum(v), 0) from unnest(p_rounds) v) + coalesce(p_bonus, 0) + coalesce(p_fin, 0) <> p_total then raise exception 'does not add up'; end if;
  if p_day is null or p_day < current_date - 60 or p_day > current_date + 1 then raise exception 'out of range'; end if;
  select count(*) into v_recent from shares where device = p_device and created > now() - interval '1 day';
  if v_recent >= 60 then raise exception 'too many shares today'; end if;
  select count(*) into v_recent from shares where created > now() - interval '1 day';
  if v_recent >= 2500 then raise exception 'too many shares today'; end if;
  v_code := (nextval('share_seq') % 3000)::int;
  insert into shares (code, device, day, n, total, rounds, bonus, fin, detail, rank, outof, streak, late)
  values (v_code, p_device, p_day, p_n, p_total, p_rounds, coalesce(p_bonus, 0), p_fin, p_detail,
          nullif(greatest(coalesce(p_rank, 0), 0), 0), nullif(greatest(coalesce(p_of, 0), 0), 0), least(greatest(coalesce(p_streak, 0), 0), 100000), coalesce(p_late, false))
  on conflict (code) do update set device = excluded.device, day = excluded.day, n = excluded.n, total = excluded.total, rounds = excluded.rounds, bonus = excluded.bonus,
    fin = excluded.fin, detail = excluded.detail, rank = excluded.rank, outof = excluded.outof, streak = excluded.streak, late = excluded.late, created = now();
  return v_code;
end $$;
revoke all on function public.new_share(uuid, date, int, int, int[], int, int, text, int, int, int, boolean) from public;
grant execute on function public.new_share(uuid, date, int, int, int[], int, int, text, int, int, int, boolean) to anon, authenticated;
-- The card function is deployed from source/share-fn/ (index.ts and card.mjs), with JWT verification off so link previews can fetch it.

-- ---------------------------------------------------------------- difficulty ratings (December 8, 2026)
-- How hard each daily question felt to the people who played it: 1 is no trouble at all, 10 is very hard.
-- One row per device, day and slot; slots 0 to 4 are the five rounds and slot 5 is the final clue. Rating again replaces the earlier rating.
create table if not exists public.ratings (
  device uuid not null,
  day date not null,
  slot smallint not null check (slot between 0 and 5),
  round_id text not null check (length(round_id) between 1 and 60),
  game text check (game is null or length(game) <= 12),
  rating smallint not null check (rating between 1 and 10),
  score smallint check (score is null or score between -1500 and 1500),
  late boolean not null default false,
  created timestamptz not null default now(),
  updated timestamptz not null default now(),
  primary key (device, day, slot)
);
create index if not exists ratings_day_slot on public.ratings (day, slot);
alter table public.ratings enable row level security; -- no policies: only rate_round() reaches it
revoke all on public.ratings from anon, authenticated;

create or replace function public.rate_round(p_device uuid, p_day date, p_slot int, p_id text, p_rating int,
  p_game text default null, p_score int default null, p_late boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_n int;
begin
  if p_device is null or p_day is null or p_day < current_date - 60 or p_day > current_date + 1 then raise exception 'out of range'; end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_rating is null or p_rating < 1 or p_rating > 10 then raise exception 'out of range'; end if;
  if p_id is null or length(p_id) < 1 or length(p_id) > 60 or (p_game is not null and length(p_game) > 12) then raise exception 'bad round'; end if;
  if not exists (select 1 from public.ratings r where r.device = p_device and r.day = p_day and r.slot = p_slot) then
    select count(*) into v_n from public.ratings r where r.created > now() - interval '1 day';
    if v_n >= 20000 then raise exception 'too many ratings today'; end if;
  end if;
  insert into public.ratings (device, day, slot, round_id, game, rating, score, late)
  values (p_device, p_day, p_slot, p_id, p_game, p_rating, case when p_score between -1500 and 1500 then p_score end, coalesce(p_late, false))
  on conflict (device, day, slot) do update set round_id = excluded.round_id, game = excluded.game, rating = excluded.rating,
    score = excluded.score, late = excluded.late, updated = now();
  -- what everyone has said about this question so far, for the line shown under the scale
  return (select jsonb_build_object('n', count(*), 'avg', round(avg(r.rating), 1)) from public.ratings r where r.day = p_day and r.slot = p_slot);
end $$;
revoke all on function public.rate_round(uuid, date, int, text, int, text, int, boolean) from public;
grant execute on function public.rate_round(uuid, date, int, text, int, text, int, boolean) to anon, authenticated;

-- For reading the results: one line per question, on-time runs only. Not exposed to players.
create or replace view public.difficulty with (security_invoker = true) as
  select r.day, r.slot, r.round_id, r.game, count(*) as ratings, round(avg(r.rating), 1) as avg_rating, min(r.rating) as lowest, max(r.rating) as highest,
         round(avg(r.score)) as avg_score
  from public.ratings r where not r.late group by r.day, r.slot, r.round_id, r.game;
revoke all on public.difficulty from anon, authenticated;

-- ---------------------------------------------------------------- each round's speed bonus on a shared card (December 8, 2026)
-- shares.bonuses int[] and new_share2(..., p_bonuses int[]): see the migration "share_round_bonuses". new_share() is unchanged for older
-- copies of the game except that it clears bonuses when a code is reused.
alter table public.shares add column if not exists bonuses int[];

-- ---------------------------------------------------------------- transfer codes (December 8, 2026)
create table if not exists public.backups (
  code text primary key check (code ~ '^[0-9A-F]{10}$'), device uuid not null, payload jsonb not null, created timestamptz not null default now());
create index if not exists backups_device_created on public.backups (device, created);
alter table public.backups enable row level security; -- no policies: only save_backup() and load_backup() reach it
revoke all on public.backups from anon, authenticated;
-- save_backup(p_device uuid, p_payload jsonb) returns the code; load_backup(p_code text) returns the payload for 14 days.
-- Their full text is in the migration "transfer_codes". new_share2() is in "share_round_bonuses".

-- =====================================================================================================================
-- December 11, 2026: a player is found again by name.
-- Two players' phones came back as strangers every day: each time they opened the game from a shared link the browser had
-- nothing saved, so they were asked for a name again, their streak and badges were gone, and one replayed the day's run and
-- posted a second, perfect score under the same name. Browser storage cannot be relied on, so the game now keeps a copy of
-- each named player's progress here and hands it back to a browser that types that name and says "that is me".
-- There is no password: the name is the key, as it is on an arcade machine. Anyone who types a name can carry on as that
-- player. What is kept is game progress only (scores, streak, badges, which questions were seen).
-- =====================================================================================================================

create table if not exists public.saves (
  device  uuid primary key,
  name    text not null,
  payload jsonb not null,
  rev     integer not null default 1,
  src     text,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
create index if not exists saves_name_idx on public.saves (lower(name));
create index if not exists scores_name_idx on public.scores (lower(name));

-- The device that holds a name: the one that used it most recently, on the board or in a save, in the last 60 days.
create or replace function public.name_owner(p_name text)
returns uuid language sql stable security definer set search_path to '' as $$
  select x.device from (
    select s.device, max(s.updated_at) as at from public.scores s where lower(s.name) = lower(p_name) and s.day > current_date - 60 group by s.device
    union all
    select v.device, v.updated from public.saves v where lower(v.name) = lower(p_name) and v.updated > now() - interval '60 days'
  ) x order by x.at desc limit 1;
$$;
revoke all on function public.name_owner(text) from public, anon, authenticated;

-- The game saves after anything worth keeping. p_rev is the revision this browser last saw: if another browser holding the
-- same player has saved since, nothing is written and that newer save is handed back to be merged first.
create or replace function public.save_progress(p_device uuid, p_name text, p_payload jsonb, p_rev integer default 0)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_name text := public.clean_name(p_name);
  v_rev integer;
  v_ip text := nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), '');
  v_src text := case when v_ip is null then null else md5(v_ip || current_date::text) end;
begin
  if p_device is null or p_payload is null or jsonb_typeof(p_payload) <> 'object' or (p_payload ->> 'dev') is distinct from p_device::text then raise exception 'bad save'; end if;
  if octet_length(p_payload::text) > 300000 then raise exception 'save too large'; end if;
  select s.rev into v_rev from public.saves s where s.device = p_device for update;
  if not found then
    if (select count(*) from public.saves) >= 4000 then raise exception 'saves are full'; end if;
    if v_src is not null and (select count(*) from public.saves s where s.src = v_src and s.created > now() - interval '1 day') >= 40 then raise exception 'too many new players from this network today'; end if;
    insert into public.saves (device, name, payload, rev, src) values (p_device, v_name, p_payload, 1, v_src);
    return jsonb_build_object('rev', 1);
  end if;
  if v_rev > coalesce(p_rev, 0) then
    return (select jsonb_build_object('rev', s.rev, 'stale', true, 'payload', s.payload) from public.saves s where s.device = p_device);
  end if;
  update public.saves s set name = v_name, payload = p_payload, rev = s.rev + 1, updated = now() where s.device = p_device;
  return jsonb_build_object('rev', v_rev + 1);
end $$;

-- Is this name a player already? Says so, with how much they have played, and nothing else. p_device is the asking browser:
-- a name it holds itself is not "someone already".
create or replace function public.find_player(p_name text, p_device uuid default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_name text := public.clean_name(p_name); v_dev uuid := public.name_owner(v_name);
begin
  if v_dev is null or v_dev = p_device then return jsonb_build_object('known', false); end if;
  return jsonb_build_object('known', true,
    'runs', (select count(*) from public.scores s where s.device = v_dev and s.mode = 'daily'),
    'last', (select max(s.day) from public.scores s where s.device = v_dev and s.mode = 'daily'));
end $$;

-- The daily scores a device has on the board, newest 60 days: enough to know which days are already played.
create or replace function public.runs_of(p_device uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', s.day, 'score', s.score, 'detail', s.detail) order by s.day), '[]'::jsonb)
  from public.scores s where s.device = p_device and s.mode = 'daily' and s.day > current_date - 60;
$$;
revoke all on function public.runs_of(uuid) from public, anon, authenticated;

-- "That is me": hands the named player to the asking browser: the device to carry on as, the save if there is one, and the
-- days already on the board.
create or replace function public.take_player(p_name text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_name text := public.clean_name(p_name); v_dev uuid := public.name_owner(v_name);
begin
  if v_dev is null then return null; end if;
  return jsonb_build_object('device', v_dev,
    'name', coalesce((select v.name from public.saves v where v.device = v_dev), (select s.name from public.scores s where s.device = v_dev and lower(s.name) = lower(v_name) order by s.updated_at desc limit 1), v_name),
    'rev', coalesce((select v.rev from public.saves v where v.device = v_dev), 0),
    'payload', (select v.payload from public.saves v where v.device = v_dev),
    'runs', public.runs_of(v_dev));
end $$;

-- A browser that already holds a player asks, when it opens, whether another browser has saved since (rev) and which days
-- are on the board, so that a run played elsewhere is not offered again.
create or replace function public.pull_progress(p_device uuid, p_rev integer default 0)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v public.saves%rowtype;
begin
  if p_device is null then return null; end if;
  select * into v from public.saves s where s.device = p_device;
  return jsonb_build_object('rev', coalesce(v.rev, 0), 'payload', case when v.rev > coalesce(p_rev, 0) then v.payload else null end, 'runs', public.runs_of(p_device));
end $$;

revoke all on function public.save_progress(uuid, text, jsonb, integer) from public;
revoke all on function public.find_player(text, uuid) from public;
revoke all on function public.take_player(text) from public;
revoke all on function public.pull_progress(uuid, integer) from public;
grant execute on function public.save_progress(uuid, text, jsonb, integer) to anon, authenticated;
grant execute on function public.find_player(text, uuid) to anon, authenticated;
grant execute on function public.take_player(text) to anon, authenticated;
grant execute on function public.pull_progress(uuid, integer) to anon, authenticated;

-- A name belongs to one player. A browser that has never used a name cannot post under one that another device has used in
-- the last 60 days: it is told to pick another (or to say "that is me" and carry on as that player). The message begins
-- "name not allowed" so that a copy of the game from before this change also asks for another name.
create or replace function public.submit_run(p_day date, p_mode text, p_device uuid, p_name text, p_score integer, p_detail text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v_name text := public.clean_name(p_name);
  v_detail text := case when p_mode = 'daily' and p_detail ~ '^[0-2]{5}[01]$' then p_detail else null end;
  v_src text := public.guard_score(p_day, p_mode, p_device, p_score, v_detail);
begin
  if not exists (select 1 from public.scores s where s.device = p_device and lower(s.name) = lower(v_name))
     and (exists (select 1 from public.scores s where lower(s.name) = lower(v_name) and s.device <> p_device and s.day > p_day - 60)
       or exists (select 1 from public.saves v where lower(v.name) = lower(v_name) and v.device <> p_device and v.updated > now() - interval '60 days')) then
    raise exception 'name not allowed: it belongs to another player';
  end if;
  insert into public.scores as s (day, mode, device, name, score, detail, src)
  values (p_day, p_mode, p_device, v_name, p_score, v_detail, v_src)
  on conflict (day, mode, device) do update
    set name = excluded.name,
        score = case when s.mode = 'endless' then greatest(s.score, excluded.score) else s.score end,
        detail = coalesce(s.detail, excluded.detail),
        updated_at = case when s.mode = 'endless' and excluded.score > s.score then now() else s.updated_at end;
end $$;

-- A result card must carry the score that is on the board. A daily run keeps its first score, so a card for a replay, with a
-- different total, is refused.
create or replace function public.new_share2(p_device uuid, p_day date, p_n integer, p_total integer, p_rounds integer[], p_bonus integer, p_fin integer, p_detail text, p_rank integer default null, p_of integer default null, p_streak integer default null, p_late boolean default false, p_bonuses integer[] default null)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare v_code int;
begin
  if p_bonuses is not null and (array_length(p_bonuses, 1) is distinct from 5 or exists (select 1 from unnest(p_bonuses) v where v is null or v < 0 or v > 50)
     or (select coalesce(sum(v), 0) from unnest(p_bonuses) v) <> coalesce(p_bonus, 0)) then raise exception 'bad bonuses'; end if;
  if not coalesce(p_late, false) and exists (select 1 from public.scores s where s.day = p_day and s.mode = 'daily' and s.device = p_device and s.score <> p_total) then
    raise exception 'not the score on the board';
  end if;
  v_code := public.new_share(p_device, p_day, p_n, p_total, p_rounds, p_bonus, p_fin, p_detail, p_rank, p_of, p_streak, p_late);
  update public.shares set bonuses = p_bonuses where code = v_code;
  return v_code;
end $$;
-- Daily Puzzles: a third board (December 11, 2026). Five games of 0 to 100 points, so a day's score runs from 0 to 500 and its
-- pattern is five squares with no Final Clue. Like the daily trivia run, a day's first score stays.
alter table public.scores drop constraint scores_mode_check;
alter table public.scores add constraint scores_mode_check check (mode in ('daily', 'endless', 'puzzle'));
alter table public.scores drop constraint scores_detail_check;
alter table public.scores add constraint scores_detail_check check (detail is null or detail ~ '^[0-2]{5}[01]?$');

create or replace function public.guard_score(p_day date, p_mode text, p_device uuid, p_score integer, p_detail text)
returns text language plpgsql set search_path to '' as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_ip text := nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), '');
  v_src text := case when v_ip is null then null else md5(v_ip || p_day::text) end;
  v_max integer := 0; v_min integer := 0; i integer; b integer; fin integer;
begin
  if p_mode is null or p_mode not in ('daily', 'endless', 'puzzle') then raise exception 'unknown board'; end if;
  if p_device is null then raise exception 'device required'; end if;
  if p_day is null or p_day < v_today - 1 or p_day > v_today + 1 then raise exception 'day out of range'; end if;
  if p_score is null or p_score < 0 or (p_mode = 'daily' and p_score > 1500) or (p_mode = 'endless' and p_score > 2000) or (p_mode = 'puzzle' and p_score > 500) then raise exception 'score out of range'; end if;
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
  -- a puzzle score always comes with its five squares, and has to lie inside what those squares allow
  if p_mode = 'puzzle' then
    if p_detail is null or p_detail !~ '^[0-2]{5}$' then raise exception 'score does not match its rounds'; end if;
    for i in 1..5 loop
      b := substr(p_detail, i, 1)::integer;
      v_max := v_max + case b when 2 then 100 when 1 then 84 else 39 end;
      v_min := v_min + case b when 2 then 85 when 1 then 40 else 0 end;
    end loop;
    if p_score > v_max or p_score < v_min then raise exception 'score does not match its rounds'; end if;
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
  v_detail text := case when p_mode = 'daily' and p_detail ~ '^[0-2]{5}[01]$' then p_detail when p_mode = 'puzzle' and p_detail ~ '^[0-2]{5}$' then p_detail else null end;
  v_src text := public.guard_score(p_day, p_mode, p_device, p_score, v_detail);
begin
  if not exists (select 1 from public.scores s where s.device = p_device and lower(s.name) = lower(v_name))
     and (exists (select 1 from public.scores s where lower(s.name) = lower(v_name) and s.device <> p_device and s.day > p_day - 60)
       or exists (select 1 from public.saves v where lower(v.name) = lower(v_name) and v.device <> p_device and v.updated > now() - interval '60 days')) then
    raise exception 'name not allowed: it belongs to another player';
  end if;
  insert into public.scores as s (day, mode, device, name, score, detail, src)
  values (p_day, p_mode, p_device, v_name, p_score, v_detail, v_src)
  on conflict (day, mode, device) do update
    set name = excluded.name,
        score = case when s.mode = 'endless' then greatest(s.score, excluded.score) else s.score end,
        detail = coalesce(s.detail, excluded.detail),
        updated_at = case when s.mode = 'endless' and excluded.score > s.score then now() else s.updated_at end;
end $$;
