import { Router, type Request, type Response } from "express";
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema, DEFAULT_SECTIONS, emailSchema, loginSchema, registerSchema, resetSchema, tokenSchema } from "../../../shared/schemas";
import { checkPassword, claimToken, csrfToken, endSession, hashPassword, issueToken, noDemo, requireUser, startSession } from "../lib/auth";
import { db } from "../lib/db";
import { DEMO_EMAIL, ensureDemo } from "../lib/demo";
import { env } from "../lib/env";
import { ApiError, body } from "../lib/http";
import type { Limits } from "../lib/limits";
import { sendMail, sendMailQuietly } from "../lib/mail";
import { removeUserFiles } from "../lib/upload";
import { cardInclude, cardOf } from "../lib/view";

const HOUR = 60;
export function authRoutes(limits: Limits) {
  const r = Router();

  const session = async (req: Request, res: Response, userId?: string) => {
    const user = userId ? await db.user.findUnique({ where: { id: userId }, include: cardInclude }) : null;
    return { csrf: csrfToken(req, res), ...(env.HEADER_SESSIONS && { session: req.sessionToken ?? "" }), user: user && { ...cardOf(user), email: user.email, role: user.role, isDemo: user.isDemo, onboarded: !!user.onboardedAt } };
  };
  r.get("/me", async (req, res) => void res.json(await session(req, res, req.user?.id)));

  const verifyMail = async (user: { id: string; email: string; name: string }) => {
    const token = await issueToken("VERIFY_EMAIL", user.id, 24 * HOUR);
    sendMailQuietly({ to: user.email, subject: "Confirm your email", lines: [`Hi ${user.name},`, "Confirm this address to start your profile. The link works once and expires in 24 hours."], action: { label: "Confirm email", path: `/verify?token=${token}` } });
  };

  // The answer is the same whether or not the address is registered.
  r.post("/register", limits.auth, async (req, res) => {
    const input = body(registerSchema, req);
    const passwordHash = await hashPassword(input.password);
    const existing = await db.user.findUnique({ where: { email: input.email } });
    if (!existing) await verifyMail(await db.user.create({ data: { name: input.name, email: input.email, passwordHash, sections: DEFAULT_SECTIONS as object[] } }));
    else if (!existing.isSample && !existing.emailVerifiedAt) await verifyMail(existing);
    else if (!existing.isSample) sendMailQuietly({ to: existing.email, subject: "You already have an account", lines: ["Someone tried to sign up with this address, which already has an account.", "If that was you, log in or reset your password. Otherwise ignore this email."], action: { label: "Log in", path: "/login" } });
    res.status(202).json({ ok: true });
  });
  r.post("/resend", limits.auth, async (req, res) => {
    const user = await db.user.findUnique({ where: { email: body(emailSchema, req).email } });
    if (user && !user.emailVerifiedAt && !user.isSample) await verifyMail(user);
    res.status(202).json({ ok: true });
  });

  r.post("/verify", limits.auth, async (req, res) => {
    const { token } = body(tokenSchema, req);
    const verify = await claimToken("VERIFY_EMAIL", token);
    const change = verify ? null : await claimToken("CHANGE_EMAIL", token);
    const row = verify ?? change;
    if (!row) throw new ApiError(400, "TOKEN", "This link has expired or was already used. Request a new one.");
    if (change) {
      const { email } = change.data as { email: string };
      if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, "CONFLICT", "That address is already in use.");
      await db.user.update({ where: { id: row.userId }, data: { email } });
      await db.session.deleteMany({ where: { userId: row.userId } });
      sendMailQuietly({ to: change.user.email, subject: "Your email address was changed", lines: ["The email address on your account was changed. If this was not you, contact an administrator right away."] });
    } else await db.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } });
    await startSession(req, res, row.userId);
    res.json(await session(req, res, row.userId));
  });

  r.post("/login", limits.auth, async (req, res) => {
    const { email, password } = body(loginSchema, req);
    const user = await db.user.findUnique({ where: { email } });
    const ok = await checkPassword(user?.passwordHash, password);
    if (!user || !ok || user.suspendedAt || (user.isSample && !(user.isDemo && env.ENABLE_DEMO))) throw new ApiError(401, "LOGIN", "That email and password do not match.");
    if (!user.emailVerifiedAt) throw new ApiError(403, "UNVERIFIED", "Confirm your email before logging in.");
    await startSession(req, res, user.id);
    res.json(await session(req, res, user.id));
  });
  r.post("/demo", limits.auth, async (req, res) => {
    if (!env.ENABLE_DEMO) throw new ApiError(404, "NOT_FOUND", "The demo account is switched off.");
    await ensureDemo();
    const user = await db.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
    await startSession(req, res, user.id);
    res.json(await session(req, res, user.id));
  });
  r.post("/logout", async (req, res) => {
    await endSession(req, res);
    res.json(await session(req, res));
  });

  r.post("/forgot", limits.auth, async (req, res) => {
    const user = await db.user.findUnique({ where: { email: body(emailSchema, req).email } });
    if (user && !user.isSample && !user.suspendedAt) {
      const token = await issueToken("RESET_PASSWORD", user.id, HOUR);
      sendMailQuietly({ to: user.email, subject: "Reset your password", lines: ["Use this link to choose a new password. It works once and expires in one hour.", "If you did not ask for this, ignore the email. Your password stays the same."], action: { label: "Choose a new password", path: `/reset?token=${token}` } });
    }
    res.status(202).json({ ok: true });
  });
  r.post("/reset", limits.auth, async (req, res) => {
    const { token, password } = body(resetSchema, req);
    const passwordHash = await hashPassword(password);
    const row = await claimToken("RESET_PASSWORD", token);
    if (!row) throw new ApiError(400, "TOKEN", "This link has expired or was already used. Request a new one.");
    // Reaching the inbox also proves the address.
    await db.user.update({ where: { id: row.userId }, data: { passwordHash, emailVerifiedAt: row.user.emailVerifiedAt ?? new Date() } });
    await db.session.deleteMany({ where: { userId: row.userId } });
    await startSession(req, res, row.userId);
    res.json(await session(req, res, row.userId));
  });

  const confirm = async (stored: string, given: string, field: string) => {
    if (!(await checkPassword(stored, given))) throw new ApiError(400, "INVALID", "Check the highlighted fields.", { [field]: "That is not your current password" });
  };
  r.post("/password", requireUser, noDemo, limits.auth, async (req, res) => {
    const { current, password } = body(changePasswordSchema, req);
    await confirm(req.user!.passwordHash, current, "current");
    await db.user.update({ where: { id: req.user!.id }, data: { passwordHash: await hashPassword(password) } });
    await db.session.deleteMany({ where: { userId: req.user!.id } });
    await startSession(req, res, req.user!.id);
    res.json(await session(req, res, req.user!.id));
  });
  r.post("/email", requireUser, noDemo, limits.auth, async (req, res) => {
    const { email, password } = body(changeEmailSchema, req);
    await confirm(req.user!.passwordHash, password, "password");
    if (!(await db.user.findUnique({ where: { email } }))) {
      const token = await issueToken("CHANGE_EMAIL", req.user!.id, HOUR, { email });
      await sendMail({ to: email, subject: "Confirm your new email", lines: ["Confirm this address to use it for your account. The link expires in one hour."], action: { label: "Confirm new email", path: `/verify?token=${token}` } });
    }
    res.status(202).json({ ok: true });
  });
  r.post("/delete", requireUser, noDemo, limits.auth, async (req, res) => {
    await confirm(req.user!.passwordHash, body(deleteAccountSchema, req).password, "password");
    if (req.user!.role === "ADMIN" && (await db.user.count({ where: { role: "ADMIN", suspendedAt: null } })) <= 1) throw new ApiError(409, "CONFLICT", "You are the only admin. Give someone else the role first.");
    await removeUserFiles(req.user!.id);
    await db.user.delete({ where: { id: req.user!.id } });
    await endSession(req, res);
    res.json(await session(req, res));
  });
  return r;
}
