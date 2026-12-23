import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { BRAND, C, esc } from "../../../shared/brand";
import { env } from "./env";

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

interface Mail {
  to: string;
  subject: string;
  lines: string[];
  action?: { label: string; path: string };
  replyTo?: string;
}

/** Sends through SMTP, or writes the message to MAIL_DIR when no SMTP server is set. */
export async function sendMail({ to, subject, lines, action, replyTo }: Mail) {
  const link = action && env.APP_URL + action.path;
  const text = [`${BRAND}`, "", ...lines, ...(link ? ["", `${action.label}: ${link}`] : [])].join("\n");
  const html = `<!doctype html><body style="margin:0;background:${C.navy};color:${C.bone};font-family:Arial,sans-serif;padding:32px 16px"><div style="max-width:520px;margin:auto;border-left:4px solid ${C.red};background:${C.panel};padding:28px"><p style="margin:0 0 20px;font-size:22px;font-weight:bold;text-transform:uppercase;letter-spacing:1px">${BRAND}</p>${lines.map((l) => `<p style="line-height:1.5;margin:0 0 14px;white-space:pre-line">${esc(l)}</p>`).join("")}${link ? `<p style="margin:24px 0"><a href="${esc(link)}" style="background:${C.red};color:${C.navy};font-weight:bold;padding:13px 22px;text-decoration:none;display:inline-block">${esc(action.label)}</a></p><p style="font-size:12px;color:${C.grey};word-break:break-all">${esc(link)}</p>` : ""}</div></body>`;
  if (transport) {
    await transport.sendMail({ from: env.MAIL_FROM, to, subject: `${subject} | ${BRAND}`, text, html, replyTo });
    return;
  }
  await mkdir(env.MAIL_DIR, { recursive: true });
  const file = join(env.MAIL_DIR, `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.txt`);
  await writeFile(file, `To: ${to}\nSubject: ${subject} | ${BRAND}\n${replyTo ? `Reply-To: ${replyTo}\n` : ""}\n${text}\n`);
  if (env.NODE_ENV !== "test") console.log(`Mail not sent (no SMTP_URL). Saved to ${file}`);
}

/** For flows that must not fail, or reveal anything, when the mail server is down. */
export const sendMailQuietly = (mail: Mail) => void sendMail(mail).catch((e) => console.error("Mail failed:", e?.message));
