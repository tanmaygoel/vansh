import { after } from "next/server";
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
    // Read together, because every trip to the database is a wait for the speaker.
    const [session, already, { people }, questions] = await Promise.all([db.session(family.id, sessionId), db.clip(family.id, id), db.tree(family.id), db.questions(sessionId)]);
    if (!session) return fail(404, "This conversation has ended. Please start again.");
    // The longer recording is kept first, so the words are never without the voice.
    const parts = form!.getAll("replaces").filter(isUuid).filter((part) => part !== id);
    const dropParts = async () => {
      if (parts.length) await db.dropParts(session.id, parts).catch((e: unknown) => console.error(e instanceof Error ? e.message : "Parts were not deleted"));
    };
    if (already) {
      await dropParts();
      return Response.json({ transcript: already.transcript });
    }

    const names = listenFor(people, questionFor(questions, form!.get("question") ?? undefined));
    const path = `${family.id}/${session.id}/${id}.wav`;
    const start = performance.now();
    // The recording is put away while it is being read. Its words are written down only once it is safe.
    const kept = audio.arrayBuffer().then((sound) => db.saveAudio(path, sound));
    kept.catch(() => {});
    const heard = await spend(family.id, () => transcribe(audio, session.language, names));
    // How long it took, for finding what makes a speaker wait. Never what was said.
    console.log(`Heard ${Math.round(audio.size / 3200) / 10} s of sound in ${Math.round(performance.now() - start)} ms`);
    // Background noise with no words is not worth keeping.
    if (!heard.text) {
      after(() => kept.then(() => db.dropAudio(path)).catch((e: unknown) => console.error(e instanceof Error ? e.message : "Noise was not deleted")));
      return Response.json({ transcript: "" });
    }
    await kept;

    await db.saveClip(
      {
        id,
        family_id: family.id,
        session_id: session.id,
        storage_path: path,
        transcript: heard.text,
        words: heard.words,
        language: typedIn(heard.text, session.language),
        understood: false,
      },
      null,
    );
    await dropParts();
    return Response.json({ transcript: heard.text });
  } catch (e) {
    return failFrom(e);
  }
}
