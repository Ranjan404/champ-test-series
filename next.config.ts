import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // There is a stray package-lock.json in a parent folder; pin the project root here.
  outputFileTracingRoot: path.join(__dirname),
  turbopack: { root: path.join(__dirname) },
  // The JSON data folder is read at runtime with fs, never bundled.
  outputFileTracingExcludes: { "*": ["./data/progress/**"] },
  // The old AI-generated GK/GS page moved to /gk; keep bookmarks working.
  async redirects() {
    return [{ source: "/dashboard/bpsc-tre4", destination: "/gk", permanent: false }];
  },
  // Basic hardening for every response: no framing by other sites (clickjacking), no MIME sniffing,
  // no full URLs leaked to other sites, and no access to device features the app never uses.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
