import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replaceAll("\\", "/");
          if (
            normalized.includes("/src/data/incidents.ts") ||
            normalized.includes("/src/data/audits.ts") ||
            normalized.includes("/src/data/logForensics.ts")
          ) {
            return "scenario-content";
          }
          if (normalized.includes("/node_modules/")) return "vendor";
          return undefined;
        },
      },
    },
  },
});
