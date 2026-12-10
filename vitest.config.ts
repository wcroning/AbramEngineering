import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: ["packages/rules", "apps/server", "apps/web"],
  },
});
