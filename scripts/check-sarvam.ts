/**
 * Proves that each Sarvam call works, with one made-up sentence and no microphone:
 * Bulbul says it, Saaras writes it down, 105B finds the people, and Bulbul's next question comes back.
 *
 *   npm run check:sarvam
 */
import { randomUUID } from "node:crypto";
import { DEMO_ROOT, demoTree } from "@/lib/demo";
import { applyChanges } from "@/lib/family/apply";
import { findGaps } from "@/lib/family/gaps";
import { nextQuestion } from "@/lib/family/interview";
import { displayName } from "@/lib/family/types";
import { understand } from "@/lib/family/understand";
import { speak } from "@/lib/sarvam/text-to-speech";
import { transcribe } from "@/lib/sarvam/speech-to-text";

const SENTENCE = "मेरे पिताजी का नाम कैलाश था। उनके बड़े भाई रमेश जयपुर में कपड़े की दुकान चलाते थे, और उनकी पत्नी का नाम कमला था।";

async function timed<T>(label: string, run: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await run();
  console.log(`\n${label}: ${((performance.now() - start) / 1000).toFixed(1)} s`);
  return result;
}

const me = demoTree().people.find((p) => p.id === DEMO_ROOT)!;
const tree = { people: [me], links: [], orders: [] };

const audio = await timed("Bulbul v4 Flash, speaking", () => speak(SENTENCE, "hi-IN"));
const heard = await timed("Saaras v4, listening", () =>
  transcribe(new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "hi-IN", ["रमेश"]),
);
console.log(heard.text, `(${heard.words.filter((w) => w.start !== null).length} of ${heard.words.length} words timed)`);

const checked = await timed("Sarvam 105B, understanding", () =>
  understand({ tree, tellerId: me.id, transcript: heard.text, words: heard.words, recent: [], lastQuestion: null }),
);
for (const c of checked.changes) console.log(JSON.stringify(c));
if (checked.problems.length) console.log("Problems:", checked.problems);

const plan = applyChanges(tree, checked.changes, checked.unsure, {
  clipId: randomUUID(),
  language: "hi-IN",
  words: heard.words,
  newId: randomUUID,
});
const names = plan.tree.people.filter((p) => !p.is_placeholder).map(displayName);
console.log(`Tree: ${names.join(", ")} (${plan.tree.links.length} links)`);

const question = await timed("Sarvam 105B, next question", () =>
  nextQuestion({
    language: "hi-IN",
    gaps: findGaps(plan.tree, plan.save.stories, me.id),
    unclear: null,
    asked: [],
    recent: [heard.text],
  }),
);
console.log(question?.text ?? "No usable question");
