import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: resolve(projectRoot, "ml_models/computer_vision/frontend"),
  envDir: projectRoot,
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
