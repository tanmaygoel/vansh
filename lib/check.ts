import "server-only";
import { randomUUID } from "node:crypto";
import { DEMO_CLIPS, DEMO_ROOT, demoTree } from "./demo";
import { applyChanges } from "./family/apply";
import type { Change } from "./family/changes";
import { findGaps } from "./family/gaps";
import { nextQuestion } from "./family/interview";
import { displayName, type Tree } from "./family/types";
import { matchPeople, type Same } from "./family/match";
import { saysYes } from "./family/yes";
import { forTranslation } from "./family/moments";
import { understand } from "./family/understand";
import { translateStory } from "./sarvam/translate";
import { probabilities } from "./sarvam/prism";
import { RELATION_STEPS, type RelationWord, type Step as RelationStep } from "./family/words";
import { transcribe } from "./sarvam/speech-to-text";
import { speak } from "./sarvam/text-to-speech";
import { store } from "./store";
import { blobFiles } from "./store/blob-files";

const SENTENCE = "मेरे पिताजी का नाम कैलाश था। उनके बड़े भाई रमेश जयपुर में कपड़े की दुकान चलाते थे, और उनकी पत्नी का नाम कमला था।";

/** Made-up sentences, the relations each one must give, and nothing else about the speaker's family. */
const EXPECTED: [said: string, relations: string[]][] = [
  ["मेरे पिताजी का नाम कैलाश था। उनके बड़े भाई रमेश जयपुर में रहते थे।", ["Mohan pita Kailash", "Mohan tau Ramesh"]],
  ["हम तीन भाई हैं। सबसे बड़े सुरेश, फिर मैं, और छोटा भाई दिनेश।", ["Mohan bada_bhai Suresh", "Mohan chhota_bhai Dinesh"]],
  ["मेरी माँ पुष्पा थीं और मामाजी का नाम विनोद है।", ["Mohan maa Pushpa", "Mohan mama Vinod"]],
  ["मेरी wife का नाम सुधा है, हमारी एक बेटी है तारा।", ["Mohan patni Sudha", "Mohan beti Tara"]],
  ["दादाजी हरिनारायण गाँव में वैद्य थे, दादी शांति बहुत अच्छा गाती थीं।", ["Mohan dada Harinarayan", "Mohan dadi Shanti"]],
  ["बुआ किरण की शादी आगरा में हुई, फूफाजी महेश रेलवे में थे।", ["Mohan bua Kiran", "Mohan phupha Mahesh"]],
  ["My younger sister Neela lives in Pune, her husband is Arjun.", ["Mohan chhoti_behen Neela", "Mohan behnoi Arjun"]],
  ["मेरे चचेरे भाई अनिल दिल्ली में वकील हैं।", ["Mohan chachera_bhai Anil"]],
  ["मेरे साले विवेक और साली रीना दोनों पुणे में रहते हैं।", ["Mohan saala Vivek", "Mohan saali Reena"]],
  ["उस ज़माने में बारिश बहुत होती थी, और सब लोग छत पर सोते थे।", []],
];

/** A tree with chacha Ramesh, bua Kiran and mama Vinod. Is this new person one of them? */
const SAME: [word: RelationWord, native: string, latin: string, onTree: string, answer: Same[]][] = [
  ["chacha", "रम्मू", "Rammu", "Ramesh", ["yes", "unsure"]],
  ["chacha", "रमेश कुमार", "Ramesh Kumar", "Ramesh", ["yes"]],
  ["bua", "किरन", "Kiran", "Kiran", ["yes"]],
  ["chacha", "विजय", "Vijay", "Ramesh", ["no"]],
  ["mama", "रमेश", "Ramesh", "Ramesh", ["no", "unsure"]],
  ["mama", "अशोक", "Ashok", "Vinod", ["no"]],
];

const person = (temp_id: string, native: string, latin: string, word: RelationWord): Change[] => [
  { op: "add_person", temp_id, name: native, name_latin: latin, evidence: native },
  { op: "add_relation", person: temp_id, word, of: DEMO_ROOT, evidence: native },
];

export interface Step {
  step: string;
  ok: boolean;
  seconds: number;
  result: string;
}

/** True when walking the relation's steps from the first person reaches the last. */
function holds(tree: Tree, relation: string): boolean {
  const [from, word, to] = relation.split(" ") as [string, RelationWord, string];
  const called = (name: string) => tree.people.filter((p) => displayName(p) === name).map((p) => p.id);
  const parents = (id: string) => tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => l.from_person);
  const gender = (id: string) => tree.people.find((p) => p.id === id)?.gender;
  let at = called(from);
  for (const step of RELATION_STEPS[word] as RelationStep[]) {
    at = at.flatMap((id) => {
      const near = tree.people.map((p) => p.id).filter((other) => {
        if (other === id) return false;
        if (step.to === "father" || step.to === "mother") return parents(id).includes(other);
        if (step.to === "child") return parents(other).includes(id);
        if (step.to === "sibling") return parents(other).some((p) => parents(id).includes(p));
        return tree.links.some((l) => l.type === "spouse_of" && [l.from_person, l.to_person].includes(id) && [l.from_person, l.to_person].includes(other));
      });
      const wanted = step.to === "father" ? "m" : step.to === "mother" ? "f" : "gender" in step ? step.gender : undefined;
      const order = step.to === "sibling" ? step.order : undefined;
      return near.filter(
        (other) =>
          (!wanted || gender(other) === wanted) &&
          (!order || tree.orders.some((o) => (order === "older" ? o.older === other && o.younger === id : o.older === id && o.younger === other))),
      );
    });
  }
  return called(to).some((id) => at.includes(id));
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

  const me = demoTree().people.find((p) => p.id === DEMO_ROOT)!;
  const tree = { people: [me], links: [], orders: [] };

  if (process.env.DATABASE_URL) {
    await run("Database", async () => [await store().familyByToken("check"), "Answered"]);
    await run("Recording storage", async () => {
      await blobFiles.put("check.wav", new ArrayBuffer(8));
      const back = await blobFiles.get("check.wav");
      if (back?.byteLength !== 8) throw new Error("The file did not come back whole.");
      return [null, "Saved a file and read it back"];
    });
  }

  await run("Sarvam 105B places people correctly", async () => {
    const results = await Promise.all(
      EXPECTED.map(async ([said, relations]) => {
        const words = said.split(" ").map((w) => ({ w, start: null, end: null }));
        const checked = await understand({ tree, tellerId: me.id, transcript: said, words, recent: [], lastQuestion: null });
        const made = applyChanges(tree, checked.changes, checked.unsure, { clipId: "check", language: "hi-IN", words, newId: randomUUID });
        const wrong = relations.filter((r) => !holds(made.tree, r));
        const named = made.tree.people.filter((p) => !p.is_placeholder).length - 1;
        if (named !== relations.length) wrong.push(`${named} people named`);
        return wrong.length ? `${said} → ${wrong.join(", ")} [${[...checked.problems, ...made.problems, ...made.questions.map((q) => q.text), JSON.stringify(checked.changes)].join(" ")}]` : null;
      }),
    );
    const failed = results.filter((r) => r !== null);
    // One that the model gets wrong is asked back to the speaker, so a single miss is not a fault of the site.
    if (failed.length > 1) throw new Error(`${EXPECTED.length - failed.length} of ${EXPECTED.length} right. ${failed.join(" || ")}`);
    return [null, `${EXPECTED.length - failed.length} of ${EXPECTED.length} sentences right. ${failed.join("")}`.trim()];
  });

  const build = (before: Tree, changes: Change[]) =>
    applyChanges(before, changes, [], { clipId: "check", language: "hi-IN", words: [], newId: randomUUID }).tree;
  const known = build(tree, [
    ...person("p1", "रमेश", "Ramesh", "chacha"),
    ...person("p2", "किरण", "Kiran", "bua"),
    ...person("p3", "विनोद", "Vinod", "mama"),
  ]);

  await run("Sarvam Prism knows who is who", async () => {
    const results = await Promise.all(
      SAME.map(async ([word, native, latin, onTree, right]) => {
        let odds = "";
        const matches = await matchPeople(known, person("n1", native, latin, word), me.id, `${word} ${native}`, async (state, questions) => {
          const scores = await probabilities(state, questions);
          odds = scores.map((s) => s.toFixed(2)).join("/");
          return scores;
        });
        const who = known.people.find((p) => displayName(p) === onTree)!.id;
        const same = matches.get("n1")?.find((m) => m.person === who)?.same ?? "no";
        return { ok: right.includes(same), text: `${word} ${latin} is ${onTree}: ${same} ${odds}` };
      }),
    );
    const text = results.map((r) => `${r.ok ? "" : "WRONG "}${r.text}`).join("; ");
    if (results.some((r) => !r.ok)) throw new Error(text);
    return [null, text];
  });

  await run("Sarvam 105B understands a yes and a no", async () => {
    const two = build(known, person("p4", "रम्मू", "Rammu", "chacha"));
    const cousin = build(build(tree, person("p5", "अनिल", "Anil", "chachera_bhai")), person("p6", "विजय", "Vijay", "chacha"));
    const same = "रमेश और रम्मू, क्या ये एक ही व्यक्ति हैं?";
    const id = (t: Tree, name: string) => t.people.find((p) => displayName(p) === name)!.id;
    const merge: Change = { op: "same_person", a: id(two, "Ramesh"), b: id(two, "Rammu"), evidence: "हाँ" };
    const father: Change = { op: "add_relation", person: id(cousin, "Vijay"), word: "pita", of: id(cousin, "Anil"), evidence: "हाँ" };
    const answers: [before: Tree, asked: string, yes: Change, said: string, people: number][] = [
      [two, same, merge, "हाँ, एक ही हैं, घर में सब रम्मू कहते थे।", -1],
      [two, same, merge, "नहीं नहीं, दोनों अलग हैं।", 0],
      [cousin, "क्या अनिल के पिता विजय हैं?", father, "हाँ जी, बिल्कुल।", -1],
    ];
    const wrong = await Promise.all(
      answers.map(async ([before, asked, yes, said, people]) => {
        const words = said.split(" ").map((w) => ({ w, start: null, end: null }));
        const checked = await understand({ tree: before, tellerId: me.id, transcript: said, words, recent: [], lastQuestion: asked });
        const after = applyChanges(before, [...(saysYes(said) ? [yes] : []), ...checked.changes], [], { clipId: "check", language: "hi-IN", words, newId: randomUUID });
        const ok = after.tree.people.length - before.people.length === people;
        return ok ? null : `${asked} ${said} [${[...checked.problems, ...after.problems, JSON.stringify(checked.changes)].join(" ")}]`;
      }),
    );
    const failed = wrong.filter((w) => w !== null);
    if (failed.length) throw new Error(failed.join(" || "));
    return [null, `${answers.length} of ${answers.length} answers right`];
  });

  await run("Sarvam 105B translates a story and keeps the names", async () => {
    const said = "बुआ किरण की शादी में चाचा रमेश ने पूरे गाँव को लड्डू खिलाए। उस दिन पिताजी दादाजी की पुरानी लालटेन लेकर आए।";
    const english = await translateStory(forTranslation(said, known.people, "en-IN"), "hi-IN", "en-IN");
    if (!/Kiran/.test(english) || !/Chacha Ramesh/i.test(english) || !/(father|pitaji|papa).*Dada/i.test(english)) throw new Error(english);
    return [null, english];
  });

  await run("Translation compare", async () => {
    const demo = demoTree().people;
    const said = DEMO_CLIPS.find((c) => c.id === "pickle")!.text;
    const older = said.replace("पकड़ा हर बार अनिल ही जाता था, मैं कभी नहीं।", "लेकिन पकड़ा हमेशा अनिल जाता था।");
    const out = await Promise.all([translateStory(forTranslation(said, demo, "en-IN"), "hi-IN", "en-IN", true), translateStory(said, "hi-IN", "en-IN", true), translateStory(forTranslation(older, demo, "en-IN"), "hi-IN", "en-IN", true)]);
    return [null, out.map((t, i) => `[${i}] ${t}`).join(" ### ")];
  });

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
      opening: false,
      recent: [heard.text],
    });
    if (!question) throw new Error("No usable question.");
    return [question, question.text];
  });
  return steps;
}
