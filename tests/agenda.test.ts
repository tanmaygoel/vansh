import { describe, expect, it } from "vitest";
import { answerTo, isBareAnswer, nextStep, onlyCorrects, passes, saysNobody, suggest, withCorrection, type Step } from "@/lib/family/agenda";
import type { Tree } from "@/lib/family/types";
import { add, apply, check, named, parentsOf, relate, teller } from "./helpers";

/** Walks the whole conversation. `answers` gives the names said to each question; anything else is "I don't know". */
function talk(tree: Tree, answers: Record<string, [string, "m" | "f"][]>, limit = 80) {
  const asked = new Set<string>();
  const steps: Step[] = [];
  for (let step = nextStep(tree, [], "me", asked, "en"); step && steps.length < limit; step = nextStep(tree, [], "me", asked, "en")) {
    steps.push(step);
    asked.add(step.key);
    const people = (answers[step.text] ?? []).map(([name, gender], i) => add(`p${i}`, name, { gender }));
    if (people.length) tree = apply(tree, answerTo(step.expects, people, "Names only", tree)).tree;
  }
  return { tree, steps, texts: steps.map((s) => s.text) };
}

const FAMILY: Record<string, [string, "m" | "f"][]> = {
  "What is your father's name?": [["Kailash", "m"]],
  "What is your mother's name?": [["Sushila", "f"]],
  "What are the names of your brothers and sisters?": [["Dinesh", "m"], ["Asha", "f"]],
  "What is your wife's name?": [["Sunita", "f"]],
  "What are your children's names?": [["Rahul", "m"], ["Priya", "f"]],
  "What is your father's father's name?": [["Gopal", "m"]],
  "What are the names of your father's brothers and sisters?": [["Ramesh", "m"], ["Kiran", "f"]],
  "What are the names of your mother's brothers and sisters?": [["Vinod", "m"]],
};

describe("the order of questions", () => {
  it("builds the whole tree from names alone, then asks about each person", () => {
    const { tree, steps, texts } = talk(teller(), FAMILY);
    const id = (name: string) => named(tree, name).id;
    expect(parentsOf(tree, "me").toSorted()).toEqual([id("Kailash"), id("Sushila")].toSorted());
    expect(parentsOf(tree, id("Rahul"))).toContain("me");
    expect(parentsOf(tree, id("Priya"))).toContain("me");
    expect(parentsOf(tree, id("Asha")).toSorted()).toEqual(parentsOf(tree, "me").toSorted());
    expect(parentsOf(tree, id("Kailash"))).toContain(id("Gopal"));
    expect(parentsOf(tree, id("Ramesh"))).toContain(id("Gopal"));
    expect(parentsOf(tree, id("Vinod"))[0]).toBe(parentsOf(tree, id("Sushila"))[0]);
    expect(texts.slice(0, 5)).toEqual(Object.keys(FAMILY).slice(0, 5));
    const firstStory = steps.findIndex((s) => s.part === "details");
    expect(steps.slice(firstStory).every((s) => s.part === "details")).toBe(true);
    expect(texts).toContain("Is Ramesh older or younger than your father?");
  });

  it("never asks the same thing twice, even when nothing is known", () => {
    const { texts, steps } = talk(teller(), {});
    expect(new Set(texts).size).toBe(texts.length);
    expect(steps.length).toBeLessThan(15);
  });

  it("does not ask about one person after another in the same words", () => {
    const { steps } = talk(teller(), FAMILY);
    const plain = steps.filter((s) => /^(spouse|story|children):/.test(s.key)).map((s) => s.key.split(":")[0] + s.text.replace(/Kailash|Sushila|Dinesh|Asha|Sunita|Rahul|Priya|Gopal|Ramesh|Kiran|Vinod/g, "X"));
    expect(plain.length).toBeGreaterThan(10);
    plain.slice(1).forEach((text, i) => expect(text).not.toBe(plain[i]));
  });

  it("does not ask for a name that is already there", () => {
    const { tree } = apply(teller(), [add("p1", "Kailash"), relate("p1", "pita")]);
    expect(nextStep(tree, [], "me", new Set(), "en")!.text).toBe("What is your mother's name?");
  });
});

describe("placing an answer", () => {
  const father = { kind: "names", of: "me", m: "pita", f: "pita" } as const;
  const kailash = () => apply(teller(), answerTo(father, [add("p1", "Kailash", { gender: "m" })], "उनका नाम कैलाश है", teller())).tree;

  it("drops a relation the model guessed when only a name was said", () => {
    const wrong = [add("p1", "Kailash", { gender: "m" }), relate("p1", "bhai")];
    expect(answerTo(father, wrong, "Kailash", teller()).filter((c) => c.op === "add_relation")).toEqual([expect.objectContaining({ word: "pita" })]);
  });

  it("drops what the model adds about anyone else when only a name was said", () => {
    const extra = [relate("me", "maa"), { op: "add_link", type: "parent_of", from: "x", to: "me", evidence: "x" } as const];
    expect(answerTo(father, extra, "नहीं, कैलाश नहीं, कैलाशचंद्र नाम है", teller())).toEqual([]);
  });

  it("keeps a relation that was said in answer to another question", () => {
    const said = [add("p1", "Vinod", { gender: "m" }), relate("p1", "mama")];
    expect(answerTo(father, said, "मेरे मामा विनोद", teller())).toEqual(said);
  });

  it("takes 'no, not Kailash, Kailashchandra' as a new name", () => {
    const tree = kailash();
    const changes = answerTo(father, [add("p1", "Kailashchandra", { gender: "m" })], "नहीं कैलाश नहीं कैलाशचंद्र", tree);
    const after = apply(tree, changes).tree;
    expect(after.people).toHaveLength(2);
    expect(named(after, "Kailashchandra").id).toBe(named(tree, "Kailash").id);
  });

  it("does not make two names one father", () => {
    expect(answerTo(father, [add("p1", "Ramesh"), add("p2", "Kiran")], "Ramesh aur Kiran", teller()).some((c) => c.op === "add_relation")).toBe(false);
  });

  it("keeps the question open while something earlier is put right", () => {
    const tree = kailash();
    const fix = [{ op: "rename_person", person: named(tree, "Kailash").id, name: "Kailashchandra", name_latin: "Kailashchandra", evidence: "x" } as const];
    expect(onlyCorrects({ kind: "names", of: "me", m: "maa", f: "maa" }, fix, tree)).toBe(true);
    expect(onlyCorrects(father, fix, tree)).toBe(false);
  });

  it("reads older and younger", () => {
    const { tree: both } = talk(teller(), FAMILY);
    const [r, k] = [named(both, "Ramesh").id, named(both, "Kailash").id];
    const age = { kind: "age", person: r, than: k } as const;
    expect(answerTo(age, [], "छोटे हैं", both)).toEqual([expect.objectContaining({ older: k, younger: r })]);
    expect(answerTo(age, [], "वे बड़े हैं", both)).toEqual([expect.objectContaining({ older: r, younger: k })]);
    expect(answerTo(age, [], "पता नहीं", both)).toEqual([]);
  });
});

describe("corrections", () => {
  const base = () => apply(teller(), [add("p1", "Ramesh"), relate("p1", "chacha")]).tree;
  const evidence = "x";

  it("moves someone to the other side of the family", () => {
    const tree = base();
    const { tree: after } = apply(tree, [{ op: "move_person", person: named(tree, "Ramesh").id, word: "mama", of: "me", evidence }]);
    const mother = after.people.find((p) => p.gender === "f" && parentsOf(after, "me").includes(p.id))!;
    expect(parentsOf(after, named(after, "Ramesh").id).toSorted()).toEqual(parentsOf(after, mother.id).toSorted());
  });

  it("hears 'not my chacha, my mama' without the model", () => {
    const tree = base();
    const ramesh = named(tree, "Ramesh").id;
    const read = (said: string) => withCorrection([], said, tree, "me");
    for (const said of ["Ramesh chacha nahi, mama hain", "Ramesh चाचा नहीं, मामा हैं", "Ramesh is not my chacha, he is my mama"]) {
      expect(read(said)).toEqual([expect.objectContaining({ op: "move_person", person: ramesh, word: "mama", of: "me" })]);
    }
    for (const said of ["Ramesh chacha hain", "Ramesh chacha nahi aaye", "Ramesh unke chacha nahi, mama hain"]) expect(read(said)).toEqual([]);
  });

  it("hears that someone should go", () => {
    const tree = base();
    expect(withCorrection([], "Ramesh को हटा दो", tree, "me")).toEqual([expect.objectContaining({ op: "remove_person" })]);
    expect(withCorrection([], "Ramesh ने चाय दी", tree, "me")).toEqual([]);
  });

  it("removes someone, or keeps their place when others hang on them", () => {
    const tree = base();
    const ramesh = named(tree, "Ramesh").id;
    const plan = apply(tree, [{ op: "remove_person", person: ramesh, evidence }]);
    expect(plan.forget).toEqual([ramesh]);
    expect(plan.remove.people).toEqual([ramesh]);
    const withSon = apply(tree, [add("p2", "Anil"), relate("p2", "beta", ramesh)]).tree;
    const kept = apply(withSon, [{ op: "remove_person", person: ramesh, evidence }]);
    expect(kept.forget).toEqual([]);
    expect(kept.tree.people.find((p) => p.id === ramesh)!.is_placeholder).toBe(true);
  });
});

describe("what the model may change by itself", () => {
  const fix = (change: object, said: string) => check([{ person: "e3", evidence: said, ...change }], said, ["e1", "e3"]).changes.length;
  it("removes nobody unless the speaker asks for it", () => {
    expect(fix({ op: "remove_person" }, "नहीं नहीं, दोनों अलग हैं")).toBe(0);
    expect(fix({ op: "remove_person" }, "रमेश को हटा दो")).toBe(1);
    expect(fix({ op: "remove_person" }, "Dinesh is not my brother, take him off")).toBe(1);
  });
  it("moves and renames only when something was denied", () => {
    expect(fix({ op: "move_person", of: "e1", word: "mama" }, "मेरे मामा रमेश")).toBe(0);
    expect(fix({ op: "rename_person", name: "राकेश", name_latin: "Rakesh" }, "नहीं, राकेश")).toBe(1);
  });
});

describe("not knowing", () => {
  it.each(["पता नहीं", "मुझे याद नहीं है", "I don't know", "नहीं", "अगला सवाल", "कोई नहीं"])("passes on %s", (t) => expect(passes(t)).toBe(true));
  it.each(["नहीं, कैलाश नहीं, कैलाशचंद्र", "उनका नाम कैलाश है", "हाँ"])("does not pass on %s", (t) => expect(passes(t)).toBe(false));
  it("knows an answer that is only names", () => {
    for (const t of ["सुनीता", "राहुल और प्रिया", "उनका नाम कैलाश है"]) expect(isBareAnswer(t)).toBe(true);
    for (const t of ["मेरे मामा विनोद", "नहीं, कैलाशचंद्र"]) expect(isBareAnswer(t)).toBe(false);
  });
  it("hears that there is nobody", () => {
    expect(saysNobody("मेरा कोई भाई नहीं है")).toBe(true);
    expect(saysNobody("अरे चाय लाओ")).toBe(false);
    expect(saysNobody("नहीं चाय नहीं चाहिए")).toBe(false);
  });
});

describe("a question for one relative", () => {
  it("is a different one each time", () => {
    const tree = teller();
    const before = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const step = suggest(tree, [], tree.people[0]!.id, before, "hi")!;
      expect(before.has(step.text)).toBe(false);
      before.add(step.text);
    }
  });
  it("starts again when every question has been used", () => {
    const tree = teller();
    const before = new Set<string>();
    for (let step = suggest(tree, [], tree.people[0]!.id, before, "hi")!; !before.has(step.text); step = suggest(tree, [], tree.people[0]!.id, before, "hi")!) before.add(step.text);
    expect(suggest(tree, [], tree.people[0]!.id, before, "hi")).not.toBeNull();
  });
});

describe("the age of a brother or sister", () => {
  it.each([
    ["chhoti_behen", "छोटी बहन नीला डॉक्टर बनी"],
    ["badi_behen", "मेरी बड़ी बहन नीला"],
    ["badi_behen", "नीला मेरी बहन है"],
  ])("is %s in %s", (word, said) => {
    const { changes } = check([add("p1", "नीला"), { op: "add_relation", person: "p1", word: "badi_behen", of: "e1", evidence: said }].map((c) => ({ ...c, evidence: said })), said, ["e1"]);
    expect(changes.find((c) => c.op === "add_relation")).toMatchObject({ word });
  });
});
