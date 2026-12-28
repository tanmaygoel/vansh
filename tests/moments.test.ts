import { describe, expect, it } from "vitest";
import { DEMO_CLIPS, demoFamily } from "@/lib/demo";
import { align } from "@/lib/audio/align";
import { findQuote, forTranslation, momentsFor, nameWords, withNamesIn, type ClipText } from "@/lib/family/moments";
import type { Story } from "@/lib/family/types";
import { person } from "./helpers";

const timed = (text: string) => text.split(" ").map((w, i) => ({ w, start: i, end: i + 0.8 }));
const ramesh = person("r", "Ramesh", { names: { latin: "Ramesh", native: "रमेश" }, clip_id: "c", evidence: "बड़े भाई रमेश" });
const kamla = person("k", "Kamla", { names: { latin: "Kamla", native: "कमला" }, clip_id: "c", evidence: "पत्नी कमला" });
const text = "उनके बड़े भाई रमेश, जयपुर में दुकान चलाते थे। पत्नी कमला थीं।";
const clip: ClipText = { id: "c", transcript: text, words: timed(text), language: "hi-IN", teller_person: "me" };
const story: Story = { id: "s", text: "रमेश जयपुर में दुकान चलाते थे।", language: "hi-IN", people: ["r"], clip_id: "c", start_ms: 3000, end_ms: 8800 };
const tree = { people: [ramesh, kamla], links: [], orders: [] };

describe("momentsFor", () => {
  it("gives a story its place in the recording and marks the names in it", () => {
    const [told] = momentsFor("r", tree, [story], [clip]);
    expect(told).toMatchObject({ kind: "story", start: 3, end: 8.8, teller: "me" });
    expect(told!.words.map((w) => w.w)[0]).toBe("रमेश,");
    expect(told!.words.filter((w) => w.person)).toMatchObject([{ start: 3, person: "r" }]);
  });

  it("shows the exact words that put someone on the tree", () => {
    expect(momentsFor("k", tree, [story], [clip])).toMatchObject([{ kind: "said", text: "पत्नी कमला", start: 9, end: 10.8 }]);
  });

  it("plays the whole recording when the words were not timed", () => {
    const untimed = { ...clip, words: clip.words.map((w) => ({ ...w, start: null, end: null })) };
    expect(momentsFor("r", tree, [{ ...story, start_ms: null, end_ms: null }], [untimed])[0]).toMatchObject({ start: null, end: null });
  });
});

it("prefers the person a story is about when two share a name", () => {
  const other = person("x", "Ramesh", { names: { native: "रमेश" } });
  expect(nameWords(timed("रमेश आए"), [other, ramesh], ["r"])[0]!.person).toBe("r");
});

it("finds a quote across punctuation", () => {
  expect(findQuote("भाई रमेश जयपुर", clip.words)).toEqual([2, 4]);
  expect(findQuote("कोई और", clip.words)).toBeNull();
});

it("writes names in the reader's letters before translating", () => {
  expect(withNamesIn("रमेश और कमला, रमेशचंद्र नहीं", [ramesh, kamla], "latin")).toBe("Ramesh और Kamla, रमेशचंद्र नहीं");
});

describe("the demo family", () => {
  const { tree, stories, tellers } = demoFamily();
  const clips = DEMO_CLIPS.map((c) => ({ id: c.id, transcript: c.text, words: timed(c.text), language: "hi-IN", teller_person: tellers.get(c.id)! }));
  const id = (latin: string) => tree.people.find((p) => p.names.latin === latin)!.id;

  it("has a story about everyone, and quotes that can be found", () => {
    for (const p of tree.people.filter((x) => !x.is_placeholder && x.id !== "demo-0")) {
      expect(momentsFor(p.id, tree, stories, clips).some((m) => m.kind === "story"), p.names.latin).toBe(true);
      expect(findQuote(p.evidence!, clips.find((c) => c.id === p.clip_id)!.words), p.names.latin).not.toBeNull();
    }
  });

  it("lights up a relation word as the person it means to the speaker", () => {
    const bicycle = momentsFor(id("Kiran"), tree, stories, clips).find((m) => m.id === "bicycle")!;
    expect(bicycle.words.filter((w) => w.person).map((w) => [w.w, w.person])).toEqual([
      ["बुआ", id("Kiran")],
      ["किरण", id("Kiran")],
      ["दादाजी", id("Harinarayan")],
    ]);
    const brother = momentsFor(id("Vinod"), tree, stories, clips).find((m) => m.id === "brother")!;
    expect(brother.words.find((w) => w.w === "कैलाश")!.person).toBe(id("Kailash"));
  });

  it("keeps kin words for the translator", () => {
    expect(forTranslation("ताऊजी रमेश और दादी शांति, ताऊस नहीं", tree.people, "en-IN")).toBe("Tauji Ramesh और Dadi Shanti, ताऊस नहीं");
  });
});

it("times the words of a known text from what was heard", () => {
  const heard = [{ w: "एक", start: 0, end: 1 }, { w: "दोन", start: 1, end: 2 }, { w: "तीन", start: 3, end: 4 }];
  expect(align("एक दो तीन चार", heard)).toEqual([
    { w: "एक", start: 0, end: 1 },
    { w: "दो", start: 1, end: 3 },
    { w: "तीन", start: 3, end: 4 },
    { w: "चार", start: 4, end: 4 },
  ]);
});

describe("the demo conversation on the front page", () => {
  it("starts with Mohan alone, and adds someone with every recording", () => {
    const { tree, steps } = demoFamily();
    const named = steps.map((s) => s.people.filter((p) => !p.is_placeholder).length);
    expect(steps).toHaveLength(DEMO_CLIPS.length + 1);
    expect(named[0]).toBe(1);
    expect(named.every((n, i) => i === 0 || n > named[i - 1]!)).toBe(true);
    expect(steps.at(-1)!.people).toEqual(tree.people);
  });
});
