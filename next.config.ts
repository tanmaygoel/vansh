import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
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
      { source: "/f/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default config;
