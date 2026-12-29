import { layoutTree } from "./layout";
import type { Person, Tree } from "./types";

export interface Generation {
  /** Counted from the reader: parents are -1, children are 1. */
  generation: number;
  people: Person[];
}

/**
 * The whole family as a list, one generation under another. It only grows downwards, so forty people fit on a phone.
 * Couples stay together and the oldest come first, in the same order as on the tree.
 */
export function registerOf(tree: Tree, rootId: string | undefined, viewerId: string | undefined): { generations: Generation[]; waiting: Person[] } {
  const { nodes, generationOf, waiting } = layoutTree(tree, rootId);
  const from = generationOf.get(viewerId ?? "") ?? 0;
  const rows = new Map<number, typeof nodes>();
  for (const n of nodes) {
    const g = generationOf.get(n.person.id)! - from;
    rows.set(g, [...(rows.get(g) ?? []), n]);
  }
  return {
    waiting,
    generations: [...rows].toSorted(([a], [b]) => a - b).map(([generation, row]) => ({ generation, people: row.toSorted((a, b) => a.x - b.x).map((n) => n.person) })),
  };
}
