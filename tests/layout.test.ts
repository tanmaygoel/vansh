import { describe, expect, it } from "vitest";
import { DEMO_ROOT, demoTree } from "@/lib/demo";
import { layoutTree, NODE } from "@/lib/family/layout";
import { displayName } from "@/lib/family/types";
import { add, apply, say, teller } from "./helpers";

describe("layoutTree", () => {
  const { nodes, waiting, width, height } = layoutTree(demoTree(), DEMO_ROOT);
  const at = (name: string) => nodes.find((n) => displayName(n.person) === name)!;

  it("draws everyone inside the frame without overlaps", () => {
    expect(waiting).toEqual([]);
    for (const a of nodes) {
      expect(a.x - NODE.width / 2).toBeGreaterThanOrEqual(0);
      expect(a.x + NODE.width / 2).toBeLessThanOrEqual(width);
      expect(a.y + NODE.height / 2).toBeLessThanOrEqual(height);
      for (const b of nodes) if (a !== b && a.y === b.y) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(NODE.width);
    }
  });
  it("puts older generations higher and couples side by side", () => {
    expect(at("Shanti").y).toBeLessThan(at("Kailash").y);
    expect(at("Kailash").y).toBeLessThan(at("Mohan").y);
    expect(at("Mohan").y).toBeLessThan(at("Tara").y);
    expect(Math.abs(at("Kailash").x - at("Pushpa").x)).toBe(NODE.width + NODE.gap);
  });
  it("sets aside someone whose place is not known", () => {
    const { tree } = apply(say(teller(), "pita", "Harish").tree, [add("p1", "Gopal")]);
    expect(layoutTree(tree, "me").waiting.map(displayName)).toEqual(["Gopal"]);
  });
});
