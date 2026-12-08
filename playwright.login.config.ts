import { defineConfig } from "@playwright/test"

// Start the production build on port 3199 before this isolated login recipe.
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "login.spec.ts",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: process.env.PLAYWRIGHT_LOGIN_BASE_URL || "http://127.0.0.1:3199", trace: "off" },
})
