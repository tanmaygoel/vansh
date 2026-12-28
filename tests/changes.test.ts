import { describe, expect, it } from "vitest";
import { checkChanges, parseReply } from "@/lib/family/changes";
import { ownRelation, parentLinkProblem, relationProblem, toRelationWord } from "@/lib/family/heard-words";
import { check } from "./helpers";

const said = "मेरे बड़े भाई रमेश जयपुर में रहते थे";
const ramesh = { op: "add_person", temp_id: "p1", name: "रमेश", name_latin: "Ramesh", gender: "m", evidence: "मेरे बड़े भाई रमेश" };

describe("checkChanges", () => {
  it("keeps a person and relation that were said", () => {
    const r = check([ramesh, { op: "add_relation", person: "p1", word: "bada_bhai", of: "e1", evidence: "बड़े भाई रमेश" }], said);
    expect(r.problems).toEqual([]);
    expect(r.changes).toHaveLength(2);
  });

  it("rejects evidence that is not in the transcript", () => {
    const r = check([{ ...ramesh, evidence: "मेरे छोटे भाई रमेश" }], said);
    expect(r.changes).toEqual([]);
    expect(r.problems[0]).toContain("not in the transcript");
  });

  it("rejects a name nobody said", () => {
    expect(check([{ ...ramesh, name: "सुरेश" }], said).changes).toEqual([]);
  });

  it("does not match part of a longer word", () => {
    expect(check([{ ...ramesh, name: "राम", evidence: "राम" }], "रामपुर में").changes).toEqual([]);
  });

  it("accepts a name from the question just asked, with evidence from the answer", () => {
    const r = check([{ ...ramesh, evidence: "हाँ बड़े भाई" }], "हाँ बड़े भाई", ["e1"], ["क्या रमेश आपके भाई हैं?"]);
    expect(r.changes).toHaveLength(1);
  });

  it("ignores punctuation and case in evidence", () => {
    const r = check([{ ...ramesh, name: "Ramesh", evidence: "my brother ramesh" }], "My brother, Ramesh.");
    expect(r.changes[0]).toMatchObject({ op: "add_person", evidence: "my brother ramesh" });
  });

  it("rejects links to people who do not exist, including people it rejected", () => {
    const r = check(
      [{ ...ramesh, evidence: "never said" }, { op: "add_relation", person: "p1", word: "tau", of: "e1", evidence: "रमेश" }],
      said,
    );
    expect(r.changes).toEqual([]);
    expect(r.problems.at(-1)).toContain('no person "p1"');
  });

  it("rejects relation words it does not know", () => {
    expect(check([{ op: "add_relation", person: "e1", word: "uncle", of: "e1", evidence: "रमेश" }], said).changes).toEqual([]);
  });

  it("rejects a story whose word range runs past the end", () => {
    const story = { op: "add_story", about: ["e1"], text: "...", evidence_start_word: 0, evidence_end_word: 99 };
    expect(check([story], said).changes).toEqual([]);
  });

  it("reports a reply with no change list", () => {
    expect(checkChanges({}, { transcript: said, recent: [], wordCount: 8, known: new Set(), teller: "e1" }).problems).toHaveLength(1);
  });
});

describe("relation words against what was said", () => {
  const text = "मेरे पिताजी का नाम कैलाश था। उनके बड़े भाई रमेश थे";
  const relation = (of: string, word: string, person: string, evidence: string) =>
    check([{ op: "add_relation", of, word, person, evidence }], text, ["e1", "e2", "e3"]).changes.length === 1;

  it("rejects a father recorded as a son", () => {
    expect(relation("e1", "beta", "e2", "मेरे पिताजी")).toBe(false);
    expect(relation("e1", "pita", "e2", "मेरे पिताजी")).toBe(true);
  });
  it("rejects a relation the wrong way round", () => {
    expect(relation("e2", "pita", "e1", "मेरे पिताजी")).toBe(false);
  });
  it("accepts a brother of the father as bada_bhai or as tau", () => {
    expect(relation("e2", "bada_bhai", "e3", "उनके बड़े भाई रमेश")).toBe(true);
    expect(relation("e1", "tau", "e3", "उनके बड़े भाई रमेश")).toBe(true);
  });
  it("takes a title with no owner to be the speaker's own relative", () => {
    const said = "बुआ किरण आगरा में थीं, फूफाजी महेश रेलवे में थे, और उनके मामा राजू थे";
    const of = (who: string, word: string, evidence: string) =>
      check([{ op: "add_relation", of: who, word, person: "e3", evidence }], said, ["e1", "e2", "e3"]).changes.length;
    expect(of("e2", "phupha", "फूफाजी महेश")).toBe(0);
    expect(of("e1", "phupha", "फूफाजी महेश")).toBe(1);
    expect(of("e2", "mama", "उनके मामा राजू")).toBe(1);
  });
  it("does not judge words it does not know", () => {
    expect(relation("e1", "tau", "e3", "रमेश थे")).toBe(true);
  });
});

describe("parseReply", () => {
  it("reads JSON inside a code fence", () => {
    expect(parseReply('Here:\n```json\n{"changes": []}\n```')).toEqual({ changes: [] });
  });
  it("throws when there is no JSON", () => {
    expect(() => parseReply("sorry")).toThrow();
  });
});

describe("cousins", () => {
  const check = (word: "bhai" | "chachera_bhai" | "mamera_bhai", evidence: string, of = "e1") =>
    relationProblem({ person: "p1", word, of, evidence }, "e1");

  it("does not let a cousin be saved as a brother", () => {
    expect(check("bhai", "मेरे चचेरे भाई अनिल")).toContain("चचेरे");
    expect(check("chachera_bhai", "मेरे चचेरे भाई अनिल")).toBeNull();
    expect(check("mamera_bhai", "mere chachere bhai Anil")).not.toBeNull();
    expect(check("chachera_bhai", "mere chachere bhai Anil", "e2")).toContain("must be the speaker");
  });
});

describe("what the model writes", () => {
  it.each([
    ["wife", "patni"],
    ["पत्नी", "patni"],
    ["बेटी", "beti"],
    ["Bada bhai", "bada_bhai"],
    ["uncle", "uncle"],
    ["चचेरे", "चचेरे"],
  ])("reads the word %s as %s", (written, word) => {
    expect(toRelationWord(written)).toBe(word);
  });

  it("does not take a sister for a child", () => {
    expect(parentLinkProblem("My younger sister Neela")).toContain("not say");
    expect(parentLinkProblem("उनकी बेटी लता")).toBeNull();
  });
});

describe("people and relations that do not fit", () => {
  const said = "बुआ किरण की शादी आगरा में हुई, फूफाजी महेश रेलवे में थे।";
  const add = (temp_id: string, name: string, gender: string) => ({ op: "add_person", temp_id, name, name_latin: name, gender, evidence: name });
  const read = (changes: unknown[]) =>
    checkChanges({ changes }, { transcript: said, recent: [], wordCount: 12, known: new Set(["e1"]), teller: "e1" });
  const phupha = { op: "add_relation", person: "p2", word: "phupha", of: "e1", evidence: "फूफाजी महेश" };

  it("refuses a man as a wife when his real relation was said", () => {
    const { changes, problems } = read([add("p1", "किरण", "f"), add("p2", "महेश", "m"), phupha,
      { op: "add_relation", person: "p2", word: "patni", of: "p1", evidence: "किरण की शादी" },
      { op: "add_relation", person: "p1", word: "bua", of: "e1", evidence: "बुआ किरण" }]);
    expect(changes).toHaveLength(4);
    expect(problems).toEqual([expect.stringContaining("cannot be a patni")]);
  });

  it("asks the model again about a name with no relation", () => {
    const { problems } = read([add("p2", "महेश", "m"), phupha, add("p3", "रेलवे", "m")]);
    expect(problems).toEqual([expect.stringContaining('"रेलवे"')]);
  });
});

describe("ownRelation", () => {
  it.each([
    ["किरण", "मेरी बुआ किरण गाँव की पहली लड़की थीं", "bua"],
    ["Dinesh", "My younger brother Dinesh lives in Pune", "chhota_bhai"],
    ["सुरेश", "मेरे बड़े भाई सुरेश थे", "bada_bhai"],
    ["Kailash", "my father's name is Kailash", "pita"],
    ["Kiran", "meri bua ji ka naam Kiran tha", "bua"],
  ])("reads whose %s is when it is said plainly", (name, said, word) => {
    expect(ownRelation(name, said)?.word).toBe(word);
  });

  it.each([
    ["कमला", "मेरे भाई की पत्नी कमला"],
    ["Kamla", "mere tau Ramesh ki patni Kamla"],
    ["रमेश", "उनके भाई रमेश"],
    ["Ramesh", "mere bade papa Ramesh"],
    ["अनिल", "मेरे चचेरे भाई अनिल"],
    ["Ramesh", "my uncle Ramesh"],
  ])("leaves %s to the model in: %s", (name, said) => {
    expect(ownRelation(name, said)).toBeNull();
  });
});

it("places someone the model named but did not relate, and never asks about its own labels", () => {
  const bua = { op: "add_person", temp_id: "p1", name: "किरण", name_latin: "Kiran", evidence: "बुआ किरण" };
  const r = checkChanges(
    { changes: [bua], unsure: [{ question: "क्या किरण e1 की बुआ हैं या e2/e3 की?", about: "p1" }] },
    { transcript: "मेरी बुआ किरण ने साइकिल चलाई", recent: [], wordCount: 6, known: new Set(["e1", "e2", "e3"]), teller: "e1" },
  );
  expect(r).toMatchObject({ problems: [], unsure: [], changes: [{ op: "add_person" }, { op: "add_relation", person: "p1", of: "e1", word: "bua" }] });
});
