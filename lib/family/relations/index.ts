import type { Gender, Tree } from "../types";
import { bengali } from "./bengali";
import { english, spellOut } from "./english";
import { gujarati } from "./gujarati";
import { hindi } from "./hindi";
import { marathi } from "./marathi";
import { findRoutes, type Code } from "./path";
import { punjabi } from "./punjabi";

export interface Named {
  /** In the language's own script. */
  native: string;
  /** In English letters. */
  latin: string;
  certain: boolean;
}

export interface Relation extends Named {
  /** Step by step in English, such as "father's older brother". */
  detail: string;
}

/** One function per language. The route through the tree is the same for all of them. */
const LANGUAGES = {
  "hi-IN": hindi,
  "en-IN": english,
  "mr-IN": marathi,
  "gu-IN": gujarati,
  "pa-IN": punjabi,
  "bn-IN": bengali,
} satisfies Record<string, (codes: Code[], speaker?: Gender | null) => Named>;
export type RelationLanguage = keyof typeof LANGUAGES;

export const hasRelations = (language: string): language is RelationLanguage => Object.hasOwn(LANGUAGES, language);

/** What `viewer` calls everyone else on the tree. Words come from fixed rules, never from a model. */
export function relationsFrom(tree: Tree, viewer: string, language: RelationLanguage): Map<string, Relation> {
  const speaker = tree.people.find((p) => p.id === viewer)?.gender;
  const speak: (codes: Code[], speaker?: Gender | null) => Named = LANGUAGES[language];
  const out = new Map<string, Relation>();
  for (const [id, { codes, certain }] of findRoutes(tree, viewer)) {
    if (!codes.length) continue;
    const word = speak(codes, speaker);
    out.set(id, { ...word, certain: certain && word.certain, detail: spellOut(codes) });
  }
  return out;
}
