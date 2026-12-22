import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Copies only the files needed at runtime, for the Dockerfile.
  output: "standalone",
  // Don't let `next dev` write instructions for AI agents into the repo.
  agentRules: false,
  experimental: {
    // The reminders look up releases online and can stop a build.
    agentUpgrade: false,
  },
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
