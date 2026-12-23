# Rankerrrz: design system, schema and page plan

## 1. Design system

Tokens live in `client/src/index.css`. Drawn assets live in `shared/`, so the website, the PNG cards and the README badge all use the same emblem.

| Token | Hex | Use | Contrast on navy / panel |
| --- | --- | --- | --- |
| `red` | `#FF4655` | Actions, current user, the last step of anything | 5.3 / 4.5 |
| `navy` | `#0F1923` | Page | |
| `panel` | `#1B2733` | Raised surfaces, inputs | |
| `bone` | `#ECE8E1` | Text, high-contrast blocks | 14.4 / 12.3 |
| `grey` | `#8B978F` | Secondary text | 5.9 / 5.0 |
| `teal` | `#17DEA6` | Success and verified only | 10.1 / 8.6 |

Off-white on red is only 2.7:1, so text on red is always navy. This is why button labels change colour as the red fill arrives.

- **Type:** Teko 600 uppercase for headings and rank numbers. Barlow Condensed 600 for navigation, buttons and labels. Barlow for reading.
- **Shape:** one 12px clipped corner, 1px dividers, corner brackets only on the main object of a page. No radius, shadow, blur or gradient.
- **Motif:** three ascending slabs, for the three r's. It is the logo, the podium, the default banner and the hero.
- **Grid:** 12 columns, deliberately uneven (7/5 and 8/4). 1320px maximum, 16px gutters at 360px.
- **Motion:** angled wipe, 220ms, on route change and button hover. Removed under `prefers-reduced-motion`.

### Ranks (original names and emblems)

| Tier | From | Emblem |
| --- | --- | --- |
| Recruit | 0 | One chevron |
| Maker | 60 | Two stacked chevrons |
| Builder | 150 | Offset blocks |
| Specialist | 280 | Split blade |
| Architect | 450 | Hexagon with a keystone |
| Principal | 650 | Winged shield |
| Legend | 900 | Three slabs inside a faceted star |

## 2. Data model

Full schema: `server/prisma/schema.prisma`.

```
College 1-n User 1-n Session, Token, Upload, UserSkill n-1 Skill
User 1-n Project 1-n ProjectImage
           Project n-n User   via ProjectMember (INVITED -> ACCEPTED)
User 1-n Achievement          self-reported until a Review approves it
User 1-n Review               PROJECT | ACHIEVEMENT | PORTFOLIO, decided by a mentor
User n-n User                 via Endorsement (requires a shared Project)
User 1-n ConnectedAccount     GITHUB | CODEFORCES, one owner per external account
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
| `/rank` | Signed in | Explain my rank |
| `/u/:username` | Public | Player card and showcase |
| `/p/:id`, `/projects/new`, `/p/:id/edit` | Public / owner | Project or case study |
| `/leaderboard/:track` | Public | Developers and designers, with filters |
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
