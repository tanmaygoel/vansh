/** The server will not take any more from this link, so trying again is no use. */
export class Finished extends Error {}

/** Sends JSON or a form and returns the reply, or throws a message fit to show. */
export async function post<T>(url: string, body?: object | FormData, method: "POST" | "PUT" | "DELETE" = "POST"): Promise<T> {
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new Error("No connection. Please check the internet and try again.");
  }
  const reply = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 403) throw new Finished(reply.error);
  if (!res.ok) throw new Error(reply.error ?? "Something went wrong. Please try again.");
  return reply;
}
