import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { DEMO_CLIPS, demoFamily } from "./demo";
import { momentsFor, type Moment } from "./family/moments";
import type { Tree, Word } from "./family/types";
import { intro, introMoments, type IntroVoices } from "./intro";

/** Written by scripts/demo-voices.ts. */
export type DemoVoices = Record<string, { words: Word[]; english: string }>;

export interface DemoStories {
  moments: Record<string, Moment[]>;
  english: Record<string, string>;
  hasSound: boolean;
}

/** One recording of the demo conversation, and the tree once it has been heard. */
export interface Telling {
  moment: Moment;
  english: string;
  tree: Tree;
}

export function demoStories(): DemoStories {
  const file = "public/demo/voices.json";
  const voices = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as DemoVoices) : {};
  const { tree, stories, tellers } = demoFamily();
  const clips = DEMO_CLIPS.map(({ id, text }) => ({
    id,
    transcript: text,
    words: voices[id]?.words ?? text.split(" ").map((w) => ({ w, start: null, end: null })),
    language: "hi-IN",
    teller_person: tellers.get(id)!,
  }));
  const named = tree.people.filter((p) => !p.is_placeholder);
  return {
    moments: Object.fromEntries(named.map((p) => [p.id, momentsFor(p.id, tree, stories, clips)])),
    english: Object.fromEntries(Object.entries(voices).map(([id, v]) => [id, v.english])),
    hasSound: Object.keys(voices).length > 0,
  };
}

/** The whole demo conversation in order, starting from Mohan alone. */
export function demoTelling(): { first: Tree; tellings: Telling[] } {
  const { moments, english } = demoStories();
  const { steps, stories } = demoFamily();
  const tellings = DEMO_CLIPS.map(({ id }, i) => {
    const about = stories.find((s) => s.id === id)!.people[0]!;
    return { moment: moments[about]!.find((m) => m.kind === "story" && m.clip_id === id)!, english: english[id] ?? "", tree: steps[i + 1]! };
  });
  return { first: steps[0]!, tellings };
}

/** The opening of the home page, with its sound when the build has made it. */
export function introWithVoices() {
  const file = "public/demo/intro.json";
  const voices = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as IntroVoices) : {};
  const { lines, seats, tree } = intro();
  return { lines, seats, moments: introMoments({ lines, seats, tree }, voices), hasSound: lines.every(({ id }) => id in voices) };
}
