import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { momentsFor } from "@/lib/family/moments";
import { PICKS, pickedText, pickPerson, typedIn, typedWords, type PickWord } from "@/lib/family/pick";
import { relationsFrom } from "@/lib/family/relations";
import type { Tree } from "@/lib/family/types";
import { named, person } from "./helpers";

const start = (): Tree => ({ people: [person("me", "Mohan", { gender: "m", confirmed: true })], links: [], orders: [] });
const pick = (tree: Tree, word: PickWord, name: string, of = "me") => {
  const text = pickedText(tree, { of, word, name }, "me");
  return pickPerson({ tree, of, word, name, text, language: "en-IN", clipId: "c", newId: randomUUID });
};
const add = (tree: Tree, ...rest: [PickWord, string, string?]): Tree => {
  const plan = pick(tree, ...rest);
  if (typeof plan === "string") throw new Error(plan);
  return plan.tree;
};

describe("picking a relation", () => {
  it.each(PICKS.filter((p) => p.word !== "pati").map((p) => p.word))("puts a %s in the right place, checked, with nothing to ask", (word) => {
    const plan = pick(start(), word, "Asha");
    if (typeof plan === "string") throw new Error(plan);
    const asha = named(plan.tree, "Asha");
    expect(asha.confirmed).toBe(true);
    const shown = { badi_behen: "didi", bada_bhai: "bhaiya" }[word as string] ?? word.replaceAll("_", " ");
    expect(relationsFrom(plan.tree, "me", "hi-IN").get(asha.id)?.latin).toContain(shown);
    expect(plan.questions).toEqual([]);
    expect(plan.save.people).toContain(asha);
  });

  it("builds a family one relation at a time", () => {
    let tree = add(start(), "pita", "Kailash");
    tree = add(tree, "dada", "Harinarayan");
    tree = add(tree, "bua", "Kiran");
    tree = add(tree, "beta", "Rohan", named(tree, "Kiran").id);
    const calls = relationsFrom(tree, "me", "hi-IN");
    expect(calls.get(named(tree, "Rohan").id)?.latin).toMatch(/phuphera/i);
    expect(tree.people.filter((p) => p.names.latin === "Harinarayan")).toHaveLength(1);
  });

  it("names a parent who was on the tree without a name", () => {
    const tree = add(add(start(), "tau", "Ramesh"), "pita", "Kailash");
    const father = named(tree, "Kailash").id;
    expect(tree.links.some((l) => l.type === "parent_of" && l.from_person === father && l.to_person === "me")).toBe(true);
  });

  it("does not add a second father, or the same person twice", () => {
    const tree = add(start(), "pita", "Kailash");
    expect(pick(tree, "pita", "Suresh")).toContain("someone else");
    expect(pick(tree, "pita", "Kailash")).toContain("already there");
    const withSister = add(tree, "badi_behen", "Kiran");
    expect(pick(withSister, "badi_behen", "kiran")).toContain("already there");
  });

  it("keeps two people with one name apart, and asks about them later", () => {
    const plan = pick(add(start(), "mama", "Vinod"), "beta", "Vinod");
    if (typeof plan === "string") throw new Error(plan);
    expect(plan.tree.people.filter((p) => p.names.latin === "Vinod")).toHaveLength(2);
    expect(plan.questions).toHaveLength(1);
  });

  it("shows the words that were typed, as typed", () => {
    const text = "माँ: Pushpa";
    const plan = pickPerson({ tree: start(), of: "me", word: "maa", name: "Pushpa", text, language: "hi-IN", clipId: "c", newId: randomUUID });
    if (typeof plan === "string") throw new Error(plan);
    const clip = { id: "c", transcript: text, words: typedWords(text), language: "hi-IN", typed: true, teller_person: "me" };
    expect(momentsFor(named(plan.tree, "Pushpa").id, plan.tree, [], [clip])).toMatchObject([{ kind: "said", text, typed: true, start: null }]);
  });
});

it("tells Hindi typed in its own letters from Hindi typed in English ones", () => {
  expect(typedIn("mere tau Ramesh Jaipur mein rehte the", "hi-IN")).toBe("en-IN");
  expect(typedIn("मेरे ताऊ Ramesh", "hi-IN")).toBe("hi-IN");
  expect(typedIn("मेरे ताऊ", "en-IN")).toBe("hi-IN");
  expect(typedIn("আমার বাবা", "bn-IN")).toBe("bn-IN");
});
