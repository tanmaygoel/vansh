import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookPages } from "@/components/book/book-pages";
import { Toolbar } from "@/components/book/toolbar";
import { openFamily } from "@/lib/access";
import { BOOK_DOWNLOADS, isBook } from "@/lib/book/downloads";
import { familyBook } from "@/lib/book/family-book";
import { displayName } from "@/lib/family/types";

export const metadata: Metadata = { title: "Family book · Vansh", robots: { index: false, follow: false } };
/** The first time, every story is translated. */
export const maxDuration = 60;

interface Props {
  params: Promise<{ token: string; print: string }>;
  searchParams: Promise<{ as?: string }>;
}

export default async function BookPage({ params, searchParams }: Props) {
  const [{ token, print }, { as }] = await Promise.all([params, searchParams]);
  if (!isBook(print)) notFound();
  const family = await openFamily(token);
  const made = family && (await familyBook(family, as));
  if (!made) notFound();
  const people = made.tree.people.filter((p) => !p.is_placeholder).map((p) => ({ id: p.id, name: displayName(p) }));
  return (
    <>
      <Toolbar base={`/f/${token}`} reader={made.reader} people={people} downloads={BOOK_DOWNLOADS} />
      <BookPages {...made} bleed={print === "book-press"} />
    </>
  );
}
