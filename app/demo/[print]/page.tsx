import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookPages } from "@/components/book/book-pages";
import { Toolbar } from "@/components/book/toolbar";
import { demoBook } from "@/lib/book/demo-book";
import { BOOK_DOWNLOADS, isBook } from "@/lib/book/downloads";

export const metadata: Metadata = { title: "The Kesari family book · Vansh" };

/** Made during the build, where the demo voices and translations are. */
export const generateStaticParams = () => BOOK_DOWNLOADS.map(({ what }) => ({ print: what }));
export const dynamicParams = false;

export default async function DemoBook({ params }: { params: Promise<{ print: string }> }) {
  const { print } = await params;
  if (!isBook(print)) notFound();
  return (
    <>
      <Toolbar base="/demo" downloads={BOOK_DOWNLOADS} />
      <BookPages {...demoBook()} bleed={print === "book-press"} invented />
    </>
  );
}
