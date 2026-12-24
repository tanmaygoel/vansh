import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hashToken, newToken, openFamily } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { store } from "@/lib/store";

const input = z.object({ person: z.uuid(), question: z.string().trim().min(3).max(200) });

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const invites = (await store().invites(family.id)).map(({ family_id: _, ...i }) => i);
    return Response.json({ invites }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failFrom(e);
  }
}

/** Makes a link that asks one relative one question. The link is shown once; only its hash is kept. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const body = input.safeParse(await req.json().catch(() => null));
    if (!body.success) return fail(400, "Please choose who to ask, and write a question.");
    const { person, question } = body.data;
    const { people } = await store().tree(family.id);
    if (!people.some((p) => p.id === person && !p.is_placeholder)) return fail(400, "That person is not on the tree.");
    const token = newToken();
    await store().createInvite({ id: randomUUID(), family_id: family.id, token_hash: hashToken(token), person, question });
    return Response.json({ token });
  } catch (e) {
    return failFrom(e);
  }
}
