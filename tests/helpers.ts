import { applyChanges, type Plan } from "@/lib/family/apply";
import { checkChanges, type Change } from "@/lib/family/changes";
import { displayName, type Person, type Tree } from "@/lib/family/types";

export const person = (id: string, latin: string | null, extra: Partial<Person> = {}): Person => ({
  id,
  names: latin ? { latin } : {},
  nicknames: [],
  gender: null,
  living: null,
  place: null,
  birth_year: null,
  death_year: null,
  is_placeholder: latin === null,
  confirmed: false,
  clip_id: null,
  evidence: null,
  ...extra,
});

export const teller = (): Tree => ({ people: [person("me", "Mohan", { gender: "m" })], links: [], orders: [] });

let n = 0;
export function apply(tree: Tree, changes: Change[]): Plan {
  return applyChanges(tree, changes, [], { clipId: "clip", language: "hi-IN", words: [], newId: () => `id${++n}` });
}

export const add = (temp_id: string, name: string, extra = {}): Change => ({
  op: "add_person",
  temp_id,
  name,
  name_latin: name,
  evidence: name,
  ...extra,
});

export const relate = (who: string, word: string, of = "me") =>
  ({ op: "add_relation", person: who, word, of, evidence: word }) as Change;

/** Adds one named person by relation word and returns the plan. */
export const say = (tree: Tree, word: string, name: string, of = "me") => apply(tree, [add("p1", name), relate("p1", word, of)]);

export const named = (tree: Tree, name: string): Person => {
  const found = tree.people.filter((p) => displayName(p) === name);
  if (found.length !== 1) throw new Error(`${found.length} people called ${name}`);
  return found[0]!;
};

export const parentsOf = (tree: Tree, id: string) =>
  tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => l.from_person);

export const check = (changes: unknown[], transcript: string, known = ["e1"], recent: string[] = []) =>
  checkChanges({ changes }, { transcript, recent, wordCount: transcript.split(/\s+/).length, known: new Set(known), teller: "e1" });
