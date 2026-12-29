import type { Change } from "./changes";
import { canBeSameRelation } from "./heard-words";
import { looksLike, nameKeys, sharesName } from "./names";
import { relationsFrom } from "./relations";
import { displayName, type Tree } from "./types";

export type Same = "yes" | "no" | "unsure";
/** For each newly named person, how they compare with people already on the tree. */
export type Matches = Map<string, { person: string; same: Same }[]>;

export interface Pair {
  temp_id: string;
  person: string;
  /** Null when code can tell on its own, so nothing has to be asked. */
  question: { question: string; yes: string; no: string } | null;
}

export const MERGE_AT = 0.85;
export const NEW_AT = 0.3;

const plain = (word: string) => word.replaceAll("_", " ");

/** Which new names could be someone already on the tree, and what to ask Prism about each. */
export function findPairs(tree: Tree, changes: Change[], tellerId: string): Pair[] {
  const pairs: Pair[] = [];
  const calls = relationsFrom(tree, tellerId, "hi-IN");
  const nameOf = (id: string) => {
    const p = tree.people.find((x) => x.id === id);
    if (p) return displayName(p);
    const c = changes.find((x) => x.op === "add_person" && x.temp_id === id);
    return c?.op === "add_person" ? c.name_latin : "someone";
  };

  for (const c of changes) {
    if (c.op !== "add_person") continue;
    const as = { names: { latin: c.name_latin, native: c.name }, nicknames: c.nicknames ?? [] };
    const said = changes.filter((r) => r.op === "add_relation" && r.person === c.temp_id).filter((r) => r.op === "add_relation");
    const saidWords = said.map((r) => `${r.of === tellerId ? "the speaker" : nameOf(r.of)}'s ${plain(r.word)}`).join(" and ");

    const found: Pair[] = [];
    for (const p of tree.people) {
      if (p.is_placeholder || (c.gender && p.gender && c.gender !== p.gender)) continue;
      const known = calls.get(p.id)?.latin;
      const ofTeller = said.filter((r) => r.of === tellerId);
      const sameRelation = !!known && ofTeller.some((r) => canBeSameRelation(r.word, known));
      const exact = sharesName(p, as);
      if (exact && (said.length === 0 || sameRelation)) {
        found.push({ temp_id: c.temp_id, person: p.id, question: null });
        continue;
      }
      if (!exact && !sameRelation && !looksLike(p, as)) continue;
      const other = [...nameKeys(p)].join(", also called ");
      const relation = p.id === tellerId ? "the speaker" : known ? `the speaker's ${known}` : "relation not known";
      found.push({
        temp_id: c.temp_id,
        person: p.id,
        question: {
          question: `The speaker just mentioned "${c.name_latin}" (${c.name})${saidWords ? `, ${saidWords}` : ""}. Is this the same person as ${displayName(p)} (${other}; ${relation}), who is already on the family tree?`,
          yes: "One person: the names are the same, or one is a short form, pet name or other spelling of the other, and the relations agree.",
          no: "Two people: the names are different names, or the relations cannot both be true. Two relatives can share a relation, such as two chachas.",
        },
      });
    }
    pairs.push(...found.slice(0, 8));
  }
  return pairs;
}

/** Asks for the probabilities and turns them into yes, no or unsure. */
export async function matchPeople(
  tree: Tree,
  changes: Change[],
  tellerId: string,
  transcript: string,
  ask: (state: string, questions: NonNullable<Pair["question"]>[]) => Promise<number[]>,
): Promise<Matches> {
  const pairs = findPairs(tree, changes, tellerId);
  const unknown = pairs.filter((p) => p.question);
  const scores = unknown.length ? await ask(`An Indian family member is talking about their family. They said: ${transcript}`, unknown.map((p) => p.question!)) : [];
  const matches: Matches = new Map();
  for (const pair of pairs) {
    const score = pair.question ? scores[unknown.indexOf(pair)]! : 1;
    const same: Same = score >= MERGE_AT ? "yes" : score <= NEW_AT ? "no" : "unsure";
    matches.set(pair.temp_id, [...(matches.get(pair.temp_id) ?? []), { person: pair.person, same }]);
  }
  return matches;
}
