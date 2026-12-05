import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "electron-vite";

export default defineConfig({
  main: {},
  preload: {
    build: {
      rollupOptions: {
        // A sandboxed preload script must be CommonJS
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    plugins: [svelte()],
    build: {
      rollupOptions: {
        input: { index: "src/renderer/index.html", region: "src/renderer/region.html", outlines: "src/renderer/outlines.html" },
      },
    },
    server: { port: 3510, strictPort: true },
  },
});
