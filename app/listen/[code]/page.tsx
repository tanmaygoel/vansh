import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listen } from "@/components/listen";
import { heardStory } from "@/lib/book/listen";
import { DEMO_CLIPS } from "@/lib/demo";

export const metadata: Metadata = { title: "Hear this story · Vansh", robots: { index: false, follow: false } };
export const maxDuration = 60;

/** The demo is made during the build, where its voices are. Real stories are looked up when a code is scanned. */
export const generateStaticParams = () => DEMO_CLIPS.map(({ id }) => ({ code: `demo-${id}` }));

export default async function ListenPage({ params }: { params: Promise<{ code: string }> }) {
  const heard = await heardStory((await params).code);
  if (!heard) notFound();
  return <Listen heard={heard} />;
}
