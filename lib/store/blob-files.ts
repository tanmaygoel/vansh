import "server-only";
import { del, get, list, put } from "@vercel/blob";
import type { Files } from "./postgres";

/** Recordings live in a private Vercel Blob store, and leave it only through a route that checks the family link. */
export const blobFiles: Files = {
  async put(path, data) {
    await put(path, Buffer.from(data), { access: "private", contentType: path.endsWith(".mp3") ? "audio/mpeg" : "audio/wav", allowOverwrite: true });
  },
  async get(path) {
    const file = await get(path, { access: "private" });
    return file?.statusCode === 200 ? new Response(file.stream).arrayBuffer() : null;
  },
  async removeAll(folder) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: folder, cursor });
      if (page.blobs.length) await del(page.blobs.map((b) => b.url));
      cursor = page.cursor;
    } while (cursor);
  },
};
