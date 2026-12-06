import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          if (normalized.includes("/src/core/exporters/") || normalized.includes("/src/core/dxf")) {
            return "core-exporters";
          }
          if (normalized.includes("/src/core/rab") || normalized.includes("/src/core/sni-audit") || normalized.includes("/src/core/plumbing")) {
            return "core-sni";
          }
          if (normalized.includes("/src/core/")) {
            return "core-solver";
          }
          if (normalized.includes("/src/presets/")) {
            return "presets-id";
          }
          return undefined;
        },
      },
    },
  },
});
