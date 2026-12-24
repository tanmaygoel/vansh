import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { "server-only": here("./tests/server-only.ts"), "@": here("./") } },
  test: { include: ["tests/**/*.test.ts"] },
});
