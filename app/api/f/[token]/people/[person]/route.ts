import { openFamily } from "@/lib/access";
import { momentsFor } from "@/lib/family/moments";
import { fail, failFrom, isUuid } from "@/lib/http";
import { store } from "@/lib/store";

/** Everything said about one person, with where to find it in the recordings. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; person: string }> }) {
  try {
    const { token, person } = await params;
    const family = await openFamily(token);
    if (!family || !isUuid(person)) return fail(404, "This family link does not work.");
    const db = store();
    const [tree, all] = await Promise.all([db.tree(family.id), db.stories(family.id)]);
    const stories = all.filter((s) => s.people.includes(person));
    const rows = [
      ...tree.people.filter((p) => p.id === person),
      ...tree.links.filter((l) => l.from_person === person || l.to_person === person),
      ...tree.orders.filter((o) => o.older === person || o.younger === person),
      ...stories,
    ];
    const clips = await db.clipTexts(family.id, [...new Set(rows.flatMap((r) => r.clip_id ?? []))]);
    return Response.json({ moments: momentsFor(person, tree, stories, clips) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failFrom(e);
  }
}
