import type { Person, Tree } from "./types";

export const NODE = { width: 132, height: 104, gap: 26, row: 180 };

export interface Placed {
  person: Person;
  x: number;
  y: number;
}
export interface Layout {
  width: number;
  height: number;
  nodes: Placed[];
  /** People who were named but whose place in the family is not known yet. */
  waiting: Person[];
  couples: { a: Placed; b: Placed; married: boolean }[];
  families: { parents: Placed[]; children: Placed[] }[];
}

interface Unit {
  members: string[];
  x: number;
}

/** Rows are generations. Within a row, couples stay together and children sit under their parents. */
export function layoutTree(tree: Tree, rootId: string | undefined): Layout {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const parentLinks = tree.links.filter((l) => l.type === "parent_of");
  const parentsOf = (id: string) => parentLinks.filter((l) => l.to_person === id).map((l) => l.from_person).sort();
  const childrenOf = (id: string) => parentLinks.filter((l) => l.from_person === id).map((l) => l.to_person);

  const generation = new Map<string, number>();
  if (rootId && byId.has(rootId)) {
    generation.set(rootId, 0);
    const queue = [rootId];
    for (let id = queue.shift(); id; id = queue.shift()) {
      const g = generation.get(id)!;
      for (const l of tree.links) {
        const next: [string, number] | null =
          l.from_person === id
            ? [l.to_person, l.type === "parent_of" ? g + 1 : g]
            : l.to_person === id
              ? [l.from_person, l.type === "parent_of" ? g - 1 : g]
              : null;
        if (next && !generation.has(next[0])) {
          generation.set(...next);
          queue.push(next[0]);
        }
      }
    }
  }

  // Couples: married, or parents of the same child.
  const pairs = new Map<string, { a: string; b: string; married: boolean }>();
  const pair = (a: string, b: string, married: boolean) => {
    if (generation.get(a) === undefined || generation.get(a) !== generation.get(b)) return;
    const key = [a, b].sort().join();
    pairs.set(key, { a, b, married: married || !!pairs.get(key)?.married });
  };
  for (const l of tree.links) if (l.type === "spouse_of") pair(l.from_person, l.to_person, true);
  for (const p of tree.people) {
    const [a, b] = parentsOf(p.id);
    if (a && b) pair(a, b, false);
  }

  const unitOf = new Map<string, Unit>();
  for (const id of generation.keys()) unitOf.set(id, { members: [id], x: 0 });
  for (const { a, b } of pairs.values()) {
    const [ua, ub] = [unitOf.get(a)!, unitOf.get(b)!];
    if (ua === ub) continue;
    ua.members.push(...ub.members);
    for (const id of ub.members) unitOf.set(id, ua);
  }
  for (const u of new Set(unitOf.values())) {
    u.members.sort((a, b) => (byId.get(a)!.gender === "f" ? 1 : 0) - (byId.get(b)!.gender === "f" ? 1 : 0));
  }

  const levels = [...new Set(generation.values())].sort((a, b) => a - b);
  const rows = levels.map((g) => [...new Set([...generation].filter(([, x]) => x === g).map(([id]) => unitOf.get(id)!))]);

  const step = NODE.width + NODE.gap;
  const widthOf = (u: Unit) => u.members.length * step;
  const xOf = (id: string) => {
    const u = unitOf.get(id)!;
    return u.x - widthOf(u) / 2 + (u.members.indexOf(id) + 0.5) * step;
  };
  const older = new Set(tree.orders.map((o) => `${o.older},${o.younger}`));
  /** Older on the left, when both have the same parents and somebody said who is older. */
  const byAge = (a: Unit, b: Unit): number => {
    for (const p of a.members) {
      for (const q of b.members) {
        if (older.has(`${p},${q}`)) return -1;
        if (older.has(`${q},${p}`)) return 1;
      }
    }
    return 0;
  };
  /** Shifts a row so that nothing overlaps while staying as close as possible to where each unit wants to be. */
  const settle = (row: Unit[], wanted: Map<Unit, number>) => {
    row.sort((a, b) => wanted.get(a)! - wanted.get(b)!);
    for (let i = 1; i < row.length; i++) {
      const [p, q] = [row[i - 1]!, row[i]!];
      if (Math.abs(wanted.get(p)! - wanted.get(q)!) < step && byAge(p, q) > 0) [row[i - 1], row[i]] = [q, p];
    }
    let edge = -Infinity;
    for (const u of row) {
      u.x = Math.max(wanted.get(u)!, edge + widthOf(u) / 2);
      edge = u.x + widthOf(u) / 2;
    }
    const drift = row.reduce((sum, u) => sum + u.x - wanted.get(u)!, 0) / row.length;
    for (const u of row) u.x -= drift;
  };

  for (const row of rows) settle(row, new Map(row.map((u, i) => [u, i * step])));
  for (let pass = 0; pass < 12; pass++) {
    const down = pass % 2 === 0;
    for (const row of down ? rows : [...rows].reverse()) {
      const wanted = new Map(
        row.map((u) => {
          const near = u.members.flatMap((id) => (down ? parentsOf(id) : childrenOf(id))).filter((id) => unitOf.has(id));
          return [u, near.length ? near.reduce((sum, id) => sum + xOf(id), 0) / near.length : u.x];
        }),
      );
      settle(row, wanted);
    }
  }

  const placed = new Map<string, Placed>();
  const left = Math.min(0, ...[...generation.keys()].map((id) => xOf(id) - step / 2));
  rows.forEach((row, i) => {
    for (const u of row) {
      for (const id of u.members) placed.set(id, { person: byId.get(id)!, x: xOf(id) - left, y: i * NODE.row + NODE.height / 2 + 12 });
    }
  });

  const families = new Map<string, { parents: Placed[]; children: Placed[] }>();
  for (const child of placed.values()) {
    const parents = parentsOf(child.person.id);
    if (!parents.length) continue;
    const key = parents.join();
    const group = families.get(key) ?? { parents: parents.map((id) => placed.get(id)!), children: [] };
    group.children.push(child);
    families.set(key, group);
  }

  const nodes = [...placed.values()];
  return {
    width: Math.max(step, ...nodes.map((n) => n.x + step / 2)),
    height: Math.max(1, rows.length) * NODE.row - (NODE.row - NODE.height) + 24,
    nodes,
    waiting: tree.people.filter((p) => !placed.has(p.id)),
    couples: [...pairs.values()].map(({ a, b, married }) => ({ a: placed.get(a)!, b: placed.get(b)!, married })),
    families: [...families.values()],
  };
}
