import "server-only";
import { randomUUID } from "node:crypto";
import { LATER } from "@/lib/family/agenda";
import type { Story, Tree } from "@/lib/family/types";
import type { AskedQuestion, Clip, Family, Invite, Session, Store } from "./types";

/** Keeps everything in memory, for local work and tests without a database. Lost on restart. */
export function memoryStore(): Store {
  const families = new Map<string, Family & { token_hash: string }>();
  /** Not reset at midnight, because nothing here outlives a restart. */
  const usage = new Map<string, number>();
  const count = (what: string, limit: number) => {
    const used = usage.get(what) ?? 0;
    if (used < limit) usage.set(what, used + 1);
    return used < limit;
  };
  const giveBack = (what: string) => usage.set(what, Math.max(0, (usage.get(what) ?? 0) - 1));
  const trees = new Map<string, Tree>();
  const stories = new Map<string, Story[]>();
  const sessions = new Map<string, Session>();
  const clips = new Map<string, Clip>();
  const questions = new Map<string, AskedQuestion[]>();
  const invites = new Map<string, Omit<Invite, "answered"> & { token_hash: string }>();
  const invitedTo = new Map<string, string>();
  const translations = new Map<string, Record<string, string>>();
  const files = new Map<string, ArrayBuffer>();

  const show = ({ token_hash: _, ...i }: Omit<Invite, "answered"> & { token_hash: string }): Invite => ({
    ...i,
    answered: [...clips.values()].some((c) => invitedTo.get(c.session_id) === i.id),
  });

  const store: Store = {
    async createFamily({ name, language, token_hash }, teller, visitor, limits) {
      if (!count(`visitor:${visitor}`, limits.familiesPerVisitor)) return null;
      const family = { id: randomUUID(), name, languages: [language], token_hash };
      families.set(family.id, family);
      trees.set(family.id, { people: [teller], links: [], orders: [] });
      stories.set(family.id, []);
      return family;
    },
    async spend(id, limits) {
      if (!count(`family:${id}`, limits.familyCalls)) return "family";
      if (count("site", limits.siteCalls)) return null;
      giveBack(`family:${id}`);
      return "site";
    },
    async unspend(id) {
      giveBack(`family:${id}`);
      giveBack("site");
    },
    async familyByToken(hash) {
      return [...families.values()].find((f) => f.token_hash === hash) ?? families.get(invites.get(hash)?.family_id ?? "") ?? null;
    },
    async deleteFamily(id) {
      for (const path of files.keys()) if (path.startsWith(`${id}/`)) files.delete(path);
      for (const [key, s] of sessions) if (s.family_id === id) for (const map of [sessions, questions, invitedTo]) map.delete(key);
      for (const [key, c] of clips) if (c.family_id === id) clips.delete(key);
      for (const [key, i] of invites) if (i.family_id === id) invites.delete(key);
      for (const s of stories.get(id) ?? []) translations.delete(s.id);
      for (const map of [families, trees, stories]) map.delete(id);
    },
    async tree(id) {
      return structuredClone(trees.get(id) ?? { people: [], links: [], orders: [] });
    },
    async confirmPerson(familyId, id, facts) {
      const p = trees.get(familyId)?.people.find((x) => x.id === id && !x.is_placeholder);
      if (p) Object.assign(p, facts, { confirmed: true });
      return !!p;
    },
    async removePerson(familyId, id, keepPlace) {
      const tree = trees.get(familyId)!;
      for (const s of stories.get(familyId)!) s.people = s.people.filter((p) => p !== id);
      if (keepPlace) {
        const empty = { names: {}, nicknames: [], living: null, place: null, birth_year: null, death_year: null, is_placeholder: true, confirmed: false, clip_id: null, evidence: null };
        Object.assign(tree.people.find((p) => p.id === id)!, empty);
        return;
      }
      tree.people = tree.people.filter((p) => p.id !== id);
      tree.links = tree.links.filter((l) => l.from_person !== id && l.to_person !== id);
      tree.orders = tree.orders.filter((o) => o.older !== id && o.younger !== id);
      for (const [key, i] of invites) if (i.person === id) invites.delete(key);
    },
    async hasSpoken(familyId, id) {
      return [...sessions.values()].some((s) => s.family_id === familyId && s.teller_person === id);
    },
    async stories(id) {
      return structuredClone(stories.get(id) ?? []);
    },
    async listenCodes(id) {
      return new Map(stories.get(id)?.map((s) => [s.id, s.id.replaceAll("-", "")]));
    },
    async storyByCode(code) {
      for (const [family_id, all] of stories) for (const s of all) if (s.id.replaceAll("-", "") === code) return { family_id, id: s.id };
      return null;
    },
    async story(familyId, id) {
      const s = stories.get(familyId)?.find((x) => x.id === id);
      return s ? { ...structuredClone(s), translations: { ...translations.get(id) } } : null;
    },
    async saveTranslation(_, storyId, language, text) {
      translations.set(storyId, { ...translations.get(storyId), [language]: text });
    },
    async clipTexts(familyId, ids) {
      return [...clips.values()]
        .filter((c) => c.family_id === familyId && ids.includes(c.id))
        .map(({ id, transcript, words, language, session_id, storage_path }) => ({ id, transcript, words, language, typed: !storage_path, teller_person: sessions.get(session_id)!.teller_person }));
    },
    async createInvite(i) {
      invites.set(i.token_hash, { ...i, opened_at: null });
    },
    async inviteByToken(hash) {
      const found = invites.get(hash);
      return found ? show(found) : null;
    },
    async openInvite(id) {
      for (const i of invites.values()) if (i.id === id) i.opened_at ??= new Date().toISOString();
    },
    async invites(familyId) {
      return [...invites.values()].filter((i) => i.family_id === familyId).map(show).reverse();
    },
    async createSession({ family_id, teller_person, language, invite }) {
      const session = { id: randomUUID(), family_id, teller_person, language };
      sessions.set(session.id, session);
      if (invite) invitedTo.set(session.id, invite.id);
      questions.set(session.id, invite ? [{ id: randomUUID(), text: invite.question, about: null, on_yes: null, key: null, expects: null, asked_at: null }] : []);
      return session;
    },
    async session(familyId, id) {
      const s = sessions.get(id);
      return s?.family_id === familyId ? s : null;
    },
    async clip(familyId, id) {
      const c = clips.get(id);
      return c?.family_id === familyId ? structuredClone(c) : null;
    },
    async recentClips(sessionId, count) {
      return structuredClone([...clips.values()].filter((c) => c.session_id === sessionId).slice(-count));
    },
    async saveClip(clip, audio) {
      if (clips.has(clip.id)) return;
      if (clip.storage_path && audio) files.set(clip.storage_path, audio);
      clips.set(clip.id, structuredClone(clip));
    },
    async dropParts(sessionId, ids) {
      for (const id of ids) {
        const c = clips.get(id);
        if (c?.session_id !== sessionId || c.understood) continue;
        clips.delete(id);
        if (c.storage_path) files.delete(c.storage_path);
      }
    },
    async commit(clip, plan) {
      const saved = clips.get(clip.id);
      if (!saved || saved.understood) return false;
      saved.understood = true;
      trees.set(clip.family_id, structuredClone(plan.tree));
      for (const { gone, kept } of plan.merge) {
        for (const s of stories.get(clip.family_id)!) s.people = [...new Set(s.people.map((id) => (id === gone ? kept : id)))];
        for (const s of sessions.values()) if (s.teller_person === gone) s.teller_person = kept;
        for (const i of invites.values()) if (i.person === gone) i.person = kept;
        for (const q of [...questions.values()].flat()) if (q.about === gone) q.about = kept;
      }
      for (const s of stories.get(clip.family_id)!) s.people = s.people.filter((id) => !plan.forget.includes(id));
      stories.get(clip.family_id)!.push(...structuredClone(plan.save.stories));
      for (const q of questions.get(clip.session_id)!) if (q.asked_at) q.on_yes = null;
      questions.get(clip.session_id)!.push(...plan.questions.map((q) => ({ ...q, id: randomUUID(), key: null, expects: null, asked_at: null })));
      return true;
    },
    async questions(sessionId) {
      return structuredClone(questions.get(sessionId) ?? []);
    },
    async markAsked(session, q) {
      const list = questions.get(session.id)!;
      const asked_at = new Date().toISOString();
      const waiting = list.find((x) => x.id === q.id);
      if (waiting) Object.assign(waiting, { text: q.text, key: q.key, expects: q.expects, asked_at });
      const id = waiting?.id ?? randomUUID();
      if (!waiting) list.push({ id, text: q.text, about: q.about, on_yes: null, key: q.key, expects: q.expects, asked_at });
      return id;
    },
    async keepYes(sessionId, id, change) {
      const q = questions.get(sessionId)?.find((x) => x.id === id);
      if (q) q.on_yes = change;
    },
    async postpone(sessionId, id) {
      const q = questions.get(sessionId)?.find((x) => x.id === id);
      if (q?.key) q.key = LATER + q.key;
    },
    async reopen(sessionId, id) {
      const list = questions.get(sessionId) ?? [];
      const q = list.find((x) => x.id === id);
      if (q?.key) list.splice(list.indexOf(q), 1);
      else if (q) q.asked_at = null;
    },
    async askedKeys(familyId, sessionId) {
      const own = [...questions].filter(([id]) => sessions.get(id)?.family_id === familyId);
      // Here a conversation that stopped counts all of its questions but the last.
      return new Set(
        own.flatMap(([id, list]) => {
          const asked = list.filter((q) => q.asked_at).toSorted((a, b) => Date.parse(a.asked_at!) - Date.parse(b.asked_at!));
          return (id === sessionId ? asked : asked.slice(0, -1)).flatMap((q) => q.key ?? []);
        }),
      );
    },
    async saveAudio(path, sound) {
      files.set(path, sound);
    },
    async dropAudio(path) {
      files.delete(path);
    },
    async audio(path) {
      return files.get(path) ?? null;
    },
  };
  return store;
}
