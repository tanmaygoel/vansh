import { checkEverything } from "@/lib/check";

/** Runs once, while the site is being built, so opening this page never costs anything. */
export const dynamic = "force-static";
export const maxDuration = 60;

export async function GET() {
  const steps = process.env.SARVAM_API_KEY ? await checkEverything() : [];
  return Response.json({ checkedAt: new Date().toISOString(), ok: steps.length > 0 && steps.every((s) => s.ok), steps });
}
