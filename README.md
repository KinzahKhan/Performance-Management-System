# Performance Management System (Numbers.pk)

An international-standard quarterly performance management system: goal setting → self-appraisal
→ manager assessment → HOD sign-off → 4-quarter aggregation → increment & promotion decisioning,
with a founder/HR control panel and automated email reminders.

Built as a **standalone module** — clean domain boundaries (`src/db/schema.ts`, `src/lib/*`,
`src/actions/*`) so the scoring engine, workflow, and data model can be lifted into a larger HRMS
later with minimal rework (see "Using this as an HRMS module" below).

## What's included

- **Goal setting** — employees define any number of KPIs per quarter; each KPI weight is 2–20 and
  weights must sum to exactly 80 (the fixed KPI pool). The remaining 20% comes from a configurable
  competency/behavioral rubric (5 defaults: ownership, teamwork, communication, problem-solving,
  values — editable in Settings).
- **Self-appraisal → Manager assessment → HOD assessment** cascade, each stage tracked and
  timestamped, with the HOD stage computing and finalizing the quarterly score
  (`kpiScore/80 + competencyScore/20 = finalScore/100`).
- **Control Panel** (Founder / HR Admin) — create quarterly cycles, set start/end dates for each
  stage, advance cycle status, monitor completion (% submitted per stage), trigger the reminder
  sweep on demand.
- **4-quarter aggregation** — once all 4 quarters of a year are finalized for an employee, an
  Annual Review is auto-created and routed to their line manager.
- **Final Review workflow** — line manager recommends an increment % and a bonus %, and,
  separately, a promotion (with a new title). The system computes a suggested increment % and a
  suggested bonus % from configurable score-range bands. Only the **Founder** (master user) can
  override the final increment %, bonus %, and promotion decision — via a one-page summary with
  department / manager / score / status filters.
- **Increment bands** and **Bonus bands** — founder-configurable score-range → % tables (e.g.
  "score 90–100 → 15% increment / 200% bonus"). Both use the same 0–100 four-quarter average score
  scale. These ship with placeholder ranges — adjust them in Control Panel → Increment Bands /
  Bonus Bands to your actual policy whenever you're ready.
- **Per-cycle eligibility criteria** — each cycle can optionally have a join-date cutoff (e.g. "Q1
  eligible = joined on or before Aug 15"). Employees who joined after the cutoff are automatically
  excluded from that cycle's goal setting, appraisals, reminders, and stage-completion stats — no
  manual filtering needed. Leave it blank to include everyone (the default).
- **Automated emails + reminders** — cycle-open notices, stage-ready notices, T-3/T-1/overdue
  deadline reminders, quarter-finalized notices, final-review notices, and the final decision
  notice, all queued and sent via any SMTP provider (configurable live in Settings, no redeploy
  needed). A notification log shows delivery status.
- **CSV roster import** for the full employee list (name, email, title, department, role,
  manager, HOD), plus manual add/deactivate.
- **Audit log** for every consequential action (score submissions, cycle changes, increment
  overrides, role changes).

## Tech stack

Next.js 16 (App Router, Server Actions) + TypeScript + Tailwind, Drizzle ORM on SQLite
(`better-sqlite3`), JWT session cookies, Nodemailer. No external services required to run it —
everything (including the database) is self-contained until you choose a production database.

SQLite/Drizzle was used instead of Prisma because Prisma's engine binaries could not be fetched in
this build environment's sandboxed network; Drizzle has no such runtime dependency. Swapping to
Postgres later is a schema-dialect change, not a rewrite — see "Production database" below.

## Getting started

```bash
npm install
npm run db:migrate   # creates data/pms.db from the schema
npm run db:seed       # sample org (20 people), competencies, increment/bonus bands, a demo
                       # annual review ready for Final Review, and a 2026 Q4 cycle with an
                       # eligibility cutoff (one seeded employee joined after it, for the demo)
npm run dev            # http://localhost:3000
```

All seeded users share the password `Welcome123!`. Founder login:
`kinza.khan@numbers.pk` (that's you — configured as the master/founder user with full override
rights). HR Admin login: `mariam.yousuf@numbers.pk`.

To reset to a clean demo state at any time: `npm run db:reset`.

### Importing your real 130-person roster

Control Panel → Employee Roster → Import CSV. Columns:

```
employeeCode,name,email,title,department,role,managerEmail,hodEmail,joinDate
```

`role` is one of `EMPLOYEE`, `LINE_MANAGER`, `HOD`, `HR_ADMIN`, `FOUNDER`. New employees get the
default password `Welcome123!` and must reset it on first login. Existing employees (matched by
email) are updated in place, so you can re-import to fix org-chart changes.

## Running the quarterly cycle in production

1. **Control Panel → Cycles → Create a new cycle** (e.g. 2026 Q4).
2. Open the cycle, set the 4 stage windows (Goal Setting, Self-Appraisal, Manager Assessment, HOD
   Assessment) — each has a start and end date.
3. Click **Open Goal Setting** — this emails every active employee and unlocks `/goals` for them.
4. As each stage's end date passes, advance the cycle (**Open Self-Appraisal**, etc.) — each
   transition emails the relevant notice automatically.
5. Reminders (T-3, T-1, overdue) are sent by hitting `GET /api/cron/reminders` — wire this to a
   scheduler (see below). You can also trigger it manually from the Control Panel.
6. When Q4's HOD assessments are finalized, the system automatically builds each employee's Annual
   Review and notifies their line manager to recommend an increment % and a bonus % (and,
   optionally, a promotion). Once submitted, the Founder is notified and finalizes from
   **Founder Summary** — with full override rights over the increment %, bonus %, and promotion
   decision.

### Setting cycle eligibility (who participates)

Open a cycle (Control Panel → Cycles → the cycle) and set **Eligibility cutoff — join date
on/before** on the timeline card. Only employees who joined on or before that date participate —
everyone else sees a "not eligible for this cycle" message on Goals, is excluded from stage
completion stats, and won't get goal-setting/appraisal reminder emails for that cycle. Leave it
blank for cycles that should include everyone (the default). This is set per cycle, so e.g. Q1
2027 could have a different cutoff than Q4 2026.

### Wiring up the daily reminder job

`GET /api/cron/reminders` (optionally protected by `CRON_SECRET`, see `.env.example`) runs the
sweep and sends due emails. Point any of these at it on a daily schedule:

- **Vercel Cron** (if deploying to Vercel) — add to `vercel.json`:
  ```json
  { "crons": [{ "path": "/api/cron/reminders?secret=YOUR_SECRET", "schedule": "0 8 * * *" }] }
  ```
- A GitHub Actions scheduled workflow doing `curl` on a cron schedule.
- Any standard cPanel/Linux cron `curl -s https://your-domain/api/cron/reminders?secret=...`.
- A Claude scheduled task (if you'd like me to keep operating this day-to-day — see below).

### Email setup

Control Panel → Settings → Email (SMTP). Works with Google Workspace, Microsoft 365, SendGrid,
Amazon SES, or any standard SMTP provider — just host, port, username, password, and a from
address. Nothing is emailed until this is configured; until then, notifications queue up (visible
in **Notification Log**) so nothing is silently lost.

## Production database

SQLite (`data/pms.db`) is great for a single server or a VM, but won't survive redeploys on
serverless platforms with an ephemeral filesystem (e.g. Vercel). Two options:

1. **Deploy to a persistent host** (a small VM, Railway, Render, Fly.io) with a persistent disk —
   SQLite works as-is, just make sure `data/` is on a persistent volume and back it up.
2. **Move to hosted Postgres** — change `drizzle.config.ts`'s `dialect` to `"postgresql"`, swap
   `src/db/index.ts` to `drizzle-orm/node-postgres` (or your host's driver, e.g. Neon/Supabase),
   and re-run `drizzle-kit generate` / `migrate`. The schema in `src/db/schema.ts` uses
   Drizzle's SQLite column helpers (`sqliteTable`) — switching to `pgTable` is a mechanical
   find-and-replace, not a redesign, since the data model itself is dialect-agnostic.

## Deploying

Any Node hosting works (Vercel, Render, Railway, a plain VM). Standard Next.js deployment:

```bash
npm run build
npm run start   # or your platform's equivalent
```

Set the environment variables from `.env.example` (`JWT_SECRET` especially — generate a real
random value, don't ship the placeholder). Run `npm run db:migrate` once against the production
database before first boot, then `npm run db:seed` only if you want the demo data (skip it in
production once you're importing the real roster).

## Using this as an HRMS module

The design deliberately keeps business logic out of the UI layer so it can be extracted:

- `src/db/schema.ts` — the entire data model (employees, cycles, KPIs, scores, annual reviews,
  increment bands) as plain Drizzle tables. Foreign-keys are by numeric ID, so this can become a
  schema/service inside a shared HRMS database rather than its own database.
- `src/lib/scoring.ts` — pure functions (weight validation, KPI/competency/final score
  computation, band-based increment suggestion). No framework dependency; usable from any backend.
- `src/lib/reminders.ts`, `src/lib/notify.ts`, `src/lib/email/*` — the notification engine, built
  around a `notifications` queue table + pluggable SMTP transport, decoupled from the scoring
  logic.
- `src/actions/*` — the mutation/workflow layer (Next.js Server Actions). If the HRMS ends up
  being a different framework, these map 1:1 to what would become REST/GraphQL endpoints or
  service methods — the logic inside is already framework-agnostic (they just call into `src/db`
  and `src/lib`).
- Auth (`src/lib/auth.ts`) is a simple JWT-cookie scheme scoped to this module; when embedded in a
  broader HRMS you'd swap this for the HRMS's existing SSO/session system and keep everything else.

In short: when you're ready to build the fuller HRMS, this becomes the "Performance" module —
its database tables get namespaced/merged into the shared schema, and `src/lib` + `src/actions`
port over largely unchanged.

## Having me keep operating this

I can't run a persistent production server myself from inside this coding session — once this
session ends, nothing here stays online. Once you (or a developer) deploy this to a real host and
give me the URL, I can:

- Set up a recurring scheduled task that hits `/api/cron/reminders` on whatever cadence you want.
- Make configuration changes on request (new competencies, increment bands, cycle dates) by either
  editing the code and redeploying, or — if you'd rather — I can drive the Control Panel UI
  directly via browser automation on your instructions.
- Extend the system (e.g. a second-level review, a different scoring weight scheme) as new prompts
  come in, since the module boundaries above are designed for exactly that.

## Project structure

```
src/
  db/           Drizzle schema, client, seed script
  lib/          scoring engine, auth, reminders, notification queue, email templates/transport
  actions/      Server Actions — the mutation/workflow layer (goals, appraisal, cycles, roster, ...)
  app/
    login/, account/reset-password/        auth
    (app)/                                  authenticated shell (nav + role-based links)
      dashboard/, goals/, appraisal/*       employee & manager/HOD workflow
      final-review/, founder/summary/       increment & promotion decisioning
      admin/*                               control panel (cycles, bands, roster, settings)
      my/history/                           employee's own record
    api/cron/reminders/                     scheduled reminder sweep endpoint
scripts/smoke.mjs, smoke2.mjs, smoke3.mjs    Playwright end-to-end smoke tests (see below)
```

## Testing

`scripts/smoke.mjs`, `scripts/smoke2.mjs`, and `scripts/smoke3.mjs` are Playwright scripts that
exercise the real app end-to-end against a running server: the full appraisal cascade, cycle
create/advance, LM recommendation + founder final decision (increment and bonus), CSV roster
import, the reminder sweep, and — in `smoke3.mjs` — bonus band CRUD and the eligibility-cutoff
behavior (an ineligible employee blocked from goal setting, an eligible one unaffected).

Each script assumes a **freshly seeded** database (they share the same seeded demo review, so
running two in a row without reseeding will show one script's mutations to the other — reseed
between runs):

```bash
npm run build && npm run start -- -p 3100 &
npm run db:seed && node scripts/smoke.mjs
npm run db:seed && node scripts/smoke2.mjs
npm run db:seed && node scripts/smoke3.mjs
```
