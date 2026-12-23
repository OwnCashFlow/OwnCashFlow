import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // The real one works only where Next.js renders server components.
      "next-intl/server": fileURLToPath(
        new URL("./src/test/next-intl-server.ts", import.meta.url),
      ),
    },
  },
  test: { environment: "jsdom" },
});
