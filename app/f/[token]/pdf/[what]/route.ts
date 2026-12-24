import { openFamily } from "@/lib/access";
import { isPrint } from "@/lib/book/downloads";
import { pdfResponse, printPage } from "@/lib/book/pdf";
import { fail, failFrom, isUuid } from "@/lib/http";

export const maxDuration = 120;

export async function GET(req: Request, { params }: { params: Promise<{ token: string; what: string }> }) {
  try {
    const { token, what } = await params;
    if (!isPrint(what) || !(await openFamily(token))) return fail(404, "This family link does not work.");
    const reader = new URL(req.url).searchParams.get("as");
    return pdfResponse(await printPage(`f/${token}`, what, isUuid(reader) ? reader : null), `vansh-${what}`, "private, no-store");
  } catch (e) {
    return failFrom(e);
  }
}
