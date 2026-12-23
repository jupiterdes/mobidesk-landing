import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { defineConfig } from "prisma/config";

// Prisma stops reading .env once a config file exists.
if (existsSync("../.env")) process.loadEnvFile("../.env");

/**
 * Migrations use Prisma's JavaScript engine, so no platform binary has to be
 * downloaded. That engine cannot read a few of Postgres' internal catalog types;
 * reporting them as their public equivalents is lossless.
 */
const RENAME = new Map([
  [19, 25], // name   -> text
  [1003, 1009], // name[] -> text[]
  [18, 1042], // "char" -> char
]);
const relabel = (result: any) => {
  for (const f of result?.fields ?? []) f.dataTypeID = RENAME.get(f.dataTypeID) ?? f.dataTypeID;
  return result;
};
const query = pg.Client.prototype.query as (...args: any[]) => any;
(pg.Client.prototype as any).query = function (...args: any[]) {
  // pg.Pool calls this with a trailing callback, transactions await a promise.
  const callback = args.at(-1);
  if (typeof callback === "function") args[args.length - 1] = (err: unknown, res: unknown) => callback(err, relabel(res));
  const result = query.apply(this, args);
  return typeof result?.then === "function" ? result.then(relabel) : result;
};

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  engine: "js",
  experimental: { adapter: true },
  adapter: async () => new PrismaPg({ connectionString: process.env.DATABASE_URL }),
} as Parameters<typeof defineConfig>[0]);
