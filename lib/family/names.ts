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

const latinOf = (p: Pick<Person, "names" | "nicknames">) => [p.names.latin, ...p.nicknames].flatMap((n) => (n ? [nameKey(n)] : [])).filter((n) => /^[a-z ]+$/.test(n));

/** Names close enough to be worth checking: "Rammu" and "Ramesh", "Kiran" and "Kirun". */
export function looksLike(a: Pick<Person, "names" | "nicknames">, b: Pick<Person, "names" | "nicknames">): boolean {
  const oneApart = (x: string, y: string): boolean => {
    if (Math.abs(x.length - y.length) > 1 || Math.min(x.length, y.length) < 4) return false;
    let i = 0;
    while (i < x.length && x[i] === y[i]) i++;
    return [x.slice(i + 1) === y.slice(i + 1), x.slice(i + 1) === y.slice(i), x.slice(i) === y.slice(i + 1)].some(Boolean);
  };
  return latinOf(a).some((x) => latinOf(b).some((y) => (x.length > 2 && y.length > 2 && x.slice(0, 3) === y.slice(0, 3)) || oneApart(x, y)));
}

/**
 * Names the speech recogniser is told to listen for. None while a question waits for names, or for how someone is related:
 * with सुशीला on the tree, a sister called सुनीता and a bhabhi called सरिता were both written down as सुशीला.
 */
export const listenFor = (people: Pick<Person, "names" | "nicknames">[], question: { key: string | null; expects: { kind: string } | null } | undefined): string[] =>
  question && (!question.key || question.expects?.kind === "names" || question.expects?.kind === "rename") ? [] : people.flatMap((p) => [p.names.native, p.names.latin, ...p.nicknames]).filter((n): n is string => !!n);

/** True when the quoted words really occur in the text, on word boundaries. */
export function quotedIn(quote: string, text: string): boolean {
  const q = normalise(quote);
  return q.length > 0 && ` ${normalise(text)} `.includes(` ${q} `);
}

const pairs = (list: string) => new Map(list.split(" ").map((p) => p.split(":") as [string, string]));
const CONSONANTS = pairs(
  "क:k ख:kh ग:g घ:gh ङ:n च:ch छ:chh ज:j झ:jh ञ:n ट:t ठ:th ड:d ढ:dh ण:n त:t थ:th द:d ध:dh न:n प:p फ:ph ब:b भ:bh म:m य:y र:r ल:l ळ:l व:v श:sh ष:sh स:s ह:h",
);
const VOWELS = pairs("अ:a आ:a इ:i ई:i उ:u ऊ:u ऋ:ri ए:e ऐ:ai ओ:o औ:au ऑ:o ा:a ि:i ी:i ु:u ू:u ृ:ri े:e ै:ai ो:o ौ:au ॉ:o ॅ:e");
const DOTTED = pairs("ज:z फ:f ड:d ढ:dh क:q ख:kh ग:g");

/** Writes one Hindi word in English letters by rule. Null when it holds anything other than Devanagari letters. */
function romanise(word: string): string | null {
  const letters = [...word.normalize("NFD").replace(/ज्ञ/g, "ग्य")];
  const parts: { text: string; vowel: boolean; silent?: boolean }[] = [];
  for (const [i, c] of letters.entries()) {
    const [next, dotted] = letters[i + 1] === "़" ? [letters[i + 2], true] : [letters[i + 1], false];
    if (CONSONANTS.has(c)) {
      parts.push({ text: (dotted && DOTTED.get(c)) || CONSONANTS.get(c)!, vowel: false });
      // A plain consonant carries an unwritten "a".
      if (next !== "्" && !(next && VOWELS.has(next) && !/[अ-औ]/.test(next))) parts.push({ text: "a", vowel: true, silent: true });
    } else if (VOWELS.has(c)) parts.push({ text: VOWELS.get(c)!, vowel: true });
    else if ("ंँ".includes(c)) parts.push({ text: "n", vowel: false });
    else if (!"़्ः".includes(c)) return null;
  }
  // The unwritten "a" is dropped at the end of a word, and between a vowel-consonant and a consonant-vowel.
  for (let i = parts.length - 1; i > 1; i--) {
    const isEnd = i === parts.length - 1;
    const between = parts[i - 2]!.vowel && !parts[i + 1]?.vowel && parts[i + 2]?.vowel;
    if (parts[i]!.silent && (isEnd ? i > 2 && parts[i - 2]!.vowel : between)) parts.splice(i, 1);
  }
  const text = parts.map((p) => p.text).join("");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The consonants of a name, ignoring differences that are only a matter of taste, such as Laxmi and Lakshmi. */
const skeleton = (latin: string) =>
  latin
    .toLowerCase()
    .replace(/x/g, "ks").replace(/ph/g, "f").replace(/w/g, "v").replace(/z/g, "j").replace(/q|c(?!h)/g, "k").replace(/ee/g, "i")
    .replace(/(?!^)[aeiouyh]/g, "")
    .replace(/(.)\1+/g, "$1");

/**
 * The model sometimes writes a different name in English: किरण as "Kirn", हरिनारायण as "Harinath".
 * Its spelling is kept when it has the right consonants, and replaced by a rule-made one when it does not.
 */
export function fixLatin(native: string, latin: string): string {
  const [natives, latins] = [native.trim().split(/\s+/), latin.trim().split(/\s+/)];
  const ruled = natives.map(romanise);
  if (ruled.includes(null)) return latin.trim();
  if (natives.length !== latins.length) return ruled.join(" ");
  return latins
    .map((word, i) => {
      const rule = ruled[i]!;
      if (skeleton(word) !== skeleton(rule)) return rule;
      // Two plain consonants at the end of the word have an "a" between them: not "Kirn", not "Kirun".
      const plainEnd = /(?<!्)[क-ह]़?[क-ह]़?$/u.test(natives[i]!);
      return plainEnd && !/[aeo](?:[bcdgjkpst]h|[bcdfghjklmnpqrstvwxyz])$/i.test(word) ? rule : word;
    })
    .join(" ");
}
