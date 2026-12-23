import type { Tier } from "../../../shared/ranks";
import type { Rule } from "../../../shared/scoring";
import type { Section } from "../../../shared/schemas";

export type Track = "DEVELOPER" | "DESIGNER";
export interface Card { username: string; name: string; headline: string; track: Track; batch: number | null; college: string | null; avatar: string | null; isSample: boolean }
export interface Me extends Card { email: string; role: "STUDENT" | "MENTOR" | "ADMIN"; isDemo: boolean; onboarded: boolean }
export interface Config { features: { demo: boolean; email: boolean; github: boolean; ai: boolean }; season: { name: string; slug: string; endsAt: string } }
export interface Verified { at: string; by: string }
export interface Standing { score: number; tier: Tier; season: string; rank: { position: number; total: number } | null }
export interface Project {
  id: string; kind: Track; title: string; summary: string; description: string; role: string; stack: string[]; liveUrl: string | null; repoUrl: string | null; prototypeUrl: string | null;
  problem: string; process: string; outcome: string; cover: string | null; coverId: string | null; beforeId: string | null; afterId: string | null; before: string | null; after: string | null;
  images: { uploadId: string; url: string; alt: string; width: number; height: number }[]; status: "DRAFT" | "PUBLISHED"; pin: number | null; publishedAt: string | null; hidden: boolean; verified: Verified | null;
  owner: Card; isOwner: boolean; members: (Card & { role: string; status: "INVITED" | "ACCEPTED"; isOwner: boolean })[];
  pending?: boolean; feedback?: Feedback | null;
}
export interface Feedback { model: string; content: { strengths: string[]; improvements: string[]; nextStep: string }; createdAt: string }
export interface Achievement { id: string; title: string; issuer: string; date: string; description: string; evidenceUrl: string | null; verified: Verified | null; pending?: boolean }
export interface Account { provider: string; handle: string; value: number; points: number; checkedBy: string | null; connectedAt: string; refreshedAt: string; current: boolean; url: string | null }
export interface BadgeCount { id: string; count: number; level: number }
export interface Accounts { track: Track; isDemo: boolean; accounts: Account[]; reviews: { provider: string; handle: string; claim: number; code: string; status: "PENDING" | "REJECTED"; feedback: string }[] }
export interface Profile {
  user: Card & { bio: string; course: string; banner: string; visibility: "PUBLIC" | "PRIVATE"; openToRecruiters: boolean; role: Me["role"]; joined: string };
  standing: Standing; sections: Section[]; highlights: Project[]; projects: Project[]; achievements: Achievement[]; accounts: Account[]; badges: BadgeCount[];
  skills: { id: string; name: string; level: number; endorsements: { by: string; username: string | null; project: string; mine: boolean }[] }[];
  seasons: { name: string; score: number; tier: Tier; rank: number | null; total: number | null; track: Track }[];
  viewer: { isOwner: boolean; canEndorse: boolean; sharedProject: string | null };
}
export interface BoardRow extends Card { rank: number; score: number; delta: number | null; tier: Tier; accounts: Pick<Account, "provider" | "value" | "points">[] }
export interface Board { sample: boolean; season: { name: string; slug: string; closed: boolean }; page: number; size: number; total: number; rows: BoardRow[]; me: BoardRow | null }
export interface Filters { colleges: { name: string; slug: string }[]; batches: number[]; skills: { name: string; slug: string }[]; seasons: { name: string; slug: string }[]; platforms: string[] }
export interface Slot { id: string; role: string; skill: string; user: Card | null; isOwner: boolean }
export interface TeamRequest { id: string; kind: "APPLICATION" | "INVITE"; slotId: string; message: string; user: Card; mine: boolean }
export interface Team { id: string; name: string; pitch: string; goal: string; status: "OPEN" | "CLOSED"; createdAt: string; owner: Card; isOwner: boolean; isMember: boolean; slots: Slot[]; requests?: TeamRequest[] }
export type Phase = "upcoming" | "open" | "closed";
export interface ChallengeCard { id: string; kind: "CODING" | "DESIGN"; title: string; brief: string; startsAt: string; endsAt: string; phase: Phase; entries: number; winners: { place: number; title: string; user: Card }[] }
export interface Entry { id: string; title: string; url: string; notes: string; imageId: string | null; image: string | null; user: Card; mine: boolean; placement: number | null; picked: Verified | null }
export interface ChallengeDetail extends Omit<ChallengeCard, "entries" | "winners"> { requirements: string[]; setBy: string | null; entries: Entry[]; sample: boolean }
export interface Dashboard {
  standing: Standing; projects: Project[]; achievements: Achievement[];
  reviews: { id: string; kind: string; status: "PENDING" | "APPROVED" | "REJECTED"; title: string; score: number | null; feedback: string; reviewer: string | null; createdAt: string; decidedAt: string | null }[];
  contacts: { id: string; name: string; company: string; email: string; message: string; createdAt: string }[];
  projectInvites: { projectId: string; title: string; role: string; from: Card }[];
  teamInvites: { id: string; teamId: string; team: string; role: string; message: string; from: Card }[];
  applications: { id: string; teamId: string; team: string; role: string; message: string; from: Card }[];
  teams: { id: string; name: string; filled: number; size: number; isOwner: boolean }[];
  nextSteps: { text: string; points: number | null; remaining: number; href: string }[];
}
export interface ScoreInfo { season: { name: string; endsAt: string }; score: number; standing: Standing; rules: (Rule & { earned: number; remaining: number; lines: { label: string; points: number; at: string }[] })[] }
export interface Settings extends Omit<Card, "college"> {
  college: string; email: string; bio: string; course: string; banner: string; avatarId: string | null; visibility: "PUBLIC" | "PRIVATE"; showCollege: boolean; showAccounts: boolean; openToRecruiters: boolean;
  leftBoards: string[]; sections: Section[]; skills: { name: string; level: number }[]; isDemo: boolean;
}
export interface Upload { id: string; url: string; width: number; height: number }
