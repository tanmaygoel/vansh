import "server-only";
import type { Family } from "@/lib/store/types";
import { emblemsFor } from "@/lib/family/emblems";
import { readStory } from "@/lib/family/read-story";
import type { RelationLanguage } from "@/lib/family/relations";
import type { Tree } from "@/lib/family/types";
import { siteUrl } from "@/lib/site";
import { store } from "@/lib/store";
import { makeBook, otherLanguage, wordsFor, type Book } from "./book";

/** Whose side the book is written from: the person asked for, or whoever talked first. */
export function readerOf(tree: Tree, asked: string | undefined): string | undefined {
  const named = tree.people.filter((p) => !p.is_placeholder);
  return named.find((p) => p.id === asked)?.id ?? named[0]?.id;
}

export async function familyBook(family: Family, asked: string | undefined): Promise<{ book: Book; tree: Tree; reader: string; language: RelationLanguage } | null> {
  const db = store();
  const [tree, stories, codes] = await Promise.all([db.tree(family.id), db.stories(family.id), db.listenCodes(family.id)]);
  const reader = readerOf(tree, asked);
  if (!reader) return null;
  tree.emblems = emblemsFor(tree, stories);
  const language = wordsFor(family.languages[0]);
  const [clips, others] = await Promise.all([
    db.clipTexts(family.id, [...new Set(stories.map((s) => s.clip_id))]),
    // A story that cannot be translated now is still printed as it was told.
    Promise.all(stories.map((s) => readStory(family.id, s.id, otherLanguage(s.language)).catch(() => null))),
  ]);
  const typed = new Set(clips.filter((c) => c.typed).map((c) => c.id));
  const teller = new Map(clips.map((c) => [c.id, c.teller_person]));
  const other = new Map(stories.map((s, i) => [s.id, others[i]]));
  const book = makeBook({
    family: family.name,
    tree,
    reader,
    language,
    stories,
    tellerOf: (s) => teller.get(s.clip_id) ?? "",
    otherText: (s) => {
      const text = other.get(s.id);
      return text ? { language: otherLanguage(s.language), text } : null;
    },
    listen: (s) => (typed.has(s.clip_id) ? null : `${siteUrl()}/listen/${codes.get(s.id)}`),
  });
  return { book, tree, reader, language };
}
