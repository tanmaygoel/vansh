-- Vansh: one family archive per secret link.
-- Only the server connects to this database. The browser never does.

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  languages text[] not null default '{hi-IN}',
  is_demo boolean not null default false,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

-- `seq` keeps the order things were said: rows saved together share one created_at.
create table people (
  id uuid primary key,
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  names jsonb not null default '{}',
  nicknames text[] not null default '{}',
  gender text check (gender in ('m', 'f')),
  living boolean,
  place text,
  birth_year int,
  death_year int,
  is_placeholder boolean not null default false,
  confirmed boolean not null default false,
  clip_id uuid,
  evidence text,
  created_at timestamptz not null default now()
);
create index on people (family_id);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  teller_person uuid not null references people on delete cascade,
  language text not null,
  kind text not null default 'conversation' check (kind in ('conversation', 'link_answer', 'upload')),
  consent_at timestamptz not null,
  started_at timestamptz not null default now()
);
create index on sessions (family_id);

create table clips (
  -- Made on the phone, so a piece sent twice after a dropped connection is saved once.
  id uuid primary key,
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  session_id uuid not null references sessions on delete cascade,
  storage_path text not null,
  transcript text not null default '',
  words jsonb not null default '[]',
  language text not null,
  understood boolean not null default false,
  problems jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index on clips (session_id, seq);
create index on clips (family_id);

create table links (
  id uuid primary key,
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  type text not null check (type in ('parent_of', 'spouse_of')),
  from_person uuid not null references people on delete cascade,
  to_person uuid not null references people on delete cascade,
  confirmed boolean not null default false,
  clip_id uuid references clips on delete set null,
  evidence text,
  created_at timestamptz not null default now(),
  check (from_person <> to_person)
);
create index on links (family_id);
create index on links (from_person);
create index on links (to_person);

-- "Older than", between two people, because that is how families say it.
create table sibling_orders (
  id uuid primary key,
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  older uuid not null references people on delete cascade,
  younger uuid not null references people on delete cascade,
  clip_id uuid references clips on delete set null,
  evidence text,
  check (older <> younger)
);
create index on sibling_orders (family_id);
create index on sibling_orders (older);
create index on sibling_orders (younger);

create table stories (
  id uuid primary key,
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  text text not null,
  language text not null,
  translations jsonb not null default '{}',
  people uuid[] not null,
  clip_id uuid not null references clips on delete cascade,
  start_ms int,
  end_ms int,
  created_at timestamptz not null default now()
);
create index on stories (family_id);
create index on stories (clip_id);

create table questions (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  session_id uuid not null references sessions on delete cascade,
  text text not null,
  about uuid references people on delete set null,
  asked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on questions (session_id, seq);
create index on questions (family_id);

alter table people add foreign key (clip_id) references clips on delete set null;
create index on people (clip_id);
create index on links (clip_id);
create index on sibling_orders (clip_id);
create index on sessions (teller_person);
create index on questions (about);

-- Saves everything one clip taught us, or nothing. Saving the same clip twice does nothing.
create function commit_plan(p_family uuid, p_session uuid, p_clip uuid, p_plan jsonb)
returns boolean
language plpgsql
as $$
begin
  update clips set understood = true, problems = coalesce(p_plan -> 'problems', '[]')
    where id = p_clip and family_id = p_family and session_id = p_session and not understood;
  if not found then
    return false;
  end if;

  insert into people (id, family_id, names, nicknames, gender, living, place, birth_year, death_year, is_placeholder, confirmed, clip_id, evidence)
    select r.id, p_family, r.names, r.nicknames, r.gender, r.living, r.place, r.birth_year, r.death_year, r.is_placeholder, r.confirmed, r.clip_id, r.evidence
    from jsonb_populate_recordset(null::people, p_plan -> 'save' -> 'people') r
  on conflict (id) do update set
    names = excluded.names, nicknames = excluded.nicknames, gender = excluded.gender, living = excluded.living,
    place = excluded.place, birth_year = excluded.birth_year, death_year = excluded.death_year,
    is_placeholder = excluded.is_placeholder, confirmed = excluded.confirmed
    where people.family_id = p_family;

  insert into links (id, family_id, type, from_person, to_person, confirmed, clip_id, evidence)
    select r.id, p_family, r.type, r.from_person, r.to_person, r.confirmed, r.clip_id, r.evidence
    from jsonb_populate_recordset(null::links, p_plan -> 'save' -> 'links') r
  on conflict (id) do update set
    from_person = excluded.from_person, to_person = excluded.to_person, confirmed = excluded.confirmed
    where links.family_id = p_family;

  insert into sibling_orders (id, family_id, older, younger, clip_id, evidence)
    select r.id, p_family, r.older, r.younger, r.clip_id, r.evidence
    from jsonb_populate_recordset(null::sibling_orders, p_plan -> 'save' -> 'orders') r
  on conflict (id) do update set older = excluded.older, younger = excluded.younger
    where sibling_orders.family_id = p_family;

  insert into stories (id, family_id, text, language, people, clip_id, start_ms, end_ms)
    select r.id, p_family, r.text, r.language, r.people, r.clip_id, r.start_ms, r.end_ms
    from jsonb_populate_recordset(null::stories, p_plan -> 'save' -> 'stories') r;

  delete from links where family_id = p_family
    and id in (select x::uuid from jsonb_array_elements_text(p_plan -> 'remove' -> 'links') x);
  delete from sibling_orders where family_id = p_family
    and id in (select x::uuid from jsonb_array_elements_text(p_plan -> 'remove' -> 'orders') x);
  delete from people where family_id = p_family and is_placeholder
    and id in (select x::uuid from jsonb_array_elements_text(p_plan -> 'remove' -> 'people') x);

  insert into questions (family_id, session_id, text, about)
    select p_family, p_session, q ->> 'text', (q ->> 'about')::uuid
    from jsonb_array_elements(p_plan -> 'questions') q;
  return true;
end;
$$;
