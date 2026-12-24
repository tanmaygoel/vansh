import "server-only";
import { existsSync } from "node:fs";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { siteUrl } from "@/lib/site";

/** Prints one of our own pages exactly as Chrome lays it out, so that Hindi letters join correctly. */
export async function printPage(folder: string, what: string, reader?: string | null): Promise<Uint8Array> {
  const local = process.env.CHROME_PATH;
  const browser = await puppeteer.launch({
    args: local ? ["--no-sandbox"] : await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
    executablePath: local && existsSync(local) ? local : await chromium.executablePath(),
    headless: "shell",
  });
  try {
    const page = await browser.newPage();
    const url = new URL(`${siteUrl()}/${folder}/${what}`);
    if (reader) url.searchParams.set("as", reader);
    const res = await page.goto(url.href, { waitUntil: "networkidle0", timeout: 45_000 });
    if (!res?.ok()) throw new Error(`The page to print answered ${res?.status()}`);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 45_000 });
  } finally {
    await browser.close();
  }
}

export const pdfResponse = (pdf: Uint8Array, name: string, cache: string) =>
  new Response(pdf as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}.pdf"`, "Cache-Control": cache },
  });
