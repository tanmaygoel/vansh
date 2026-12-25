import { layoutTree } from "@/lib/family/layout";
import type { Tree } from "@/lib/family/types";

/** A person with everyone they had children with or married, and the children under them. */
export interface Line {
  people: string[];
  children: Line[];
}

/**
 * The family written the way a bahi keeps it: each line starts with its oldest couple and every
 * generation is set further in. Someone who married in appears beside their partner and again under
 * their own parents, but their children are written once.
 */
export function descent(tree: Tree, reader: string): Line[] {
  const { nodes, waiting } = layoutTree(tree, reader);
  const at = new Map(nodes.map((n) => [n.person.id, n]));
  const order = (a: string, b: string) => (at.get(a)?.y ?? 0) - (at.get(b)?.y ?? 0) || (at.get(a)?.x ?? 0) - (at.get(b)?.x ?? 0);
  const parentLinks = tree.links.filter((l) => l.type === "parent_of");
  const parentsOf = (id: string) => parentLinks.filter((l) => l.to_person === id).map((l) => l.from_person);
  const childrenOf = (id: string) => parentLinks.filter((l) => l.from_person === id).map((l) => l.to_person);
  const partnersOf = (id: string) => {
    const married = tree.links.filter((l) => l.type === "spouse_of" && (l.from_person === id || l.to_person === id)).map((l) => (l.from_person === id ? l.to_person : l.from_person));
    return [...new Set([...married, ...childrenOf(id).flatMap(parentsOf)])].filter((p) => p !== id).sort(order);
  };

  const written = new Set<string>();
  function write(id: string): Line {
    const people = [id, ...partnersOf(id)];
    const children = [...new Set(people.flatMap(childrenOf))].filter((c) => !written.has(c)).sort(order);
    children.forEach((c) => written.add(c));
    return { people, children: children.map(write) };
  }

  const seen = new Set<string>();
  const lines: Line[] = [];
  const placed = nodes.map((n) => n.person.id).sort(order);
  for (const id of placed) {
    const partners = partnersOf(id);
    // A line starts with people whose parents nobody has named. If a partner's parents are known, theirs is the line.
    if (seen.has(id) || parentsOf(id).length || partners.some((p) => parentsOf(p).length)) continue;
    [id, ...partners].forEach((p) => seen.add(p));
    lines.push(write(id));
  }
  return [...lines, ...waiting.map((p) => ({ people: [p.id], children: [] }))];
}
