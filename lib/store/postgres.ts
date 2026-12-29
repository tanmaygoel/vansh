import "server-only";
import { LATER } from "@/lib/family/agenda";
import type { ClipText } from "@/lib/family/moments";
import type { Story, Tree } from "@/lib/family/types";
import type { AskedQuestion, Clip, Facts, Family, Invite, Session, Store } from "./types";

/** Runs one parameterised query. Neon in the app, an in-process Postgres in the tests. */
export type Query = (text: string, params: unknown[]) => Promise<Record<string, unknown>[]>;

export interface Files {
  put(path: string, data: ArrayBuffer): Promise<void>;
  get(path: string): Promise<ArrayBuffer | null>;
  /** Deletes every file whose path starts with this. */
  removeAll(folder: string): Promise<void>;
}

const PERSON = "id, names, nicknames, gender, living, place, birth_year, death_year, is_placeholder, confirmed, clip_id, evidence";
const CLIP = "id, family_id, session_id, storage_path, transcript, words, language, understood";
const INVITE = `id, family_id, person, question, opened_at, exists (
  select from sessions s join clips c on c.session_id = s.id where s.invite_id = invites.id) as answered`;
const SESSION = "id, family_id, teller_person, language";

const TODAY = "(now() at time zone 'Asia/Kolkata')::date";
/** Adds one to today's count and returns a row, or returns nothing when the count is already at the limit. */
const COUNT = (what: string, limit: string) =>
  `insert into usage (what, count) values (${what}, 1)
   on conflict (day, what) do update set count = usage.count + 1 where usage.count < ${limit}::int returning count`;

export function postgresStore(query: Query, files: Files): Store {
  const all = async <T>(text: string, ...params: unknown[]) => (await query(text, params)) as T[];
  const one = async <T>(text: string, ...params: unknown[]) => (await all<T>(text, ...params))[0] ?? null;

  return {
    async createFamily({ name, language, token_hash }, teller, visitor, { familiesPerVisitor }) {
      await query("delete from usage where day < current_date - 7", []);
      return one<Family>(
        `with v as (${COUNT("$7", "$8")}),
              f as (insert into families (name, languages, token_hash) select $1, array[$2], $3 from v returning id, name, languages),
              p as (insert into people (id, family_id, names, gender, living, confirmed)
                    select $4::uuid, f.id, $5::jsonb, $6, true, true from f)
         select * from f`,
        name,
        language,
        token_hash,
        teller.id,
        JSON.stringify(teller.names),
        teller.gender,
        `visitor:${visitor}`,
        familiesPerVisitor,
      );
    },
    async spend(id, { familyCalls, siteCalls }) {
      // Both counts in one trip. The site's is touched only when the family has calls left.
      const used = await one<{ family: number; site: number }>(
        `with f as (${COUNT("$1", "$2")}),
              s as (insert into usage (what, count) select 'site', 1 from f
                    on conflict (day, what) do update set count = usage.count + 1 where usage.count < $3::int returning count)
         select (select count(*) from f)::int as family, (select count(*) from s)::int as site`,
        `family:${id}`,
        familyCalls,
        siteCalls,
      );
      if (!used?.family) return "family";
      if (used.site) return null;
      await all(`update usage set count = count - 1 where day = ${TODAY} and what = $1`, `family:${id}`);
      return "site";
    },
    unspend: async (id) =>
      void (await all(`update usage set count = count - 1 where day = ${TODAY} and what in ($1, 'site') and count > 0`, `family:${id}`)),
    familyByToken: (hash) =>
      one<Family>(
        `select id, name, languages from families
         where token_hash = $1 or id = (select family_id from invites where token_hash = $1)`,
        hash,
      ),
    async deleteFamily(id) {
      await files.removeAll(`${id}/`);
      // The other tables go with it.
      await query("delete from families where id = $1", [id]);
      // Someone may have been talking on another phone meanwhile.
      await files.removeAll(`${id}/`);
    },
    async tree(id) {
      // One statement, so people and links always come from the same moment.
      const row = await one<{ tree: Tree }>(
        `select json_build_object(
           'people', (select coalesce(json_agg(p order by seq), '[]') from (select seq, ${PERSON} from people where family_id = $1) p),
           'links', (select coalesce(json_agg(l order by seq), '[]') from
             (select seq, id, type, from_person, to_person, confirmed, clip_id, evidence from links where family_id = $1) l),
           'orders', (select coalesce(json_agg(o order by seq), '[]') from
             (select seq, id, older, younger, clip_id, evidence from sibling_orders where family_id = $1) o)
         ) as tree`,
        id,
      );
      const { people, links, orders } = row!.tree;
      const bare = <T extends object>(rows: T[]) => rows.map(({ seq: _, ...r }: T & { seq?: number }) => r as unknown as T);
      return { people: bare(people), links: bare(links), orders: bare(orders) };
    },
    async confirmPerson(familyId, id, f: Facts) {
      return !!(await one(
        `update people set names = $3::jsonb, place = $4, birth_year = $5, death_year = $6, confirmed = true
         where family_id = $1 and id = $2 and not is_placeholder returning id`,
        familyId,
        id,
        JSON.stringify(f.names),
        f.place,
        f.birth_year,
        f.death_year,
      ));
    },
    async removePerson(familyId, id, keepPlace) {
      await query(
        `with s as (update stories set people = array_remove(people, $2::uuid) where family_id = $1 and $2::uuid = any (people))
         ${
           keepPlace
             ? `update people set names = '{}', nicknames = '{}', living = null, place = null, birth_year = null, death_year = null,
                  is_placeholder = true, confirmed = false, clip_id = null, evidence = null`
             : "delete from people"
         } where family_id = $1 and id = $2::uuid`,
        [familyId, id],
      );
    },
    hasSpoken: async (familyId, id) => !!(await one("select id from sessions where family_id = $1 and teller_person = $2 limit 1", familyId, id)),
    stories: (id) =>
      all<Story>("select id, text, language, people, clip_id, start_ms, end_ms from stories where family_id = $1 order by seq", id),
    listenCodes: async (id) =>
      new Map((await all<{ id: string; listen_code: string }>("select id, listen_code from stories where family_id = $1", id)).map((s) => [s.id, s.listen_code])),
    storyByCode: (code) => one("select family_id, id from stories where listen_code = $1", code),
    story: (familyId, id) =>
      one("select id, text, language, translations, people, clip_id, start_ms, end_ms from stories where family_id = $1 and id = $2", familyId, id),
    async saveTranslation(familyId, storyId, language, text) {
      await query("update stories set translations = translations || jsonb_build_object($3::text, $4::text) where family_id = $1 and id = $2", [
        familyId,
        storyId,
        language,
        text,
      ]);
    },
    clipTexts: (familyId, ids) =>
      all<ClipText>(
        `select c.id, c.transcript, c.words, c.language, c.storage_path is null as typed, s.teller_person from clips c join sessions s on s.id = c.session_id
         where c.family_id = $1 and c.id = any($2::uuid[]) order by c.seq`,
        familyId,
        ids,
      ),
    async createSession(s) {
      return (await one<Session>(
        `with s as (insert into sessions (family_id, teller_person, language, kind, invite_id, consent_at)
                    values ($1, $2, $3, $4, $5, now()) returning ${SESSION}),
              q as (insert into questions (family_id, session_id, text) select $1, s.id, $6::text from s where $6::text is not null)
         select * from s`,
        s.family_id,
        s.teller_person,
        s.language,
        s.kind ?? "conversation",
        s.invite?.id ?? null,
        s.invite?.question ?? null,
      ))!;
    },
    async createInvite(i) {
      await query("insert into invites (id, family_id, token_hash, person, question) values ($1, $2, $3, $4, $5)", [
        i.id,
        i.family_id,
        i.token_hash,
        i.person,
        i.question,
      ]);
    },
    inviteByToken: (hash) => one<Invite>(`select ${INVITE} from invites where token_hash = $1`, hash),
    async openInvite(id) {
      await query("update invites set opened_at = now() where id = $1 and opened_at is null", [id]);
    },
    invites: (familyId) => all<Invite>(`select ${INVITE} from invites where family_id = $1 order by seq desc`, familyId),
    session: (familyId, id) => one<Session>(`select ${SESSION} from sessions where family_id = $1 and id = $2`, familyId, id),
    clip: (familyId, id) => one<Clip>(`select ${CLIP} from clips where family_id = $1 and id = $2`, familyId, id),
    async recentClips(sessionId, count) {
      const rows = await all<Clip>(`select ${CLIP} from clips where session_id = $1 order by seq desc limit $2`, sessionId, count);
      return rows.reverse();
    },
    async saveClip(c, audio) {
      // The recording goes first: a transcript must never exist without the voice behind it.
      if (c.storage_path && audio) await files.put(c.storage_path, audio);
      await query(
        `insert into clips (id, family_id, session_id, storage_path, transcript, words, language)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7) on conflict (id) do nothing`,
        [c.id, c.family_id, c.session_id, c.storage_path, c.transcript, JSON.stringify(c.words), c.language],
      );
    },
    async dropParts(sessionId, ids) {
      const gone = await all<{ storage_path: string | null }>(
        "delete from clips where session_id = $1 and id = any($2::uuid[]) and not understood returning storage_path",
        sessionId,
        ids,
      );
      for (const { storage_path } of gone) if (storage_path) await files.removeAll(storage_path);
    },
    async commit(clip, { save, remove, merge, forget, renamed, questions, problems }) {
      const row = await one<{ saved: boolean }>(
        "select commit_plan($1, $2, $3, $4::jsonb) as saved",
        clip.family_id,
        clip.session_id,
        clip.id,
        JSON.stringify({ save, remove, merge, forget, questions, problems }),
      );
      // commit_plan leaves these two as they were, but a corrected name comes from another recording.
      const names = row!.saved ? save.people.filter((p) => renamed.includes(p.id)) : [];
      for (const p of names) await query("update people set clip_id = $3, evidence = $4 where family_id = $1 and id = $2", [clip.family_id, p.id, p.clip_id, p.evidence]);
      return row!.saved;
    },
    questions: (sessionId) =>
      all<AskedQuestion>("select id, text, about, on_yes, key, expects, asked_at from questions where session_id = $1 order by seq", sessionId),
    async markAsked(session, q) {
      if (q.id) {
        await query("update questions set text = $1, asked_at = now(), key = $4, expects = $5::jsonb where id = $2 and session_id = $3", [
          q.text,
          q.id,
          session.id,
          q.key,
          q.expects && JSON.stringify(q.expects),
        ]);
      } else {
        const added = await one<{ id: string }>(
          "insert into questions (family_id, session_id, text, about, key, expects, asked_at) values ($1, $2, $3, $4, $5, $6::jsonb, now()) returning id",
          session.family_id,
          session.id,
          q.text,
          q.about,
          q.key,
          q.expects && JSON.stringify(q.expects),
        );
        return added!.id;
      }
      return q.id;
    },
    async keepYes(sessionId, id, change) {
      await query("update questions set on_yes = $3::jsonb where session_id = $1 and id = $2", [sessionId, id, JSON.stringify(change)]);
    },
    async postpone(sessionId, id) {
      await query("update questions set key = $3::text || key where session_id = $1 and id = $2 and key is not null", [sessionId, id, LATER]);
    },
    async reopen(sessionId, id) {
      // One with a key is made again from the tree. The others exist only here.
      await query(
        `with gone as (delete from questions where session_id = $1 and id = $2 and key is not null)
         update questions set asked_at = null where session_id = $1 and id = $2 and key is null`,
        [sessionId, id],
      );
    },
    askedKeys: async (familyId, sessionId) =>
      new Set(
        (
          await all<{ key: string }>(
            `select key from questions q where family_id = $1 and key is not null and asked_at is not null and (session_id = $2
               or exists (select 1 from clips c where c.session_id = q.session_id and c.created_at > q.asked_at)
               or exists (select 1 from questions n where n.session_id = q.session_id and n.asked_at > q.asked_at))`,
            familyId,
            sessionId,
          )
        ).map((r) => r.key),
      ),
    audio: (path) => files.get(path),
    saveAudio: (path, sound) => files.put(path, sound),
    dropAudio: (path) => files.removeAll(path),
  };
}
