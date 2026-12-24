import { describe, expect, it } from "vitest";
import { checkChanges, parseReply } from "@/lib/family/changes";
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
    expect(r.changes).toHaveLength(1);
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
    expect(checkChanges({}, { transcript: said, recent: [], wordCount: 8, known: new Set() }).problems).toHaveLength(1);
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
