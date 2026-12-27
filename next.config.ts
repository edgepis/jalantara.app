import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  ...(process.env.CODEX_PREVIEW_HOST && {
    allowedDevOrigins: [process.env.CODEX_PREVIEW_HOST],
  }),
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["firebase-admin", "jwks-rsa", "jose"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
