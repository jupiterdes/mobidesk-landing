import { DEFAULT_SECTIONS, email, password } from "../../shared/schemas";
import { audit, hashPassword } from "./lib/auth";
import { db } from "./lib/db";
import { ensureDemo } from "./lib/demo";
import { env } from "./lib/env";
import { runJobs } from "./lib/jobs";

/** Creates or promotes the first admin, then rebuilds sample data. Safe to run again. */
if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
  const address = email.parse(env.ADMIN_EMAIL);
  const existing = await db.user.findUnique({ where: { email: address } });
  if (!existing) {
    const now = new Date();
    const u = await db.user.create({ data: { email: address, passwordHash: await hashPassword(password.parse(env.ADMIN_PASSWORD)), name: "Administrator", username: "site-admin", role: "ADMIN", sections: DEFAULT_SECTIONS as object[], visibility: "PRIVATE", emailVerifiedAt: now, onboardedAt: now } });
    await audit(null, "admin.create", u.id, address);
    console.log(`Admin created: ${address}`);
  } else if (existing.role !== "ADMIN" && !existing.isSample) {
    await db.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
    await audit(null, "admin.promote", existing.id, address);
    console.log(`Promoted to admin: ${address}`);
  }
} else console.log("No admin created. Set ADMIN_EMAIL and ADMIN_PASSWORD to create one.");
await runJobs();
await ensureDemo(true);
console.log(env.ENABLE_DEMO ? "Sample data is ready." : "Demo is off. Sample data removed.");
await db.$disconnect();
