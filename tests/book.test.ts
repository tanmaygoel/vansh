import { describe, expect, it } from "vitest";
import { cutWav } from "@/lib/audio/cut";
import { toWav } from "@/lib/audio/wav";
import { makeBook } from "@/lib/book/book";
import { DEMO_ROOT, demoFamily } from "@/lib/demo";

describe("the printed book", () => {
  const { tree, stories, tellers } = demoFamily();
  const make = (reader: string) =>
    makeBook({ family: "Test", tree, reader, language: "hi-IN", stories, tellerOf: (s) => tellers.get(s.id)!, otherText: () => null, listen: (s) => `x/${s.id}` });
  const idOf = (latin: string) => tree.people.find((p) => p.names.latin === latin)!.id;

  it("prints every person and every story once, oldest generation first", () => {
    const book = make(DEMO_ROOT);
    expect(book.chapters.flatMap((c) => c.tellings.map((t) => t.id)).toSorted()).toEqual(stories.map((s) => s.id).toSorted());
    expect([...book.chapters, ...book.untold].map((c) => c.person.id).toSorted()).toEqual(tree.people.filter((p) => !p.is_placeholder).map((p) => p.id).toSorted());
    expect(book.chapters.slice(0, 2).map((c) => c.latin).toSorted()).toEqual(["Harinarayan", "Shanti"]);
    expect(book.chapters.at(-1)!.latin).toBe("Tara");
    expect(book.tellers).toEqual(["Mohan", "Pushpa"]);
  });

  it("points to the chapter that holds a story told about two people", () => {
    expect(make(DEMO_ROOT).chapters.find((c) => c.latin === "Kailash")).toMatchObject({ tellings: [], alsoIn: expect.arrayContaining(["Ramesh"]) });
  });

  it("writes relations from the reader's side", () => {
    const relation = (reader: string, of: string) => make(reader).chapters.find((c) => c.latin === of)?.relation?.native;
    expect(relation(DEMO_ROOT, "Harinarayan")).toBe("दादा");
    expect(relation(idOf("Tara"), "Harinarayan")).toBe("परदादा");
  });
});

it("cuts one story out of a recording", async () => {
  const wav = await toWav(Float32Array.from({ length: 32_000 }, (_, i) => (i < 16_000 ? 0 : 0.5))).arrayBuffer();
  const cut = new DataView(cutWav(wav, 0.5, 1.5));
  expect(cut.byteLength).toBe(44 + 32_000);
  expect(cut.getUint32(40, true)).toBe(32_000);
  expect([cut.getInt16(44 + 100, true), cut.getInt16(44 + 31_000, true)]).toEqual([0, Math.trunc(0.5 * 0x7fff)]);
  expect(cutWav(wav, 1.9, 9).byteLength).toBe(44 + 3_200);
});
