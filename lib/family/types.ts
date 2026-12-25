import type { EmblemName } from "./emblems";

export type Gender = "m" | "f";

/** Rows use the same field names as the database, so nothing needs mapping. */
export interface Person {
  id: string;
  /** `latin` is always present for a named person; `native` is as it was transcribed. */
  names: { latin?: string; native?: string };
  nicknames: string[];
  gender: Gender | null;
  living: boolean | null;
  place: string | null;
  birth_year: number | null;
  death_year: number | null;
  /** Someone the chain of relations needs but nobody has named yet. */
  is_placeholder: boolean;
  confirmed: boolean;
  clip_id: string | null;
  evidence: string | null;
}

export interface Link {
  id: string;
  type: "parent_of" | "spouse_of";
  from_person: string;
  to_person: string;
  confirmed: boolean;
  clip_id: string | null;
  evidence: string | null;
}

/** "Older than" is stored between two people, because that is how families say it. */
export interface SiblingOrder {
  id: string;
  older: string;
  younger: string;
  clip_id: string | null;
  evidence: string | null;
}

export interface Story {
  id: string;
  text: string;
  language: string;
  people: string[];
  clip_id: string;
  start_ms: number | null;
  end_ms: number | null;
}

export interface Tree {
  people: Person[];
  links: Link[];
  orders: SiblingOrder[];
  /** The picture chosen for each person from the stories about them. Added when a tree is shown, never stored. */
  emblems?: Record<string, EmblemName>;
}

export interface Word {
  w: string;
  start: number | null;
  end: number | null;
}

export const EMPTY_TREE: Tree = { people: [], links: [], orders: [] };

export function displayName(p: Person): string {
  return p.names.latin ?? p.names.native ?? "";
}

export function nativeName(p: Person): string {
  return p.names.native ?? p.names.latin ?? "";
}
