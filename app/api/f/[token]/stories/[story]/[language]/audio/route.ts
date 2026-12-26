import { openFamily, spend } from "@/lib/access";
import { readStory } from "@/lib/family/read-story";
import { fail, failFrom, isUuid } from "@/lib/http";
import { LANGUAGES, type Language } from "@/lib/languages";
import { speak } from "@/lib/sarvam/text-to-speech";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** The story read aloud by Bulbul. Made on the first listen, then kept. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; story: string; language: string }> }) {
  try {
    const { token, story, language } = await params;
    const family = await openFamily(token);
    if (!family || !isUuid(story) || !(language in LANGUAGES)) return fail(404, "That story was not found.");
    const path = `${family.id}/read/${story}-${language}.mp3`;
    let sound = await store().audio(path);
    if (!sound) {
      const text = await readStory(family.id, story, language as Language);
      if (text === null) return fail(404, "That story was not found.");
      await spend(family.id);
      sound = new Uint8Array(await speak(text.slice(0, 2_500), language)).buffer;
      await store().saveAudio(path, sound);
    }
    return new Response(sound, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600" } });
  } catch (e) {
    return failFrom(e);
  }
}
