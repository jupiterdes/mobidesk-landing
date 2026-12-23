import { join } from "node:path";
import PDFDocument from "pdfkit";
import type { User } from "../generated/client";
import { BRAND } from "../../../shared/brand";
import { env } from "./env";
import { FONT_DIR } from "./card";
import type { Profile } from "./view";

const INK = "#111111";
const MUTED = "#444444";
const month = (d: Date) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** One column, real text, standard headings and no tables or images, so parsers read it in order. */
export function resumePdf(p: Profile, account: User): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 48, bottom: 48, left: 54, right: 54 }, tagged: true, lang: "en", displayTitle: true, info: { Title: `${account.name} - Resume`, Author: account.name, Creator: BRAND } });
  for (const [name, file] of [["body", "Barlow-400"], ["bold", "Barlow-600"], ["deva", "NotoSansDevanagari-400"]] as const) doc.registerFont(name, join(FONT_DIR, `${file}.ttf`));
  const done = new Promise<Buffer>((ok, fail) => {
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c)).on("end", () => ok(Buffer.concat(chunks))).on("error", fail);
  });

  const write = (text: string, face: "body" | "bold", size: number, color = INK, options: PDFKit.Mixins.TextOptions = {}) => {
    const runs = text.match(/[\u0900-\u097F]+|[^\u0900-\u097F]+/g) ?? [" "];
    runs.forEach((run, i) => doc.font(/[\u0900-\u097F]/.test(run) ? "deva" : face).fontSize(size).fillColor(color).text(run, { ...options, continued: i < runs.length - 1 || !!options.continued }));
  };
  const heading = (t: string) => {
    if (doc.y > doc.page.height - 120) doc.addPage();
    doc.moveDown(0.8);
    write(t.toUpperCase(), "bold", 11);
    const y = doc.y + 1;
    doc.moveTo(54, y).lineTo(doc.page.width - 54, y).lineWidth(0.7).strokeColor(INK).stroke();
    doc.y = y + 5;
  };
  const item = (title: string, right: string, sub?: string) => {
    if (doc.y > doc.page.height - 100) doc.addPage();
    write(right ? `${title} | ${right}` : title, "bold", 10.5);
    if (sub) write(sub, "body", 10, MUTED);
  };

  write(account.name, "bold", 21);
  if (account.headline) write(account.headline, "body", 11.5, MUTED);
  write([account.email, `${env.APP_URL}/u/${account.username}`, ...p.accounts.flatMap((a) => a.url ?? [])].join(" | "), "body", 9.5, MUTED);

  if (account.isSample) write("Sample data. This person and their work are invented.", "body", 9.5, MUTED);

  if (account.bio) { heading("Summary"); write(account.bio, "body", 10); }
  if (p.user.college) {
    heading("Education");
    item(p.user.college, account.batch ? `Class of ${account.batch}` : "", account.course || undefined);
  }
  if (p.skills.length) { heading("Skills"); write(p.skills.map((s) => s.name).join(", "), "body", 10); }
  if (p.projects.length) {
    heading("Projects");
    for (const x of p.projects.slice(0, 6)) {
      const mine = x.members.find((m) => m.username === account.username);
      item(x.title, x.publishedAt ? month(x.publishedAt) : "", mine?.role || x.role);
      write(x.summary, "body", 10);
      if (x.outcome) write(`Outcome: ${x.outcome.slice(0, 400)}`, "body", 10);
      if (x.stack.length) write(`Tools: ${x.stack.join(", ")}`, "body", 10);
      const links = [x.liveUrl, x.repoUrl, x.prototypeUrl].filter(Boolean).join(" | ");
      if (links) write(links, "body", 9.5, MUTED);
      if (x.verified) write(`Verified by ${x.verified.by}, ${month(x.verified.at)}`, "body", 9.5, MUTED);
      doc.moveDown(0.5);
    }
  }
  if (p.achievements.length) {
    heading("Achievements");
    for (const a of p.achievements) {
      item(a.title, month(a.date), `${a.issuer}. ${a.verified ? `Verified by ${a.verified.by}, ${month(a.verified.at)}` : "Self-reported"}`);
      doc.moveDown(0.3);
    }
  }
  doc.end();
  return done;
}
