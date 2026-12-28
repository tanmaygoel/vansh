import "server-only";
import { DEMO_FAMILY, demoFamily } from "@/lib/demo";
import { demoStories } from "@/lib/demo-voices";
import { momentsFor, type Moment } from "@/lib/family/moments";
import { readStory } from "@/lib/family/read-story";
import { displayName, type Person } from "@/lib/family/types";
import { store } from "@/lib/store";
import { otherLanguage } from "./book";

/** Kept around the words, so that the first and last are not clipped. */
const EDGE = 0.2;

export interface Heard {
  family: string;
  person: Person;
  teller: string;
  moment: Moment;
  texts: Record<string, string>;
  sound: string;
  isDemo: boolean;
}

/** What a printed code opens: one story, and nothing else of the family. */
export async function heardStory(code: string): Promise<Heard | null> {
  if (code.startsWith("demo-")) {
    const id = code.slice("demo-".length);
    const { tree, stories } = demoFamily();
    const story = stories.find((s) => s.id === id);
    if (!story) return null;
    const { moments, english, hasSound } = demoStories();
    const [person, moment] = [tree.people.find((p) => p.id === story.people[0])!, moments[story.people[0]!]!.find((m) => m.id === id)!];
    const teller = displayName(tree.people.find((p) => p.id === moment.teller)!);
    return { family: DEMO_FAMILY, person, teller, moment, texts: english[id] ? { "en-IN": english[id] } : {}, sound: hasSound ? `/demo/${id}.mp3` : "", isDemo: true };
  }
  const found = await storyClip(code);
  if (!found) return null;
  const { family_id, story, clip } = found;
  const db = store();
  const tree = await db.tree(family_id);
  const person = tree.people.find((p) => p.id === story.people[0]);
  const moment = person && momentsFor(person.id, tree, [story], [clip]).find((m) => m.id === story.id);
  if (!moment) return null;
  const teller = tree.people.find((p) => p.id === clip.teller_person);
  const to = otherLanguage(story.language);
  const other = await readStory(family_id, story.id, to).catch(() => null);
  const shift = moment.start === null ? 0 : Math.max(0, moment.start - EDGE);
  const earlier = (t: number | null) => (t === null ? null : t - shift);
  return {
    family: "",
    person,
    teller: teller ? displayName(teller) : "",
    moment: { ...moment, start: null, end: null, words: moment.words.map((w) => ({ ...w, start: earlier(w.start), end: earlier(w.end) })) },
    texts: other ? { [to]: other } : {},
    sound: moment.typed ? "" : `/listen/${code}/audio`,
    isDemo: false,
  };
}

async function storyClip(code: string) {
  if (!/^[0-9a-f]{32}$/.test(code)) return null;
  const db = store();
  const at = await db.storyByCode(code);
  const story = at && (await db.story(at.family_id, at.id));
  const [clip] = story ? await db.clipTexts(at.family_id, [story.clip_id]) : [];
  return at && story && clip ? { family_id: at.family_id, story, clip } : null;
}

/** Where the story is inside its recording, in seconds. Null means all of it. */
export async function storySound(code: string): Promise<{ path: string; range: [number, number] | null } | null> {
  const found = await storyClip(code);
  const clip = found && (await store().clip(found.family_id, found.story.clip_id));
  if (!found || !clip?.storage_path) return null;
  const tree = await store().tree(found.family_id);
  const moment = momentsFor(found.story.people[0] ?? "", tree, [found.story], [found.clip]).find((m) => m.id === found.story.id);
  return { path: clip.storage_path, range: moment?.start != null && moment.end != null ? [Math.max(0, moment.start - EDGE), moment.end + EDGE] : null };
}
