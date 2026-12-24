import type { Metadata } from "next";
import { Poster } from "@/components/book/poster";
import { Toolbar } from "@/components/book/toolbar";
import { POSTER_DOWNLOADS } from "@/lib/book/downloads";
import { DEMO_FAMILY, DEMO_ROOT, demoTree } from "@/lib/demo";

export const metadata: Metadata = { title: "The Kesari family poster · Vansh" };

export default function DemoPoster() {
  return (
    <>
      <Toolbar base="/demo" downloads={POSTER_DOWNLOADS} />
      <Poster family={DEMO_FAMILY} tree={demoTree()} reader={DEMO_ROOT} language="hi-IN" />
    </>
  );
}
