import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { spend } from "@/lib/access";
import type { Language } from "@/lib/languages";
import { LimitReached } from "@/lib/limits";
import { speak } from "@/lib/sarvam/text-to-speech";
import { store } from "@/lib/store";

/**
 * A question in Vansh's voice, made once and kept. One that names nobody is shared by every family;
 * the others are kept with the family's own recordings and deleted with them.
 * Null when it cannot be spoken: it is still shown, so the conversation goes on.
 */
export async function voiceOf(text: string, language: Language, familyId: string, general: boolean): Promise<Buffer | null> {
  const path = `${general ? "shared" : familyId}/voice/${language}/${createHash("sha256").update(text).digest("hex").slice(0, 32)}.mp3`;
  const db = store();
  const kept = await db.audio(path).catch(() => null);
  if (kept) return Buffer.from(kept);
  try {
    const sound = await spend(familyId, () => speak(text, language));
    after(() => db.saveAudio(path, new Uint8Array(sound).buffer).catch(() => {}));
    return sound;
  } catch (e) {
    if (e instanceof LimitReached) throw e;
    console.error(e instanceof Error ? e.message : "Speech failed");
    return null;
  }
}
