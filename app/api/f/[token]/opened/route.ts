import { openInvite } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { store } from "@/lib/store";

/** Called by the page itself, so that a chat app fetching a preview does not count as opening it. */
export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const invite = await openInvite((await params).token);
    if (!invite) return fail(404, "This link does not work.");
    await store().openInvite(invite.id);
    return Response.json({});
  } catch (e) {
    return failFrom(e);
  }
}
