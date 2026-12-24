import { z } from "zod";
import { openFamily, openInvite } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { LANGUAGE_CODES } from "@/lib/languages";
import { store } from "@/lib/store";

const input = z.object({
  /** Left out when the link itself says who is talking. */
  teller: z.uuid().optional(),
  kind: z.enum(["conversation", "upload"]).default("conversation"),
  language: z.enum(LANGUAGE_CODES),
  /** The teller has heard what is recorded and why, and agreed. */
  consent: z.literal(true),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const [family, invite] = await Promise.all([openFamily(token), openInvite(token)]);
    if (!family) return fail(404, "This family link does not work.");
    const body = input.safeParse(await req.json().catch(() => null));
    if (!body.success) return fail(400, "The speaker has to agree to be recorded first.");
    const { language, kind } = body.data;
    const teller = body.data.teller ?? invite?.person;
    const { people } = await store().tree(family.id);
    if (!teller || !people.some((p) => p.id === teller && !p.is_placeholder)) return fail(400, "That person is not on the tree.");
    const session = await store().createSession({
      family_id: family.id,
      teller_person: teller,
      language,
      ...(invite && !body.data.teller ? { kind: "link_answer", invite } : { kind }),
    });
    return Response.json({ id: session.id });
  } catch (e) {
    return failFrom(e);
  }
}
