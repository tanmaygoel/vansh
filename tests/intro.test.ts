import { describe, expect, it } from "vitest";
import { DEMO_CLIPS, demoTree } from "@/lib/demo";
import { nextStep } from "@/lib/family/agenda";
import { intro, introMoments, SENTENCE, sentenceSteps } from "@/lib/intro";

describe("the opening of the home page", () => {
  const { lines, seats, tree } = intro();

  it("asks what a real family is asked, in the same order", () => {
    expect(lines.map((l) => l.who)).toEqual(["vansh", "mohan", "vansh", "mohan", "vansh", "mohan"]);
    const asked = new Set<string>();
    const alone = { people: tree.people.filter((p) => p.names.latin === "Mohan"), links: [], orders: [] };
    expect(nextStep(alone, [], alone.people[0]!.id, asked, "hi")!.text).toBe(lines[0]!.text);
    expect(lines[2]!.text).toBe("आपकी माताजी का नाम क्या है?");
    expect(lines[4]!.text).toBe("आपके भाई-बहनों के नाम क्या हैं?");
  });

  it("puts every person in the place that the rules give, with nobody left without a name", () => {
    expect(seats.map((s) => [s.latin, s.relation, s.joins])).toEqual([
      ["Kailash", "पिता", 1],
      ["Pushpa", "माँ", 3],
      ["Mohan", "", null],
      ["Neela", "छोटी बहन", 5],
    ]);
    expect(tree.people.filter((p) => p.is_placeholder)).toEqual([]);
  });

  it("agrees with the family further down the page", () => {
    const names = demoTree().people.map((p) => p.names.native);
    for (const s of seats) expect(names).toContain(s.name);
    expect(DEMO_CLIPS).toHaveLength(10);
  });

  it("marks the word that names each person, and none in a question", () => {
    const moments = introMoments({ lines, seats, tree }, {});
    const marked = moments.map((m) => m.words.filter((w) => w.person).map((w) => [w.w, w.person]));
    expect(marked).toEqual([[], [["कैलाश।", seats[0]!.id]], [], [["पुष्पा", seats[1]!.id]], [], [["नीला।", seats[3]!.id]]]);
  });

  it("does not say who is missing before Mohan does", () => {
    for (const s of seats.filter((x) => x.joins !== null)) expect(s.wanted).toBeTruthy();
    expect(seats[3]!.wanted).not.toBe(seats[3]!.relation);
  });
});

describe("the sentence that goes through every model", () => {
  it("is one that Prism is really asked about, and only once", () => {
    const { pairs } = sentenceSteps();
    expect(pairs.map((p) => p.known.names.latin)).toEqual(["Ramesh"]);
    expect(pairs[0]!.question).not.toBeNull();
    expect(SENTENCE.text).toContain(SENTENCE.evidence);
  });
});
