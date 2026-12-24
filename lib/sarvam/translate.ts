import "server-only";
import { ENGLISH_NAMES, type Language } from "@/lib/languages";
import { chat } from "./chat";

const PROMPT = `You translate stories that Indian families tell about themselves. Reply with the translation only.
- Keep the speaker's voice: first person, plain spoken words, the same humour and warmth. Do not add, explain or leave out anything.
- Keep people's names, and kin words such as Dadaji, Tauji, Bua and Chacha, exactly as given.
- Translate pita as father, maa as mother, bhai as brother.
- Read the whole story first, so that who did what to whom is right. Two kin words side by side are two people: "pitaji Dadaji ki laalten laaye" means the father brought Dadaji's lantern.`;

const CHECK = `You check a translation of a family story against the original. Look at each sentence for three mistakes: a person left out, a person doing what someone else did, and a detail that the original does not have, such as a colour.
Reply with the corrected translation only, the whole of it. If nothing is wrong, reply with the translation unchanged.`;

/**
 * Sarvam 105B, because it reads the whole story. On the demo family, Mayura and Sarvam Translate
 * went sentence by sentence and changed who did what: "I met Sudha on a bus" became "a stranger at first sight".
 */
export async function translateStory(text: string, from: Language, to: Language, steps = false): Promise<string> {
  const ask = async (system: string, content: string) =>
    (await chat([{ role: "system", content: system }, { role: "user", content }], { maxTokens: 2000, temperature: 0 })).trim();
  const draft = await ask(PROMPT, `From ${ENGLISH_NAMES[from]} to ${ENGLISH_NAMES[to]}:\n\n${text}`);
  if (steps) return `${draft} ||| ${await ask(CHECK, `Original in ${ENGLISH_NAMES[from]}:\n${text}\n\nTranslation in ${ENGLISH_NAMES[to]}:\n${draft}`)}`;
  // It once gave a father's part to the grandfather. Asked to compare, it finds such mistakes itself.
  return ask(CHECK, `Original in ${ENGLISH_NAMES[from]}:\n${text}\n\nTranslation in ${ENGLISH_NAMES[to]}:\n${draft}`);
}
