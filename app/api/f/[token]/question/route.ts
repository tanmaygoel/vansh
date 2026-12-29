import { after } from "next/server";
import { openFamily, spend } from "@/lib/access";
import { askName, canWait, languageOf, lastAsked, LATER, nextStep } from "@/lib/family/agenda";
import { forTranslation } from "@/lib/family/moments";
import { nextQuestion } from "@/lib/family/interview";
import { voiceOf } from "@/lib/family/voice";
import { fail, failFrom, isUuid } from "@/lib/http";
import { translateStory } from "@/lib/sarvam/translate";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** Said when the room is too loud to go on listening all the time. */
const TAP: Partial<Record<string, string>> = {
  "hi-IN": "आवाज़ साफ़ नहीं आ रही। अब बटन दबाकर बोलिए।",
  "en-IN": "I cannot hear you clearly. Please press the button, then speak.",
};

/** Step 5: the next question, chosen by rule, and its sound. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    /** `unanswered`: the last question met silence. `rename`: somebody tapped to correct this person's name. `say`: a line that is not a question. `late`: the last question was never spoken, because the one before was still being answered. */
    const body = ((await req.json().catch(() => null)) ?? {}) as { session?: unknown; silent?: unknown; unanswered?: unknown; rename?: unknown; say?: unknown; late?: unknown };
    const { session: sessionId, silent } = body;
    const db = store();
    if (!isUuid(sessionId)) return fail(404, "This conversation has ended. Please start again.");
    const [session, tree, stories, clips, questions, askedKeys] = await Promise.all([
      db.session(family.id, sessionId),
      db.tree(family.id),
      db.stories(family.id),
      db.recentClips(sessionId, 8),
      db.questions(sessionId),
      db.askedKeys(family.id, sessionId),
    ]);
    if (!session) return fail(404, "This conversation has ended. Please start again.");
    const language = languageOf(session.language, clips);
    // Whoever is typing reads the question.
    const sound = async (text: string, general: boolean) => (silent === true ? null : ((await voiceOf(text, language, family.id, general))?.toString("base64") ?? null));

    if (body.say === "tap") {
      const text = TAP[language] ?? null;
      return Response.json({ text, audio: text && (await sound(text, true)) });
    }
    /** Hindi is written by rule. Every other language is made from it, and the names in it must not change on the way. */
    const inOwnWords = (text: string) => (language === "hi-IN" ? text : spend(family.id, () => translateStory(forTranslation(text, tree.people, language), "hi-IN", language)));

    const last = lastAsked(questions);
    const person = tree.people.find((p) => p.id === body.rename && !p.is_placeholder);
    if (person) {
      // The question that was open is asked again once the name is right.
      if (last && last.expects?.kind !== "rename") await db.reopen(session.id, last.id);
      const step = askName(person, language === "en-IN" ? "en" : "hi");
      const text = language === "en-IN" ? step.text : await inOwnWords(step.text);
      const audio = await sound(text, false);
      const id = await db.markAsked(session, { id: null, text, about: person.id, key: step.key, expects: step.expects });
      return Response.json({ id, text, audio, story: false, about: person.id, expects: step.expects });
    }
    if (body.late === true && last?.expects?.kind !== "rename" && last) {
      await db.reopen(session.id, last.id);
      if (last.key) {
        askedKeys.delete(last.key);
        questions.splice(questions.indexOf(last), 1);
      } else last.asked_at = null;
    }
    if (body.unanswered === true && last && canWait(last, askedKeys)) {
      await db.postpone(session.id, last.id);
      askedKeys.delete(last.key!);
      askedKeys.add(LATER + last.key);
    }

    // One unclear thing about a person is asked once. After that the tree matters more.
    const wasAsked = new Set(questions.filter((q) => q.asked_at && !q.key && q.about).map((q) => q.about));
    const unclear = questions.find((q) => !q.asked_at && !wasAsked.has(q.about));
    if (unclear) {
      // Before anything is said, the only question waiting is the one a relative was sent, asked word for word.
      const text =
        clips.length === 0
          ? unclear.text
          : await inOwnWords(unclear.text);
      if (text) {
        const audio = await sound(text, false);
        const id = await db.markAsked(session, { id: unclear.id, text, about: unclear.about, key: null, expects: null });
        return Response.json({ id, text, audio, story: false, about: unclear.about, expects: null });
      }
    }

    const inScript = language === "en-IN" ? "en" : "hi";
    const step = nextStep(tree, stories, session.teller_person, askedKeys, inScript);
    if (!step) return Response.json({ text: null, audio: null, story: true, expects: null });
    const isWritten = language === "hi-IN" || language === "en-IN";
    const inWords = isWritten
      ? null
      : await spend(family.id, () => nextQuestion({ language, gaps: [], unclear: step.text, asked: [], opening: false, recent: [] }));
    const text = inWords?.text ?? step.text;
    const [audio, id] = await Promise.all([
      sound(text, step.general),
      db.markAsked(session, { id: null, text, about: step.about, key: step.key, expects: step.expects }),
    ]);
    // The question after this one is nearly always known already. Its voice is made while this one is being answered.
    const following = isWritten && silent !== true ? nextStep(tree, stories, session.teller_person, new Set([...askedKeys, step.key]), inScript) : null;
    if (following) after(() => voiceOf(following.text, language, family.id, following.general).catch(() => null));
    return Response.json({ id, text, audio, story: step.part === "details", about: step.about, expects: step.expects });
  } catch (e) {
    return failFrom(e);
  }
}
