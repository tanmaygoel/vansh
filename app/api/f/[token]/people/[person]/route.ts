import { z } from "zod";
import { openFamily } from "@/lib/access";
import { momentsFor } from "@/lib/family/moments";
import { holdsTreeTogether } from "@/lib/family/remove";
import { fail, failFrom, isUuid } from "@/lib/http";
import { showTree } from "@/lib/show-tree";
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

const year = z.number().int().min(1500).max(2100).nullable();
const facts = z.object({
  native: z.string().trim().max(80),
  latin: z.string().trim().max(80),
  place: z.string().trim().max(80).transform((s) => s || null),
  birth_year: year,
  death_year: year,
});

/** A relative says that a person is right, after changing whatever was not. */
export async function PUT(req: Request, { params }: { params: Promise<{ token: string; person: string }> }) {
  try {
    const { token, person } = await params;
    const family = await openFamily(token);
    if (!family || !isUuid(person)) return fail(404, "This family link does not work.");
    const body = facts.safeParse(await req.json().catch(() => null));
    if (!body.success) return fail(400, "Please check the years. They should look like 1948.");
    const { native, latin, ...rest } = body.data;
    if (!native && !latin) return fail(400, "Please write a name.");
    if (rest.birth_year && rest.death_year && rest.death_year < rest.birth_year) return fail(400, "The year of death is before the year of birth.");
    const names = { ...(latin && { latin }), ...(native && { native }) };
    if (!(await store().confirmPerson(family.id, person, { names, ...rest }))) return fail(404, "That person is no longer on the tree.");
    return Response.json({ tree: await showTree(family.id) });
  } catch (e) {
    return failFrom(e);
  }
}

/** Takes someone off the tree who should not be there. What was recorded is kept. */
export async function DELETE(_: Request, { params }: { params: Promise<{ token: string; person: string }> }) {
  try {
    const { token, person } = await params;
    const family = await openFamily(token);
    if (!family || !isUuid(person)) return fail(404, "This family link does not work.");
    const db = store();
    const tree = await db.tree(family.id);
    const isFirst = tree.people.find((p) => !p.is_placeholder)?.id === person;
    if (isFirst || (await db.hasSpoken(family.id, person))) return fail(409, "This person has spoken here, so they cannot be removed.");
    await db.removePerson(family.id, person, holdsTreeTogether(tree, person));
    return Response.json({ tree: await showTree(family.id) });
  } catch (e) {
    return failFrom(e);
  }
}
