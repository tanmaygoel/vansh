import { nameKey, normalise } from "./names";
import type { Person, Story, Tree, Word } from "./types";

/** A recording and who was talking. */
export interface ClipText {
  id: string;
  transcript: string;
  words: Word[];
  language: string;
  teller_person: string;
}

export interface TimedWord extends Word {
  /** Whose name this word is, so that they light up on the tree as it is spoken. */
  person: string | null;
}

/** Something said about a person: a whole story, or only the words that put them on the tree. */
export interface Moment {
  id: string;
  kind: "story" | "said";
  text: string;
  language: string;
  teller: string;
  clip_id: string;
  /** Null when the words were not timed. The whole recording is played then. */
  start: number | null;
  end: number | null;
  words: TimedWord[];
}

/** Which person each word names. When two people share a name, the ones the story is about come first. */
export function nameWords(words: Word[], people: Person[], about: string[]): TimedWord[] {
  const byLength = people
    .filter((p) => !p.is_placeholder)
    .flatMap((p) => [p.names.native, p.names.latin, ...p.nicknames].flatMap((n) => (n ? [{ id: p.id, parts: nameKey(n).split(" ") }] : [])))
    .toSorted((a, b) => b.parts.length - a.parts.length || Number(about.includes(b.id)) - Number(about.includes(a.id)));
  const said = words.map((w) => normalise(w.w));
  const out: TimedWord[] = words.map((w) => ({ ...w, person: null }));
  for (let i = 0; i < said.length; i++) {
    if (out[i]!.person) continue;
    const match = byLength.find(({ parts }) => parts.every((p, k) => p && said[i + k] === p));
    match?.parts.forEach((_, k) => (out[i + k]!.person = match.id));
  }
  return out;
}

/** The words of a quote inside a recording, as [first, last]. */
export function findQuote(quote: string, words: Word[]): [number, number] | null {
  const wanted = normalise(quote).split(" ").filter(Boolean);
  // One written word can hold two when punctuation splits it, so compare single normalised parts.
  const parts = words.flatMap((w, i) => normalise(w.w).split(" ").filter(Boolean).map((text) => ({ text, i })));
  for (let at = 0; wanted.length && at + wanted.length <= parts.length; at++) {
    if (wanted.every((w, k) => parts[at + k]!.text === w)) return [parts[at]!.i, parts[at + wanted.length - 1]!.i];
  }
  return null;
}

/** Everything the family has said about one person, stories first. */
export function momentsFor(personId: string, tree: Tree, stories: Story[], clips: ClipText[]): Moment[] {
  const byId = new Map(clips.map((c) => [c.id, c]));
  const make = (kind: Moment["kind"], id: string, text: string, clip: ClipText, range: [number, number] | null, about: string[]): Moment => {
    const words = nameWords(range ? clip.words.slice(range[0], range[1] + 1) : clip.words, tree.people, about);
    const [start, end] = [words.find((w) => w.start !== null)?.start ?? null, words.findLast((w) => w.end !== null)?.end ?? null];
    const whole = !range || start === null || end === null;
    return { id, kind, text, language: clip.language, teller: clip.teller_person, clip_id: clip.id, start: whole ? null : start, end: whole ? null : end, words };
  };

  const told = stories.flatMap((s) => {
    const clip = byId.get(s.clip_id);
    if (!clip || !s.people.includes(personId)) return [];
    const inside = clip.words.flatMap((w, i) =>
      w.start !== null && w.end !== null && s.start_ms !== null && s.end_ms !== null && w.start * 1000 >= s.start_ms - 1 && w.end * 1000 <= s.end_ms + 1 ? [i] : [],
    );
    return [make("story", s.id, s.text, clip, inside.length ? [inside[0]!, inside.at(-1)!] : null, s.people)];
  });

  const rows = [
    ...tree.people.filter((p) => p.id === personId),
    ...tree.links.filter((l) => l.from_person === personId || l.to_person === personId),
    ...tree.orders.filter((o) => o.older === personId || o.younger === personId),
  ];
  const quotes = new Map<string, Moment>();
  for (const { id, clip_id, evidence } of rows) {
    const clip = clip_id && byId.get(clip_id);
    const key = `${clip_id} ${evidence && normalise(evidence)}`;
    if (!clip || !evidence || quotes.has(key)) continue;
    const range = findQuote(evidence, clip.words);
    if (!range) continue;
    const text = clip.words.slice(range[0], range[1] + 1).map((w) => w.w).join(" ");
    quotes.set(key, make("said", id, text, clip, range, [personId]));
  }
  // A quote inside a longer one, or inside a story, says nothing new.
  const holds = (outer: Moment, inner: Moment) =>
    outer !== inner && outer.clip_id === inner.clip_id && ` ${normalise(outer.words.map((w) => w.w).join(" "))} `.includes(` ${normalise(inner.text)} `);
  const all = [...quotes.values()];
  const said = all.filter((q) => ![...told, ...all].some((o) => holds(o, q)));
  return [...told, ...said];
}

/** Names go to the translator already in the reader's letters, so that किरण does not become "ray". */
export function withNamesIn(text: string, people: Person[], script: "latin" | "native"): string {
  const from = script === "latin" ? "native" : "latin";
  const names = people
    .flatMap((p) => (p.names[from] && p.names[script] ? [[p.names[from], p.names[script]] as const] : []))
    .toSorted((a, b) => b[0].length - a[0].length);
  return names.reduce(
    (t, [a, b]) => t.replace(new RegExp(`(?<![\\p{L}\\p{M}])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{M}])`, "gu"), b),
    text,
  );
}
