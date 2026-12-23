import { resolve } from "node:path";
import { z } from "zod";

const blank = z.literal("").transform(() => undefined);
const opt = z.union([blank, z.string()]).optional();

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  APP_URL: z.url().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  ENABLE_DEMO: z.enum(["true", "false"]).default("true").transform((v) => v === "true"),
  DEMO_PASSWORD: opt,
  ADMIN_EMAIL: opt,
  ADMIN_PASSWORD: opt,
  SMTP_URL: opt,
  MAIL_FROM: z.string().default("Rankerrrz <no-reply@rankerrrz.test>"),
  MAIL_DIR: z.string().default("../.mail"),
  GITHUB_CLIENT_ID: opt,
  GITHUB_CLIENT_SECRET: opt,
  GITHUB_URL: z.url().default("https://github.com"),
  GITHUB_API_URL: z.url().default("https://api.github.com"),
  CODEFORCES_API_URL: z.url().default("https://codeforces.com/api"),
  CODEWARS_API_URL: z.url().default("https://www.codewars.com/api/v1"),
  STACKEXCHANGE_API_URL: z.url().default("https://api.stackexchange.com/2.3"),
  DEV_API_URL: z.url().default("https://dev.to/api"),
  AI_API_KEY: opt,
  AI_BASE_URL: z.url().default("https://api.openai.com/v1"),
  AI_MODEL: opt,
  UPLOAD_DIR: z.string().default("../uploads"),
  CLIENT_DIR: z.string().default("../client/dist"),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  EMBED_ORIGINS: z.string().default(""),
  HEADER_SESSIONS: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
}).superRefine((e, ctx) => {
  if (e.ENABLE_DEMO && (e.DEMO_PASSWORD?.length ?? 0) < 10)
    ctx.addIssue({ code: "custom", path: ["DEMO_PASSWORD"], message: "Set DEMO_PASSWORD (10+ characters) or ENABLE_DEMO=false" });
  if (e.NODE_ENV === "production" && /change-me/i.test(e.SESSION_SECRET))
    ctx.addIssue({ code: "custom", path: ["SESSION_SECRET"], message: "Replace the example secret" });
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:\n" + parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
  process.exit(1);
}
export const env = {
  ...parsed.data,
  APP_URL: parsed.data.APP_URL.replace(/\/$/, ""),
  UPLOAD_DIR: resolve(parsed.data.UPLOAD_DIR),
  CLIENT_DIR: resolve(parsed.data.CLIENT_DIR),
  MAIL_DIR: resolve(parsed.data.MAIL_DIR),
};
export const features = {
  demo: env.ENABLE_DEMO,
  email: !!env.SMTP_URL,
  github: !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
  ai: !!(env.AI_API_KEY && env.AI_MODEL),
};
