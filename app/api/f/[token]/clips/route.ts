import { openFamily, spend } from "@/lib/access";
import { questionFor } from "@/lib/family/agenda";
import { listenFor } from "@/lib/family/names";
import { typedIn } from "@/lib/family/pick";
import { fail, failFrom, isUuid } from "@/lib/http";
import { transcribe } from "@/lib/sarvam/speech-to-text";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** 30 seconds of 16 kHz 16-bit mono sound, plus the WAV header. */
const MAX_BYTES = 30 * 16_000 * 2 + 44;

/** Step 1: keep the recording and write down what was said. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");

    const form = await req.formData().catch(() => null);
    const [id, sessionId, audio] = [form?.get("id"), form?.get("session"), form?.get("audio")];
    if (!isUuid(id) || !isUuid(sessionId) || !(audio instanceof Blob)) return fail(400, "The recording did not arrive whole.");
    if (audio.size > MAX_BYTES) return fail(413, "That piece of speech is longer than 30 seconds.");

    const db = store();
    const session = await db.session(family.id, sessionId);
    if (!session) return fail(404, "This conversation has ended. Please start again.");
    // The longer recording is kept first, so the words are never without the voice.
    const parts = form!.getAll("replaces").filter(isUuid).filter((part) => part !== id);
    const dropParts = async () => {
      if (parts.length) await db.dropParts(session.id, parts).catch((e: unknown) => console.error(e instanceof Error ? e.message : "Parts were not deleted"));
    };
    const already = await db.clip(family.id, id);
    if (already) {
      await dropParts();
      return Response.json({ transcript: already.transcript });
    }

    const [{ people }, questions] = await Promise.all([db.tree(family.id), db.questions(session.id)]);
    const names = listenFor(people, questionFor(questions, form!.get("question") ?? undefined));
    const heard = await spend(family.id, () => transcribe(audio, session.language, names));
    // Background noise with no words is not worth keeping.
    if (!heard.text) return Response.json({ transcript: "" });

    await db.saveClip(
      {
        id,
        family_id: family.id,
        session_id: session.id,
        storage_path: `${family.id}/${session.id}/${id}.wav`,
        transcript: heard.text,
        words: heard.words,
        language: typedIn(heard.text, session.language),
        understood: false,
      },
      await audio.arrayBuffer(),
    );
    await dropParts();
    return Response.json({ transcript: heard.text });
  } catch (e) {
    return failFrom(e);
  }
}
