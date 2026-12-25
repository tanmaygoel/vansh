import { describe, expect, it } from "vitest";
import { ART } from "@/components/emblem-art";
import { demoFamily } from "@/lib/demo";
import { EMBLEMS, emblemsFor } from "@/lib/family/emblems";
import type { Story } from "@/lib/family/types";
import { teller } from "./helpers";

describe("the picture for each person", () => {
  const { tree } = demoFamily();
  const of = (latin: string) => tree.emblems![tree.people.find((p) => p.names.latin === latin)!.id];

  it("comes from their own story", () => {
    expect(["Shanti", "Ramesh", "Kailash", "Kamla", "Kiran", "Vinod", "Sudha", "Neela", "Tara"].map(of)).toEqual([
      "mill",
      "cloth",
      "train",
      "jar",
      "cycle",
      "shehnai",
      "bus",
      "stethoscope",
      "phone",
    ]);
    expect(of("Mohan")).toBe("book");
  });
  it("is not shared while there is something else to choose", () => {
    const all = Object.values(tree.emblems!);
    expect(new Set(all).size).toBe(all.length);
  });

  const only = (text: string) => {
    const one = teller();
    const story: Story = { id: "s", text, language: "hi-IN", people: [one.people[0]!.id], clip_id: "c", start_ms: null, end_ms: null };
    return Object.values(emblemsFor(one, [story]))[0];
  };
  it("does not take a common word for an object", () => {
    expect(only("बस इतना ही याद है।")).toBe("book");
    expect(only("वो आम आदमी थे।")).toBe("book");
    expect(only("वो बस में टिकट काटते थे।")).toBe("bus");
    expect(only("She was a warm person in a card game.")).toBe("book");
  });
  it("reads both ways of writing ज़ and फ़", () => {
    expect([only("वो फौज में थे।"), only("वो फ़ौज में थे।")]).toEqual(["medal", "medal"]);
  });
  it("has a drawing for every word list", () => {
    expect(Object.keys(ART).toSorted()).toEqual(EMBLEMS.toSorted());
  });
});
