import "server-only";
import { neon } from "@neondatabase/serverless";
import { blobFiles } from "./blob-files";
import { memoryStore } from "./memory";
import { postgresStore } from "./postgres";
import type { Store } from "./types";

// Kept on globalThis so that a dev reload does not lose the in-memory family.
const cache = globalThis as { vanshStore?: Store };

export function store(): Store {
  if (cache.vanshStore) return cache.vanshStore;
  const { DATABASE_URL, VERCEL } = process.env;
  if (DATABASE_URL) {
    const sql = neon(DATABASE_URL);
    cache.vanshStore = postgresStore((text, params) => sql.query(text, params), blobFiles);
  } else if (VERCEL) {
    throw new Error("DATABASE_URL is not set.");
  } else {
    cache.vanshStore = memoryStore();
  }
  return cache.vanshStore;
}
