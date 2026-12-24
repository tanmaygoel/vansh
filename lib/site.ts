import "server-only";

/** The public address. Printed QR codes must never point at a preview that will be gone. */
export function siteUrl(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : `http://localhost:${process.env.PORT ?? 3000}`;
}
