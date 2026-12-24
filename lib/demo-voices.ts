import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { DEMO_CLIPS, demoFamily } from "./demo";
import { momentsFor, type Moment } from "./family/moments";
import type { Word } from "./family/types";

/** Written by scripts/demo-voices.ts. */
export type DemoVoices = Record<string, { words: Word[]; english: string }>;

export interface DemoStories {
  moments: Record<string, Moment[]>;
  english: Record<string, string>;
  hasSound: boolean;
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
