import { displayName, type Person, type Story, type Tree } from "./types";

export interface Gap {
  about: string;
  /** Plain English for the language model, which turns it into a spoken question. */
  missing: string;
}

/** What the family record still lacks, nearest to the speaker first. */
export function findGaps(tree: Tree, stories: Pick<Story, "people">[], tellerId: string): Gap[] {
  const distance = new Map([[tellerId, 0]]);
  const queue = [tellerId];
  for (let id = queue.shift(); id; id = queue.shift()) {
    for (const l of tree.links) {
      const other = l.from_person === id ? l.to_person : l.to_person === id ? l.from_person : null;
      if (other && !distance.has(other)) {
        distance.set(other, distance.get(id)! + 1);
        queue.push(other);
      }
    }
  }

  const label = (p: Person) => (p.id === tellerId ? `${displayName(p)} (the speaker)` : displayName(p));
  const told = new Set(stories.flatMap((s) => s.people));
  const gaps: (Gap & { rank: number })[] = [];

  for (const p of tree.people) {
    const near = distance.get(p.id);
    const parents = tree.links.filter((l) => l.type === "parent_of" && l.to_person === p.id);
    if (near === undefined) {
      gaps.push({ about: p.id, rank: 0, missing: `how ${label(p)} is related to the speaker` });
    } else if (p.is_placeholder) {
      const child = tree.links.find((l) => l.type === "parent_of" && l.from_person === p.id);
      const named = child && tree.people.find((x) => x.id === child.to_person && !x.is_placeholder);
      const role = p.gender === "m" ? "father" : p.gender === "f" ? "mother" : "parent";
      if (named) gaps.push({ about: p.id, rank: near, missing: `the name of ${label(named)}'s ${role}` });
    } else {
      if (parents.length === 0 && near <= 1) {
        gaps.push({ about: p.id, rank: near + 0.5, missing: `the names of ${label(p)}'s mother and father` });
      }
      if (!told.has(p.id) && p.id !== tellerId) {
        gaps.push({ about: p.id, rank: near + 1, missing: `a memory or story about ${label(p)}` });
      }
      if (!p.place && near <= 2) gaps.push({ about: p.id, rank: near + 2, missing: `which village or town ${label(p)} is from` });
    }
  }
  return gaps.sort((a, b) => a.rank - b.rank).map(({ about, missing }) => ({ about, missing }));
}
