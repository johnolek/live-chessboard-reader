import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    server: {
      // fenshot's build imports its own files without extensions. Node cannot resolve those.
      deps: { inline: ["@scoriiu/fenshot"] },
    },
  },
});
