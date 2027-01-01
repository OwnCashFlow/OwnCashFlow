import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Copies only the files needed at runtime, for the Dockerfile.
  output: "standalone",
  // Don't let `next dev` write instructions for AI agents into the repo.
  agentRules: false,
  experimental: {
    // The reminders look up releases online and can stop a build.
    agentUpgrade: false,
  },
  // Nobody needs to know what the app is built with.
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Browsers would otherwise send the whole address of a page, with what someone searches for, with every
        // request to the app, and proxies often log it. Not "no-referrer", which would also hide the origin that
        // forms need.
        { key: "Referrer-Policy", value: "strict-origin" },
        // No other site can show the app in a frame, to trick someone into clicking in it. There are no rules for
        // scripts, because every inline script of Next.js would need a nonce.
        {
          key: "Content-Security-Policy",
          value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
        },
        // Browsers must not guess another type for a file than the one the app names.
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Finds src/i18n/request.ts by itself.
export default createNextIntlPlugin()(nextConfig);
