import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hashToken, newToken, visitorOf } from "@/lib/access";
import { inBothScripts } from "@/lib/family/scripts";
import type { Person } from "@/lib/family/types";
import { typedIn } from "@/lib/family/pick";
import { fail, failFrom } from "@/lib/http";
import { LANGUAGE_CODES } from "@/lib/languages";
import { LIMITS } from "@/lib/limits";
import { store } from "@/lib/store";

const input = z.object({
  /** Left empty, the family is named after whoever talks first. */
  family: z.string().trim().max(80),
  teller: z.string().trim().min(1).max(80),
  gender: z.enum(["m", "f"]),
  language: z.enum(LANGUAGE_CODES),
});

export async function POST(req: Request) {
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Please fill in every field.");
  const { family, teller, gender, language } = body.data;
  try {
    const token = newToken();
    const about = { name: family || `${teller}'s family`, language, token_hash: hashToken(token) };
    const first: Person = {
      id: randomUUID(),
      names: typedIn(teller, "hi-IN") === "en-IN" ? { latin: teller } : { native: teller },
      nicknames: [],
      gender,
      living: true,
      place: null,
      birth_year: null,
      death_year: null,
      is_placeholder: false,
      confirmed: true,
      clip_id: null,
      evidence: null,
    };
    await inBothScripts([first], language);
    const made = await store().createFamily(about, first, visitorOf(req), LIMITS);
    if (!made) return fail(429, "Too many families were started from this network today. Please come back tomorrow, or open the demo family.");
    return Response.json({ token });
  } catch (e) {
    return failFrom(e);
  }
}
