import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Call } from "@/components/call";
import { openFamily, openInvite } from "@/lib/access";
import { showTree } from "@/lib/show-tree";

export const metadata: Metadata = {
  title: "Your family is calling",
  description: "One question about your family. Answer it by talking.",
  robots: { index: false, follow: false },
};

export default async function CallPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [family, invite] = await Promise.all([openFamily(token), openInvite(token)]);
  if (!family || !invite) notFound();
  const tree = await showTree(family.id);
  const person = tree.people.find((p) => p.id === invite.person);
  if (!person) notFound();
  return (
    <Call token={token} family={family.name} person={person} question={invite.question} language={family.languages[0] ?? "hi-IN"} initialTree={tree} />
  );
}
