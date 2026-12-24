import { cutWav } from "@/lib/audio/cut";
import { storySound } from "@/lib/book/listen";
import { fail, failFrom } from "@/lib/http";
import { store } from "@/lib/store";

/** Only the story itself. What was said before and after it stays with the family. */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const found = await storySound((await params).code);
    const wav = found && (await store().audio(found.path));
    if (!wav) return fail(404, "That recording was not found.");
    return new Response(found.range ? cutWav(wav, ...found.range) : wav, { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" } });
  } catch (e) {
    return failFrom(e);
  }
}
