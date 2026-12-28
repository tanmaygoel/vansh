import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Change } from "@/lib/family/changes";
import { answerTo, askName, hasAnswer, type Expects } from "@/lib/family/agenda";
import { applyChanges } from "@/lib/family/apply";
import type { Tree } from "@/lib/family/types";
import { saysMySecond, saysNo } from "@/lib/family/yes";
import { add, apply, named, parentsOf, person, relate, say, teller } from "./helpers";

const model = vi.hoisted(() => ({ changes: [] as unknown[] }));
vi.mock("@/lib/family/understand", () => ({ understand: async () => ({ changes: model.changes, unsure: [], problems: [] }) }));
vi.mock("@/lib/family/scripts", () => ({ inBothScripts: async () => {} }));
vi.mock("@/lib/family/match", () => ({ matchPeople: async () => undefined }));

const wives = (tree: Tree) => tree.links.filter((l) => l.type === "spouse_of").length;
const withYes = (tree: Tree, yes: Change, changes: Change[]) => applyChanges(tree, changes, [], { clipId: "c2", language: "hi-IN", words: [], newId: randomUUID, yes: [yes] });

describe("a yes with the name in it", () => {
  const asked = () => say(say(teller(), "patni", "Pushpa").tree, "patni", "Sunita");
  it("marries the one person who was asked about", () => {
    const plan = asked();
    const after = withYes(plan.tree, plan.questions[0]!.on_yes!, [add("p1", "Sunita"), relate("p1", "patni")]);
    expect(after.tree.people).toHaveLength(3);
    expect(wives(after.tree)).toBe(2);
    expect(after.questions).toEqual([]);
  });
  it("does not add her a second time when the yes is missing", () => {
    expect(apply(asked().tree, [add("p1", "Sunita"), relate("p1", "patni")]).tree.people).toHaveLength(3);
  });
  it("knows the second of two wives by her name", () => {
    const plan = asked();
    const both = withYes(plan.tree, plan.questions[0]!.on_yes!, []).tree;
    const again = apply(both, [add("p1", "Sunita"), relate("p1", "patni")]);
    expect(again.tree.people).toHaveLength(3);
    expect(again.questions).toEqual([]);
  });
  it("hears one without the word yes", () => {
    expect(saysMySecond("सुनीता मेरी दूसरी पत्नी है")).toBe(true);
    for (const said of ["नहीं, मेरी दूसरी पत्नी नहीं", "सुनीता मेरी दूसरी बेटी है", "वो दूसरी सुनीता है", "सुनीता तो मेरे दूसरे भाई की पत्नी है", "सुनीता रमेश की दूसरी पत्नी है"]) expect(saysMySecond(said)).toBe(false);
  });
  it.each(["नहीं, दोनों अलग हैं", "नहीं वो मेरी पत्नी नहीं है", "जी नहीं, ऐसा नहीं है"])("hears a no in %s", (said) => {
    expect(saysNo(said)).toBe(true);
    expect(saysNo("हाँ जी")).toBe(false);
  });
});

describe("a marriage with someone unnamed", () => {
  it("does not give a wife a second husband without asking", () => {
    let tree = say(say(teller(), "patni", "Pushpa").tree, "bhai", "Ramesh").tree;
    const ramesh = named(tree, "Ramesh").id;
    // Ramesh has a wife whose name nobody has said.
    tree = { ...tree, people: [...tree.people, person("w", null, { gender: "f" })], links: [...tree.links, { ...tree.links[0]!, id: "x", type: "spouse_of", from_person: ramesh, to_person: "w" }] };
    const plan = apply(tree, [relate(named(tree, "Pushpa").id, "patni", ramesh)]);
    expect(plan.save.links).toEqual([]);
    expect(plan.questions[0]!.text).toBe("क्या Ramesh जी Pushpa जी के दूसरे पति हैं?");
    const after = apply(tree, [plan.questions[0]!.on_yes!]).tree;
    expect(after.people.some((p) => p.id === "w")).toBe(false);
    expect(wives(after)).toBe(2);
  });
  it("makes the husband of a chachi the chacha", () => {
    let tree = say(teller(), "pita", "Kailash").tree;
    tree = { ...tree, people: [...tree.people, person("v", "Vinod", { gender: "m" })] };
    tree = say(tree, "patni", "Pushpa", "v").tree;
    const after = apply(tree, [relate(named(tree, "Pushpa").id, "chachi")]).tree;
    expect(wives(after)).toBe(1);
    expect(parentsOf(after, "v")).toEqual(parentsOf(after, named(after, "Kailash").id));
  });
  it("asks before two chachis become the wives of one chacha", () => {
    let tree = say(say(teller(), "pita", "Kailash").tree, "chachi", "Kamla").tree;
    tree = { ...tree, people: [...tree.people, person("v", "Vinod", { gender: "m" })] };
    tree = say(tree, "patni", "Pushpa", "v").tree;
    const plan = apply(tree, [relate(named(tree, "Pushpa").id, "chachi")]);
    expect(plan.save.links).toEqual([]);
    expect(plan.questions[0]!.text).toBe("क्या Kamla जी और Pushpa जी के पति एक ही हैं?");
    const after = apply(tree, [plan.questions[0]!.on_yes!]).tree;
    expect(after.links.filter((l) => l.type === "spouse_of" && [l.from_person, l.to_person].includes("v"))).toHaveLength(2);
  });
  it("does not turn a mama into a chacha for it", () => {
    let tree = say(say(teller(), "pita", "Kailash").tree, "mama", "Vinod").tree;
    tree = say(tree, "patni", "Pushpa", named(tree, "Vinod").id).tree;
    const before = JSON.stringify(tree);
    const plan = apply(tree, [relate(named(tree, "Pushpa").id, "chachi")]);
    expect(JSON.stringify(plan.tree)).toBe(before);
    expect(plan.questions).toHaveLength(1);
  });
});

describe("correcting a name", () => {
  const family = () => say(teller(), "maa", "Sushila").tree;
  const answer = (tree: Tree, changes: Change[], said: string) => answerTo(askName(named(tree, "Sushila"), "hi").expects, changes, said, tree);
  it("does not give a mother her son's name", () => {
    const tree = family();
    const after = apply(tree, answer(tree, [add("p1", "Ramesh"), relate("p1", "bhai")], "मेरे भाई का नाम रमेश है")).tree;
    expect(named(after, "Sushila").id).toBe(named(tree, "Sushila").id);
    expect(named(after, "Ramesh").id).not.toBe(named(tree, "Sushila").id);
  });
  it("puts her name right and still adds a brother named with it", () => {
    const tree = family();
    const after = apply(tree, answer(tree, [add("p1", "Sunita"), relate("p1", "maa"), add("p2", "Ramesh"), relate("p2", "bhai")], "माँ का नाम सुनीता और भाई का नाम रमेश")).tree;
    expect(named(after, "Sunita").id).toBe(named(tree, "Sushila").id);
    expect(parentsOf(after, named(after, "Ramesh").id)).toContain(named(after, "Sunita").id);
  });
  it("takes a whole sentence about her, and a relation only the model made up", () => {
    const tree = family();
    for (const [word, said] of [["maa", "मेरी माँ का नाम सुनीता है"], ["bhai", "Sunita"]] as const) {
      const after = apply(tree, answer(tree, [add("p1", "Sunita"), relate("p1", word)], said)).tree;
      expect(named(after, "Sunita").id).toBe(named(tree, "Sushila").id);
      expect(after.people).toHaveLength(2);
    }
  });
});

it("knows that a chacha is one of the father's brothers", () => {
  const tree = say(teller(), "pita", "Kailash").tree;
  const expects: Expects = { kind: "names", of: named(tree, "Kailash").id, m: "bhai", f: "behen" };
  const changes = [add("p1", "Vinod"), relate("p1", "chacha")];
  expect(hasAnswer(expects, changes, tree, apply(tree, changes))).toBe(true);
  const other = [add("p1", "Vinod"), relate("p1", "mama")];
  expect(hasAnswer(expects, other, tree, apply(tree, other))).toBe(false);
});

describe("what the server makes of an answer", () => {
  beforeEach(() => void (model.changes = []));
  async function begin() {
    const { store } = await import("@/lib/store");
    const { hashToken, newToken } = await import("@/lib/access");
    const { LIMITS } = await import("@/lib/limits");
    const { POST } = await import("@/app/api/f/[token]/clips/[clip]/understand/route");
    const db = store();
    const token = newToken();
    const me = person(randomUUID(), "Mohan", { gender: "m" });
    const family = (await db.createFamily({ name: "T", language: "hi-IN", token_hash: hashToken(token) }, me, randomUUID(), LIMITS))!;
    const session = await db.createSession({ family_id: family.id, teller_person: me.id, language: "hi-IN" });
    const hear = async (transcript: string, question?: string) => {
      const clip = randomUUID();
      await db.saveClip({ id: clip, family_id: family.id, session_id: session.id, storage_path: null, transcript, words: [], language: "hi-IN", understood: false }, null);
      const res = await POST(new Request("http://x", { method: "POST", body: JSON.stringify({ question }) }), { params: Promise.resolve({ token, clip }) });
      return (await res.json()) as { heard: string; tree: Tree };
    };
    const ask = (key: string | null, expects: Expects | null) => db.markAsked(session, { id: null, text: "?", about: null, key, expects });
    return { db, me, session, family, hear, ask };
  }

  it("puts a late brother with the brothers, and not with the wife", async () => {
    const { me, hear, ask } = await begin();
    const siblings = await ask("s", { kind: "names", of: me.id, m: "bhai", f: "behen" });
    await new Promise((r) => setTimeout(r, 5));
    await ask("w", { kind: "names", of: me.id, m: "patni", f: "patni" });
    model.changes = [add("p1", "Dinesh", { gender: "m" })];
    const { tree } = await hear("और दिनेश", siblings);
    expect(wives(tree)).toBe(0);
    expect(parentsOf(tree, named(tree, "Dinesh").id)).toHaveLength(2);
  });

  it("takes a plain no for an answer, and a yes that comes after a noise", async () => {
    const { db, me, session, hear, ask, family } = await begin();
    await hear("कुछ");
    const son: Change = { op: "add_person", temp_id: "p1", name: "Anil", name_latin: "Anil", evidence: "Anil" };
    const id = await ask(null, null);
    model.changes = [son];
    await hear("अनिल");
    const anil = named(await db.tree(family.id), "Anil").id;
    model.changes = [];
    await db.keepYes(session.id, id, relate(anil, "beta", me.id));
    expect((await hear("आज मौसम अच्छा है")).heard).toBe("nothing");
    expect((await hear("हाँ")).tree.links).toHaveLength(1);
    for (const no of ["नहीं", "नहीं, दोनों अलग हैं"]) {
      await db.keepYes(session.id, id, relate(anil, "beta", me.id));
      expect((await hear(no)).heard).toBe("passed");
    }
  });
});
