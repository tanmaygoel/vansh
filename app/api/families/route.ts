import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hashToken, newToken, passcodeMatches } from "@/lib/access";
import type { Person } from "@/lib/family/types";
import { fail, failFrom } from "@/lib/http";
import { LANGUAGE_CODES } from "@/lib/languages";
import { store } from "@/lib/store";
import { TRIAL } from "@/lib/trial";

const input = z.object({
  /** Left out for a trial. */
  passcode: z.string().max(200).optional(),
  family: z.string().trim().min(1).max(80),
  teller: z.string().trim().min(1).max(80),
  gender: z.enum(["m", "f"]),
  language: z.enum(LANGUAGE_CODES),
});

export async function POST(req: Request) {
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Please fill in every field.");
  const { passcode, family, teller, gender, language } = body.data;
  const trial = passcode === undefined;
  if (trial ? !TRIAL.on : !passcodeMatches(passcode)) return fail(403, "That passcode is not right.");
  try {
    const token = newToken();
    const about = { name: family, language, token_hash: hashToken(token) };
    const first: Person = {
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
    };
    const made = trial ? await store().createTrial(about, first, TRIAL) : await store().createFamily(about, first);
    if (!made) return fail(429, "Today's trials are all taken. Please explore the demo family, or come back tomorrow.");
    return Response.json({ token });
  } catch (e) {
    return failFrom(e);
  }
}
