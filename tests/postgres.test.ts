import { readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import type { Change } from "@/lib/family/changes";
import { applyChanges } from "@/lib/family/apply";
import { holdsTreeTogether } from "@/lib/family/remove";
import { LIMITS } from "@/lib/limits";
import { memoryStore } from "@/lib/store/memory";
import { postgresStore, type Files } from "@/lib/store/postgres";
import type { Clip, Store } from "@/lib/store/types";
import { add, named, person, relate } from "./helpers";

/** Runs the real migration and the real queries on Postgres inside the test. */
async function realPostgres(): Promise<Store> {
  const db = new PGlite();
  for (const file of readdirSync("db").sort()) await db.exec(readFileSync(`db/${file}`, "utf8"));
  const saved = new Map<string, ArrayBuffer>();
  const files: Files = {
    put: async (path, data) => void saved.set(path, data),
    get: async (path) => saved.get(path) ?? null,
    removeAll: async (folder) => {
      for (const path of saved.keys()) if (path.startsWith(folder)) saved.delete(path);
    },
  };
  return postgresStore(async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows, files);
}

describe.each([
  ["Postgres", realPostgres],
  ["memory", async () => memoryStore()],
])("%s store", (_, open) => {
  let db: Store;
  beforeAll(async () => {
    db = await open();
  });

  it("stops a family, a visitor and the site at the day's limits", async () => {
    const limits = { familyCalls: 2, siteCalls: 3, familiesPerVisitor: 2 };
    const start = (visitor: string) =>
      db.createFamily({ name: "Try", language: "hi-IN", token_hash: randomUUID() }, person(randomUUID(), "Mohan", { gender: "m" }), visitor, limits);
    const [a, b] = [(await start("one"))!, (await start("one"))!];
    expect((await db.tree(a.id)).people).toHaveLength(1);
    expect(await start("one")).toBeNull();
    expect(await start("two")).not.toBeNull();

    expect((await Promise.all([1, 2, 3].map(() => db.spend(a.id, limits)))).toSorted()).toEqual(["family", null, null]);
    // A call that Sarvam failed is given back.
    await db.unspend(a.id);
    expect([await db.spend(a.id, limits), await db.spend(a.id, limits)]).toEqual([null, "family"]);
    // One family at its limit does not stop the next, until the whole site is at its own.
    expect([await db.spend(b.id, limits), await db.spend(b.id, limits)]).toEqual([null, "site"]);
    // Being turned away by the site does not use up the family's day.
    expect(await db.spend(b.id, { ...limits, siteCalls: 4 })).toBeNull();
  });

  async function begin() {
    const hash = randomUUID();
    const me = person(randomUUID(), "Mohan", { gender: "m", confirmed: true, living: true });
    const family = (await db.createFamily({ name: "Test", language: "hi-IN", token_hash: hash }, me, randomUUID(), LIMITS))!;
    const session = await db.createSession({ family_id: family.id, teller_person: me.id, language: "hi-IN" });
    const clip = async (): Promise<Clip> => {
      const c: Clip = {
        id: randomUUID(),
        family_id: family.id,
        session_id: session.id,
        storage_path: `${family.id}/${randomUUID()}.wav`,
        transcript: "मेरे ताऊ",
        words: [{ w: "मेरे", start: 0, end: 0.4 }],
        language: "hi-IN",
        understood: false,
      };
      await db.saveClip(c, new ArrayBuffer(8));
      return c;
    };
    const say = async (word: string, name: string) => {
      const c = await clip();
      const plan = applyChanges(await db.tree(family.id), [add("p1", name), relate("p1", word, me.id)], [{ question: `${name}?` }], {
        clipId: c.id,
        language: "hi-IN",
        words: c.words,
        newId: randomUUID,
      });
      return { c, plan, saved: await db.commit(c, plan) };
    };
    return { hash, me, family, session, clip, say };
  }

  it("opens a family by its link and no other", async () => {
    const { hash, family, me } = await begin();
    expect(await db.familyByToken(hash)).toMatchObject({ id: family.id, name: "Test", languages: ["hi-IN"] });
    expect(await db.familyByToken("wrong")).toBeNull();
    expect((await db.tree(family.id)).people).toEqual([me]);
  });

  it("deletes a family with everything in it, and no other", async () => {
    const [gone, kept] = [await begin(), await begin()];
    const heard: { c: Clip; path: string; token_hash: string }[] = [];
    for (const { say, family } of [gone, kept]) {
      const { c, plan } = await say("chacha", "Ramesh");
      const path = `${family.id}/read/story.mp3`;
      await db.saveAudio(path, new ArrayBuffer(8));
      const token_hash = randomUUID();
      await db.createInvite({ id: randomUUID(), family_id: family.id, token_hash, person: named(plan.tree, "Ramesh").id, question: "Where?" });
      heard.push({ c, path, token_hash });
    }
    await db.deleteFamily(gone.family.id);
    const left = (i: number, { hash, family }: typeof gone) =>
      Promise.all([db.familyByToken(hash), db.inviteByToken(heard[i]!.token_hash), db.clip(family.id, heard[i]!.c.id), db.audio(heard[i]!.path), db.audio(heard[i]!.c.storage_path!)]);
    expect(await left(0, gone)).toEqual([null, null, null, null, null]);
    expect((await db.tree(gone.family.id)).people).toEqual([]);
    expect(await left(1, kept)).not.toContain(null);
    // Deleting again does nothing.
    await db.deleteFamily(gone.family.id);
  });

  it("reads back exactly the tree it was given", async () => {
    const { say, family } = await begin();
    const first = await say("tau", "Ramesh");
    expect(await db.tree(family.id)).toEqual(first.plan.tree);
    // Naming the father removes the unnamed placeholder and moves its links.
    const second = await say("pita", "Harish");
    const tree = await db.tree(family.id);
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    expect(tree.people.toSorted(byId)).toEqual(second.plan.tree.people.toSorted(byId));
    expect(tree.links.toSorted(byId)).toEqual(second.plan.tree.links.toSorted(byId));
    expect(tree.orders).toMatchObject([{ older: named(tree, "Ramesh").id, younger: named(tree, "Harish").id }]);
  });

  it("moves stories, questions and the conversation when two people are one", async () => {
    const { say, clip, family, session, me } = await begin();
    const { c, plan } = await say("chacha", "Ramesh");
    const ramesh = named(plan.tree, "Ramesh").id;
    const { plan: next } = await say("chacha", "Rammu");
    const rammu = named(next.tree, "Rammu").id;
    const run = async (changes: Change[]) => {
      const now = await clip();
      const p = applyChanges(await db.tree(family.id), changes, [{ question: "Rammu?", about: rammu }], {
        clipId: now.id, language: "hi-IN", words: now.words, newId: randomUUID,
      });
      return db.commit(now, p);
    };
    await run([{ op: "add_story", about: [ramesh, rammu], text: "A shop", evidence_start_word: 0, evidence_end_word: 0 }]);
    await run([{ op: "same_person", a: rammu, b: ramesh, evidence: "हाँ" }]);
    expect((await db.tree(family.id)).people.map((p) => p.id)).not.toContain(rammu);
    expect(named(await db.tree(family.id), "Ramesh").nicknames).toEqual(["Rammu"]);
    expect((await db.stories(family.id)).map((s) => s.people)).toEqual([[ramesh]]);
    expect((await db.questions(session.id)).filter((q) => q.text === "Rammu?").map((q) => q.about)).toContain(ramesh);

    // The person talking can be folded into an entry that was there first; their recordings must stay.
    await run([{ op: "same_person", a: ramesh, b: me.id, evidence: "हाँ" }]);
    expect(await db.clip(family.id, c.id)).not.toBeNull();
  });

  it("keeps an answer that was typed, with no recording", async () => {
    const { family, session, me } = await begin();
    const c: Clip = { id: randomUUID(), family_id: family.id, session_id: session.id, storage_path: null, transcript: "mere tau Ramesh", words: [], language: "en-IN", understood: false };
    await db.saveClip(c, null);
    expect(await db.clip(family.id, c.id)).toMatchObject({ storage_path: null, transcript: "mere tau Ramesh" });
    expect(await db.clipTexts(family.id, [c.id])).toMatchObject([{ typed: true, teller_person: me.id }]);
  });

  it("records a clip only once", async () => {
    const { say, family } = await begin();
    const { c, plan, saved } = await say("mama", "Vinod");
    expect(saved).toBe(true);
    expect(await db.commit(c, plan)).toBe(false);
    expect(await db.tree(family.id)).toEqual(plan.tree);
  });

  it("keeps a translation, and says who was talking", async () => {
    const { say, clip, family, me } = await begin();
    const { c, plan } = await say("tau", "Ramesh");
    const id = randomUUID();
    const [now, ramesh] = [await clip(), named(plan.tree, "Ramesh").id];
    const told = applyChanges(plan.tree, [{ op: "add_story", about: [ramesh], text: "दुकान", evidence_start_word: 0, evidence_end_word: 0 }], [], {
      clipId: now.id, language: "hi-IN", words: now.words, newId: () => id,
    });
    expect(await db.commit(now, told)).toBe(true);
    await db.saveTranslation(family.id, id, "en-IN", "A shop");
    await db.saveTranslation(family.id, id, "mr-IN", "दुकान होते");
    expect(await db.story(family.id, id)).toMatchObject({ text: "दुकान", translations: { "en-IN": "A shop", "mr-IN": "दुकान होते" } });
    expect(await db.story(randomUUID(), id)).toBeNull();
    expect(await db.clipTexts(family.id, [c.id])).toEqual([
      { id: c.id, transcript: c.transcript, words: c.words, typed: false, language: "hi-IN", teller_person: me.id },
    ]);
  });

  it("keeps what a relative corrected, and marks the person as checked", async () => {
    const { family, say } = await begin();
    await say("mama", "Vinod");
    const id = named(await db.tree(family.id), "Vinod").id;
    expect(await db.confirmPerson(family.id, id, { names: { latin: "Binod" }, place: "Agra", birth_year: 1950, death_year: null })).toBe(true);
    expect(named(await db.tree(family.id), "Binod")).toMatchObject({ id, confirmed: true, place: "Agra", birth_year: 1950 });
    expect(await db.confirmPerson(randomUUID(), id, { names: { latin: "X" }, place: null, birth_year: null, death_year: null })).toBe(false);
  });

  it("removes a person, and leaves an unnamed box where others need one", async () => {
    const { family, me, say } = await begin();
    await say("mama", "Vinod");
    const before = await db.tree(family.id);
    const mama = named(before, "Vinod").id;
    expect(holdsTreeTogether(before, mama)).toBe(false);
    await db.removePerson(family.id, mama, false);
    const after = await db.tree(family.id);
    expect(after.people.some((p) => p.id === mama)).toBe(false);
    expect(after.links.some((l) => l.from_person === mama || l.to_person === mama)).toBe(false);
    await say("maa", "Pushpa");
    const tree = await db.tree(family.id);
    const mother = named(tree, "Pushpa").id;
    expect(holdsTreeTogether(tree, mother)).toBe(true);
    await db.removePerson(family.id, mother, true);
    expect((await db.tree(family.id)).people.find((p) => p.id === mother)).toMatchObject({ is_placeholder: true, names: {}, confirmed: false });
    expect(await db.hasSpoken(family.id, me.id)).toBe(true);
    expect(await db.hasSpoken(family.id, mother)).toBe(false);
  });

  it("asks an invited relative their question first, and knows when they answered", async () => {
    const { say, family, me, clip } = await begin();
    const [id, hash] = [randomUUID(), randomUUID()];
    await db.createInvite({ id, family_id: family.id, token_hash: hash, person: me.id, question: "दादी कैसी थीं?" });
    expect(await db.familyByToken(hash)).toMatchObject({ id: family.id });
    const invite = (await db.inviteByToken(hash))!;
    expect(invite).toMatchObject({ id, person: me.id, opened_at: null, answered: false });
    await db.openInvite(id);
    const session = await db.createSession({ family_id: family.id, teller_person: me.id, language: "hi-IN", kind: "link_answer", invite });
    expect(await db.questions(session.id)).toMatchObject([{ text: "दादी कैसी थीं?", asked_at: null }]);
    expect((await db.invites(family.id))[0]).toMatchObject({ answered: false, opened_at: expect.anything() });
    const c = await clip();
    await db.saveClip({ ...c, id: randomUUID(), session_id: session.id }, new ArrayBuffer(8));
    expect((await db.invites(family.id))[0]!.answered).toBe(true);
    expect(await db.inviteByToken("wrong")).toBeNull();
    await say("mama", "Vinod");
  });

  it("keeps the recording, and hides it from other families", async () => {
    const [a, b] = [await begin(), await begin()];
    const c = await a.clip();
    expect(await db.clip(a.family.id, c.id)).toMatchObject({ transcript: "मेरे ताऊ", words: c.words, understood: false });
    expect(await db.clip(b.family.id, c.id)).toBeNull();
    expect(await db.session(b.family.id, a.session.id)).toBeNull();
    expect((await db.audio(c.storage_path!))?.byteLength).toBe(8);
  });

  it("gives a yes its meaning back when something else was heard first", async () => {
    const { session, me } = await begin();
    const id = await db.markAsked(session, { id: null, text: "?", about: null, key: "k", expects: null });
    const change = relate(me.id, "bhai", me.id);
    await db.keepYes(session.id, id, change);
    expect(await db.questions(session.id)).toMatchObject([{ id, key: "k", on_yes: change }]);
  });

  it("points a corrected name to the recording it was said in", async () => {
    const { say, clip, family } = await begin();
    await say("maa", "Sushila");
    const c = await clip();
    const before = await db.tree(family.id);
    const mother = before.people.find((p) => p.names.latin === "Sushila")!;
    const plan = applyChanges(before, [{ op: "rename_person", person: mother.id, name: "Sunita", name_latin: "Sunita", evidence: "Sunita" }], [], { clipId: c.id, language: "hi-IN", words: [], newId: randomUUID });
    await db.commit(c, plan);
    expect((await db.tree(family.id)).people.find((p) => p.id === mother.id)).toMatchObject({ names: { latin: "Sunita" }, clip_id: c.id, evidence: "Sunita" });
  });

  it("deletes the parts of an answer, but never one that taught the tree something", async () => {
    const { clip, session, say, family } = await begin();
    const other = await begin();
    const [part, longer, foreign] = [await clip(), await clip(), await other.clip()];
    await say("mama", "Vinod");
    const learned = (await db.recentClips(session.id, 9)).find((c) => c.understood)!;
    await db.dropParts(session.id, [part.id, learned.id, foreign.id, randomUUID()]);
    expect(await db.clip(family.id, part.id)).toBeNull();
    expect(await db.audio(part.storage_path!)).toBeNull();
    expect((await db.audio(longer.storage_path!))?.byteLength).toBe(8);
    expect(await db.clip(family.id, learned.id)).toMatchObject({ understood: true });
    expect(await db.clip(other.family.id, foreign.id)).not.toBeNull();
  });

  it("returns the latest clips, oldest first", async () => {
    const { clip, session } = await begin();
    const ids = [(await clip()).id, (await clip()).id, (await clip()).id];
    expect((await db.recentClips(session.id, 2)).map((c) => c.id)).toEqual(ids.slice(1));
  });

  it("keeps what a yes means until the next thing said", async () => {
    const { say, session } = await begin();
    await say("chacha", "Ramesh");
    await say("chachera_bhai", "Anil");
    const waiting = (await db.questions(session.id)).find((q) => q.on_yes)!;
    expect(waiting.on_yes).toMatchObject({ op: "add_relation", word: "beta" });
    await db.markAsked(session, waiting);
    expect((await db.questions(session.id)).some((q) => q.on_yes)).toBe(true);
    await say("mama", "Vinod");
    expect((await db.questions(session.id)).some((q) => q.on_yes)).toBe(false);
  });

  it("takes off someone the speaker says is not family, and asks each thing once", async () => {
    const { say, session, clip } = await begin();
    await say("bua", "Kiran");
    const tree = await db.tree(session.family_id);
    const kiran = tree.people.find((p) => p.names.latin === "Kiran")!.id;
    const c = await clip();
    const plan = applyChanges(tree, [{ op: "remove_person", person: kiran, evidence: "x" }], [], { clipId: c.id, language: "hi-IN", words: [], newId: randomUUID });
    expect(await db.commit(c, plan)).toBe(true);
    expect((await db.tree(session.family_id)).people.some((p) => p.id === kiran)).toBe(false);

    const expects = { kind: "names", of: session.teller_person, m: "pita", f: "pita" } as const;
    await db.markAsked(session, { id: null, text: "Father?", about: null, key: "father", expects });
    expect((await db.questions(session.id)).at(-1)).toMatchObject({ key: "father", expects });
    expect([...(await db.askedKeys(session.family_id, session.id))]).toEqual(["father"]);
    const later = await db.createSession({ family_id: session.family_id, teller_person: session.teller_person, language: "hi-IN" });
    expect([...(await db.askedKeys(session.family_id, later.id))]).toEqual([]);
  });

  it("puts off a question that got no answer, and takes back one that was interrupted", async () => {
    const { say, session } = await begin();
    await say("bua", "Kiran");
    const last = async () => (await db.questions(session.id)).filter((q) => q.asked_at).at(-1);
    const keys = async () => [...(await db.askedKeys(session.family_id, session.id))];
    await db.markAsked(session, { id: null, text: "Father?", about: null, key: "father", expects: null });
    await db.postpone(session.id, (await last())!.id);
    expect(await keys()).toEqual(["later:father"]);
    await db.reopen(session.id, (await last())!.id);
    expect(await keys()).toEqual([]);

    const waiting = (await db.questions(session.id)).find((q) => q.text === "Kiran?")!;
    await db.markAsked(session, waiting);
    // Only a question with a key can be put off. One that came from something unclear is asked again as it was.
    await db.postpone(session.id, waiting.id);
    expect(await keys()).toEqual([]);
    await db.reopen(session.id, waiting.id);
    expect((await db.questions(session.id)).find((q) => q.id === waiting.id)).toMatchObject({ text: "Kiran?", asked_at: null });
  });

  it("tracks which questions were asked", async () => {
    const { say, session } = await begin();
    await say("bua", "Kiran");
    const [waiting] = await db.questions(session.id);
    expect(waiting).toMatchObject({ text: "Kiran?", asked_at: null });
    await db.markAsked(session, { id: waiting!.id, text: "Kiran kaun?", about: null, key: null, expects: null });
    await db.markAsked(session, { id: null, text: "Aur?", about: null, key: null, expects: null });
    const after = await db.questions(session.id);
    expect(after.map((q) => q.text)).toEqual(["Kiran kaun?", "Aur?"]);
    expect(after.every((q) => q.asked_at)).toBe(true);
  });
});
