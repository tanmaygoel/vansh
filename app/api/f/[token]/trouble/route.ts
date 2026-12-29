import { z } from "zod";
import { openFamily, openInvite } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";

/** Only times and the names of steps. Nothing here can hold what a family said: every value is a number or one of our own words. */
const input = z.object({
  why: z.enum(["pressed", "stopped"]),
  device: z.enum(["iphone", "android", "computer"]),
  language: z.string().regex(/^[a-z]{2,3}-IN$/),
  /** Seconds since the conversation began, and what happened then. */
  steps: z
    .array(z.tuple([z.number().min(0).max(100_000), z.enum(["vansh", "yours", "hearing", "working", "closed", "learned", "corrected", "passed", "nothing", "tap on", "tap off", "stuck"])]))
    .max(60),
});

/** What a conversation did before it went wrong, written to the server log, so that a fault can be found without asking the family to describe it. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    if (!(await openFamily(token)) && !(await openInvite(token))) return fail(404, "This family link does not work.");
    const body = input.safeParse(await req.json().catch(() => null));
    if (!body.success) return fail(400, "That could not be read.");
    const { why, device, language, steps } = body.data;
    console.warn(`Trouble (${why}, ${device}, ${language}): ${steps.map(([at, what]) => `${at.toFixed(1)} ${what}`).join(", ")}`);
    return Response.json({ ok: true });
  } catch (e) {
    return failFrom(e);
  }
}
