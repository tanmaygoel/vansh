/**
 * Makes the voices of the invented demo family while the site is built, so that a visit costs nothing.
 * Bulbul speaks each story, Saaras times its words and 105B writes it in English.
 * What was made is kept in Blob storage and used again until its text or voice changes.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { align } from "@/lib/audio/align";
import { DEMO_CLIPS, demoFamily } from "@/lib/demo";
import { forTranslation } from "@/lib/family/moments";
import type { DemoVoices } from "@/lib/demo-voices";
import { intro, type IntroVoices } from "@/lib/intro";
import type { Word } from "@/lib/family/types";
import { speak } from "@/lib/sarvam/text-to-speech";
import { transcribe } from "@/lib/sarvam/speech-to-text";
import { translateStory } from "@/lib/sarvam/translate";
import { blobFiles } from "@/lib/store/blob-files";

const VOICES: Record<string, string> = { Mohan: "ratan_hi_documentary", Pushpa: "roopa_hi_narration" };
const READER = "simran_en_narration";

if (!process.env.SARVAM_API_KEY) {
  console.log("No SARVAM_API_KEY, so the demo family stays silent.");
  process.exit(0);
}

const buffer = (b: Buffer) => new Uint8Array(b).buffer;
const canKeep = !!process.env.DATABASE_URL;
async function once(name: string, recipe: unknown[], make: () => Promise<ArrayBuffer>): Promise<ArrayBuffer> {
  const path = `demo/${createHash("sha256").update(JSON.stringify(recipe)).digest("hex").slice(0, 24)}-${name}`;
  const kept = canKeep ? await blobFiles.get(path).catch(() => null) : null;
  if (kept) return kept;
  const made = await make();
  if (canKeep) await blobFiles.put(path, made);
  console.log(`Made ${name}`);
  return made;
}
const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).buffer as ArrayBuffer;
const parse = <T>(bytes: ArrayBuffer) => JSON.parse(new TextDecoder().decode(bytes)) as T;

const { people } = demoFamily().tree;
const names = people.flatMap((p) => (p.names.native ? [p.names.native] : []));
mkdirSync("public/demo", { recursive: true });

/** Speaks one text, and gives the times of its words. */
async function say(id: string, text: string, voice: string | undefined) {
  const recipe = [text, voice ?? "default"];
  const sound = await once(`${id}.mp3`, recipe, async () => buffer(await speak(text, "hi-IN", voice)));
  const words = parse<Word[]>(
    await once(`${id}-words.json`, [...recipe, "words"], async () =>
      json(align(text, (await transcribe(new Blob([sound], { type: "audio/mpeg" }), "hi-IN", names)).words)),
    ),
  );
  writeFileSync(`public/demo/${id}.mp3`, new Uint8Array(sound));
  return words;
}

const voices: DemoVoices = {};
// Three at a time, to stay well inside Sarvam's rate limit.
const waiting = [...DEMO_CLIPS];
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let clip = waiting.shift(); clip; clip = waiting.shift()) {
      const { id, text, teller } = clip;
      const words = await say(id, text, VOICES[teller]!);
      const source = forTranslation(text, people, "en-IN");
      const english = parse<string>(await once(`${id}-en.json`, [source, "en-IN", "105b draft"], async () => json(await translateStory(source, "hi-IN", "en-IN"))));
      const read = await once(`${id}-en.mp3`, [english, READER], async () => buffer(await speak(english, "en-IN", READER)));
      writeFileSync(`public/demo/${id}-en.mp3`, new Uint8Array(read));
      voices[id] = { words, english };
    }
  }),
);
writeFileSync("public/demo/voices.json", JSON.stringify(voices));
console.log(`The demo family has ${Object.keys(voices).length} recordings.`);

// The opening of the home page: Vansh asks in the voice it always has, and Mohan answers in his.
const opening: IntroVoices = {};
for (const { id, who, text } of intro().lines) opening[id] = await say(id, text, who === "mohan" ? VOICES.Mohan : undefined);
writeFileSync("public/demo/intro.json", JSON.stringify(opening));
console.log(`The opening has ${Object.keys(opening).length} lines.`);
