import { z } from "zod";
import { openFamily } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { LANGUAGE_CODES } from "@/lib/languages";
import { store } from "@/lib/store";

const input = z.object({
  teller: z.uuid(),
  language: z.enum(LANGUAGE_CODES),
  /** The teller has heard what is recorded and why, and agreed. */
  consent: z.literal(true),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const body = input.safeParse(await req.json().catch(() => null));
    if (!body.success) return fail(400, "The speaker has to agree to be recorded first.");
    const { teller, language } = body.data;
    const { people } = await store().tree(family.id);
    if (!people.some((p) => p.id === teller && !p.is_placeholder)) return fail(400, "That person is not on the tree.");
    const session = await store().createSession({ family_id: family.id, teller_person: teller, language });
    return Response.json({ id: session.id });
  } catch (e) {
    return failFrom(e);
  }
}
