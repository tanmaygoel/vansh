import { openFamily } from "@/lib/access";
import { readStory } from "@/lib/family/read-story";
import { fail, failFrom, isUuid } from "@/lib/http";
import { LANGUAGES, type Language } from "@/lib/languages";

export const maxDuration = 60;

export async function GET(_: Request, { params }: { params: Promise<{ token: string; story: string; language: string }> }) {
  try {
    const { token, story, language } = await params;
    const family = await openFamily(token);
    const text = family && isUuid(story) && language in LANGUAGES ? await readStory(family.id, story, language as Language) : null;
    if (text === null) return fail(404, "That story was not found.");
    return Response.json({ text });
  } catch (e) {
    return failFrom(e);
  }
}
