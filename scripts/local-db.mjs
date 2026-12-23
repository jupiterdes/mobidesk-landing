// Starts a throwaway-friendly PostgreSQL for local development without Docker.
// Linux x64 only (binaries come from npm). Everywhere else use docker compose.
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, existsSync, lstatSync, readFileSync, readdirSync, symlinkSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import pg from "pg";

const port = process.env.PGPORT ?? "5433";
const data = resolve(process.env.PGDATA ?? ".data/postgres");
const root = resolve("node_modules/@embedded-postgres/linux-x64");
if (!existsSync(root)) {
  console.error("No bundled PostgreSQL for this platform. Run `docker compose up -d db` instead.");
  process.exit(1);
}
const bin = join(root, "native/bin");
for (const { source, target } of JSON.parse(readFileSync(join(root, "native/pg-symlinks.json"), "utf8"))) {
  const link = join(root, target);
  if (!lstatSync(link, { throwIfNoEntry: false })) symlinkSync(basename(source), link);
}
for (const f of readdirSync(bin)) chmodSync(join(bin, f), 0o755);

const fresh = !existsSync(join(data, "PG_VERSION"));
if (fresh) execFileSync(join(bin, "initdb"), ["-D", data, "-U", "rankerrrz", "-A", "trust", "-E", "UTF8", "--locale=C"], { stdio: "inherit" });
const server = spawn(join(bin, "postgres"), ["-D", data, "-p", port, "-h", "127.0.0.1", "-k", "/tmp"], { stdio: "inherit" });
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => server.kill("SIGINT"));
server.on("exit", (code) => process.exit(code ?? 0));

// Creates the database named in .env.example on first use.
for (let i = 0; i < 60; i++) {
  const db = new pg.Client({ host: "127.0.0.1", port: Number(port), user: "rankerrrz", password: "rankerrrz", database: "postgres" });
  try {
    await db.connect();
    if (!(await db.query("SELECT 1 FROM pg_database WHERE datname = 'rankerrrz'")).rowCount) await db.query("CREATE DATABASE rankerrrz");
    await db.end();
    console.log(`Ready: DATABASE_URL=postgresql://rankerrrz:rankerrrz@localhost:${port}/rankerrrz`);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 500));
  }
}
