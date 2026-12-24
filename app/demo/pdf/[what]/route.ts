import { isPrint } from "@/lib/book/downloads";
import { pdfResponse, printPage } from "@/lib/book/pdf";
import { fail, failFrom } from "@/lib/http";

export const maxDuration = 120;

export async function GET(_: Request, { params }: { params: Promise<{ what: string }> }) {
  try {
    const { what } = await params;
    if (!isPrint(what)) return fail(404, "There is no such print.");
    // The demo changes only with a deployment, which also clears this cache.
    return pdfResponse(await printPage("demo", what), `kesari-family-${what}`, "public, max-age=0, s-maxage=31536000");
  } catch (e) {
    return failFrom(e);
  }
}
