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
  // Browsers would otherwise send the whole address of a page, with what someone searches for, with every request to
  // the app, and proxies often log it. Not "no-referrer", which would also hide the origin that forms need.
  headers: async () => [
    {
      source: "/:path*",
      headers: [{ key: "Referrer-Policy", value: "strict-origin" }],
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
