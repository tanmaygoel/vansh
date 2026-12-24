import type { Person } from "./types";

const HONORIFICS = new Set(["ji", "जी", "shri", "श्री", "smt", "श्रीमती", "sahab", "साहब", "late", "स्वर्गीय"]);

/** Lowercase, no punctuation, single spaces. Works for any script. */
export function normalise(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function nameKey(name: string): string {
  return normalise(name)
    .split(" ")
    .filter((w) => !HONORIFICS.has(w))
    .join(" ");
}

export function nameKeys(p: Pick<Person, "names" | "nicknames">): Set<string> {
  const all = [p.names.latin, p.names.native, ...p.nicknames];
  return new Set(all.filter((n): n is string => !!n).map(nameKey).filter(Boolean));
}

export function sharesName(a: Pick<Person, "names" | "nicknames">, b: Pick<Person, "names" | "nicknames">): boolean {
  const keys = nameKeys(b);
  return [...nameKeys(a)].some((k) => keys.has(k));
}

/** True when the quoted words really occur in the text, on word boundaries. */
export function quotedIn(quote: string, text: string): boolean {
  const q = normalise(quote);
  return q.length > 0 && ` ${normalise(text)} `.includes(` ${q} `);
}
