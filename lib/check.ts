import "server-only";
import { randomUUID } from "node:crypto";
import { DEMO_ROOT, demoTree } from "./demo";
import { applyChanges } from "./family/apply";
import { findGaps } from "./family/gaps";
import { nextQuestion } from "./family/interview";
import { displayName } from "./family/types";
import { understand } from "./family/understand";
import { transcribe } from "./sarvam/speech-to-text";
import { speak } from "./sarvam/text-to-speech";
import { store } from "./store";
import { blobFiles } from "./store/blob-files";

const SENTENCE = "मेरे पिताजी का नाम कैलाश था। उनके बड़े भाई रमेश जयपुर में कपड़े की दुकान चलाते थे, और उनकी पत्नी का नाम कमला था।";

export interface Step {
  step: string;
  ok: boolean;
  seconds: number;
  result: string;
}

/**
 * One real round trip through storage and every Sarvam model, with a made-up sentence and no microphone:
 * Bulbul says it, Saaras writes it down, 105B finds the people, and the next question is written.
 */
export async function checkEverything(): Promise<Step[]> {
  const steps: Step[] = [];
  async function run<T>(step: string, work: () => Promise<[T, string]>): Promise<T | null> {
    const start = performance.now();
    const seconds = () => Math.round((performance.now() - start) / 100) / 10;
    try {
      const [value, result] = await work();
      steps.push({ step, ok: true, seconds: seconds(), result });
      return value;
    } catch (e) {
      steps.push({ step, ok: false, seconds: seconds(), result: e instanceof Error ? e.message : "Unknown error" });
      return null;
    }
  }

  if (process.env.DATABASE_URL) {
    await run("Database", async () => [await store().familyByToken("check"), "Answered"]);
    await run("Recording storage", async () => {
      await blobFiles.put("check.wav", new ArrayBuffer(8));
      const back = await blobFiles.get("check.wav");
      if (back?.byteLength !== 8) throw new Error("The file did not come back whole.");
      return [null, "Saved a file and read it back"];
    });
  }

  const me = demoTree().people.find((p) => p.id === DEMO_ROOT)!;
  const tree = { people: [me], links: [], orders: [] };

  const audio = await run("Bulbul v4 Flash speaks", async () => {
    const mp3 = await speak(SENTENCE, "hi-IN");
    return [mp3, `${mp3.length} bytes of sound`];
  });
  if (!audio) return steps;

  const heard = await run("Saaras v4 listens", async () => {
    const t = await transcribe(new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "hi-IN", ["रमेश"]);
    return [t, `${t.text} (${t.words.filter((w) => w.start !== null).length} of ${t.words.length} words timed)`];
  });
  if (!heard) return steps;

  const plan = await run("Sarvam 105B finds the family", async () => {
    const checked = await understand({ tree, tellerId: me.id, transcript: heard.text, words: heard.words, recent: [], lastQuestion: null });
    const made = applyChanges(tree, checked.changes, checked.unsure, {
      clipId: randomUUID(),
      language: "hi-IN",
      words: heard.words,
      newId: randomUUID,
    });
    const names = made.tree.people.filter((p) => !p.is_placeholder).map(displayName);
    const asked = made.questions.map((q) => q.text);
    const problems = [...checked.problems, ...made.problems];
    return [
      made,
      [
        `${names.join(", ")}; ${made.tree.links.length} links; ${made.save.stories.length} stories`,
        `heard: ${checked.changes.map((c) => (c.op === "add_relation" ? c.word : c.op)).join(", ")}`,
        asked.length ? `to ask: ${asked.join(" ")}` : "",
        problems.length ? `not used: ${problems.join(" ")}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    ];
  });
  if (!plan) return steps;

  await run("Sarvam 105B asks the next question", async () => {
    const question = await nextQuestion({
      language: "hi-IN",
      gaps: findGaps(plan.tree, plan.save.stories, me.id),
      unclear: null,
      asked: [],
      recent: [heard.text],
    });
    if (!question) throw new Error("No usable question.");
    return [question, question.text];
  });
  return steps;
}
