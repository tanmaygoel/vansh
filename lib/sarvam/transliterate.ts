import "server-only";
import type { Language } from "@/lib/languages";
import { sarvam } from "./client";

/** Writes a name in the letters of another language. */
export async function transliterate(text: string, from: Language, to: Language): Promise<string> {
  const res = await sarvam<{ transliterated_text: string }>("/transliterate", { input: text, source_language_code: from, target_language_code: to }, 3_000);
  return res.transliterated_text.trim();
}
