import type { Named } from ".";
import type { Code } from "./path";

const PLAIN: Record<string, string> = {
  F: "father", M: "mother", P: "parent",
  S: "son", D: "daughter", C: "child",
  H: "husband", W: "wife", X: "spouse",
  B: "brother", Z: "sister", Y: "sibling",
  "B+": "older brother", "Z+": "older sister", "Y+": "older sibling",
  "B-": "younger brother", "Z-": "younger sister", "Y-": "younger sibling",
};

/** The relation step by step, such as "father's older brother". */
export const spellOut = (codes: Code[]): string => codes.map((c) => PLAIN[c]).join("'s ");

const kind = (c: Code | undefined) => (!c ? "" : "FMP".includes(c[0]!) ? "up" : "SDC".includes(c[0]!) ? "down" : "HWX".includes(c[0]!) ? "wed" : "side");
type Sex = "m" | "f" | "?";
const sexOf = (c: Code): Sex => ("FSHB".includes(c[0]!) ? "m" : "MDWZ".includes(c[0]!) ? "f" : "?");
const by = (sex: Sex, m: string, f: string, unknown: string) => (sex === "m" ? m : sex === "f" ? f : unknown);
const greats = (n: number) => "great-".repeat(Math.max(0, n));
const ORDINAL = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
const TIMES = ["", " once removed", " twice removed", " three times removed", " four times removed"];

/** Blood relations: some steps up, perhaps across to a sibling, then some steps down. */
function blood(up: number, across: Code | undefined, down: number, sex: Sex): string | null {
  if (!across) {
    if (up && down) return null;
    const n = up || down;
    const base = up ? by(sex, "father", "mother", "parent") : by(sex, "son", "daughter", "child");
    return n === 1 ? base : `${greats(n - 2)}grand${base}`;
  }
  if (!up && !down) return PLAIN[across]!;
  if (!up) return `${greats(down - 1)}${by(sex, "nephew", "niece", "niece or nephew")}`;
  if (!down) return `${greats(up - 1)}${by(sex, "uncle", "aunt", "aunt or uncle")}`;
  const [degree, removed] = [Math.min(up, down), Math.abs(up - down)];
  return ORDINAL[degree] && TIMES[removed] !== undefined ? `${ORDINAL[degree]} cousin${TIMES[removed]}` : null;
}

function name(codes: Code[]): string {
  if (codes.length === 1) return PLAIN[codes[0]!]!;
  const startsWed = kind(codes[0]) === "wed";
  const endsWed = kind(codes.at(-1)) === "wed";
  const core = codes.slice(startsWed ? 1 : 0, endsWed ? -1 : undefined);

  let i = 0;
  while (kind(core[i]) === "up") i++;
  const up = i;
  const across = kind(core[i]) === "side" ? core[i++] : undefined;
  let down = 0;
  while (kind(core[i]) === "down") [i, down] = [i + 1, down + 1];
  const sex = sexOf(codes.at(-1)!);

  if (i === core.length && core.length) {
    const parentOrSibling = (up === 1 && !across && !down) || (!!across && !up && !down);
    if (!startsWed && !endsWed) {
      const word = blood(up, across, down, sex);
      if (word) return word;
    } else if (startsWed && !endsWed && parentOrSibling) {
      return across ? by(sex, "brother-in-law", "sister-in-law", "sibling-in-law") : by(sex, "father-in-law", "mother-in-law", "parent-in-law");
    } else if (endsWed && !startsWed) {
      if (across && !up && !down) return by(sex, "brother-in-law", "sister-in-law", "sibling-in-law");
      if (across && up && !down) return blood(up, across, 0, sex)!;
      if (!across && !up && down === 1) return by(sex, "son-in-law", "daughter-in-law", "child-in-law");
    }
    if (startsWed && !endsWed) return `${PLAIN[codes[0]!]}'s ${blood(up, across, down, sex) ?? spellOut(core)}`;
  }
  // "Sister-in-law" for a husband's brother's wife is true but says little, so the steps are given instead.
  if (startsWed) return spellOut(codes);
  return `${name(codes.slice(0, -1))}'s ${PLAIN[codes.at(-1)!]}`;
}

export function english(codes: Code[]): Named {
  const word = name(codes);
  return { native: word, latin: word, certain: !codes.some((c) => "PCXY".includes(c[0]!)) };
}
