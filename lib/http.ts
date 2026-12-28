import "server-only";
import { SarvamError } from "./sarvam/client";
import { LimitReached } from "./limits";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Turns an unexpected error into a short message. Details go to the server log, never family words. */
export function failFrom(e: unknown): Response {
  if (e instanceof LimitReached) return fail(403, e.message);
  console.error(e instanceof Error ? `${e.name}: ${e.message}` : "Unknown error");
  if (e instanceof SarvamError) {
    return e.status === 0
      ? fail(503, "The Sarvam key is not set on the server.")
      : fail(502, "Sarvam did not answer. Please try again.");
  }
  return fail(500, "Something went wrong. Please try again.");
}

export const isUuid = (s: unknown): s is string =>
  typeof s === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
