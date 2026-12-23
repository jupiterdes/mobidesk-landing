# Rankerrrz: design system, schema and page plan

## 1. Design system

Tokens live in `client/src/index.css` and, for generated images, in `shared/brand.ts`. Photos live in `client/public/space`, logos in `shared/logos.ts`. The website and the PNG cards use the same files.

| Token | Hex | Use |
| --- | --- | --- |
| `void` | `#000000` | Page. True black, so the photos have no visible edge |
| `panel` | `#111112` | Raised surfaces, inputs |
| `line` | `#2A2A2C` | Dividers, empty bars |
| `star` | `#F5F4F0` | Text and the main button |
| `dust` | `#A2A1A0` | Secondary text |
| `sun` | `#EBD5A3` | The one accent, from Saturn's cloud tops: top three, the current user, points |
| `aurora` | `#8FD6AC` | Verified and success only |
| `coral` | `#FF9C85` | Errors |

- **Idea:** real space, not drawings of it. Photos carry the look and everything around them stays quiet.
- **Colour:** black, white and one cream. All other colour comes from photos and platform logos.
- **Type:** Onest only. Size and space make the hierarchy.
- **Shape:** 6, 10 and 14px corners, 1px dividers, few boxes. No glow, blur or glass. The only gradient is the fade at the bottom of a profile photo.
- **Motion:** pages fade in over 180ms, removed under `prefers-reduced-motion`.
- **Platform logos:** the official marks in their own colours, always with the name beside them or read to screen readers. Black marks are shown in white. They name the platform and do not suggest a partnership.

### Levels

Stardust 0, Meteor 100, Moon 250, Planet 450, Star 750, Nova 1100, Galaxy 1600. Each is a round photo of the real thing: Carina Nebula, Bennu, the Moon, Saturn, the Sun, the Crab Nebula and the Whirlpool Galaxy.

### Badges

Eleven details from the same photos, each in a bronze, silver or gold frame, defined in `shared/badges.ts` and counted by `server/src/lib/badges.ts` from stored records.

### Platforms

`shared/platforms.ts` lists fifteen platforms, their levels and what each level is worth (10 to 250 points, rising in a straight line between levels).

- **Automatic**, through official APIs: Codeforces, Codewars, GitHub, Stack Overflow, DEV. Refreshed daily.
- **Confirmed by a mentor**, because no official API is open to us: LeetCode, CodeChef, AtCoder, Topcoder, HackerRank, GeeksforGeeks, Kaggle, Hugging Face, Behance, Dribbble. These need a new check each season. Nothing is scraped.

## 2. Data model

Full schema: `server/prisma/schema.prisma`.

```
College 1-n User 1-n Session, Token, Upload, UserSkill n-1 Skill
User 1-n Project 1-n ProjectImage
           Project n-n User   via ProjectMember (INVITED -> ACCEPTED)
User 1-n Achievement          self-reported until a Review approves it
User 1-n Review               PROJECT | ACHIEVEMENT | PORTFOLIO | ACCOUNT, decided by a mentor
User n-n User                 via Endorsement (requires a shared Project)
User 1-n ConnectedAccount     any platform id, one owner per external account
Season 1-n SeasonScore, ScoreLine n-1 User
Team 1-n TeamSlot n-1 User    TeamRequest = APPLICATION | INVITE
Challenge 1-n ChallengeEntry  placement 1..3 picked by a mentor
Project 1-n AiFeedback        never read by scoring
User 1-n ContactRequest       delivered only after the sender confirms their email
AuditLog, AppState
```

Three decisions shape the rest:

1. **Scores are derived.** `recomputeScore()` rebuilds a user's `ScoreLine` rows from source records. Points cannot be granted twice, and revoking a verification removes its points.
2. **Sample data is a separate world.** Sample accounts never appear on real leaderboards, teams or recruiter lists. The demo user only sees and touches the sample world.
3. **Editing verified work clears the verification.** A mentor's approval applies to what they saw.

## 3. Pages

| Path | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Headline, hero, live board preview, one primary button |
| `/signup` `/login` `/forgot` `/reset` `/verify` | Public | Account access and "Try demo" |
| `/onboarding` | Signed in | Username, track, college, skills |
| `/dashboard` | Signed in | Rank, invites, own work, next steps |
| `/accounts` | Signed in | Connect, update and disconnect platforms |
| `/rank` | Signed in | Explain my rank |
| `/u/:username` | Public | Player card and showcase |
| `/p/:id`, `/projects/new`, `/p/:id/edit` | Public / owner | Project or case study |
| `/leaderboard/:track` | Public | Developers and designers, with search, filters and one ranking per platform |
| `/teams`, `/teams/:id` | Public / members | Team finder and lobby |
| `/challenges`, `/challenges/:id` | Public | Weekly briefs, gallery, winners |
| `/recruiters` | Public | Verified work from people who opted in |
| `/settings` | Signed in | Profile, privacy, accounts, security |
| `/mentor` | Mentor, admin | Review queue and winner picks |
| `/admin` | Admin | Users, content, challenges, audit log |
| `/credits`, `*` | Public | Asset licences, 404 |

## 4. Build order

1. Design system, accounts, profile, projects, player card, leaderboard, demo.
2. Connected accounts, mentor review, team finder, seasons, challenges.
3. Resume, badge, recruiter view, AI feedback.
