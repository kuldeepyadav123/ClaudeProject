# AGENTS.md

Canonical AI instruction file for this repository. Tool-specific
files (`.claude/CLAUDE.md`) are thin stubs that point here — update
this file, not those.

> **Note on `.github/copilot-instructions.md`:** this repo already has
> a separate, hand-maintained Copilot instructions file describing an
> Agentic SDLC pipeline that a fleet of Claude/Copilot agents run
> against Jira story `AISDLC-{{NUMBER}}` (see `.claude/agents/`,
> `.claude/rules/pipeline-rules.md`, and `.claude/config/pipeline-config.md`
> for the authoritative pipeline definition). That file is intentionally
> left untouched here — this `AGENTS.md` instead covers the underlying
> **application** (the Smart Library Management System itself) that the
> pipeline builds. If you're an agent asked to run a pipeline stage
> (Jira lookup, requirements, planning, design, dev, review, deploy,
> test, docs), read `.claude/rules/pipeline-rules.md` and
> `.claude/commands/deliver-story.md` first — those rules govern
> pipeline behavior and take precedence over general app conventions
> below when the two overlap.

## What this app is

A small library management system: track books, members, and loans.
Node.js + Express backend (TypeScript), SQLite storage via the
built-in `node:sqlite` module (`DatabaseSync` — requires Node >= 22.5;
this environment runs Node v24.8.0), plain HTML/CSS/vanilla TypeScript
frontend (no framework, no bundler). Single Express server on port
5050 serves both the static frontend and the JSON REST API
(`src/server.ts`).

## Project Structure

Source is in `src/` (compiled to `dist/`), tests in `tests/`, static assets in `public/`. `tests/evidence/` holds human-reported pipeline test-run logs, not app-level test output.

## Database Schema

Three tables only — **never introduce a fourth table or invent
columns/endpoints beyond what's below** (this constraint is enforced
pipeline-wide, see Rule 4 in `.claude/rules/pipeline-rules.md`):

- **books** — `id`, `title`, `author`, `isbn` (unique index,
  `idx_books_isbn_unique`, created only if no duplicates already
  exist), `is_available`
- **members** — `id`, `name`, `email` (no uniqueness constraint on
  email yet)
- **loans** — `id`, `book_id` (FK), `member_id` (FK), `issued_date`,
  `due_date`, `returned_date` (null while active), `fine_amount`
  (REAL, null until first computed), `fine_paid` (0/1), `fine_waived`
  (0/1)

Schema is created and migrated automatically on server start
(`src/db/database.ts`). New columns are added via `ALTER TABLE ... ADD
COLUMN`, guarded by a `PRAGMA table_info` existence check — this
pattern is additive and idempotent; follow it for any future schema
change rather than dropping/recreating tables.

## API Endpoints

| Method | Endpoint                  | Notes |
|--------|---------------------------|-------|
| GET    | `/api/books`              | Paginated (`page`, `pageSize` query params) |
| POST   | `/api/books`               | `title`, `author`, `isbn`; rejects duplicate ISBNs |
| GET    | `/api/members`            | Paginated |
| GET    | `/api/members/search`     | `?q=` by name or email |
| POST   | `/api/members`             | `name`, `email`; validates email format |
| GET    | `/api/loans`              | All active (unreturned) loans |
| GET    | `/api/loans/overdue`      | Active + past due; additively includes `days_overdue`, `fine_amount`, `fine_paid`, `fine_waived` |
| POST   | `/api/loans/issue`         | `book_id`, `member_id`; sets a 14-day due date |
| POST   | `/api/loans/return`        | `loan_id` |
| POST   | `/api/loans/:id/pay-fine`   | Marks a fine paid (status flag only, no real payment processing, no auth check) |
| POST   | `/api/loans/:id/waive-fine` | Marks a fine waived (no auth check) |

Pagination (`src/utils/pagination.ts`): `page`/`pageSize` query
params, default page size 20, capped at 100, non-numeric/invalid
values fall back to defaults. Shared by `books.ts` and `members.ts` —
reuse it rather than reimplementing parsing in a new route.

## Testing

`npm test` → `npm run build && tsc -p tsconfig.tests.json && node
--test dist/tests/*.test.js`. Uses Node's built-in `node:test` runner
(no Jest/Mocha/Vitest dependency). Each test file runs in its own
process; `tests/helpers/build-test-app.ts` builds an isolated
Express app backed by a fresh temp-file SQLite DB per file (set
`LIBRARY_DB_PATH` to the temp file *before* first importing the
compiled route/db modules — `node:sqlite`'s connection is opened at
module-load time and cached, so this must happen before any import).
Route handlers already include `try/catch` error handling; keep that
pattern for new endpoints.

## Coding Standards

- TypeScript/JavaScript for this app; no other language without being asked
- camelCase for functions/variables
- Every route handler needs error handling (see existing `try/catch` blocks in `src/routes/*.ts`)
- Never hardcode credentials — read from environment variables (`.env`, gitignored)
- Never invent app data — only the three tables above; no new tables/columns/endpoints without an approved design doc

## Build & Deploy

Standard scripts are in `package.json` (`build`, `start`, `dev`, `build:artifact`, `deploy:local`).

See `BUILD.md` for the full build/deploy pipeline, including how
database persistence works across redeployments.

## Pipeline Rules

The 7 numbered Pipeline Rules that every agent and skill in the
Agentic SDLC pipeline follows live in their own file:
[`.claude/rules/pipeline-rules.md`](.claude/rules/pipeline-rules.md).
Claude Code loads it automatically (every file in `.claude/rules/`
is loaded as project memory). Change a rule there, not here.

## Known Documentation Drift

None currently known. `README.md`'s "Intentional Limitations" section
previously listed "no overdue detection or fines" and "no pagination"
as gaps after both had already been implemented (via pipeline stories
`AISDLC-2` and `AISDLC-3` respectively) — that section has been
corrected. Both Jira stories still show status "To Do" as of this
writing; per Rule 1, no pipeline agent may transition them — update
`AISDLC-2` and `AISDLC-3` to Done in Jira manually if desired.
