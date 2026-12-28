import { openFamily, spend } from "@/lib/access";
import { nextStep } from "@/lib/family/agenda";
import { forTranslation } from "@/lib/family/moments";
import { nextQuestion } from "@/lib/family/interview";
import { voiceOf } from "@/lib/family/voice";
import { fail, failFrom, isUuid } from "@/lib/http";
import { translateStory } from "@/lib/sarvam/translate";
import type { Language } from "@/lib/languages";
import { store } from "@/lib/store";
import type { Clip } from "@/lib/store/types";

export const maxDuration = 60;

/** A family that chose Hindi may answer in English. Whole sentences of it get English questions, a name alone does not. */
function languageOf(chosen: Language, last: Clip | undefined): Language {
  const isPair = chosen === "hi-IN" || chosen === "en-IN";
  const isSentence = !!last && last.transcript.split(/\s+/).length >= 4;
  return isPair && isSentence && (last.language === "hi-IN" || last.language === "en-IN") ? last.language : chosen;
}

/** Step 5: the next question, chosen by rule, and its sound. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const { session: sessionId, silent } = ((await req.json().catch(() => null)) ?? {}) as { session?: unknown; silent?: unknown };
    const db = store();
    const session = isUuid(sessionId) ? await db.session(family.id, sessionId) : null;
    if (!session) return fail(404, "This conversation has ended. Please start again.");

    const [tree, stories, clips, questions, askedKeys] = await Promise.all([
      db.tree(family.id),
      db.stories(family.id),
      db.recentClips(session.id, 2),
      db.questions(session.id),
      db.askedKeys(family.id, session.id),
    ]);
    const language = languageOf(session.language, clips.at(-1));
    // Whoever is typing reads the question.
    const sound = async (text: string, general: boolean) => (silent === true ? null : ((await voiceOf(text, language, family.id, general))?.toString("base64") ?? null));

    // One unclear thing about a person is asked once. After that the tree matters more.
    const wasAsked = new Set(questions.filter((q) => q.asked_at && !q.key && q.about).map((q) => q.about));
    const unclear = questions.find((q) => !q.asked_at && !wasAsked.has(q.about));
    if (unclear) {
      // Before anything is said, the only question waiting is the one a relative was sent, asked word for word.
      const text =
        clips.length === 0
          ? unclear.text
          : language === "hi-IN"
            ? unclear.text
            : // These are written in Hindi, and the names in them must not change on the way.
              await spend(family.id, () => translateStory(forTranslation(unclear.text, tree.people, language), "hi-IN", language));
      if (text) {
        const audio = await sound(text, false);
        await db.markAsked(session, { id: unclear.id, text, about: unclear.about, key: null, expects: null });
        return Response.json({ text, audio, story: false });
      }
    }

    const step = nextStep(tree, stories, session.teller_person, askedKeys, language === "en-IN" ? "en" : "hi");
    if (!step) return Response.json({ text: null, audio: null, story: true });
    const isWritten = language === "hi-IN" || language === "en-IN";
    const inWords = isWritten
      ? null
      : await spend(family.id, () => nextQuestion({ language, gaps: [], unclear: step.text, asked: [], opening: false, recent: [] }));
    const text = inWords?.text ?? step.text;
    const audio = await sound(text, step.general);
    await db.markAsked(session, { id: null, text, about: step.about, key: step.key, expects: step.expects });
    return Response.json({ text, audio, story: step.part === "details" });
  } catch (e) {
    return failFrom(e);
  }
}
