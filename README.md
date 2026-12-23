# Rankerrrz

A web app where college developers and designers bring their ranks from fifteen platforms into one profile and one leaderboard, show their work and find teammates.

React, TypeScript, Vite and Tailwind in `client/`. Node.js, Express, PostgreSQL and Prisma in `server/`. Code used by both, such as scoring rules, validation and platform logos, is in `shared/`.

## Run it

You need Node.js 20.19 or newer and PostgreSQL 15 or newer.

```bash
npm install
cp .env.example .env         # then set SESSION_SECRET, DEMO_PASSWORD, ADMIN_EMAIL and ADMIN_PASSWORD
docker compose up -d         # PostgreSQL on port 5433. Without Docker on Linux x64: npm run db:local (keep it running)
npm run db:generate
npm run db:migrate
npm run db:seed              # creates the first admin and the sample data. Safe to run again
npm run dev                  # http://localhost:5173
```

Select **Try demo** on the login page to look around without registering.

Without `SMTP_URL`, emails are written to `.mail/` as text files. Open the newest one to find a confirmation or reset link.

### Production

```bash
npm run build && npm run db:migrate && npm start
```

One process serves the API and the website on `PORT`. Set `NODE_ENV=production`, an `https://` `APP_URL`, `SMTP_URL`, `TRUST_PROXY` (the number of proxies in front) and a persistent `UPLOAD_DIR`. Run a single process: background jobs and rate limits are kept in memory. Leave `HEADER_SESSIONS=false`; it is a weaker login for previews inside a frame that blocks cookies.

## Settings

`.env.example` explains every variable. These features stay off, and say so on the page, until they are set:

| Feature | Needs |
| --- | --- |
| Email delivery | `SMTP_URL`, `MAIL_FROM` |
| Connect GitHub | `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` from a GitHub OAuth app. Callback: `{APP_URL}/api/connect/github/callback` |
| AI feedback | `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL` for a provider other than OpenAI |

Codeforces, Codewars, GitHub, Stack Overflow and DEV work without a key: members prove ownership by putting a one-time code on their profile, and the server reads it through the official API. GitHub keys replace the code with a sign-in button. The other ten platforms have no official API this app may use, so members send their number and a mentor confirms it at `/mentor`. Add or change platforms in `shared/platforms.ts`.

## Demo account

`demo@rankerrrz.test`, with the password from `DEMO_PASSWORD`. It is a student account in a separate world of invented people, all marked as samples, that is rebuilt once per UTC day. The server stops it from reaching admin, changing its sign-in details, deleting the account, connecting accounts, uploading files, contacting real people or sending email. `ENABLE_DEMO=false` turns it off and removes the sample data at the next start.

## How ranks work

`shared/scoring.ts` holds every rule, and the "Explain my rank" page prints the same list. Scores are rebuilt from source records, so points cannot be granted twice, and revoking a verification removes its points. AI feedback is never read by the scoring code. Seasons run January to June and July to December (UTC).

Roles are student, mentor and admin. An admin makes someone a mentor on the Admin page.

## Tests

```bash
npm run typecheck
npm test                     # API tests against a real PostgreSQL, then interface tests
npm run build && CHROME_PATH=/usr/bin/chromium npm run test:e2e
```

The API and browser tests drop and recreate their own databases (`rankerrrz_test` and `rankerrrz_e2e_test`). Override the addresses with `TEST_DATABASE_URL` and `E2E_DATABASE_URL`. The browser test covers sign-up to verified rank, privacy, demo limits, keyboard use, WCAG checks with axe, and layout at 1280, 768 and 360px.

## API

| Route | Result |
| --- | --- |
| `GET /api/ping` | `{"message":"pong"}` |
| `GET /api/health` | 200 when the database answers, otherwise 503 |
| `GET /api/badge/:username.svg` | Rank badge for a README |
| `GET /api/u/:username/card.png?shape=landscape` | Player card. Also `portrait` and `og` |
| `GET /api/u/:username/qr.svg` | QR code for the profile |

## More

- [docs/PLAN.md](docs/PLAN.md): design system, data model and pages
- [CREDITS.md](CREDITS.md): asset sources and licences. Generated from `shared/credits.ts` with `npm run credits`
- `npx tsx scripts/og.ts` redraws the share image, favicon and sample screens
