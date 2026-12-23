import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

const root = join(tmpdir(), "rankerrrz-test");
export default defineConfig({
  test: {
    globalSetup: "./test/global.ts",
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://rankerrrz:rankerrrz@127.0.0.1:5433/rankerrrz_test",
      SESSION_SECRET: "test-secret-test-secret-test-secret-test",
      APP_URL: "http://localhost:5173",
      ENABLE_DEMO: "true",
      DEMO_PASSWORD: "demo-password-for-tests",
      MAIL_DIR: join(root, "mail"),
      UPLOAD_DIR: join(root, "uploads"),
      GITHUB_CLIENT_ID: "test-id",
      GITHUB_CLIENT_SECRET: "test-secret",
      GITHUB_URL: "http://127.0.0.1:4999",
      GITHUB_API_URL: "http://127.0.0.1:4999/gh",
      CODEFORCES_API_URL: "http://127.0.0.1:4999/cf",
      CODEWARS_API_URL: "http://127.0.0.1:4999/cw",
      STACKEXCHANGE_API_URL: "http://127.0.0.1:4999/se",
      DEV_API_URL: "http://127.0.0.1:4999/dev",
      AI_API_KEY: "test-key",
      AI_MODEL: "test-model",
      AI_BASE_URL: "http://127.0.0.1:4999/ai",
    },
  },
});
