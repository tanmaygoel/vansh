import { expect, it } from "vitest";
import { samvat } from "@/lib/book/dates";
import { descent, type Line } from "@/lib/book/descent";
import { DEMO_ROOT, demoFamily } from "@/lib/demo";
import { displayName } from "@/lib/family/types";

it("writes each line from its oldest couple, and every child once", () => {
  const { tree } = demoFamily();
  const name = (id: string) => displayName(tree.people.find((p) => p.id === id)!) || "?";
  const show = (l: Line): string => l.people.map(name).join(" + ") + (l.children.length ? ` (${l.children.map(show).join(", ")})` : "");
  const lines = descent(tree, DEMO_ROOT).map(show);
  expect(lines).toHaveLength(2);
  const father = lines.find((l) => l.startsWith("Harinarayan"))!;
  expect(father).toContain("Kailash + Pushpa (");
  expect(father).toContain("Mohan + Sudha (Tara)");
  const mother = lines.find((l) => l !== father)!;
  expect(mother).toContain("Vinod");
  expect(mother).toContain("Pushpa + Kailash");
  expect(mother).not.toContain("Mohan");
  for (const p of tree.people.filter((p) => !p.is_placeholder)) expect(lines.join()).toContain(displayName(p));
});

it("turns the Vikram year in spring", () => {
  expect(samvat(new Date("2026-12-25T12:00:00Z"))).toBe(2083);
  expect(samvat(new Date("2027-02-01T12:00:00Z"))).toBe(2083);
});
