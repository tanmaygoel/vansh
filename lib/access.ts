import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { SarvamError } from "./sarvam/client";
import { store } from "./store";
import type { Family, Invite } from "./store/types";
import { TrialOver } from "./trial";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

export const newToken = () => randomBytes(24).toString("base64url");
/** Only the hash is stored, so the database alone cannot open a family. */
export const hashToken = (token: string) => sha256(token);

export async function openFamily(token: string): Promise<Family | null> {
  return /^[\w-]{32}$/.test(token) ? store().familyByToken(hashToken(token)) : null;
}

/** The question a link was made for, when it was made for one relative. */
export async function openInvite(token: string): Promise<Invite | null> {
  return /^[\w-]{32}$/.test(token) ? store().inviteByToken(hashToken(token)) : null;
}

/** Wrap anything that uses Sarvam in this, so that a trial stops at its limit. A call that Sarvam failed is not counted. */
export async function spend<T>(familyId: string, call: () => Promise<T>): Promise<T> {
  if (!(await store().spend(familyId))) throw new TrialOver();
  try {
    return await call();
  } catch (e) {
    if (e instanceof SarvamError) await store().unspend(familyId);
    throw e;
  }
}

export function passcodeMatches(given: string): boolean {
  const wanted = process.env.VANSH_PASSCODE;
  if (!wanted) return !process.env.VERCEL;
  return timingSafeEqual(Buffer.from(sha256(given)), Buffer.from(sha256(wanted)));
}
