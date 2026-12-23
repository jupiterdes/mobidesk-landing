import { z } from "zod";
import { BANNERS } from "./banners";

const text = (max: number, min = 0) =>
  z.string().trim().min(min, min ? (min === 1 ? "Required" : `Use at least ${min} characters`) : undefined).max(max, `Keep this under ${max} characters`);

/** Only http(s) links, so a stored link can never run script. */
export const url = z.string().trim().max(500).refine((v) => {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") && !u.username;
  } catch {
    return false;
  }
}, "Enter a full link starting with https://");
const optionalUrl = z.union([z.literal("").transform(() => null), z.null(), url]).default(null);
const id = z.string().min(1).max(40);
const optionalId = id.nullable().default(null);

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));
export const password = z.string().min(10, "Use at least 10 characters").max(128, "Keep this under 128 characters");
export const username = z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,22})[a-z0-9]$/, "3 to 24 letters, numbers or hyphens, starting and ending with a letter or number");
const track = z.enum(["DEVELOPER", "DESIGNER"]);

export const registerSchema = z.object({ name: text(60, 2), email, password });
export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(128) });
export const emailSchema = z.object({ email });
export const tokenSchema = z.object({ token: z.string().min(20).max(200) });
export const resetSchema = tokenSchema.extend({ password });
export const changePasswordSchema = z.object({ current: z.string().min(1, "Enter your current password").max(128), password });
export const changeEmailSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(128) });
export const deleteAccountSchema = z.object({ password: z.string().min(1, "Enter your password").max(128) });

export const skillsSchema = z.array(z.object({ name: text(40, 1), level: z.number().int().min(1).max(100) })).max(12)
  .refine((s) => new Set(s.map((x) => x.name.toLowerCase())).size === s.length, "Each skill can appear once");

export const SECTION_IDS = ["accounts", "badges", "highlights", "projects", "skills", "achievements", "seasons"] as const;
export type SectionId = (typeof SECTION_IDS)[number];
export const SECTION_NAMES: Record<SectionId, string> = {
  badges: "Badges", highlights: "Highlights", skills: "Skills", achievements: "Achievements", projects: "Projects", seasons: "Past seasons", accounts: "Platform ranks",
};
export interface Section { id: SectionId; visible: boolean }
export const DEFAULT_SECTIONS: Section[] = SECTION_IDS.map((s) => ({ id: s, visible: true }));
export const sectionsSchema = z.array(z.object({ id: z.enum(SECTION_IDS), visible: z.boolean() })).length(SECTION_IDS.length)
  .refine((s) => new Set(s.map((x) => x.id)).size === s.length, "Each section can appear once");

const batch = z.number().int().min(2000).max(2040);
const banner = z.string().refine((b) => b in BANNERS, "Choose one of the listed banners");
export const onboardingSchema = z.object({ username, track, college: text(100, 2), batch, course: text(80), headline: text(100), skills: skillsSchema.min(1, "Add at least one skill") });
export const profileSchema = z.object({
  name: text(60, 2), username, headline: text(100), bio: text(600), track, college: text(100, 2), batch, course: text(80), banner, avatarId: optionalId, skills: skillsSchema,
}).partial();
export const BOARDS = ["OVERALL", "COLLEGE", "BATCH", "SKILL", "IMPROVED", "PLATFORM"] as const;
export const privacySchema = z.object({
  visibility: z.enum(["PUBLIC", "PRIVATE"]), showCollege: z.boolean(), showAccounts: z.boolean(), openToRecruiters: z.boolean(),
  leftBoards: z.array(z.enum(BOARDS)).max(BOARDS.length), sections: sectionsSchema,
}).partial();

export const projectSchema = z.object({
  kind: track, title: text(80, 2), summary: text(200, 10), description: text(4000), role: text(120, 2),
  stack: z.array(text(30, 1)).max(15), liveUrl: optionalUrl, repoUrl: optionalUrl, prototypeUrl: optionalUrl,
  problem: text(3000), process: text(5000), outcome: text(3000),
  coverId: optionalId, beforeId: optionalId, afterId: optionalId,
  images: z.array(z.object({ uploadId: id, alt: text(160, 3) })).max(10),
}).superRefine((p, ctx) => {
  if (!!p.beforeId !== !!p.afterId) ctx.addIssue({ code: "custom", path: ["afterId"], message: "Add both images or neither" });
});
export type ProjectInput = z.infer<typeof projectSchema>;
export const memberSchema = z.object({ username, role: text(80, 2) });
export const pinsSchema = z.object({ ids: z.array(id).max(3, "Pin up to three projects").refine((i) => new Set(i).size === i.length) });

export const achievementSchema = z.object({ title: text(120, 3), issuer: text(100, 2), date: z.iso.date("Choose a date"), evidenceUrl: optionalUrl, description: text(500) });
export const reviewRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("PROJECT"), id, note: text(500).default("") }),
  z.object({ kind: z.literal("ACHIEVEMENT"), id, note: text(500).default("") }),
  z.object({ kind: z.literal("PORTFOLIO"), url, note: text(500).default("") }),
]);
export const reviewDecisionSchema = z.object({
  approve: z.boolean(), score: z.number().int().min(0).max(10_000_000).nullable().default(null), feedback: text(1500, 5),
});
export const endorseSchema = z.object({ skillId: id });

export const teamSchema = z.object({
  name: text(60, 2), pitch: text(400, 10), goal: text(120),
  myRole: text(40, 2),
  slots: z.array(z.object({ role: text(40, 2), skill: text(40).default("") })).min(1, "Add at least one open role").max(7),
});
export const applySchema = z.object({ slotId: id, message: text(300).default("") });
export const inviteSchema = applySchema.extend({ username });

export const challengeSchema = z.object({
  kind: z.enum(["CODING", "DESIGN"]), title: text(80, 3), brief: text(2000, 20), requirements: z.array(text(200, 3)).min(1, "Add at least one requirement").max(8),
  startsAt: z.iso.date("Choose a date"), endsAt: z.iso.date("Choose a date"),
}).refine((c) => c.endsAt > c.startsAt, { path: ["endsAt"], message: "End after the start date" });
export const entrySchema = z.object({ title: text(80, 2), url, notes: text(800), imageId: optionalId });
export const winnersSchema = z.object({ winners: z.array(z.object({ entryId: id, place: z.number().int().min(1).max(3) })).max(3)
  .refine((w) => new Set(w.map((x) => x.place)).size === w.length && new Set(w.map((x) => x.entryId)).size === w.length, "Give each place to a different entry") });

export const contactSchema = z.object({ name: text(60, 2), company: text(80, 2), email, message: text(1500, 20) });
export const handleSchema = z.object({ handle: text(60, 1) });
/** Only accounts without an official API need the member to state a number. */
export const claimSchema = z.object({ value: z.number("Enter a number").int("Use a whole number").min(0).max(10_000_000).optional() });

export const adminUserSchema = z.object({ role: z.enum(["STUDENT", "MENTOR", "ADMIN"]).optional(), suspended: z.boolean().optional() });
