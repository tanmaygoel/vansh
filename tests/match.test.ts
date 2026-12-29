import { describe, expect, it, vi } from "vitest";
import type { Change } from "@/lib/family/changes";
import { applyChanges } from "@/lib/family/apply";
import { matchPeople } from "@/lib/family/match";
import type { Tree } from "@/lib/family/types";
import { saysYes } from "@/lib/family/yes";
import { add, apply, named, relate, say, teller } from "./helpers";

let n = 0;
async function hear(tree: Tree, changes: Change[], score: number | Error) {
  const ask = vi.fn(async (_: string, questions: unknown[]) => {
    if (score instanceof Error) throw score;
    return questions.map(() => score);
  });
  const matches = await matchPeople(tree, changes, "me", "...", ask).catch(() => undefined);
  const plan = applyChanges(tree, changes, [], { clipId: "next", language: "hi-IN", words: [], newId: () => `m${++n}`, matches });
  return { plan, ask, names: plan.tree.people.filter((p) => !p.is_placeholder).length };
}

const family = () => say(teller(), "chacha", "Ramesh").tree;
const rammu = [add("p1", "Rammu"), relate("p1", "chacha")];

describe("new names that could be someone on the tree", () => {
  it("joins Rammu chacha and Ramesh when Prism is sure", async () => {
    const { plan, names } = await hear(family(), rammu, 0.93);
    expect(names).toBe(2);
    expect(named(plan.tree, "Ramesh").nicknames).toEqual(["Rammu"]);
    expect(plan.questions).toEqual([]);
  });

  it("keeps them apart when Prism is sure they differ", async () => {
    const { plan, names } = await hear(family(), rammu, 0.1);
    expect(names).toBe(3);
    expect(plan.questions).toEqual([]);
  });

  it("asks when Prism is unsure, and joins them on a yes", async () => {
    const { plan, names } = await hear(family(), rammu, 0.6);
    expect(names).toBe(3);
    expect(plan.questions.map((q) => q.text)).toEqual(["Ramesh और Rammu, क्या ये एक ही व्यक्ति हैं?"]);
    const [a, b] = [named(plan.tree, "Ramesh"), named(plan.tree, "Rammu")];
    const after = apply(plan.tree, [plan.questions[0]!.on_yes!]);
    expect(named(after.tree, "Ramesh").id).toBe(a.id);
    expect(after.tree.people).toHaveLength(plan.tree.people.length - 1);
    expect(after.merge).toEqual([{ gone: b.id, kept: a.id }]);
  });

  it("does not ask Prism about the same name in the same relation", async () => {
    const { ask, names } = await hear(family(), [add("p1", "Ramesh"), relate("p1", "chacha")], 0);
    expect(ask).not.toHaveBeenCalled();
    expect(names).toBe(2);
  });

  it("knows a younger sister when she is only called a sister", async () => {
    const tree = say(teller(), "chhoti_behen", "Neela").tree;
    const { ask, names } = await hear(tree, [add("p1", "Neela"), relate("p1", "behen")], 0);
    expect(ask).not.toHaveBeenCalled();
    expect(names).toBe(2);
  });

  it("does ask about the same name in another relation", async () => {
    const { ask, names } = await hear(family(), [add("p1", "Ramesh"), relate("p1", "mama")], 0.05);
    expect(ask).toHaveBeenCalledOnce();
    expect(names).toBe(3);
  });

  it("goes on with equal names only when Prism cannot be reached", async () => {
    expect((await hear(family(), rammu, new Error("down"))).names).toBe(3);
  });
});

describe("places nobody has named yet", () => {
  it("asks if a newly named chacha is the father of a cousin already on the tree", async () => {
    const tree = say(teller(), "chachera_bhai", "Anil").tree;
    const { plan } = await hear(tree, [add("p1", "Vijay"), relate("p1", "chacha")], 0);
    expect(plan.questions.map((q) => q.text)).toEqual(["क्या Anil के पिता Vijay हैं?"]);
    const yes = apply(plan.tree, [plan.questions[0]!.on_yes!]);
    expect(yes.questions).toEqual([]);
    expect(yes.tree.people).toHaveLength(plan.tree.people.length - 1);
  });

  it("asks before making a cousin the child of the only chacha", async () => {
    const { plan } = await hear(family(), [add("p1", "Anil"), relate("p1", "chachera_bhai")], 0);
    expect(plan.questions.map((q) => q.text)).toEqual(["क्या Anil Ramesh के बेटे हैं?"]);
    expect(plan.tree.links.some((l) => l.to_person === named(plan.tree, "Anil").id)).toBe(false);
    const yes = apply(plan.tree, [plan.questions[0]!.on_yes!]);
    expect(yes.tree.links.some((l) => l.from_person === named(yes.tree, "Ramesh").id && l.to_person === named(yes.tree, "Anil").id)).toBe(true);
  });
});

it.each([
  ["हाँ, एक ही हैं", true],
  ["जी हाँ बिल्कुल", true],
  ["जी नहीं", false],
  ["नहीं नहीं, दोनों अलग हैं", false],
  ["Yes, the same person", true],
  ["उनका नाम विजय था", false],
])("hears %s as yes: %s", (said, yes) => {
  expect(saysYes(said)).toBe(yes);
});
