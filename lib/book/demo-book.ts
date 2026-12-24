import "server-only";
import { DEMO_FAMILY, DEMO_ROOT, demoFamily } from "@/lib/demo";
import { demoStories } from "@/lib/demo-voices";
import { siteUrl } from "@/lib/site";
import { makeBook } from "./book";

export function demoBook() {
  const { tree, stories, tellers } = demoFamily();
  const { english } = demoStories();
  const book = makeBook({
    family: DEMO_FAMILY,
    tree,
    reader: DEMO_ROOT,
    language: "hi-IN",
    stories,
    tellerOf: (s) => tellers.get(s.id) ?? "",
    otherText: (s) => (english[s.id] ? { language: "en-IN", text: english[s.id]! } : null),
    listen: (s) => `${siteUrl()}/listen/demo-${s.id}`,
  });
  return { book, tree, reader: DEMO_ROOT, language: "hi-IN" as const };
}
