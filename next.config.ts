import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Chromium prints the book. Its files are read at run time, so the build has to be told to pack them.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  outputFileTracingIncludes: {
    "/f/\\[token\\]/pdf/\\[what\\]": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/demo/pdf/\\[what\\]": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  // The build makes one real Sarvam round trip for /api/health, which can take a while.
  staticPageGenerationTimeout: 180,
  async headers() {
    return [
      {
        // Family links carry a secret token, so never leak them in a referrer.
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
        ],
      },
      { source: "/call/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/listen/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/f/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default config;
