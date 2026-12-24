import "server-only";
import type { Language } from "@/lib/languages";
import { translate } from "@/lib/sarvam/translate";
import { store } from "@/lib/store";
import { withNamesIn } from "./moments";

/** A story in the reader's language. Translated once by Mayura, then kept. */
export async function readStory(familyId: string, storyId: string, language: Language): Promise<string | null> {
  const db = store();
  const story = await db.story(familyId, storyId);
  if (!story) return null;
  if (story.language === language) return story.text;
  const kept = story.translations[language];
  if (kept) return kept;
  const { people } = await db.tree(familyId);
  const text = await translate(withNamesIn(story.text, people, language === "hi-IN" ? "native" : "latin"), story.language as Language, language);
  await db.saveTranslation(familyId, storyId, language, text);
  return text;
}
