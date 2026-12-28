import { openFamily, spend } from "@/lib/access";
import { findGaps } from "@/lib/family/gaps";
import { nextQuestion } from "@/lib/family/interview";
import { fail, failFrom, isUuid } from "@/lib/http";
import { speak } from "@/lib/sarvam/text-to-speech";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** Step 5: choose the next question and say it aloud. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const { session: sessionId, silent } = ((await req.json().catch(() => null)) ?? {}) as { session?: unknown; silent?: unknown };
    const db = store();
    const session = isUuid(sessionId) ? await db.session(family.id, sessionId) : null;
    if (!session) return fail(404, "This conversation has ended. Please start again.");

    const [tree, stories, clips, questions] = await Promise.all([
      db.tree(family.id),
      db.stories(family.id),
      db.recentClips(session.id, 2),
      db.questions(session.id),
    ]);
    const unclear = questions.find((q) => !q.asked_at);
    // Before anything is said, the only question waiting is the one a relative was sent, asked word for word.
    const sent = clips.length === 0 && unclear ? { text: unclear.text, about: unclear.about } : null;
    const question = await spend(family.id, async () =>
      sent ?? nextQuestion({
        language: session.language,
        gaps: findGaps(tree, stories, session.teller_person),
        unclear: unclear?.text ?? null,
        asked: questions.filter((q) => q.asked_at).map((q) => q.text),
        opening: questions.length === 0 && clips.length === 0,
        recent: clips.map((c) => c.transcript),
      }),
    );
    if (!question) return Response.json({ text: null, audio: null });

    // Whoever is typing reads the question.
    // A question that cannot be spoken is still shown, so the conversation goes on.
    const audio = silent === true ? null : await speak(question.text, session.language).catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : "Speech failed");
      return null;
    });
    await db.markAsked(session, { id: unclear?.id ?? null, text: question.text, about: unclear?.about ?? question.about });
    return Response.json({ text: question.text, audio: audio?.toString("base64") ?? null });
  } catch (e) {
    return failFrom(e);
  }
}
