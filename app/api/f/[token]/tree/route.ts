import { openFamily } from "@/lib/access";
import { fail, failFrom } from "@/lib/http";
import { showTree } from "@/lib/show-tree";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    return Response.json(await showTree(family.id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failFrom(e);
  }
}
