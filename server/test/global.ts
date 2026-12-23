import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

/** Recreates the test database from the committed migrations. */
export default async function setup() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "postgresql://rankerrrz:rankerrrz@127.0.0.1:5433/rankerrrz_test");
  const name = url.pathname.slice(1);
  if (!name.endsWith("_test")) throw new Error("The test database name must end in _test, because it is dropped.");
  const admin = new pg.Client({ connectionString: Object.assign(new URL(url), { pathname: "/postgres" }).toString() });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();
  execFileSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url.toString() }, stdio: "pipe" });
  rmSync(join(tmpdir(), "rankerrrz-test"), { recursive: true, force: true });
}
