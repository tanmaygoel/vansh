import type { Expects } from "./agenda";
import type { Gender, Person, Tree } from "./types";
import { RELATION_STEPS, type RelationWord, type Step } from "./words";

/** Someone on the small branch that is shown while talking. `person` is null for a place that is still empty. */
export interface Leaf {
  person: Person | null;
  gender: Gender | null;
  /** Counted in places from the left and from the top. A half stands between two people. */
  column: number;
  row: number;
}
export interface Twig {
  from: Leaf;
  to: Leaf;
  /** A parent's line goes down to the child, a couple is joined by a straight line, and a bracket joins brothers and sisters. */
  kind: "parent" | "couple" | "siblings";
}
export interface Branch {
  leaves: Leaf[];
  twigs: Twig[];
  columns: number;
  rows: number;
  /** The newest person, or the empty place that the question is about. */
  focus: Leaf;
}

type Way = "parent" | "child" | "spouse" | "sibling";
interface Stop {
  person: Person | null;
  gender: Gender | null;
  way: Way | null;
}
/** What fits on a phone above the question. */
const MOST = 3;

function near(tree: Tree) {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const people = (ids: string[]) => [...new Set(ids)].flatMap((id) => byId.get(id) ?? []);
  const parents = (id: string) => people(tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => l.from_person));
  const children = (id: string) => people(tree.links.filter((l) => l.type === "parent_of" && l.from_person === id).map((l) => l.to_person));
  const spouses = (id: string) =>
    people([
      ...tree.links.flatMap((l) => (l.type !== "spouse_of" ? [] : l.from_person === id ? [l.to_person] : l.to_person === id ? [l.from_person] : [])),
      // Two parents of one child stand together, although nobody has said that they are married.
      ...children(id).flatMap((c) => parents(c.id).map((p) => p.id)),
    ]).filter((p) => p.id !== id);
  const siblings = (id: string) => people(parents(id).flatMap((p) => children(p.id).map((c) => c.id))).filter((p) => p.id !== id);
  return { byId, parents, children, spouses, siblings };
}

/** The shortest way from one person to another, where a brother or sister is one step. */
function wayTo(tree: Tree, from: string, to: string): Stop[] | null {
  const { byId, parents, children, spouses, siblings } = near(tree);
  const first = byId.get(from);
  if (!first) return null;
  const came = new Map<string, { before: string; way: Way } | null>([[from, null]]);
  const queue = [from];
  for (let id = queue.shift(); id && !came.has(to); id = queue.shift()) {
    const steps: [Way, Person[]][] = [["parent", parents(id)], ["sibling", siblings(id)], ["child", children(id)], ["spouse", spouses(id)]];
    for (const [way, people] of steps) {
      for (const p of people) {
        if (came.has(p.id)) continue;
        came.set(p.id, { before: id, way });
        queue.push(p.id);
      }
    }
  }
  if (!came.has(to)) return null;
  const stops: Stop[] = [];
  for (let id: string | undefined = to; id; ) {
    const step: { before: string; way: Way } | null = came.get(id)!;
    const person = byId.get(id)!;
    stops.unshift({ person, gender: person.gender, way: step?.way ?? null });
    id = step?.before;
  }
  return stops;
}

const WAYS = { father: "parent", mother: "parent", spouse: "spouse", child: "child", sibling: "sibling" } as const;

/** Follows a relation word to the place where its answer will go. The last stop is always the empty place. */
function emptyPlace(tree: Tree, of: string, word: RelationWord, either: boolean): Stop[] {
  const { parents, spouses } = near(tree);
  const steps: Step[] = RELATION_STEPS[word];
  const stops: Stop[] = [];
  let at: Person | null = tree.people.find((p) => p.id === of) ?? null;
  steps.forEach((step, i) => {
    const isLast = i === steps.length - 1;
    const gender: Gender | null = step.to === "father" ? "m" : step.to === "mother" ? "f" : ("gender" in step && step.gender) || null;
    const id: string | undefined = at?.id;
    if (isLast || !id) at = null;
    else if (step.to === "spouse") at = spouses(id)[0] ?? null;
    else if (step.to === "father" || step.to === "mother") at = parents(id).find((p) => p.gender === gender) ?? null;
    else at = null;
    stops.push({ person: at, gender: isLast && either ? null : gender, way: WAYS[step.to] });
  });
  return stops;
}

export interface Showing {
  /** Whoever has just joined, or is being talked about. */
  person?: string;
  /** What the open question asks for. */
  expects?: Expects | null;
}

/**
 * The few people an elder needs to see: the newest person or the empty place, whoever links them to the family, and the elder.
 * When all of it does not fit, the end near the elder is left out, because the relation word says the rest.
 */
export function branchFor(tree: Tree, viewer: string, { person, expects }: Showing): Branch | null {
  let stops: Stop[] | null = null;
  if (person) stops = wayTo(tree, viewer, person);
  else if (expects?.kind === "names") {
    const start = wayTo(tree, viewer, expects.of);
    if (start) stops = [...start, ...emptyPlace(tree, expects.of, expects.m, expects.m !== expects.f)];
  } else if (expects) stops = wayTo(tree, viewer, expects.person);
  stops ??= wayTo(tree, viewer, viewer);
  if (!stops) return null;
  const alone = person && tree.people.find((p) => p.id === person);
  if (alone && stops.at(-1)!.person !== alone) {
    // A name without a place yet stands beside the family, with no line to anyone.
    const focus: Leaf = { person: alone, gender: alone.gender, column: 1, row: 0 };
    return { leaves: [{ ...stops[0]!, column: 0, row: 0 }, focus], twigs: [], focus, columns: 2, rows: 1 };
  }

  let [column, row] = [0, 0];
  const leaves = stops.map((s): Leaf => {
    if (s.way === "parent") row--;
    if (s.way === "child") row++;
    if (s.way === "spouse" || s.way === "sibling") column++;
    return { person: s.person, gender: s.gender, column, row };
  });
  const spread = (key: "row" | "column", from: number) => {
    const all = leaves.slice(from).map((l) => l[key]);
    return Math.max(...all) - Math.min(...all) + 1;
  };
  let start = 0;
  while (start < leaves.length - 1 && (spread("row", start) > MOST || spread("column", start) > MOST)) start++;
  const kept = leaves.slice(start);
  const twigs: Twig[] = kept.slice(1).map((leaf, i) => {
    const way = stops![start + i + 1]!.way!;
    if (way === "parent") return { from: leaf, to: kept[i]!, kind: "parent" };
    return { from: kept[i]!, to: leaf, kind: way === "child" ? "parent" : way === "spouse" ? "couple" : "siblings" };
  });

  // A father is shown with the mother beside him when she is on the tree, and the other way round.
  const focus = kept.at(-1)!;
  const child = kept.at(-2);
  if (child?.person && stops.at(-1)!.way === "parent" && spread("column", start) < MOST) {
    const other = near(tree).parents(child.person.id).find((p) => p.id !== focus.person?.id && (!p.gender || !focus.gender || p.gender !== focus.gender));
    if (other && (!other.is_placeholder || focus.person)) {
      const isLeft = other.gender ? other.gender === "m" : focus.gender === "f";
      const beside: Leaf = { person: other, gender: other.gender, column: focus.column + (isLeft ? -0.5 : 0.5), row: focus.row };
      focus.column += isLeft ? 0.5 : -0.5;
      kept.push(beside);
      twigs.push({ from: beside, to: child, kind: "parent" });
    }
  }

  const [left, top] = [Math.min(...kept.map((l) => l.column)), Math.min(...kept.map((l) => l.row))];
  for (const l of kept) {
    l.column -= left;
    l.row -= top;
  }
  return { leaves: kept, twigs, focus, columns: Math.max(...kept.map((l) => l.column)) + 1, rows: Math.max(...kept.map((l) => l.row)) + 1 };
}
