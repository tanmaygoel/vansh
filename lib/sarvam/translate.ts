import "server-only";
import type { Language } from "@/lib/languages";
import { sarvam } from "./client";

const LONGEST = 1000;

/** Splits at the ends of sentences, because Mayura takes 1,000 characters at a time. */
export function pieces(text: string, longest = LONGEST): string[] {
  const out: string[] = [];
  for (const sentence of text.match(/[^।.?!]+[।.?!]*\s*/g) ?? [text]) {
    for (let rest = sentence; rest; rest = rest.slice(longest)) {
      const part = rest.slice(0, longest);
      if (out.length && out.at(-1)!.length + part.length <= longest) out[out.length - 1] += part;
      else out.push(part);
    }
  }
  return out.map((p) => p.trim()).filter(Boolean);
}

/** Mayura, in the everyday way people speak. */
export async function translate(text: string, from: Language, to: Language): Promise<string> {
  const parts = await Promise.all(
    pieces(text).map((input) =>
      sarvam<{ translated_text: string }>("/translate", {
        input,
        source_language_code: from,
        target_language_code: to,
        model: "mayura:v1",
        mode: "modern-colloquial",
      }),
    ),
  );
  return parts.map((p) => p.translated_text.trim()).join(" ");
}
