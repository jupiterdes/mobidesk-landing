# Rankerrrz: design system, schema and page plan

## 1. Design system

Tokens live in `client/src/index.css`. Drawn assets live in `shared/`, so the website, the PNG cards and the README badge all use the same artwork.

| Token | Hex | Use |
| --- | --- | --- |
| `void` | `#0B1020` | Page |
| `panel` | `#151C31` | Raised surfaces, inputs |
| `line` | `#2B3554` | Dividers, orbits, empty bars |
| `star` | `#F3F0E6` | Text |
| `dust` | `#9DA7C1` | Secondary text |
| `sun` | `#FFC857` | The one main action, points, first place |
| `aurora` | `#6EE0B4` | Verified and success only |
| `coral` | `#FF8A70` | Errors |

- **Idea:** you are the sun, and every platform you use is a planet around you. The orbit map is the hero and appears on every profile with three or more accounts, where the best platforms are closest and largest.
- **Logo:** one sun and three planets, for the three r's.
- **Type:** Unbounded 600 for headings. Onest for everything else.
- **Shape:** flat circles, 12 and 20px corners, 1px dividers. No glow, blur, gradient or glass.
- **Stars:** behind the landing hero and the 404 page. On other pages they stay in the side margins, clear of text.
- **Motion:** planets travel to their place once, in 1.5 seconds. Pages rise 8px. Both are removed under `prefers-reduced-motion`.
- **Platform marks:** our own planets with initials. No company logos are used.

### Levels

Stardust 0, Meteor 100, Moon 250, Planet 450, Star 750, Nova 1100, Galaxy 1600. Each emblem is a body in space, and its rim gains one lit mark per level.

### Badges

Eleven, each in bronze, silver and gold, defined in `shared/badges.ts` and counted by `server/src/lib/badges.ts` from stored records.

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
