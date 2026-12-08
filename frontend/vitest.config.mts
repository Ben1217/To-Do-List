import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Resolves the "@/*" import alias from tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    mockReset: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/lib", "src/components", "src/state"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
