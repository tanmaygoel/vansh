-- One question for one relative, opened from a link without an account.
create table invites (
  id uuid primary key,
  seq bigint generated always as identity,
  family_id uuid not null references families on delete cascade,
  token_hash text not null unique,
  person uuid not null references people on delete cascade,
  question text not null,
  created_at timestamptz not null default now(),
  opened_at timestamptz
);
create index on invites (family_id);
create index on invites (person);
alter table sessions add column invite_id uuid references invites on delete set null;
create index on sessions (invite_id);

-- As before, and links made for someone move with them when two people turn out to be one.
create or replace function commit_plan(p_family uuid, p_session uuid, p_clip uuid, p_plan jsonb)
returns boolean
language plpgsql
as $$
declare
  m record;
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

  for m in select (x ->> 'gone')::uuid as gone, (x ->> 'kept')::uuid as kept
    from jsonb_array_elements(p_plan -> 'merge') with ordinality t(x, n) order by n
  loop
    update stories set people = (
        select array_agg(id order by first) from (
          select id, min(n) as first from unnest(array_replace(people, m.gone, m.kept)) with ordinality u(id, n) group by id
        ) once
      ) where family_id = p_family and m.gone = any (people);
    update sessions set teller_person = m.kept where family_id = p_family and teller_person = m.gone;
    update invites set person = m.kept where family_id = p_family and person = m.gone;
    update questions set about = m.kept where family_id = p_family and about = m.gone;
  end loop;
  delete from people where family_id = p_family
    and id in (select x::uuid from jsonb_array_elements_text(p_plan -> 'remove' -> 'people') x)
    and (is_placeholder or id in (select (x ->> 'gone')::uuid from jsonb_array_elements(p_plan -> 'merge') x));

  -- Only the first thing said after a question can be its answer.
  update questions set on_yes = null where session_id = p_session and asked_at is not null and on_yes is not null;
  insert into questions (family_id, session_id, text, about, on_yes)
    select p_family, p_session, q ->> 'text', (q ->> 'about')::uuid, nullif(q -> 'on_yes', 'null')
    from jsonb_array_elements(p_plan -> 'questions') q;
  return true;
end;
$$;
