import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Poster } from "@/components/book/poster";
import { Toolbar } from "@/components/book/toolbar";
import { openFamily } from "@/lib/access";
import { POSTER_DOWNLOADS } from "@/lib/book/downloads";
import { wordsFor } from "@/lib/book/book";
import { readerOf } from "@/lib/book/family-book";
import { displayName } from "@/lib/family/types";
import { showTree } from "@/lib/show-tree";

export const metadata: Metadata = { title: "Family poster · Vansh", robots: { index: false, follow: false } };

interface Props {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ as?: string }>;
}

export default async function PosterPage({ params, searchParams }: Props) {
  const [{ token }, { as }] = await Promise.all([params, searchParams]);
  const family = await openFamily(token);
  if (!family) notFound();
  const tree = await showTree(family.id);
  const reader = readerOf(tree, as);
  if (!reader) notFound();
  const people = tree.people.filter((p) => !p.is_placeholder).map((p) => ({ id: p.id, name: displayName(p) }));
  return (
    <>
      <Toolbar base={`/f/${token}`} reader={reader} people={people} downloads={POSTER_DOWNLOADS} />
      <Poster family={family.name} tree={tree} reader={reader} language={wordsFor(family.languages[0])} />
    </>
  );
}
