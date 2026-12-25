import type { Gender, Person, Tree } from "./types";

/** Years a calendar runs ahead of (or behind) the common one, for most of the year. */
const CALENDARS = [
  // Saka first: "शक संवत" also contains the word for Vikram Samvat.
  { said: /(शक|saka|shaka)\s*(संवत|सम्वत|sa[mn]vat)|शके/iu, add: 78 },
  { said: /संवत|सम्वत|विक्रमी|\b(sa[mn]vat|vikrami)\b/iu, add: -57 },
];

/** How close a number has to stand to the calendar's name to be counted in it. */
const NEAR = 14;

const plainDigits = (text: string) =>
  text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[૦-૯]/g, (d) => String(d.charCodeAt(0) - 0xae6));

/**
 * Turns a year said in Vikram Samvat or Saka into the common calendar. The model copies the year as
 * it was said and code does the sum, so "samvat 2005" is always 1948. Returns null when the words do
 * not settle which calendar was meant.
 */
export function commonYear(year: number, transcript: string): number | null {
  const text = plainDigits(transcript);
  const at = [...text.matchAll(/\d{4}/g)].filter((m) => Number(m[0]) === year).map((m) => m.index);
  const spans = at.map((i) => text.slice(Math.max(0, i - NEAR), i + 4 + NEAR));
  for (const { said, add } of CALENDARS) {
    if (spans.some((s) => said.test(s))) return year + add;
    // The year was said in words, so the only guide is that somebody named the calendar.
    if (at.length === 0 && said.test(text)) return add < 0 && year >= 1970 ? year + add : null;
  }
  return year;
}

const LIMITS: Record<Gender | "any", [number, number]> = { m: [13, 80], f: [13, 55], any: [13, 80] };
const LONGEST_LIFE = 115;

export interface Clash {
  /** The person whose year should be asked about again. */
  person: string;
  field: "birth_year" | "death_year";
  /** The child, when it is a parent's year that does not fit. */
  child?: string;
}

/** Years that cannot all be true: a father nine years older than his son, or a death before a birth. */
export function yearClashes(tree: Tree): Clash[] {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const clashes: Clash[] = [];
  for (const p of tree.people) {
    if (p.birth_year && p.death_year && (p.death_year < p.birth_year || p.death_year - p.birth_year > LONGEST_LIFE)) {
      clashes.push({ person: p.id, field: "death_year" });
    }
  }
  for (const l of tree.links) {
    if (l.type !== "parent_of") continue;
    const [parent, child] = [byId.get(l.from_person), byId.get(l.to_person)];
    if (!parent || !child?.birth_year) continue;
    const pair = { person: parent.id, child: child.id };
    if (parent.birth_year) {
      const [least, most] = LIMITS[parent.gender ?? "any"];
      const age = child.birth_year - parent.birth_year;
      if (age < least || age > most) clashes.push({ ...pair, field: "birth_year" });
    }
    // A father may die in the months before a birth.
    if (parent.death_year && parent.death_year < child.birth_year - 1) clashes.push({ ...pair, field: "death_year" });
  }
  return clashes;
}

type YearOf = { of: Person; field: Clash["field"] };

/** Asks about a clash with both years in the open, so the speaker can hear which one is wrong. */
export function askAboutYears(first: YearOf, second: YearOf, doubt: YearOf, name: (p: Person) => string): string {
  const event = ({ of, field }: YearOf) => `${name(of)} का ${field === "birth_year" ? "जन्म" : "देहांत"}`;
  const heard = `मैंने सुना कि ${event(first)} ${first.of[first.field]} में हुआ और ${event(second)} ${second.of[second.field]} में।`;
  const mother = first.of.gender === "f";
  const why =
    first.of === second.of
      ? "यह ठीक नहीं लगता।"
      : `पर ${name(first.of)} ${name(second.of)} ${mother ? "की माँ" : "के पिता"} हैं।`;
  return `${heard} ${why} ${event(doubt)} किस साल हुआ था?`;
}
