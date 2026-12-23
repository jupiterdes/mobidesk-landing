import { createApp } from "./app";
import { db } from "./lib/db";
import { env, features } from "./lib/env";
import { startJobs } from "./lib/jobs";

const server = createApp().listen(env.PORT, "0.0.0.0", () => {
  console.log(`Rankerrrz API on port ${env.PORT}`);
  const off = Object.entries(features).filter(([, on]) => !on).map(([name]) => name);
  if (off.length) console.log(`Not configured: ${off.join(", ")}`);
  if (!features.email && env.NODE_ENV === "production") console.warn("SMTP_URL is not set. Nobody will receive verification or reset emails.");
  if (env.HEADER_SESSIONS) console.warn("HEADER_SESSIONS is on. Use it for previews only, never in production.");
});
const jobs = startJobs();
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    clearInterval(jobs);
    server.close(() => void db.$disconnect().then(() => process.exit(0)));
    setTimeout(() => process.exit(0), 5000).unref();
  });
