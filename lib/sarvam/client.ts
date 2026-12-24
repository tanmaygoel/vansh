import "server-only";

const BASE_URL = "https://api.sarvam.ai";

export class SarvamError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "SarvamError";
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Every Sarvam call goes through here: key, timeout, and one retry when the service is busy. */
export async function sarvam<T>(path: string, body: FormData | object, timeoutMs = 25_000): Promise<T> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new SarvamError(0, "SARVAM_API_KEY is not set.");
  const isForm = body instanceof FormData;

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE_URL + path, {
      method: "POST",
      headers: {
        "api-subscription-key": key,
        ...(isForm ? {} : { "Content-Type": "application/json" }),
      },
      body: isForm ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) return (await res.json()) as T;
    if (attempt === 0 && [429, 502, 503].includes(res.status)) {
      await wait(800);
      continue;
    }
    const detail = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new SarvamError(res.status, detail?.error?.message ?? `Sarvam ${path} returned ${res.status}`);
  }
}
