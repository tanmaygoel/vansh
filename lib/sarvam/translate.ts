import "server-only";
import { ENGLISH_NAMES, type Language } from "@/lib/languages";
import { chat } from "./chat";

const PROMPT = `You translate stories that Indian families tell about themselves. Reply with the translation only.
- Keep the speaker's voice: first person, plain spoken words, the same humour and warmth. Do not add, explain or leave out anything.
- Keep people's names, and kin words such as Dadaji, Tauji, Bua and Chacha, exactly as given.
- Translate pita as father, maa as mother, bhai as brother.
- Read the whole story first, so that who did what to whom is right.`;

/**
 * Sarvam 105B, because it reads the whole story. On the demo family, Mayura and Sarvam Translate
 * went sentence by sentence and changed who did what: "I met Sudha on a bus" became "a stranger at first sight".
 */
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
