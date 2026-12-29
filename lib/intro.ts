import { DEMO_ROOT, demoRoot, demoTree } from "./demo";
import { nextStep } from "./family/agenda";
import { applyChanges } from "./family/apply";
import type { Change } from "./family/changes";
import { findPairs } from "./family/match";
import { nameWords, type Moment } from "./family/moments";
import { relationsFrom } from "./family/relations";
import { displayName, nativeName, type Tree, type Word } from "./family/types";
import type { RelationWord } from "./family/words";

/** Whoever holds a place on the small tree of the opening. The place is empty until `joins` lines have been heard. */
export interface Seat {
  word: "pita" | "maa" | "self" | "chhoti_behen";
  id: string;
  name: string;
  latin: string;
  relation: string;
  /** What the empty place says. It must not give away the answer. */
  wanted: string;
  /** The line that names them, or null for Mohan, who is there from the start. */
  joins: number | null;
}
export interface Line {
  id: string;
  who: "vansh" | "mohan";
  text: string;
  english: string;
}
/** Written by scripts/demo-voices.ts: the words of each line with their times. */
export type IntroVoices = Record<string, Word[]>;

/** Mohan's answers, in the order in which Vansh really asks. The questions are not written here: the agenda gives them. */
const ANSWERS: { text: string; english: string; name: string; latin: string; word: RelationWord; evidence: string }[] = [
  { text: "कैलाश। रेलवे में थे।", english: "Kailash. He was in the railways.", name: "कैलाश", latin: "Kailash", word: "pita", evidence: "कैलाश" },
  { text: "माँ का नाम पुष्पा है।", english: "My mother’s name is Pushpa.", name: "पुष्पा", latin: "Pushpa", word: "maa", evidence: "माँ का नाम पुष्पा" },
  {
    text: "एक ही है, छोटी बहन नीला।", english: "Just one, my little sister Neela.",
    name: "नीला", latin: "Neela", word: "chhoti_behen", evidence: "छोटी बहन नीला",
  },
];

/** The opening of the home page. The questions, the tree and the relation words all come from the rules that a real family gets. */
export function intro(): { lines: Line[]; seats: Seat[]; tree: Tree } {
  let tree: Tree = { people: [demoRoot], links: [], orders: [] };
  const asked = new Set<string>();
  const lines: Line[] = [];
  const joins = new Map<string, number>();
  ANSWERS.forEach(({ text, english, name, latin, word, evidence }, i) => {
    const [hindi, inEnglish] = (["hi", "en"] as const).map((language) => nextStep(tree, [], DEMO_ROOT, asked, language)!);
    asked.add(hindi!.key);
    lines.push({ id: `intro-q${i + 1}`, who: "vansh", text: hindi!.text, english: inEnglish!.text.replaceAll("'", "’") });
    const changes: Change[] = [
      { op: "add_person", temp_id: latin, name, name_latin: latin, evidence },
      { op: "add_relation", person: latin, word, of: DEMO_ROOT, evidence },
    ];
    const id = `intro-a${i + 1}`;
    let n = 0;
    tree = applyChanges(tree, changes, [], { clipId: id, language: "hi-IN", words: [], newId: () => `${id}-${n++}` }).tree;
    joins.set(latin, lines.length);
    lines.push({ id, who: "mohan", text, english });
  });
  const calls = relationsFrom(tree, DEMO_ROOT, "hi-IN");
  const seat = (latin: string, word: Seat["word"], wanted = ""): Seat => {
    const p = tree.people.find((x) => x.names.latin === latin)!;
    return { word, id: p.id, name: nativeName(p), latin: displayName(p), relation: calls.get(p.id)?.native ?? "", wanted, joins: joins.get(latin) ?? null };
  };
  return { lines, tree, seats: [seat("Kailash", "pita", "पिता"), seat("Pushpa", "maa", "माँ"), seat("Mohan", "self"), seat("Neela", "chhoti_behen", "भाई-बहन")] };
}

/** Each line as something the player can speak, with the words that name somebody marked. */
export function introMoments({ lines, tree }: ReturnType<typeof intro>, voices: IntroVoices): Moment[] {
  return lines.map(({ id, who, text }) => {
    const words = voices[id] ?? text.split(" ").map((w) => ({ w, start: null, end: null }));
    // Only the name itself brings somebody in: "maa" alone is not yet Pushpa.
    const known = who === "mohan" ? nameWords(words, tree.people, []) : words.map((w) => ({ ...w, person: null }));
    return { id, kind: "said", text, language: "hi-IN", teller: who, clip_id: id, typed: false, start: null, end: null, words: known };
  });
}

/** One sentence that a real family could say, with a pet name in it, so that every model has something to do. */
export const SENTENCE = {
  text: "रम्मू ताऊजी हर दिवाली मेरे लिए लाल फ़्रॉक लाते थे।",
  english: "Rammu tauji brought me a red frock every Diwali.",
  name: "रम्मू",
  latin: "Rammu",
  evidence: "रम्मू ताऊजी",
};

/** What the rules make of that sentence when Neela says it: whom to compare, what the word means, and what comes next. */
export function sentenceSteps() {
  const tree = demoTree();
  const neela = tree.people.find((p) => p.names.latin === "Neela")!;
  const changes: Change[] = [
    { op: "add_person", temp_id: "n", name: SENTENCE.name, name_latin: SENTENCE.latin, evidence: SENTENCE.evidence },
    { op: "add_relation", person: "n", word: "tau", of: neela.id, evidence: SENTENCE.evidence },
  ];
  const pairs = findPairs(tree, changes, neela.id);
  const next = nextStep(tree, [], neela.id, new Set(), "hi")!;
  return { pairs: pairs.map((p) => ({ ...p, known: tree.people.find((x) => x.id === p.person)! })), next, nextEnglish: nextStep(tree, [], neela.id, new Set(), "en")!.text };
}
