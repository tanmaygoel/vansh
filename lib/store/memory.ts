import "server-only";
import { randomUUID } from "node:crypto";
import type { Story, Tree } from "@/lib/family/types";
import type { AskedQuestion, Clip, Family, Session, Store } from "./types";

/** Keeps everything in memory, for local work and tests without a database. Lost on restart. */
export function memoryStore(): Store {
  const families = new Map<string, Family & { token_hash: string }>();
  const trees = new Map<string, Tree>();
  const stories = new Map<string, Story[]>();
  const sessions = new Map<string, Session>();
  const clips = new Map<string, Clip>();
  const questions = new Map<string, AskedQuestion[]>();
  const translations = new Map<string, Record<string, string>>();
  const files = new Map<string, ArrayBuffer>();

  return {
    async createFamily({ name, language, token_hash }, teller) {
      const family = { id: randomUUID(), name, languages: [language], token_hash };
      families.set(family.id, family);
      trees.set(family.id, { people: [teller], links: [], orders: [] });
      stories.set(family.id, []);
      return family;
    },
    async familyByToken(hash) {
      return [...families.values()].find((f) => f.token_hash === hash) ?? null;
    },
    async tree(id) {
      return structuredClone(trees.get(id) ?? { people: [], links: [], orders: [] });
    },
    async stories(id) {
      return structuredClone(stories.get(id) ?? []);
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
        .map(({ id, transcript, words, language, session_id }) => ({ id, transcript, words, language, teller_person: sessions.get(session_id)!.teller_person }));
    },
    async createSession(s) {
      const session = { id: randomUUID(), ...s };
      sessions.set(session.id, session);
      questions.set(session.id, []);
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
      files.set(clip.storage_path, audio);
      clips.set(clip.id, structuredClone(clip));
    },
    async commit(clip, plan) {
      const saved = clips.get(clip.id);
      if (!saved || saved.understood) return false;
      saved.understood = true;
      trees.set(clip.family_id, structuredClone(plan.tree));
      for (const { gone, kept } of plan.merge) {
        for (const s of stories.get(clip.family_id)!) s.people = [...new Set(s.people.map((id) => (id === gone ? kept : id)))];
        for (const s of sessions.values()) if (s.teller_person === gone) s.teller_person = kept;
        for (const q of [...questions.values()].flat()) if (q.about === gone) q.about = kept;
      }
      stories.get(clip.family_id)!.push(...structuredClone(plan.save.stories));
      for (const q of questions.get(clip.session_id)!) if (q.asked_at) q.on_yes = null;
      questions.get(clip.session_id)!.push(...plan.questions.map((q) => ({ ...q, id: randomUUID(), asked_at: null })));
      return true;
    },
    async questions(sessionId) {
      return structuredClone(questions.get(sessionId) ?? []);
    },
    async markAsked(session, q) {
      const list = questions.get(session.id)!;
      const asked_at = new Date().toISOString();
      const waiting = list.find((x) => x.id === q.id);
      if (waiting) Object.assign(waiting, { text: q.text, asked_at });
      else list.push({ id: randomUUID(), text: q.text, about: q.about, on_yes: null, asked_at });
    },
    async saveAudio(path, sound) {
      files.set(path, sound);
    },
    async audio(path) {
      return files.get(path) ?? null;
    },
  };
}
