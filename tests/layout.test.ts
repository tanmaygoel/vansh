import { describe, expect, it } from "vitest";
import { DEMO_ROOT, demoTree } from "@/lib/demo";
import { layoutTree, NODE } from "@/lib/family/layout";
import { displayName } from "@/lib/family/types";
import { add, apply, say, teller } from "./helpers";

describe.each([
  { shape: "rows, for a phone", across: false },
  { shape: "folds, side by side", across: true },
])("layoutTree in $shape", ({ across }) => {
  const words = 80;
  const { nodes, waiting, folds, width, height } = layoutTree(demoTree(), DEMO_ROOT, { across, words });
  const at = (name: string) => nodes.find((n) => displayName(n.person) === name)!;
  const along = (name: string) => (across ? at(name).x : at(name).y);

  it("draws everyone inside the frame without overlaps", () => {
    expect(waiting).toEqual([]);
    for (const a of nodes) {
      expect(a.x - NODE.radius).toBeGreaterThanOrEqual(0);
      expect(a.y - NODE.radius).toBeGreaterThanOrEqual(NODE.title);
      expect(a.x + NODE.radius).toBeLessThanOrEqual(width);
      expect(a.y + NODE.radius + words).toBeLessThanOrEqual(height);
      for (const b of nodes) if (a !== b && Math.abs(a.y - b.y) < 2 * NODE.radius + words) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(NODE.step);
    }
  });
  it("puts each generation in its own fold and couples side by side", () => {
    const order = ["Shanti", "Kailash", "Mohan", "Tara"];
    expect(folds.map((f) => f.generation)).toEqual([-2, -1, 0, 1]);
    order.forEach((name, i) => {
      expect(along(name)).toBeGreaterThan(folds[i]!.start);
      expect(along(name)).toBeLessThan(folds[i]!.start + folds[i]!.size);
    });
    expect(at("Kailash").y).toBe(at("Pushpa").y);
    expect(at("Pushpa").x - at("Kailash").x).toBe(NODE.step);
  });
});

it("sets aside someone whose place is not known", () => {
  const { tree } = apply(say(teller(), "pita", "Harish").tree, [add("p1", "Gopal")]);
  expect(layoutTree(tree, "me").waiting.map(displayName)).toEqual(["Gopal"]);
});
