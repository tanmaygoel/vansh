import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerTo, askName, canWait, hasAnswer, languageOf, LATER, nextStep, type Expects } from "@/lib/family/agenda";
import { branchFor } from "@/lib/family/branch";
import { registerOf } from "@/lib/family/register";
import type { Person, Tree } from "@/lib/family/types";
import { LIMITS, LimitReached } from "@/lib/limits";
import { inLanguage } from "@/lib/messages";
import { Patience } from "@/lib/patience";
import { add, apply, named, parentsOf, person, relate, say, teller } from "./helpers";

describe("a question that gets no answer", () => {
  it("is said once more, then left, and only once while nobody is there", () => {
    const p = new Patience();
    p.asked();
    expect(p.silence(7_000, false)).toBeNull();
    expect(p.silence(8_000, false)).toBe("repeat");
    expect(p.silence(11_000, false)).toBeNull();
    expect(p.silence(12_000, false)).toBe("move on");
    p.asked();
    expect(p.silence(8_000, false)).toBe("repeat");
    expect(p.silence(600_000, false)).toBeNull();
    p.heard();
    expect(p.silence(12_000, false)).toBe("move on");
  });
  it("waits longer for a story", () => {
    const p = new Patience();
    p.asked();
    expect(p.silence(12_000, true)).toBeNull();
    expect(p.silence(16_000, true)).toBe("repeat");
  });
  it("changes to tap to speak after two answers that fit nothing, and then moves on", () => {
    const p = new Patience();
    p.asked();
    expect([p.missed(false), p.missed(false), p.missed(true), p.missed(true)]).toEqual([null, "tap", null, "move on"]);
  });
  it("comes round once more after the other names, before any story", () => {
    const asked = new Set([LATER + "me:pita"]);
    const texts: string[] = [];
    for (let s = nextStep(teller(), [], "me", asked, "en"); s; s = nextStep(teller(), [], "me", asked, "en")) {
      texts.push(`${s.part} ${s.text}`);
      asked.add(s.key);
    }
    const again = texts.indexOf("tree What is your father's name?");
    expect(again).toBeGreaterThan(0);
    expect(texts.slice(again + 1).every((t) => t.startsWith("details"))).toBe(true);
    expect(texts.filter((t) => t.endsWith("What is your father's name?"))).toHaveLength(1);
  });
  it("is put off only once", () => {
    const q = { key: "me:pita", expects: { kind: "names", of: "me", m: "pita", f: "pita" } as Expects };
    expect(canWait(q, new Set(["me:pita"]))).toBe(true);
    expect(canWait(q, new Set(["me:pita", LATER + "me:pita"]))).toBe(false);
    expect(canWait({ key: null, expects: null }, new Set())).toBe(false);
  });
  it("knows when something else was said instead", () => {
    const children: Expects = { kind: "names", of: "me", m: "beta", f: "beti" };
    expect(hasAnswer(children, [add("p1", "Shanti"), relate("p1", "maa")])).toBe(false);
    expect(hasAnswer(children, [add("p1", "Rahul"), relate("p1", "beta")])).toBe(true);
    expect(hasAnswer({ kind: "names", of: "me", m: "bhai", f: "behen" }, [relate("p1", "bada_bhai")])).toBe(true);
    expect(hasAnswer({ kind: "names", of: "me", m: "pita", f: "pita" }, [{ op: "add_link", type: "parent_of", from: "p1", to: "me", evidence: "x" }])).toBe(true);
    expect(hasAnswer(null, [])).toBe(true);
  });
});

describe("putting a name right", () => {
  const family = () => say(teller(), "maa", "Sushila").tree;
  it("gives the new name to the same person, who keeps every tie", () => {
    const tree = family();
    const id = named(tree, "Sushila").id;
    const { expects } = askName(named(tree, "Sushila"), "en");
    for (const names of [[add("p1", "Sunita")], [add("p1", "Sushila"), add("p2", "Sunita")]]) {
      const after = apply(tree, answerTo(expects, names, "Sunita", tree)).tree;
      expect(after.people).toHaveLength(2);
      expect(named(after, "Sunita").id).toBe(id);
      expect(parentsOf(after, "me")).toEqual([id]);
    }
  });
  it("changes nothing when two new names were said", () => {
    const tree = family();
    const { expects } = askName(named(tree, "Sushila"), "en");
    expect(answerTo(expects, [add("p1", "Sunita"), add("p2", "Sarita")], "Sunita Sarita", tree)).toEqual([]);
  });
});

describe("a second marriage", () => {
  const married = () => say(teller(), "patni", "Pushpa").tree;
  it("is asked about, and both are kept after a yes", () => {
    const plan = say(married(), "patni", "Shanti");
    expect(plan.questions.map((q) => q.text)).toEqual(["क्या Shanti जी Mohan जी की दूसरी पत्नी हैं?"]);
    expect(plan.tree.links.filter((l) => l.type === "spouse_of")).toHaveLength(1);
    const after = apply(plan.tree, [plan.questions[0]!.on_yes!]).tree;
    expect(after.links.filter((l) => l.type === "spouse_of")).toHaveLength(2);
    expect(after.people).toHaveLength(3);
  });
  it("is asked about from the other side too", () => {
    const tree = say(married(), "bhai", "Ramesh").tree;
    const plan = apply(tree, [{ op: "add_link", type: "spouse_of", from: named(tree, "Ramesh").id, to: named(tree, "Pushpa").id, evidence: "x" }]);
    expect(plan.questions[0]!.text).toBe("क्या Ramesh जी Pushpa जी के दूसरे पति हैं?");
    expect(plan.save.links).toEqual([]);
  });
  it("never marries anyone to their own mother", () => {
    const tree = say(teller(), "maa", "Sushila").tree;
    const plan = apply(tree, [relate(named(tree, "Sushila").id, "patni")]);
    expect(plan.save.links).toEqual([]);
    expect(plan.questions).toEqual([]);
  });
});

it("asks about a woman as one", () => {
  const plan = apply(teller(), [add("p1", "Kiran", { gender: "f" })]);
  expect(plan.questions[0]!.text).toBe("Kiran आपकी क्या लगती हैं?");
});

describe("the language of the questions", () => {
  const said = (transcript: string, language: string) => ({ transcript, language });
  it("follows the last whole sentence, and is not turned back by a name", () => {
    const english = said("My father's name is Kailash", "en-IN");
    expect(languageOf("hi-IN", [english, said("Pushpa", "en-IN"), said("सुशीला", "hi-IN")])).toBe("en-IN");
    expect(languageOf("hi-IN", [english, said("मेरे भाई का नाम दिनेश है", "hi-IN")])).toBe("hi-IN");
    expect(languageOf("hi-IN", [said("Pushpa", "en-IN")])).toBe("hi-IN");
    expect(languageOf("mr-IN", [english])).toBe("mr-IN");
  });
});

it("tells a Hindi family in Hindi that the day's limit is reached", () => {
  expect(LIMITS.familyCalls).toBeGreaterThan(0);
  for (const m of [new LimitReached("family").message, new LimitReached("site").message]) expect(inLanguage(m, "hi-IN")).toMatch(/[क-ह]/);
  expect(inLanguage("Something new", "hi-IN")).toBe("Something new");
});

describe("the branch shown while talking", () => {
  let tree: Tree = teller();
  for (const [word, name] of [["pita", "Kailash"], ["maa", "Sushila"], ["dada", "Gopal"], ["tau", "Ramesh"], ["patni", "Pushpa"]] as const) tree = say(tree, word, name).tree;
  tree = say(tree, "beta", "Anil", named(tree, "Ramesh").id).tree;
  const who = (p: Person | null) => p?.names.latin ?? "?";
  const at = (b: ReturnType<typeof branchFor>) => Object.fromEntries(b!.leaves.map((l) => [who(l.person), [l.column, l.row]]));
  const show = (name: string) => branchFor(tree, "me", { person: named(tree, name).id });

  it("puts a mother beside the father, over the speaker", () => {
    expect(at(show("Sushila"))).toEqual({ Kailash: [0, 0], Sushila: [1, 0], Mohan: [0.5, 1] });
  });
  it("reaches a cousin through father and uncle", () => {
    expect(at(show("Anil"))).toEqual({ Mohan: [0, 1], Kailash: [0, 0], Ramesh: [1, 0], Anil: [1, 1] });
  });
  it("shows the empty place that the question asks for", () => {
    const b = branchFor(tree, "me", { expects: { kind: "names", of: "me", m: "nana", f: "nana" } });
    expect(at(b)).toEqual({ Mohan: [0, 2], Sushila: [0, 1], "?": [0, 0] });
    expect(b!.focus.person).toBeNull();
  });
  it("shows a name without a place beside the family, with no line", () => {
    const loose = apply(tree, [add("p1", "Kiran")]).tree;
    const b = branchFor(loose, "me", { person: named(loose, "Kiran").id })!;
    expect(b.twigs).toEqual([]);
    expect(b.focus.person!.names.latin).toBe("Kiran");
  });
  it("never needs more room than a phone has, and never puts two people in one place", () => {
    let big = tree;
    for (const [word, name] of [["pardada", "Hari"], ["parpota", "Chhotu"], ["samdhi", "Om"], ["saala", "Vinod"], ["jeth", "Bhola"], ["mausi", "Lata"]] as const) {
      const plan = say(big, word, name);
      if (plan.problems.length === 0) big = plan.tree;
    }
    for (const viewer of big.people) {
      for (const p of big.people) {
        const b = branchFor(big, viewer.id, { person: p.id })!;
        expect(b.columns).toBeLessThanOrEqual(3);
        expect(b.rows).toBeLessThanOrEqual(3);
        expect(b.focus.person!.id).toBe(p.id);
        expect(new Set(b.leaves.map((l) => `${l.column},${l.row}`)).size).toBe(b.leaves.length);
      }
    }
  });
});

describe("the family as a list", () => {
  it("holds everyone once, generation by generation from the reader", () => {
    let tree = say(say(teller(), "pita", "Kailash").tree, "dada", "Gopal").tree;
    tree = say(tree, "beta", "Rahul").tree;
    tree = { ...tree, people: [...tree.people, person("x", "Nobody")] };
    const { generations, waiting } = registerOf(tree, "me", named(tree, "Kailash").id);
    expect(generations.map((g) => g.generation)).toEqual([-1, 0, 1, 2]);
    expect(generations.map((g) => g.people.map((p) => p.names.latin))).toEqual([["Gopal"], ["Kailash"], ["Mohan"], ["Rahul"]]);
    expect(waiting.map((p) => p.id)).toEqual(["x"]);
  });
});

// The row of buttons under a question once had the bare class "now", which turned the marked word of every recording into a wide bar.
it("the mark on a spoken word gets no other style named now", () => {
  const css = readFileSync("app/globals.css", "utf8");
  expect(css.match(/^\.now\b.*$/gm)).toBeNull();
  expect(css).toMatch(/^\.spoken \.now \{/m);
});
