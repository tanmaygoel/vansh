import type { Tree } from "../types";
import { english, spellOut } from "./english";
import { hindi } from "./hindi";
import { findRoutes, type Code } from "./path";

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
const LANGUAGES = { "hi-IN": hindi, "en-IN": english } satisfies Record<string, (codes: Code[]) => Named>;
export type RelationLanguage = keyof typeof LANGUAGES;

/** What `viewer` calls everyone else on the tree. Words come from fixed rules, never from a model. */
export function relationsFrom(tree: Tree, viewer: string, language: RelationLanguage): Map<string, Relation> {
  const out = new Map<string, Relation>();
  for (const [id, { codes, certain }] of findRoutes(tree, viewer)) {
    if (!codes.length) continue;
    const word = LANGUAGES[language](codes);
    out.set(id, { ...word, certain: certain && word.certain, detail: spellOut(codes) });
  }
  return out;
}
