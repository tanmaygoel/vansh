import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FamilyRoom } from "@/components/family-room";
import { openFamily } from "@/lib/access";
import { showTree } from "@/lib/show-tree";

export const metadata: Metadata = { title: "Family tree · Vansh", robots: { index: false, follow: false } };

export default async function FamilyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const family = await openFamily(token);
  if (!family) notFound();
  const tree = await showTree(family.id);
  return <FamilyRoom token={token} name={family.name} language={family.languages[0] ?? "hi-IN"} initialTree={tree} />;
}
