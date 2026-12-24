import type { Gender, Person, Tree } from "../types";

/**
 * How one person is reached from another, as short codes:
 * F father, M mother, P parent · S son, D daughter, C child · H husband, W wife, X spouse ·
 * B brother, Z sister, Y sibling, each followed by + when older, - when younger, or nothing when nobody has said.
 */
export type Code = `${"F" | "M" | "P" | "S" | "D" | "C" | "H" | "W" | "X"}` | `${"B" | "Z" | "Y"}${"+" | "-" | ""}`;

export interface Route {
  codes: Code[];
  /** False when a step is likely but nobody has said it, such as a father's wife being the mother. */
  certain: boolean;
}

interface Family {
  person: Map<string, Person>;
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  spouses: Map<string, string[]>;
  isOlder: (a: string, b: string) => boolean | null;
}

function read(tree: Tree): Family {
  const [parents, children, spouses, younger] = [0, 0, 0, 0].map(() => new Map<string, string[]>()) as [
    Map<string, string[]>,
    Map<string, string[]>,
    Map<string, string[]>,
    Map<string, string[]>,
  ];
  const push = (map: Map<string, string[]>, key: string, value: string) => map.set(key, [...(map.get(key) ?? []), value]);
  for (const l of tree.links) {
    if (l.type === "parent_of") {
      push(parents, l.to_person, l.from_person);
      push(children, l.from_person, l.to_person);
    } else {
      push(spouses, l.from_person, l.to_person);
      push(spouses, l.to_person, l.from_person);
    }
  }
  for (const o of tree.orders) push(younger, o.older, o.younger);
  const person = new Map(tree.people.map((p) => [p.id, p]));

  const reaches = (from: string, to: string, seen = new Set<string>()): boolean =>
    (younger.get(from) ?? []).some((y) => y === to || (!seen.has(y) && reaches(y, to, seen.add(y))));
  const isOlder = (a: string, b: string): boolean | null => {
    if (reaches(a, b)) return true;
    if (reaches(b, a)) return false;
    const [ya, yb] = [person.get(a)?.birth_year, person.get(b)?.birth_year];
    return ya && yb && ya !== yb ? ya < yb : null;
  };
  return { person, parents, children, spouses, isOlder };
}

const pick = <T>(gender: Gender | null | undefined, m: T, f: T, unknown: T): T => (gender === "m" ? m : gender === "f" ? f : unknown);

/** The nearest route from one person to everyone else. Blood routes win over routes through a marriage. */
export function findRoutes(tree: Tree, from: string): Map<string, Route> {
  const { person, parents, children, spouses, isOlder } = read(tree);
  const gender = (id: string) => person.get(id)?.gender;
  const routes = new Map<string, Route>([[from, { codes: [], certain: true }]]);
  if (!person.has(from)) return new Map();

  // Whole steps, so a sibling is one step and never two. Each has a cost; the cheapest route wins.
  const steps = (id: string): { to: string; code: Code; cost: number; certain: boolean }[] => {
    const out: { to: string; code: Code; cost: number; certain: boolean }[] = [];
    const mine = parents.get(id) ?? [];
    const lacks = (child: string, g: Gender | null | undefined) =>
      !!g && !(parents.get(child) ?? []).some((p) => gender(p) === g) && (parents.get(child) ?? []).length < 2;

    const siblings = new Set(mine.flatMap((p) => children.get(p) ?? []).filter((c) => c !== id));
    for (const p of mine) out.push({ to: p, code: pick<Code>(gender(p), "F", "M", "P"), cost: 1, certain: true });
    for (const s of mine.flatMap((p) => spouses.get(p) ?? [])) {
      if (!mine.includes(s) && lacks(id, gender(s))) out.push({ to: s, code: pick<Code>(gender(s), "F", "M", "P"), cost: 1.1, certain: false });
    }
    for (const s of siblings) {
      const older = isOlder(s, id);
      const age = older === null ? "" : older ? "+" : "-";
      out.push({ to: s, code: `${pick(gender(s), "B" as const, "Z" as const, "Y" as const)}${age}`, cost: 1.5, certain: true });
    }
    for (const c of children.get(id) ?? []) out.push({ to: c, code: pick<Code>(gender(c), "S", "D", "C"), cost: 1, certain: true });
    for (const s of spouses.get(id) ?? []) {
      out.push({ to: s, code: pick<Code>(gender(s), "H", "W", "X"), cost: 1.2, certain: true });
      for (const c of children.get(s) ?? []) {
        if (lacks(c, gender(id))) out.push({ to: c, code: pick<Code>(gender(c), "S", "D", "C"), cost: 1.1, certain: false });
      }
    }
    // Two people with a child together, when nobody has said they are married.
    for (const c of children.get(id) ?? []) {
      for (const p of parents.get(c) ?? []) {
        if (p !== id && !(spouses.get(id) ?? []).includes(p)) {
          out.push({ to: p, code: pick<Code>(gender(p), "H", "W", "X"), cost: 1.3, certain: true });
        }
      }
    }
    return out;
  };

  const cost = new Map([[from, 0]]);
  const open = new Set([from]);
  while (open.size) {
    const id = [...open].reduce((a, b) => (cost.get(b)! < cost.get(a)! ? b : a));
    open.delete(id);
    const here = routes.get(id)!;
    for (const s of steps(id)) {
      const total = cost.get(id)! + s.cost;
      if (total >= (cost.get(s.to) ?? Infinity)) continue;
      cost.set(s.to, total);
      routes.set(s.to, { codes: [...here.codes, s.code], certain: here.certain && s.certain });
      open.add(s.to);
    }
  }
  return routes;
}

export const withoutAge = (codes: Code[]): string[] => codes.map((c) => c[0]!);
