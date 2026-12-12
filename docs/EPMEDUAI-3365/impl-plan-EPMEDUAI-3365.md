# Implementation Plan: EPMEDUAI-3365 - Smart Library Management feature enhancement

Status: DRAFT, awaiting human APPROVE/REJECT
Source: `docs/EPMEDUAI-3365/requirements-EPMEDUAI-3365.md` (human-approved)

Note: `.claude/templates/impl-plan-template.md` and `.claude/skills/file-writer/SKILL.md` do not exist in the working directory, so the section structure below is a best-effort layout. [pending] confirm or supply the template. `src/` and `tests/` are also absent, so every statement about existing code is [pending] until Phase 0 confirms it.

## 1. Approach
A verify-and-harden pass on existing behaviour. No new tables, columns or endpoints (Requirements Section 8). Each task first verifies, and changes code only if a gap is found. Any fix must keep routes, response shapes, the error response shape and `src/validators.ts` unchanged (FR-1, FR-4, FR-6).

## 2. Phases and Tasks

### Phase 0 - Locate and confirm the source repo
| ID | Task | Complexity | Depends on | Traces to |
|----|------|-----------|------------|-----------|
| T-1 | Locate or confirm the real source repo (the working directory has no `src/`, `tests/` or git repo). Confirm the repo URL, default branch and that it matches AGENTS.md's description (Node >= 22.5, Express, TypeScript, `node:sqlite`). Result: [pending] | LOW | none | Req Open Q2, Q3 |
| T-2 | Baseline: run `npm install`, `npm run build` and `npm test` on the untouched code and record results. Result: [pending] | LOW | T-1 | NFR-1, NFR-2 |
| T-3 | Read `src/validators.ts` and the route handlers. Record the exact email rule, the status codes and message wording of current error responses, and the error response shape. Result: [pending] | LOW | T-1 | Req Section 4 pending items |

### Phase 1 - Verify existing behaviour (read-only)
| ID | Task | Complexity | Depends on | Traces to |
|----|------|-----------|------------|-----------|
| T-4 | Verify API compatibility: list the actual routes and methods and compare them with the FR-1 list. Record any difference. Result: [pending] | LOW | T-3 | FR-1, AC-1 |
| T-5 | Verify only `books`, `members` and `loans` are used: inspect the schema creation and all SQL for any other table. Result: [pending] | LOW | T-3 | FR-2, AC-2 |
| T-6 | Verify duplicate ISBN rejection on `POST /api/books` (unique constraint plus handler behaviour, and that the failure returns a clean error, not an unhandled exception). Result: [pending] | MEDIUM | T-3 | FR-3, AC-3 |
| T-7 | Verify email format validation on `POST /api/members` uses `src/validators.ts` and rejects invalid input. Result: [pending] | LOW | T-3 | FR-4, AC-4 |
| T-8 | Verify `POST /api/loans/issue` sets `due_date` = issue date + 14 days (check date arithmetic, including month/year boundaries). Result: [pending] | MEDIUM | T-3 | FR-5, AC-5 |
| T-9 | Audit every route handler for error handling (all 11 routes in FR-1), including `/api/members/search`, `/api/loans/overdue`, `return`, `pay-fine` and `waive-fine`. List any handler without try/catch or equivalent. Result: [pending] | MEDIUM | T-3, T-4 | FR-6, AC-6 |
| T-10 | Check existing tests against the AC list and record which of AC-1 to AC-6 have no test coverage. Result: [pending] | LOW | T-2 | AC-1 to AC-6 |

### Phase 2 - Harden (only where Phase 1 found a gap)
| ID | Task | Complexity | Depends on | Traces to |
|----|------|-----------|------------|-----------|
| T-11 | Fix each gap found in T-4 to T-9 with the smallest change, keeping routes, response shapes, the error response shape and `src/validators.ts` unchanged. Skipped for any item that verified clean. Blocked by Phase 1 findings. | MEDIUM | T-4, T-5, T-6, T-7, T-8, T-9 | FR-1 to FR-6 |
| T-12 | Add or extend tests for any AC from T-10 that lacks coverage (duplicate ISBN, invalid email, 14-day due date, error path per route). Tests only, no new endpoints or tables. | MEDIUM | T-10, T-11 | AC-3 to AC-6 |

### Phase 3 - Final validation
| ID | Task | Complexity | Depends on | Traces to |
|----|------|-----------|------------|-----------|
| T-13 | Run `npm run build` and `npm test`; both must pass. Confirm the diff adds no new tables, columns or endpoints and leaves `src/validators.ts` unchanged. Result: [pending] | LOW | T-11, T-12 | NFR-1, NFR-2, AC-7 |
| T-14 | Hand the verification results (per-AC pass/fix, test output) to the design and developer stages. | LOW | T-13 | DoD |

## 3. Dependency Order
T-1 -> (T-2, T-3) -> T-4 -> T-9; T-3 -> (T-5, T-6, T-7, T-8); T-2 -> T-10; (T-4 to T-9) -> T-11 -> T-12 (also needs T-10) -> T-13 -> T-14.

## 4. Blocked Tasks
- Everything is blocked by T-1: the source repo is not in the working directory. Until it is located, no verification result can be stated.
- T-11 is blocked by the outcomes of T-4 to T-9. It may turn out to be empty.
- Later git stages (branch, commit, PR) are blocked until a git repo is confirmed (Req Open Q3). They are not performed in this run.

## 5. Risks and Open Items
- Requirements Open Q1 (Confluence space `AISDLC` vs. story key `EPMEDUAI-3365`) is for the design stage. [pending]
- Exact email rule, error status codes and wording are [pending] until T-3.
- `pay-fine` and `waive-fine` have no auth check. Known limitation, left as is (Req Section 8).
- No effort estimates beyond the LOW/MEDIUM/HIGH labels; Jira has no story points.

## 6. Out of Scope
New tables, columns or endpoints; authentication; payment processing; a unique constraint on email; frontend changes.
