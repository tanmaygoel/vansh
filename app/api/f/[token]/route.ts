import { openFamily, openInvite } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** Deletes the family and every recording. A link made for one relative cannot do this. */
export async function DELETE(_: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const [family, invite] = await Promise.all([openFamily(token), openInvite(token)]);
    if (!family || invite) return fail(404, "This family link does not work.");
    await store().deleteFamily(family.id);
    return Response.json({});
  } catch (e) {
    return failFrom(e);
  }
}
