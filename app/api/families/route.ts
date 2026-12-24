import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hashToken, newToken, passcodeMatches } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { LANGUAGE_CODES } from "@/lib/languages";
import { store } from "@/lib/store";

const input = z.object({
  passcode: z.string().max(200),
  family: z.string().trim().min(1).max(80),
  teller: z.string().trim().min(1).max(80),
  gender: z.enum(["m", "f"]),
  language: z.enum(LANGUAGE_CODES),
});

export async function POST(req: Request) {
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Please fill in every field.");
  const { passcode, family, teller, gender, language } = body.data;
  if (!passcodeMatches(passcode)) return fail(403, "That passcode is not right.");
  try {
    const token = newToken();
    await store().createFamily(
      { name: family, language, token_hash: hashToken(token) },
      {
        id: randomUUID(),
        names: { latin: teller },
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
      },
    );
    return Response.json({ token });
  } catch (e) {
    return failFrom(e);
  }
}
