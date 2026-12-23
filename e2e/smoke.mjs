// Browser test of the built app. Needs `npm run build`, a PostgreSQL server and Chrome or Chromium.
// CHROME_PATH=/usr/bin/chromium npm run test:e2e
import { execFileSync, spawn } from "node:child_process";
import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const require = createRequire(import.meta.url);
const pg = require("pg");
const axe = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const DB = new URL(process.env.E2E_DATABASE_URL ?? "postgresql://rankerrrz:rankerrrz@127.0.0.1:5433/rankerrrz_e2e_test");
const name = DB.pathname.slice(1);
if (!name.endsWith("_test")) throw new Error("The database name must end in _test, because it is dropped.");
const PORT = 4300, BASE = `http://localhost:${PORT}`;
const dir = await mkdtemp(join(tmpdir(), "rankerrrz-e2e-"));
const env = { ...process.env, NODE_ENV: "production", PORT: String(PORT), APP_URL: BASE, DATABASE_URL: DB.toString(), SESSION_SECRET: "e2e-only-secret-that-is-long-enough-1234", ENABLE_DEMO: "true", DEMO_PASSWORD: "e2e-demo-password", ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "e2e-admin-password", MAIL_DIR: join(dir, "mail"), UPLOAD_DIR: join(dir, "uploads"), SMTP_URL: "", GITHUB_CLIENT_ID: "", AI_API_KEY: "", EMBED_ORIGINS: "" };

const admin = new pg.Client({ connectionString: Object.assign(new URL(DB), { pathname: "/postgres" }).toString() });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await admin.query(`CREATE DATABASE "${name}"`);
await admin.end();
execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: "server", env, stdio: "pipe" });
execFileSync("node", ["dist/seed.js"], { cwd: "server", env, stdio: "pipe" });
const server = spawn("node", ["dist/index.js"], { cwd: "server", env, stdio: ["ignore", "ignore", "inherit"] });
for (let i = 0; ; i++) {
  if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) break;
  if (i > 60) throw new Error("The server did not start.");
  await new Promise((r) => setTimeout(r, 250));
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/chromium", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const problems = [];
const pageFor = async () => {
  const p = await (await browser.createBrowserContext()).newPage();
  await p.setViewport({ width: 1280, height: 900 });
  p.setDefaultTimeout(10_000);
  p.on("pageerror", (e) => problems.push(`${p.url()}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && !/status of 4\d\d/.test(m.text()) && problems.push(`${p.url()}: ${m.text()}`));
  return p;
};
const open = (p, path) => p.goto(BASE + path, { waitUntil: "networkidle0" });
const fill = async (p, label, value) => { const f = p.locator(`::-p-aria([name="${label}"])`); await f.fill(value); };
const press = async (p, text) => {
  const h = await p.waitForFunction((t) => [...document.querySelectorAll("dialog[open] button, dialog[open] a")].concat([...document.querySelectorAll("main button, main a")]).find((e) => e.textContent.trim() === t && !e.disabled), {}, text);
  await h.evaluate((e) => e.click());
};
const see = (p, text) => p.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), {}, text).catch(() => { throw new Error(`"${text}" did not appear on ${p.url()}`); });
const at = (p, path) => p.waitForFunction((x) => location.pathname === x, {}, path).catch(() => { throw new Error(`Expected ${path}, still on ${p.url()}`); });
const mailLink = async (to) => {
  for (let i = 0; i < 40; i++) {
    for (const f of (await readdir(env.MAIL_DIR).catch(() => [])).sort().reverse()) {
      const text = await readFile(join(env.MAIL_DIR, f), "utf8");
      const link = text.match(/http:\/\/localhost\S+/)?.[0];
      if (text.startsWith(`To: ${to}\n`) && link) return link.replace(BASE, "");
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No mail for ${to}`);
};
const audit = async (p, path) => {
  await open(p, path);
  for (const width of [1280, 768, 360]) {
    await p.setViewport({ width, height: 800 });
    await new Promise((r) => setTimeout(r, 350));
    const extra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (extra > 0) problems.push(`${path}: ${extra}px too wide at ${width}px`);
    if (!(await p.evaluate(() => "axe" in window))) await p.evaluate(axe);
    const { violations } = await p.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }));
    for (const v of violations) problems.push(`${path} at ${width}px: ${v.id}, ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  }
  await p.setViewport({ width: 1280, height: 900 });
};
const step = async (title, run) => { process.stdout.write(`${title} ... `); await run(); console.log("ok"); };

let failed = false;
try {
  const user = await pageFor(), boss = await pageFor(), demo = await pageFor();
  await step("register, confirm by email and set up a profile", async () => {
    await open(user, "/signup");
    await fill(user, "Name", "Asha Nair"); await fill(user, "Email", "asha@example.com"); await fill(user, "Password", "correct horse battery");
    await press(user, "Create account"); await see(user, "Check your inbox");
    await open(user, await mailLink("asha@example.com")); await at(user, "/onboarding");
    await press(user, "Create profile"); await see(user, "Add at least one skill");
    await fill(user, "Username", "asha-nair"); await fill(user, "College", "Test College"); await fill(user, "Graduation year", "2027");
    await fill(user, "New skill", "TypeScript"); await press(user, "Add"); await press(user, "Create profile"); await at(user, "/dashboard");
  });
  await step("create, publish and pin a project", async () => {
    await press(user, "Add a project"); await at(user, "/projects/new");
    await fill(user, "Title", "Bus Board"); await fill(user, "Summary", "Shows when the campus bus really leaves."); await fill(user, "Your role", "Everything");
    await fill(user, "Stack", "TypeScript, SQLite"); await fill(user, "Repository", "https://github.com/example/bus-board");
    await press(user, "Save draft"); await see(user, "Draft, only you"); await press(user, "Publish"); await see(user, "Request verification");
    await press(user, "Request verification"); await see(user, "Waiting for a mentor");
    await open(user, "/dashboard"); await press(user, "Pin"); await see(user, "Unpin");
  });
  await step("mentor review adds the points", async () => {
    await open(boss, "/login?next=/mentor"); await fill(boss, "Email", env.ADMIN_EMAIL); await fill(boss, "Password", env.ADMIN_PASSWORD); await press(boss, "Log in"); await at(boss, "/mentor");
    await see(boss, "Bus Board"); await fill(boss, "Feedback", "The repository matches the claims."); await press(boss, "Verify"); await see(boss, "Queue is empty");
    await open(user, "/rank"); await see(user, "Mentor-verified projects"); await see(user, "+60");
    await open(user, "/u/asha-nair"); await see(user, "Verified by Administrator"); await user.waitForFunction(() => /70\s+points/.test(document.querySelector("main header")?.innerText ?? ""), { timeout: 10000 });
  });
  await step("send an account to a mentor and get its points", async () => {
    await open(user, "/accounts"); await user.locator('::-p-aria([name="Connect LeetCode"])').click(); await fill(user, "Username", "asha-codes"); await press(user, "Get a code");
    await fill(user, "Your contest rating", "1900"); await press(user, "Send to a mentor"); await see(user, "Waiting for a mentor to confirm 1,900");
    await open(boss, "/mentor"); await see(boss, "LeetCode: asha-codes"); await fill(boss, "Feedback", "The code and rating are there."); await press(boss, "Verify"); await see(boss, "Queue is empty");
    await open(user, "/accounts"); await see(user, "Connected, 150 points");
  });
  await step("start a team and enter this week's challenge", async () => {
    await open(user, "/teams"); await press(user, "Start a team");
    await fill(user, "Team name", "Bus Crew"); await fill(user, "What are you building?", "A display for the bus stop itself."); await fill(user, "Your role", "Software"); await fill(user, "Role 1", "Hardware");
    await press(user, "Create team"); await see(user, "Stop recruiting");
    await open(user, "/challenges"); await user.$eval("article h2 a", (e) => e.click()); await press(user, "Enter this challenge");
    await fill(user, "Title", "My entry"); await fill(user, "Link to your work", "https://example.com/entry"); await press(user, "Send entry"); await see(user, "Edit your entry"); await see(user, "Your entry");
  });
  await step("privacy: leave the leaderboard, then go private", async () => {
    await open(boss, "/leaderboard/developers"); await see(boss, "Asha Nair");
    await open(user, "/settings"); await user.locator('::-p-aria([name="Main leaderboard"])').click(); await user.$$eval('#privacy button[type="submit"]', (b) => b[0].click()); await see(user, "Privacy settings saved");
    await open(boss, "/leaderboard/developers"); await see(boss, "First place is open");
    await user.evaluate(() => [...document.querySelectorAll("#privacy label")].find((l) => l.textContent.startsWith("Public profile")).click()); await user.$$eval('#privacy button[type="submit"]', (b) => b[0].click()); await new Promise((r) => setTimeout(r, 700));
    assert.equal((await fetch(`${BASE}/api/u/asha-nair`)).status, 404); assert.equal((await fetch(`${BASE}/api/badge/asha-nair.svg`)).status, 404);
  });
  await step("demo signs in without registration and stays in its limits", async () => {
    await open(demo, "/login"); await press(demo, "Try demo"); await at(demo, "/dashboard"); await see(demo, "Demo account"); await press(demo, "Join"); await see(demo, "You joined");
    await open(demo, "/admin"); await see(demo, "Not your area"); await open(demo, "/settings"); await see(demo, "cannot be changed");
    await open(demo, "/u/demo"); await press(demo, "Share"); await demo.waitForFunction(() => document.querySelector('dialog[open] img[alt^="Player card"]')?.naturalWidth === 1200);
    await demo.keyboard.press("Escape"); await demo.waitForFunction(() => !document.querySelector("dialog[open]"));
    const reset = await demo.evaluate(async () => (await fetch("/api/admin/users")).status); assert.equal(reset, 403);
  });
  await step("keyboard: skip link and menu", async () => {
    await open(demo, "/"); await demo.keyboard.press("Tab"); assert.equal(await demo.evaluate(() => document.activeElement.textContent), "Skip to content");
    await demo.focus('[aria-controls="menu"]'); await demo.keyboard.press("Enter"); await demo.waitForSelector("#menu"); await demo.keyboard.press("Escape"); await demo.waitForFunction(() => !document.querySelector("#menu"));
  });
  await step("log out", async () => { await open(user, "/"); await user.click('[aria-controls="menu"]'); await user.waitForSelector("#menu"); await user.$eval("#menu button", (e) => e.click()); await user.waitForFunction(() => document.querySelector("header")?.innerText.includes("Log in")); await open(user, "/dashboard"); await at(user, "/login"); });
  await step("accessibility and 360px width on every page", async () => {
    const data = (path) => demo.evaluate((x) => fetch(x).then((r) => r.json()), path);
    const ids = { p: (await data("/api/u/sample-tanvi")).highlights[0].id, own: (await data("/api/u/demo")).highlights[0].id, t: (await data("/api/teams")).teams[0].id, c: (await data("/api/challenges")).challenges.at(-1).id };
    for (const path of ["/", "/dashboard", "/accounts", "/rank", "/settings", "/u/demo", "/u/sample-tanvi", `/p/${ids.p}`, `/p/${ids.own}`, `/p/${ids.own}/edit`, "/projects/new", "/leaderboard/developers", "/leaderboard/designers", "/teams", `/teams/${ids.t}`, "/challenges", `/challenges/${ids.c}`, "/recruiters", "/credits", "/nowhere"]) await audit(demo, path);
    for (const path of ["/mentor", "/admin"]) await audit(boss, path);
    for (const path of ["/", "/leaderboard/developers?sample=1", "/login", "/signup", "/forgot", "/reset?token=x", "/verify", "/recruiters/confirm"]) await audit(user, path);
  });
  assert.deepEqual(problems, []);
  console.log("All browser checks passed.");
} catch (e) {
  failed = true;
  console.error("\nFAILED:", e.message);
  for (const c of browser.browserContexts()) for (const p of await c.pages()) console.error(`--- ${p.url()}\n${await p.evaluate(() => [...document.querySelectorAll('[role="alert"], [role="status"], [aria-invalid] ~ p')].map((x) => x.textContent).join("\n")).catch(() => "")}`);
  if (problems.length) console.error(problems.join("\n"));
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
