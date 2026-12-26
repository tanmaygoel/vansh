import "server-only";
import { spend } from "@/lib/access";
import type { Language } from "@/lib/languages";
import { translateStory } from "@/lib/sarvam/translate";
import { store } from "@/lib/store";
import { forTranslation } from "./moments";

/** A story in the reader's language. Translated once, then kept. */
export async function readStory(familyId: string, storyId: string, language: Language): Promise<string | null> {
  const db = store();
  const story = await db.story(familyId, storyId);
  if (!story) return null;
  if (story.language === language) return story.text;
  const kept = story.translations[language];
  if (kept) return kept;
  await spend(familyId);
  const { people } = await db.tree(familyId);
  const text = await translateStory(forTranslation(story.text, people, language), story.language as Language, language);
  await db.saveTranslation(familyId, storyId, language, text);
  return text;
}
