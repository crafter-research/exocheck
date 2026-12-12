import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const webDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: webDir,
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@exocheck/oracle": resolve(webDir, "../src/oracle/index.ts"),
      "@exocheck/runtime": resolve(webDir, "../src/runtime/pyodide-adapter.ts"),
      "node:zlib": resolve(webDir, "src/shims/zlib.ts"),
    },
  },
  worker: {
    format: "es",
  },
  build: {
    outDir: resolve(webDir, "dist"),
    emptyOutDir: true,
    target: "es2022",
  },
  server: {
    port: 4173,
    strictPort: false,
  },
});
