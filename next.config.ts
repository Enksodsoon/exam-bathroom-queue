import type { NextConfig } from "next";
import packageJson from "./package.json";

const rawCommitSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim() ?? "";
const safeReleaseSha = /^[a-f0-9]{7,40}$/i.test(rawCommitSha)
  ? rawCommitSha.slice(0, 7).toLowerCase()
  : "local";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_RELEASE_SHA: safeReleaseSha,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
      // The same-origin home page is the only entry point that needs a camera.
      {
        source: "/",
        headers: [{
          key: "Permissions-Policy",
          value: "camera=(self), microphone=(), geolocation=()",
        }],
      },
    ];
  },
};

export default nextConfig;
