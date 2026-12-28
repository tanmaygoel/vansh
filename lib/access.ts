import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { SarvamError } from "./sarvam/client";
import { store } from "./store";
import type { Family, Invite } from "./store/types";
import { LimitReached, LIMITS } from "./limits";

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

/** Wrap anything that uses Sarvam in this, so that it stops at the day's limits. A call that Sarvam failed is not counted. */
export async function spend<T>(familyId: string, call: () => Promise<T>): Promise<T> {
  const reached = await store().spend(familyId, LIMITS);
  if (reached) throw new LimitReached(reached);
  try {
    return await call();
  } catch (e) {
    if (e instanceof SarvamError) await store().unspend(familyId);
    throw e;
  }
}

/** Tells visitors apart for one day without keeping their address. Vercel sets the header, so a visitor cannot choose it. */
export function visitorOf(req: Request): string {
  const address = req.headers.get("x-real-ip") ?? "local";
  // One home or phone holds a whole block of the longer addresses, and can change within it.
  const network = address.includes(":") && !address.includes(".") ? blockOf(address) : address;
  const day = new Date().toISOString().slice(0, 10);
  return createHmac("sha256", process.env.DATABASE_URL ?? "local").update(`${day} ${network}`).digest("hex");
}

/** The first four of the eight groups in an IPv6 address, where "::" stands for groups of zeros. */
function blockOf(address: string): string {
  const [start = "", end] = address.toLowerCase().split("::");
  const groups = (part: string | undefined) => (part ? part.split(":") : []);
  const [first, last] = [groups(start), groups(end)];
  const all = end === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill("0"), ...last];
  return all.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
