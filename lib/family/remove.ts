import type { Tree } from "./types";

/** True when someone else would lose their place on the tree without this person, so that an unnamed box must stay. */
export function holdsTreeTogether(tree: Tree, id: string): boolean {
  const next = new Map<string, string[]>();
  for (const { from_person: a, to_person: b } of tree.links) {
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  const neighbours = next.get(id) ?? [];
  const seen = new Set([id, ...neighbours.slice(0, 1)]);
  const queue = neighbours.slice(0, 1);
  for (let at = queue.shift(); at; at = queue.shift()) {
    for (const n of next.get(at) ?? []) {
      if (seen.has(n)) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return neighbours.some((n) => !seen.has(n));
}
