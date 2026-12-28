import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applyChanges } from "@/lib/family/apply";
import { findGaps } from "@/lib/family/gaps";
import { EMPTY_TREE, displayName } from "@/lib/family/types";
import { RELATION_WORDS } from "@/lib/family/words";
import { add, apply, named, parentsOf, person, relate, say, teller } from "./helpers";

describe("applyChanges", () => {
  it("does not touch the tree it was given", () => {
    const tree = teller();
    say(tree, "pita", "Harish");
    expect(tree).toEqual(teller());
  });

  it("builds the unnamed people between the speaker and a tau", () => {
    const { tree } = say(teller(), "tau", "Ramesh");
    const ramesh = named(tree, "Ramesh");
    const father = tree.people.find((p) => p.id === parentsOf(tree, "me")[0])!;
    expect(father).toMatchObject({ is_placeholder: true, gender: "m" });
    expect(parentsOf(tree, ramesh.id)).toEqual(parentsOf(tree, father.id));
    expect(parentsOf(tree, father.id)).toHaveLength(2);
    expect(tree.orders).toMatchObject([{ older: ramesh.id, younger: father.id }]);
    expect(ramesh.gender).toBe("m");
  });

  it("gives an unnamed person their name later instead of adding a second one", () => {
    const first = say(teller(), "tau", "Ramesh").tree;
    const { tree, remove } = say(first, "pita", "Harish");
    expect(remove.people).toHaveLength(1);
    expect(tree.people).toHaveLength(first.people.length);
    expect(tree.orders).toMatchObject([{ older: named(tree, "Ramesh").id, younger: named(tree, "Harish").id }]);
    expect(parentsOf(tree, "me")).toEqual([named(tree, "Harish").id]);
  });

  it("gives the same tree whichever relative is named first", () => {
    const a = say(say(teller(), "dada", "Lala").tree, "chacha", "Suresh").tree;
    const b = say(say(teller(), "chacha", "Suresh").tree, "dada", "Lala").tree;
    for (const t of [a, b]) {
      expect(parentsOf(t, named(t, "Suresh").id)).toContain(named(t, "Lala").id);
      expect(t.people).toHaveLength(5);
      expect(t.links).toHaveLength(5);
    }
  });

  it("hears the same person twice without adding them twice", () => {
    const once = say(teller(), "tau", "Ramesh").tree;
    const again = say(once, "tau", "Ramesh ji");
    expect(again.tree).toEqual(once);
    expect(again.save.people).toEqual([]);
  });

  it("asks when a second father is named, and saves no second link", () => {
    const first = say(teller(), "pita", "Harish").tree;
    const { tree, questions } = say(first, "pita", "Mahesh");
    expect(questions).toHaveLength(1);
    expect(parentsOf(tree, "me")).toEqual([named(tree, "Harish").id]);
  });

  it("finds the tau when his wife is mentioned", () => {
    const { tree } = say(say(teller(), "tau", "Ramesh").tree, "tai", "Kamla");
    expect(tree.links.filter((l) => l.type === "spouse_of")).toMatchObject([
      { from_person: named(tree, "Ramesh").id, to_person: named(tree, "Kamla").id },
    ]);
  });

  it("asks which tau when there are two", () => {
    const two = say(say(teller(), "tau", "Ramesh").tree, "tau", "Dinesh").tree;
    const { tree, questions } = say(two, "tai", "Kamla");
    expect(questions).toHaveLength(1);
    expect(tree.links.some((l) => l.type === "spouse_of")).toBe(false);
  });

  it("asks when two people are each said to be the elder", () => {
    const first = say(teller(), "bada_bhai", "Ramesh").tree;
    const { questions, tree } = apply(first, [{ op: "set_order", older: "me", younger: named(first, "Ramesh").id, evidence: "x" }]);
    expect(questions).toHaveLength(1);
    expect(tree.orders).toEqual(first.orders);
  });

  it("refuses to make someone their own ancestor", () => {
    const first = say(teller(), "pita", "Harish").tree;
    const { problems, tree } = apply(first, [
      { op: "add_link", type: "parent_of", from: "me", to: named(first, "Harish").id, evidence: "x" },
    ]);
    expect(problems).toHaveLength(1);
    expect(tree).toEqual(first);
  });

  it("asks when a word contradicts a known gender", () => {
    const first = say(teller(), "bua", "Kiran").tree;
    const { questions } = apply(first, [relate(named(first, "Kiran").id, "chacha")]);
    expect(questions).toHaveLength(1);
  });

  it("believes the relation word over a gender guessed from the name", () => {
    const { tree, questions } = apply(teller(), [add("p1", "Kiran", { gender: "m" }), relate("p1", "bua")]);
    expect(questions).toEqual([]);
    expect(named(tree, "Kiran").gender).toBe("f");
  });

  it("marries a bua and phupha whichever is listed first", () => {
    const { tree } = apply(teller(), [add("p1", "Mahesh"), add("p2", "Kiran"), relate("p1", "phupha"), relate("p2", "bua")]);
    expect(tree.links.filter((l) => l.type === "spouse_of")).toMatchObject([
      { from_person: named(tree, "Kiran").id, to_person: named(tree, "Mahesh").id },
    ]);
  });

  it("follows a chain that starts from another relative", () => {
    const { tree } = apply(say(teller(), "mama", "Vinod").tree, [add("p1", "Asha"), add("p2", "Vinod"), relate("p1", "patni", "p2")]);
    expect(tree.links.find((l) => l.type === "spouse_of")).toMatchObject({ from_person: named(tree, "Vinod").id });
  });

  it("keeps the word times of a story", () => {
    const words = [
      { w: "a", start: 0.5, end: 1 },
      { w: "b", start: 1, end: 2.25 },
    ];
    const n = { i: 0 };
    return import("@/lib/family/apply").then(({ applyChanges }) => {
      const plan = applyChanges(
        teller(),
        [{ op: "add_story", about: ["me"], text: "t", evidence_start_word: 0, evidence_end_word: 1 }],
        [],
        { clipId: "c", language: "hi-IN", words, newId: () => `s${n.i++}` },
      );
      expect(plan.save.stories).toMatchObject([{ people: ["me"], start_ms: 500, end_ms: 2250 }]);
    });
  });

  it.each(RELATION_WORDS)("places a %s and connects them to the speaker", (word) => {
    const start = { ...EMPTY_TREE, people: [person("me", "Mohan")] };
    const { tree, questions, problems } = say(start, word, "Naya");
    expect({ questions, problems }).toEqual({ questions: [], problems: [] });
    const gaps = findGaps(tree, [], "me").map((g) => g.missing);
    expect(gaps).not.toContain("how Naya is related to the speaker");
    // Saying it again changes nothing.
    expect(say(tree, word, "Naya").tree).toEqual(tree);
  });
});

describe("findGaps", () => {
  it("asks for the nearest missing name first", () => {
    const { tree } = say(teller(), "tau", "Ramesh");
    expect(findGaps(tree, [], "me")[0]?.missing).toBe("the name of Mohan (the speaker)'s father");
  });
  it("notices someone who is not connected", () => {
    const { tree } = apply(teller(), [add("p1", "Gopal")]);
    expect(findGaps(tree, [], "me")[0]?.missing).toContain("how Gopal is related");
    expect(tree.people.map(displayName)).toContain("Gopal");
  });
});

it("asks who someone is when they were named and not placed", () => {
  const plan = applyChanges(teller(), [{ op: "add_person", temp_id: "p1", name: "किरण", name_latin: "Kiran", evidence: "किरण" }], [], {
    clipId: "c", language: "hi-IN", words: [], newId: randomUUID,
  });
  expect(plan.questions.map((q) => q.text)).toEqual(["किरण आपके क्या लगते हैं?"]);
});
