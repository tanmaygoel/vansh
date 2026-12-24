import type { Gender } from "../types";
import type { Named } from ".";
import { withoutAge, type Code } from "./path";

/** [own script, Latin]. A word marked `either` covers two possible relations because an age is not known. */
export type Entry = [native: string, latin: string, either?: "either"];
export type Words = Record<string, Entry>;

export interface Table {
  words: Words;
  /** Words that change with who is speaking, such as Bengali for a sister's son. */
  saidBy?: Partial<Record<Gender, Words>>;
  /** Inside a longer phrase, "bade bhai" reads better than "bhaiya". */
  inPhrase?: Words;
  /** Words whose form changes before "of". */
  oblique?: Record<string, [string, string]>;
  /** Joins a word to the one after it: "ke" in Hindi, an ending in Bengali. Spaces are included. */
  of: (before: [native: string, latin: string], noun: Code[], isLast: boolean) => [native: string, latin: string];
}

const lookUp = (table: Words | undefined, codes: Code[]): Entry | undefined => table?.[codes.join("")] ?? table?.[withoutAge(codes).join("")];

export const isWoman = (noun: Code[]) => "MZDW".includes(noun.at(-1)![0]!);
/** Elders and husbands take a respectful form; younger men do not. */
export const isYoungMan = (noun: Code[]) => ["S", "B-"].includes(noun.at(-1)!);

/** Every relation gets a name: one word where the language has one, otherwise a phrase such as "dada ke bade bhai". */
export function fromTable({ words, saidBy, inPhrase, oblique = {}, of }: Table): (codes: Code[], speaker?: Gender | null) => Named {
  /** Splits a route into the longest pieces that have a word of their own. */
  function pieces(codes: Code[]): Code[][] {
    for (let cut = codes.length; cut > 0; cut--) {
      const start = codes.slice(0, cut);
      if (lookUp(words, start)) return cut === codes.length ? [start] : [start, ...pieces(codes.slice(cut))];
    }
    throw new Error(`No word for ${codes.join(" ")}`);
  }

  return (codes, speaker) => {
    const parts = pieces(codes);
    const said: Named = { native: "", latin: "", certain: true };
    let before: [string, string] = ["", ""];
    parts.forEach((part, i) => {
      const isLast = i === parts.length - 1;
      const own = i === 0 && speaker ? lookUp(saidBy?.[speaker], part) : i > 0 ? lookUp(inPhrase, part) : undefined;
      const entry = own ?? lookUp(words, part)!;
      const [native, latin] = isLast ? entry : (oblique[entry[0]] ?? entry);
      const link = i > 0 ? of(before, part, isLast) : ["", ""];
      said.native += link[0] + native;
      said.latin += link[1] + latin;
      if (entry[2]) said.certain = false;
      before = [native, latin];
    });
    return said;
  };
}
