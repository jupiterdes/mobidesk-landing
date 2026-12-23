import type { Prisma, Track } from "../generated/client";
import { DEFAULT_SECTIONS } from "../../../shared/schemas";
import { platformById } from "../../../shared/platforms";
import { hashPassword } from "./auth";
import { db } from "./db";
import { env } from "./env";
import { recomputeScore } from "./score";
import { currentSeason } from "./season";
import { slugify } from "./slug";

export const DEMO_EMAIL = "demo@rankerrrz.test";
const DAY = 86_400_000;

/** Every person, college, project and result below is invented and shown with a "Sample" label. */
const COLLEGES = ["Sahyadri Institute of Technology", "Deccan College of Design", "Panchganga University", "Konkan School of Computing"];

interface Work { title: string; summary: string; tools: string[]; verified?: boolean; with?: string[]; about?: string; outcome?: string }
interface Person {
  u: string; name: string; track: Track; college: number; batch: number; headline: string; skills: [string, number][];
  work: Work[]; awards: [title: string, issuer: string, verified: boolean][]; accounts: Record<string, number>; portfolio?: number; last: number; hire?: boolean; banner: string;
}
const D = "DEVELOPER" as const;
const G = "DESIGNER" as const;
const PEOPLE: Person[] = [
  { u: "demo", name: "Ira Deshmukh", track: D, college: 0, batch: 2027, headline: "Full-stack developer who likes boring, reliable systems", banner: "saturn", accounts: { github: 142, codeforces: 1412, leetcode: 1786, kaggle: 1, codewars: 1240, stackoverflow: 310 }, last: 235, hire: true,
    skills: [["TypeScript", 86], ["React", 82], ["Node.js", 78], ["PostgreSQL", 71], ["Docker", 54], ["Figma", 38]],
    work: [
      { title: "Mess Meter", summary: "Shows how full each hostel mess is, using turnstile counts that already existed.", tools: ["TypeScript", "React", "PostgreSQL"], verified: true, with: ["sample-tanvi", "sample-kabir"],
        about: "The gates already logged every swipe, so the project needed no new hardware. A worker turns raw swipes into a live count, and the page shows one bar per mess.\n\nThe hard part was people who leave without swiping. Counts now decay using the average meal length for that hour, which keeps the number believable at closing time.", outcome: "Ran for one month across two hostels. The count stayed within 12 people of a manual headcount in five spot checks." },
      { title: "Lab Ledger", summary: "Books lab equipment and stops two teams from reserving the same instrument.", tools: ["Node.js", "PostgreSQL", "Docker"], verified: true, with: ["sample-rohan"],
        about: "Bookings live in PostgreSQL with an exclusion constraint on time ranges, so two overlapping reservations cannot both be saved, whatever the interface does.\n\nA small screen beside each instrument shows who has it now and who is next.", outcome: "Used by one electronics lab for six weeks. No double bookings were recorded." },
      { title: "Diffcast", summary: "Turns a week of Git commits into a short changelog people actually read.", tools: ["TypeScript", "Node.js"],
        about: "It groups commits by the files they touch, then writes one line per group. No server is involved: it runs in the repository and prints Markdown.", outcome: "Three classmates use it for their weekly project reports." },
    ],
    awards: [["Winner, Campus Systems Hackathon", "Sahyadri Institute of Technology", true], ["Finalist, Open Data Sprint", "Panchganga University", false]] },
  { u: "sample-kabir", name: "Kabir Joshi", track: D, college: 0, batch: 2026, headline: "Backend and distributed systems", banner: "orbits", accounts: { codeforces: 1890, github: 385, codechef: 2110, leetcode: 2175, atcoder: 1340 }, last: 610, hire: true, skills: [["Go", 91], ["PostgreSQL", 84], ["Kubernetes", 73]],
    work: [{ title: "Tiny Raft", summary: "A readable consensus library with a visual log of every election.", tools: ["Go"], verified: true }, { title: "Hostel Mesh", summary: "Offline messaging between hostel blocks when the uplink fails.", tools: ["Go", "SQLite"], verified: true }, { title: "Queue Post", summary: "A job queue that fits in one PostgreSQL table.", tools: ["Go", "PostgreSQL"], verified: true }],
    awards: [["Regional finalist, team programming", "Inter-college Programming League", true], ["First place, Systems Track", "Sahyadri Institute of Technology", true]] },
  { u: "sample-meher", name: "Meher Irani", track: D, college: 2, batch: 2026, headline: "Compilers, parsers and developer tools", banner: "comet", accounts: { codeforces: 1730, github: 612, atcoder: 1655, codewars: 9200, stackoverflow: 2140 }, last: 520, hire: true, skills: [["Rust", 90], ["C++", 83], ["WebAssembly", 70]],
    work: [{ title: "Lekha", summary: "A small typed language that compiles to WebAssembly.", tools: ["Rust", "WebAssembly"], verified: true }, { title: "Regex Rail", summary: "Draws railroad diagrams for regular expressions as you type.", tools: ["Rust", "TypeScript"], verified: true }], awards: [["Best Technical Project", "Panchganga University", true]] },
  { u: "sample-rohan", name: "Rohan Pawar", track: D, college: 0, batch: 2027, headline: "Mobile apps that work offline", banner: "eclipse", accounts: { github: 88, codechef: 1620, codeforces: 1350, dev: 140 }, last: 300, skills: [["Kotlin", 80], ["Flutter", 74], ["Firebase", 66]],
    work: [{ title: "Bus Bell", summary: "Rings when the campus bus is two stops away.", tools: ["Kotlin"], verified: true }], awards: [["Second place, App Sprint", "Konkan School of Computing", true]] },
  { u: "sample-aditi", name: "Aditi Rao", track: D, college: 3, batch: 2027, headline: "Machine learning for small devices", banner: "moons", accounts: { kaggle: 3, github: 96, huggingface: 184, codeforces: 1580, leetcode: 1840 }, last: 190, hire: true, skills: [["Python", 88], ["PyTorch", 76], ["Embedded C", 61]],
    work: [{ title: "Leaf Check", summary: "Spots three common crop diseases on a cheap phone, without a connection.", tools: ["Python", "PyTorch"], verified: true }], awards: [["Research poster award", "Konkan School of Computing", true]] },
  { u: "sample-farhan", name: "Farhan Shaikh", track: D, college: 2, batch: 2028, headline: "Web performance and accessibility", banner: "constellation", accounts: { github: 264, dev: 890, stackoverflow: 640, codewars: 2100 }, last: 60, skills: [["JavaScript", 79], ["React", 72], ["Accessibility", 77]],
    work: [{ title: "Tab Order", summary: "A browser extension that draws the keyboard path through any page.", tools: ["JavaScript"], verified: true }], awards: [] },
  { u: "sample-sneha", name: "Sneha Patil", track: D, college: 1, batch: 2026, headline: "Data pipelines and dashboards", banner: "orbits", accounts: { kaggle: 2, hackerrank: 26, leetcode: 1610, github: 45 }, last: 280, skills: [["Python", 81], ["SQL", 85], ["Airflow", 58]],
    work: [{ title: "Rain Record", summary: "Cleans and charts forty years of district rainfall data.", tools: ["Python", "PostgreSQL"], verified: true }], awards: [["Data challenge finalist", "Deccan College of Design", false]] },
  { u: "sample-vikram", name: "Vikram Naik", track: D, college: 3, batch: 2027, headline: "Security and reverse engineering", banner: "eclipse", accounts: { codeforces: 1490, hackerrank: 18, github: 60 }, last: 140, skills: [["Python", 70], ["C", 78], ["Networking", 74]],
    work: [{ title: "Pocket CTF", summary: "A capture-the-flag server a club can run from one laptop.", tools: ["Python", "Docker"] }], awards: [["Third place, Capture the Flag", "Konkan School of Computing", true]] },
  { u: "sample-nisha", name: "Nisha Kale", track: D, college: 0, batch: 2028, headline: "Game development and graphics", banner: "moons", accounts: { github: 52, geeksforgeeks: 640 }, last: 30, skills: [["C#", 68], ["Unity", 71], ["GLSL", 49]],
    work: [{ title: "Tide Runner", summary: "A one-button platformer whose level floods to the beat.", tools: ["C#", "Unity"] }], awards: [] },
  { u: "sample-omkar", name: "Omkar Bhosale", track: D, college: 2, batch: 2029, headline: "First-year, learning in public", banner: "saturn", accounts: { github: 15, geeksforgeeks: 410, hackerrank: 9 }, last: 0, skills: [["Python", 52], ["Git", 60]],
    work: [{ title: "Marks to Grade", summary: "Works out the grade needed in finals to keep a target average.", tools: ["Python"] }], awards: [] },
  { u: "sample-tanvi", name: "Tanvi Gokhale", track: G, college: 1, batch: 2026, headline: "Product designer for public services", banner: "moons", accounts: { behance: 1420, dribbble: 610, dev: 210 }, last: 420, portfolio: 92, hire: true, skills: [["Figma", 93], ["User research", 88], ["Prototyping", 84]],
    work: [{ title: "Results Day", summary: "Redesigned the exam results page so students know what to do next.", tools: ["Figma", "User research"], verified: true }, { title: "Clinic Queue", summary: "A waiting-room display that lowered the number of questions at the desk.", tools: ["Figma"], verified: true }], awards: [["Student Design Award", "Deccan College of Design", true]] },
  { u: "sample-leo", name: "Leo Fernandes", track: G, college: 1, batch: 2027, headline: "Interaction and motion", banner: "comet", accounts: { dribbble: 2300, behance: 340, github: 24 }, last: 350, portfolio: 84, hire: true, skills: [["Motion design", 87], ["Figma", 82], ["After Effects", 75]],
    work: [{ title: "Bus or Walk", summary: "One glance tells you whether to wait or start walking.", tools: ["Figma", "Motion design"], verified: true }], awards: [["Best Interaction", "Panchganga University", true]] },
  { u: "sample-zoya", name: "Zoya Khan", track: G, college: 2, batch: 2027, headline: "Type, print and identity", banner: "eclipse", accounts: { behance: 880 }, last: 330, portfolio: 78, skills: [["Typography", 90], ["Illustrator", 85], ["Branding", 79]],
    work: [{ title: "Ghat Type", summary: "Wayfinding for a hill campus where every path is a staircase.", tools: ["Illustrator", "Typography"], verified: true }], awards: [] },
  { u: "sample-arnav", name: "Arnav Mehta", track: G, college: 0, batch: 2028, headline: "Interfaces for tools and dashboards", banner: "constellation", accounts: { dribbble: 120, github: 70 }, last: 90, portfolio: 69, skills: [["Figma", 76], ["Design systems", 71], ["CSS", 64]],
    work: [{ title: "Equipment Booking", summary: "Shows free time first, so two teams cannot pick the same slot.", tools: ["Figma", "Design systems"] }], awards: [["Runner-up, Design Sprint", "Sahyadri Institute of Technology", true]] },
  { u: "sample-priya", name: "Priya Sawant", track: G, college: 3, batch: 2026, headline: "Service design and research", banner: "orbits", accounts: { behance: 190, dev: 65 }, last: 150, portfolio: 74, hire: true, skills: [["User research", 86], ["Service design", 80], ["Miro", 70]],
    work: [{ title: "First Day", summary: "Six offices, one route: a guide for a new student's first morning.", tools: ["User research", "Figma"], verified: true }], awards: [] },
  { u: "sample-dev", name: "Dev Chavan", track: G, college: 1, batch: 2029, headline: "Illustration, now learning UI", banner: "saturn", accounts: { dribbble: 35 }, last: 0, skills: [["Illustration", 74], ["Figma", 48]],
    work: [{ title: "Notice Board", summary: "Notices that expire on their own, sorted by who needs them.", tools: ["Figma"] }], awards: [] },
];

const SCREENS: Record<string, string> = { before: "Dense results table with small text and no next step", after: "Results summary with one clear next step per subject", flow: "Four-step flow from search to confirmation", mobile: "Three phone screens: list, detail and confirmation" };

export async function purgeSample() {
  await db.$transaction([
    db.challenge.deleteMany({ where: { isSample: true } }),
    db.user.deleteMany({ where: { isSample: true } }),
    db.college.deleteMany({ where: { isSample: true } }),
  ]);
}

async function seedSample(now = new Date()) {
  const season = await currentSeason(now);
  /** A date this many days back, kept inside the current season. */
  const ago = (days: number) => new Date(Math.max(season.startsAt.getTime(), now.getTime() - days * DAY));
  const base = { sections: DEFAULT_SECTIONS as object[], isSample: true, emailVerifiedAt: ago(100), onboardedAt: ago(100) };
  const colleges = await Promise.all(COLLEGES.map((name) => db.college.create({ data: { name, slug: `sample-${slugify(name)}`, isSample: true } })));
  const mentor = await db.user.create({ data: { ...base, email: "mentor@sample.rankerrrz.test", passwordHash: "disabled", role: "MENTOR", username: "sample-mentor", name: "Prof. Anand Kulkarni" } });
  const demoHash = await hashPassword(env.DEMO_PASSWORD!);

  const ids = new Map<string, string>();
  for (const p of PEOPLE) {
    const demo = p.u === "demo";
    const user = await db.user.create({
      data: {
        ...base, isDemo: demo, email: demo ? DEMO_EMAIL : `${p.u}@sample.rankerrrz.test`, passwordHash: demo ? demoHash : "disabled", username: p.u, name: p.name, track: p.track, headline: p.headline,
        bio: demo ? "Third-year computer science student. I build small tools for campus problems, then keep them running. Currently learning how to make databases do more of the work." : "",
        course: p.track === D ? "B.Tech Computer Science" : "B.Des Communication Design", collegeId: colleges[p.college]!.id, batch: p.batch, banner: p.banner, openToRecruiters: !!p.hire,
      },
    });
    ids.set(p.u, user.id);
    for (const [order, [name, level]] of p.skills.entries()) {
      const slug = slugify(name);
      const skill = await db.skill.upsert({ where: { slug }, create: { slug, name, track: p.track }, update: {} });
      await db.userSkill.create({ data: { userId: user.id, skillId: skill.id, level, order } });
    }
    for (const [i, [title, issuer, ok]] of p.awards.entries())
      await db.achievement.create({ data: { userId: user.id, title, issuer, date: new Date(now.getTime() - (90 + i * 70) * DAY), evidenceUrl: "https://example.com/sample-certificate", verifiedAt: ok ? ago(40 + i * 5) : null, verifiedById: ok ? mentor.id : null } });
    // Handles are invented and never linked. `checkedBy` shows which kinds a mentor would confirm.
    await db.connectedAccount.createMany({ data: Object.entries(p.accounts).map(([provider, value]) => ({ userId: user.id, provider, value, externalId: `sample-${p.u}`, handle: p.name.toLowerCase().replace(/\W+/g, "."), data: { sample: true }, connectedAt: ago(90), refreshedAt: ago(1), checkedBy: platformById(provider)!.mode === "review" ? mentor.name : null })) });
    if (p.portfolio) await db.review.create({ data: { kind: "PORTFOLIO", userId: user.id, portfolioUrl: "https://example.com/sample-portfolio", status: "APPROVED", score: p.portfolio, reviewerId: mentor.id, decidedAt: ago(30), feedback: "Clear problem statements and honest before-and-after comparisons. Show more of the options you rejected." } });
    if (p.last) {
      const y = season.startsAt.getUTCFullYear();
      const autumn = season.slug.endsWith("autumn");
      const past = [autumn ? { slug: `${y}-spring`, name: `Spring ${y}`, startsAt: new Date(Date.UTC(y, 0, 1)), endsAt: new Date(Date.UTC(y, 6, 1)) } : { slug: `${y - 1}-autumn`, name: `Autumn ${y - 1}`, startsAt: new Date(Date.UTC(y - 1, 6, 1)), endsAt: new Date(Date.UTC(y, 0, 1)) }];
      for (const s of past) {
        const row = await db.season.upsert({ where: { slug: s.slug }, create: { ...s, closedAt: s.endsAt }, update: {} });
        const peers = PEOPLE.filter((x) => x.track === p.track && x.last > 0);
        await db.seasonScore.create({ data: { userId: user.id, seasonId: row.id, track: p.track, score: p.last, finalRank: 1 + peers.filter((x) => x.last > p.last).length, finalTotal: peers.length } });
      }
    }
  }

  for (const p of PEOPLE) {
    const ownerId = ids.get(p.u)!;
    const design = p.track === G;
    const shots = new Map<string, string>();
    if (design) for (const s of Object.keys(SCREENS)) shots.set(s, (await db.upload.create({ data: { ownerId, url: `/sample/${s}.png`, width: 1200, height: 800, bytes: 0 } })).id);
    for (const [i, w] of p.work.entries()) {
      const role = design ? "Design lead" : "Lead developer";
      const team = (w.with ?? []).map((u) => ({ userId: ids.get(u)!, role: PEOPLE.find((x) => x.u === u)!.track === G ? "Interface design" : "Backend", status: "ACCEPTED" as const }));
      const data: Prisma.ProjectUncheckedCreateInput = {
        ownerId, kind: p.track, title: w.title, summary: w.summary, role, stack: w.tools, status: "PUBLISHED", publishedAt: ago(70 - i * 18), pin: i < 3 ? i : null, verifiedAt: w.verified ? ago(35 - i * 8) : null, verifiedById: w.verified ? mentor.id : null,
        ...(design
          ? {
              prototypeUrl: "https://example.com/sample-prototype", coverId: shots.get(i ? "mobile" : "after"), beforeId: shots.get("before"), afterId: shots.get("after"),
              problem: "People opened the old screen, read all of it and still asked someone at the desk what to do next. The information was there, but nothing said which part mattered.",
              process: "I watched eight people use the old version and wrote down every question they asked aloud. Those questions became the order of the new screen. Three paper versions were tested before anything was drawn on a computer.",
              outcome: "In a second round, seven of eight people named their next step without help. The remaining problem is printed copies, which still use the old order.",
              images: { create: ["flow", "mobile"].map((s, order) => ({ uploadId: shots.get(s)!, alt: SCREENS[s]!, order })) },
            }
          : {
              repoUrl: "https://example.com/sample-repository", liveUrl: "https://example.com/sample-demo",
              description: w.about ?? "The first version tried to do everything and nobody used it. This one does a single job, stores very little and can be explained in one sentence.\n\nThe hardest part was handling bad input: missing readings, duplicate events and clocks that disagree. Each case has a test with the data that caused it.",
              outcome: w.outcome ?? "Used by one hostel block for a month. Two of the three open issues came from people outside the team.",
            }),
        members: { create: [{ userId: ownerId, role, status: "ACCEPTED" }, ...team] },
      };
      const project = await db.project.create({ data });
      for (const m of team) {
        const [mine, theirs] = await Promise.all([ownerId, m.userId].map((userId) => db.userSkill.findMany({ where: { userId }, orderBy: { order: "asc" }, take: 2 })));
        const pairs = [...mine!.map((s) => ({ fromId: m.userId, toId: ownerId, skillId: s.skillId })), ...theirs!.map((s) => ({ fromId: ownerId, toId: m.userId, skillId: s.skillId }))];
        await db.endorsement.createMany({ data: pairs.map((e) => ({ ...e, projectId: project.id, createdAt: ago(20) })), skipDuplicates: true });
      }
      if (p.u === "demo" && i === 0)
        await db.aiFeedback.create({ data: { projectId: project.id, model: "Sample text, not generated", content: { strengths: ["The summary names the data source, which makes the project believable at a glance.", "Your role is separate from your teammates' work."], improvements: ["Say how many readings a day the system handles.", "Explain what happens when a turnstile stops reporting."], nextStep: "Add one paragraph about the failure case, because reviewers will ask." } } });
    }
  }

  const slots = (roles: [string, string, string?][]) => roles.map(([role, skill, u], order) => ({ role, skill, order, userId: u ? ids.get(u)! : null }));
  const team = (owner: string, name: string, pitch: string, goal: string, roles: [string, string, string?][]) => db.team.create({ data: { ownerId: ids.get(owner)!, name, pitch, goal, slots: { create: slots(roles) } }, include: { slots: { orderBy: { order: "asc" } } } });
  const night = await team("sample-tanvi", "Night Library", "A seat finder for the library during exam weeks, built on the existing entry gate data.", "Campus Systems Hackathon", [["Design lead", "Figma", "sample-tanvi"], ["Backend developer", "Node.js"], ["Researcher", "User research", "sample-priya"], ["Mobile developer", "Kotlin"]]);
  const crop = await team("sample-aditi", "Field Notes", "Voice notes from farmers, turned into a record they can search later.", "Final-year project", [["Machine learning", "Python", "sample-aditi"], ["Frontend developer", "React"], ["Interface designer", "Figma"]]);
  await team("sample-kabir", "Block Party", "Local-first group chat for hostel blocks that keeps working when the uplink goes down.", "Open source", [["Protocol", "Go", "sample-kabir"], ["Security reviewer", "C", "sample-vikram"], ["Interface designer", "Design systems"]]);
  const mine = await team("demo", "Mess Meter v2", "Adding predictions to Mess Meter, so people know when to go rather than how full it is now.", "Weekly challenge", [["Full-stack", "TypeScript", "demo"], ["Data", "SQL"], ["Interface designer", "Figma", "sample-tanvi"]]);
  await db.teamRequest.createMany({
    data: [
      { kind: "INVITE", teamId: night.id, slotId: night.slots[1]!.id, userId: ids.get("demo")!, message: "Your work on Mess Meter is close to what we need. Interested?" },
      { kind: "INVITE", teamId: crop.id, slotId: crop.slots[1]!.id, userId: ids.get("demo")!, message: "We need someone who can make a plain, fast interface." },
      { kind: "APPLICATION", teamId: mine.id, slotId: mine.slots[1]!.id, userId: ids.get("sample-sneha")!, message: "I have a year of queue data work to share." },
    ],
  });

  const contests = [
    { kind: "CODING" as const, title: "Sort the lost and found", brief: "The lost and found box is a pile of identical water bottles. Build something that reunites people with their things.", screens: [], entrants: ["sample-kabir", "demo", "sample-farhan", "sample-nisha"], entries: [["Tag and Trace", "Prints a QR tag for a bottle. Whoever finds it scans the tag and the owner gets a message, with no names shown."], ["Bottle Bank", "Matches photos of found items to short descriptions. It misses plain steel bottles, and the README says so."], ["Found It", "A shared list with a pickup desk and a photo. Items leave the list after 30 days."], ["Claim Desk", "Asks one question only the owner can answer before it shows where the item is."]] },
    { kind: "DESIGN" as const, title: "A form nobody hates", brief: "Take the longest form on your campus and redesign it so that it can be finished on a phone in the corridor.", screens: ["mobile", "after", "flow"], entrants: ["sample-leo", "sample-tanvi", "sample-arnav"], entries: [["One question a screen", "The bus pass form, cut from 31 fields to 9. The rest was already in the student record."], ["What do I still owe?", "Starts from the answer people wanted, then asks only for what is missing."], ["Four steps", "Shows every step up front, so nobody finds out at the end that they need a stamp."]] },
  ];
  for (const [i, c] of contests.entries()) {
    await db.challenge.create({
      data: {
        kind: c.kind, title: c.title, brief: c.brief, requirements: ["Solves one real case from start to finish", "Handles at least one failure", "Explains the main trade-off"], startsAt: ago(24 - i), endsAt: ago(15 - i), isSample: true, createdById: mentor.id,
        entries: { create: await Promise.all(c.entrants.map(async (u, n) => ({ userId: ids.get(u)!, title: c.entries[n]![0]!, url: "https://example.com/sample-entry", notes: c.entries[n]![1]!, createdAt: ago(16), placement: n < 3 ? n + 1 : null, pickedById: n < 3 ? mentor.id : null, pickedAt: n < 3 ? ago(13) : null, imageId: c.screens[n] ? (await db.upload.findFirst({ where: { ownerId: ids.get(u)!, url: `/sample/${c.screens[n]}.png` } }))?.id : null }))) },
      },
    });
  }
  for (const id of ids.values()) await recomputeScore(id);
}

const today = () => new Date().toISOString().slice(0, 10);
let running: Promise<void> | null = null;
/** Rebuilds the sample world once per UTC day, or removes it when the demo is off. */
export function ensureDemo(force = false) {
  return (running ??= (async () => {
    if (!env.ENABLE_DEMO) {
      if (await db.user.count({ where: { isSample: true } })) await purgeSample();
      await db.appState.deleteMany({ where: { key: "demo-reset" } });
      return;
    }
    const state = await db.appState.findUnique({ where: { key: "demo-reset" } });
    if (!force && state?.value === today()) return;
    await purgeSample();
    await seedSample();
    await db.appState.upsert({ where: { key: "demo-reset" }, create: { key: "demo-reset", value: today() }, update: { value: today() } });
  })().finally(() => (running = null)));
}
