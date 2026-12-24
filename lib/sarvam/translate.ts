import "server-only";
import { ENGLISH_NAMES, type Language } from "@/lib/languages";
import { chat } from "./chat";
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

type Model = "mayura:v1" | "sarvam-translate:v1";

export async function translate(text: string, from: Language, to: Language, model: Model = "mayura:v1", mode = "formal"): Promise<string> {
  const parts = await Promise.all(
    pieces(text).map((input) =>
      sarvam<{ translated_text: string }>("/translate", {
        input,
        source_language_code: from,
        target_language_code: to,
        model,
        mode,
      }),
    ),
  );
  return parts.map((p) => p.translated_text.trim()).join(" ");
}

const PROMPT = `You translate stories that Indian families tell about themselves. Reply with the translation only.
- Keep the speaker's voice: first person, plain spoken words, the same humour and warmth. Do not add, explain or leave out anything.
- Keep people's names, and kin words such as Dadaji, Tauji, Bua and Chacha, exactly as given.
- Translate pita as father, maa as mother, bhai as brother.
- Read the whole story first, so that who did what to whom is right.`;

/** Sarvam 105B sees the whole story, so it keeps who did what. */
export async function translateStory(text: string, from: Language, to: Language): Promise<string> {
  const reply = await chat(
    [
      { role: "system", content: PROMPT },
      { role: "user", content: `From ${ENGLISH_NAMES[from]} to ${ENGLISH_NAMES[to]}:\n\n${text}` },
    ],
    { maxTokens: 2000 },
  );
  return reply.trim();
}
