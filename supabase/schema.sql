-- Wklej całość w Supabase: SQL Editor → Run.
-- Klucz anon może być w stronie. Tabele są zamknięte.
-- Zapis idzie tylko przez funkcje: unikalne nazwy, punkty z katalogu, klucz członka.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_fold text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  name text not null,
  name_fold text not null,
  token_hash text not null,
  created_at timestamptz not null default now(),
  unique (team_id, name_fold)
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  action_id text not null,
  bonuses text[] not null default '{}',
  points integer not null check (points >= 0 and points <= 155),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists entries_member_id_idx on public.entries (member_id);

revoke all on table public.teams from public, anon, authenticated;
revoke all on table public.members from public, anon, authenticated;
revoke all on table public.entries from public, anon, authenticated;

alter table public.teams enable row level security;
alter table public.members enable row level security;
alter table public.entries enable row level security;

create or replace function public.team_public(p_team_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'createdAt', (extract(epoch from t.created_at) * 1000)::bigint,
    'points', coalesce((
      select sum(e.points)::int
      from public.members m
      join public.entries e on e.member_id = m.id
      where m.team_id = t.id
    ), 0),
    'members', coalesce((
      select jsonb_agg(
        row_json order by points desc, name
      )
      from (
        select
          m.name,
          coalesce(sum(e.points), 0)::int as points,
          jsonb_build_object(
            'id', m.id,
            'name', m.name,
            'points', coalesce(sum(e.points), 0)::int,
            'entries', coalesce((
              select jsonb_agg(
                jsonb_build_object(
                  'id', e.id,
                  'actionId', e.action_id,
                  'bonuses', to_jsonb(e.bonuses),
                  'points', e.points,
                  'note', e.note,
                  'at', (extract(epoch from e.created_at) * 1000)::bigint
                )
                order by e.created_at
              )
              from public.entries e
              where e.member_id = m.id
            ), '[]'::jsonb)
          ) as row_json
        from public.members m
        left join public.entries e on e.member_id = m.id
        where m.team_id = t.id
        group by m.id
      ) listed
    ), '[]'::jsonb)
  )
  from public.teams t
  where t.id = p_team_id;
$$;

create or replace function public.quote_points(p_action_id text, p_bonuses text[])
returns table (action_id text, bonuses text[], points integer)
language plpgsql
immutable
set search_path = public
as $$
declare
  base integer;
  bonus_points integer := 0;
  seen text[] := '{}';
  bonus text;
  extra integer;
begin
  base := case p_action_id
    when 'accident' then 1
    when 'almost' then 5
    when 'private' then 10
    when 'self' then 20
    when 'witnesses' then 30
    when 'selfPrivate' then 40
    when 'selfPublic' then 50
    when 'accusedPrivate' then 60
    when 'accusedPublic' then 70
    when 'innocent' then 80
    when 'youDidIt' then 90
    when 'masterpiece' then 100
    else null
  end;
  if base is null then
    return;
  end if;
  foreach bonus in array coalesce(p_bonuses, '{}'::text[])
  loop
    if bonus = any (seen) then
      continue;
    end if;
    extra := case bonus
      when 'friend' then 10
      when 'before' then 20
      when 'vodka' then 25
      else null
    end;
    if extra is null then
      continue;
    end if;
    seen := array_append(seen, bonus);
    bonus_points := bonus_points + extra;
  end loop;
  action_id := p_action_id;
  bonuses := seen;
  points := base + bonus_points;
  return next;
end;
$$;

create or replace function public.list_teams()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(public.team_public(t.id) order by t.name),
    '[]'::jsonb
  )
  from public.teams t;
$$;

create or replace function public.create_team(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_id uuid;
begin
  if v_name = '' then
    raise exception 'Podaj nazwę.';
  end if;
  if char_length(v_name) > 40 then
    raise exception 'Najwyżej 40 znaków.';
  end if;
  insert into public.teams (name, name_fold)
  values (v_name, lower(v_name))
  returning id into v_id;
  return jsonb_build_object('team', public.team_public(v_id));
exception
  when unique_violation then
    raise exception 'Taki zespół już jest.';
end;
$$;

create or replace function public.join_team(p_team_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_token text;
  v_id uuid;
begin
  if not exists (select 1 from public.teams where id = p_team_id) then
    raise exception 'Nie ma takiego zespołu.';
  end if;
  if v_name = '' then
    raise exception 'Podaj nazwę.';
  end if;
  if char_length(v_name) > 40 then
    raise exception 'Najwyżej 40 znaków.';
  end if;
  v_token := rtrim(translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_'), '=');
  insert into public.members (team_id, name, name_fold, token_hash)
  values (
    p_team_id,
    v_name,
    lower(v_name),
    encode(extensions.digest(v_token, 'sha256'), 'hex')
  )
  returning id into v_id;
  return jsonb_build_object(
    'token', v_token,
    'memberId', v_id,
    'team', public.team_public(p_team_id)
  );
exception
  when unique_violation then
    raise exception 'Takie imię już jest w tym zespole.';
end;
$$;

create or replace function public.add_entry(
  p_team_id uuid,
  p_member_id uuid,
  p_token text,
  p_action_id text,
  p_bonuses text[],
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_action text;
  v_bonuses text[];
  v_points integer;
  v_note text;
  v_count integer;
begin
  select token_hash into v_hash
  from public.members
  where id = p_member_id and team_id = p_team_id;
  if v_hash is null
    or encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') is distinct from v_hash then
    raise exception 'Brak klucza członka. Dołącz do zespołu jeszcze raz z tej przeglądarki.';
  end if;
  select count(*) into v_count from public.entries where member_id = p_member_id;
  if v_count >= 500 then
    raise exception 'Na tej karcie jest już 500 wpisów.';
  end if;
  select q.action_id, q.bonuses, q.points
  into v_action, v_bonuses, v_points
  from public.quote_points(p_action_id, p_bonuses) q;
  if v_action is null then
    raise exception 'Nie ma takiego wyczynu.';
  end if;
  v_note := left(regexp_replace(btrim(coalesce(p_note, '')), '\s+', ' ', 'g'), 80);
  insert into public.entries (member_id, action_id, bonuses, points, note)
  values (p_member_id, v_action, v_bonuses, v_points, v_note);
  return jsonb_build_object(
    'team', public.team_public(p_team_id),
    'points', v_points
  );
end;
$$;

create or replace function public.remove_entry(
  p_team_id uuid,
  p_member_id uuid,
  p_token text,
  p_entry_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_deleted integer;
begin
  select token_hash into v_hash
  from public.members
  where id = p_member_id and team_id = p_team_id;
  if v_hash is null
    or encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') is distinct from v_hash then
    raise exception 'Brak klucza członka.';
  end if;
  delete from public.entries
  where id = p_entry_id and member_id = p_member_id;
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'Nie ma takiego wpisu.';
  end if;
  return jsonb_build_object('team', public.team_public(p_team_id));
end;
$$;

create or replace function public.clear_entries(
  p_team_id uuid,
  p_member_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
begin
  select token_hash into v_hash
  from public.members
  where id = p_member_id and team_id = p_team_id;
  if v_hash is null
    or encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') is distinct from v_hash then
    raise exception 'Brak klucza członka.';
  end if;
  delete from public.entries where member_id = p_member_id;
  return jsonb_build_object('team', public.team_public(p_team_id));
end;
$$;

revoke all on function public.team_public(uuid) from public, anon, authenticated;
revoke all on function public.quote_points(text, text[]) from public, anon, authenticated;
revoke all on function public.list_teams() from public;
revoke all on function public.create_team(text) from public;
revoke all on function public.join_team(uuid, text) from public;
revoke all on function public.add_entry(uuid, uuid, text, text, text[], text) from public;
revoke all on function public.remove_entry(uuid, uuid, text, uuid) from public;
revoke all on function public.clear_entries(uuid, uuid, text) from public;

grant execute on function public.list_teams() to anon;
grant execute on function public.create_team(text) to anon;
grant execute on function public.join_team(uuid, text) to anon;
grant execute on function public.add_entry(uuid, uuid, text, text, text[], text) to anon;
grant execute on function public.remove_entry(uuid, uuid, text, uuid) to anon;
grant execute on function public.clear_entries(uuid, uuid, text) to anon;

notify pgrst, 'reload schema';
