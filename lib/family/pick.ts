import { applyChanges, type Plan } from "./apply";
import type { Change } from "./changes";
import { normalise, sharesName } from "./names";
import { displayName, type Tree, type Word } from "./types";
import type { RelationWord } from "./words";

/**
 * Relations that can be picked from buttons. From any person each one leads to a single place, so nothing has to be guessed:
 * a cousin is the child of a chacha, and is added from him.
 */
export const PICKS = [
  { word: "pita", hindi: "पिता", english: "Father" },
  { word: "maa", hindi: "माँ", english: "Mother" },
  { word: "bada_bhai", hindi: "बड़ा भाई", english: "Older brother" },
  { word: "chhota_bhai", hindi: "छोटा भाई", english: "Younger brother" },
  { word: "badi_behen", hindi: "बड़ी बहन", english: "Older sister" },
  { word: "chhoti_behen", hindi: "छोटी बहन", english: "Younger sister" },
  { word: "pati", hindi: "पति", english: "Husband" },
  { word: "patni", hindi: "पत्नी", english: "Wife" },
  { word: "beta", hindi: "बेटा", english: "Son" },
  { word: "beti", hindi: "बेटी", english: "Daughter" },
  { word: "dada", hindi: "दादा", english: "Father's father" },
  { word: "dadi", hindi: "दादी", english: "Father's mother" },
  { word: "nana", hindi: "नाना", english: "Mother's father" },
  { word: "nani", hindi: "नानी", english: "Mother's mother" },
  { word: "tau", hindi: "ताऊ", english: "Father's older brother" },
  { word: "chacha", hindi: "चाचा", english: "Father's younger brother" },
  { word: "bua", hindi: "बुआ", english: "Father's sister" },
  { word: "mama", hindi: "मामा", english: "Mother's brother" },
  { word: "mausi", hindi: "मौसी", english: "Mother's sister" },
] as const satisfies { word: RelationWord; hindi: string; english: string }[];

export type PickWord = (typeof PICKS)[number]["word"];
export const PICK_WORDS = PICKS.map((p) => p.word) as [PickWord, ...PickWord[]];

/** Words with no times, for text that was typed. */
export const typedWords = (text: string): Word[] => text.split(/\s+/).filter(Boolean).map((w) => ({ w, start: null, end: null }));

/** What was picked, written as the words this person is on the tree because of. */
export function pickedText(tree: Tree, pick: { of: string; word: PickWord; name: string }, teller: string): string {
  const { hindi } = PICKS.find((p) => p.word === pick.word)!;
  const of = tree.people.find((p) => p.id === pick.of);
  return `${of && of.id !== teller ? `${displayName(of)}, ` : ""}${hindi}: ${pick.name}`;
}

export interface Picked {
  tree: Tree;
  of: string;
  word: PickWord;
  name: string;
  text: string;
  language: string;
  clipId: string;
  newId: () => string;
}

/** Puts a named person in the place that was picked. No model is asked. Returns a message when that cannot be done. */
export function pickPerson({ tree, of, word, name, text, language, clipId, newId }: Picked): Plan | string {
  const words = typedWords(text);
  const run = (person: string, extra: Change[], same: string[] = []) =>
    applyChanges(tree, [...extra, { op: "add_relation", person, word, of, evidence: text }], [], {
      clipId,
      language,
      words,
      newId,
      matches: new Map([["new", same.map((id) => ({ person: id, same: "unsure" as const }))]]),
    });

  const namesakes = tree.people.filter((p) => !p.is_placeholder && p.id !== of && sharesName(p, { names: { native: name }, nicknames: [] }));
  for (const p of namesakes) {
    const plan = run(p.id, []);
    // Already in that place. At most it was not known before who is older.
    if (plan.questions.length || plan.problems.length || plan.save.links.length || plan.save.people.length || plan.merge.length) continue;
    return plan.save.orders.length ? plan : `${displayName(p)} is already there on the tree.`;
  }

  const known = new Set(tree.people.map((p) => p.id));
  const plan = run("new", [{ op: "add_person", temp_id: "new", name, name_latin: name, evidence: text }], namesakes.map((p) => p.id));
  const added = plan.tree.people.find((p) => !known.has(p.id) && !p.is_placeholder);
  if (!added || !plan.tree.links.some((l) => l.from_person === added.id || l.to_person === added.id)) {
    return `${name} could not be added there, because someone else is already in that place. Tap them on the tree to correct their name.`;
  }
  // Somebody typed this name themselves, so nothing is left to check.
  added.confirmed = true;
  return plan;
}

/** The language of typed text. Hindi is often typed in English letters, and the reader for English copes with that. */
export function typedIn(text: string, expected: string): string {
  if (!/(?!\p{Script=Latin})\p{L}/u.test(text)) return "en-IN";
  return expected === "en-IN" && /\p{Script=Devanagari}/u.test(normalise(text)) ? "hi-IN" : expected;
}
