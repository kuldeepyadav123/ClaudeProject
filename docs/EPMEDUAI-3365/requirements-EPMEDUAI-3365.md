# Requirements: EPMEDUAI-3365 - Smart Library Management feature enhancement

Status: DRAFT, awaiting human APPROVE/REJECT
Sources: Jira story EPMEDUAI-3365 (read-only handoff), AGENTS.md (read), and the human's answers to Q1-Q5 ("defaults" option, approved). Anything not derivable from those is marked [pending].

Note: `.claude/templates/requirements-template.md` and `.claude/skills/file-writer/SKILL.md` do not exist in the working directory, and neither does `src/` (so `src/validators.ts` could not be read). The section structure below reuses the prior draft's structure. [pending] confirm or supply the template.

## 1. Overview
Story: EPMEDUAI-3365, type Story, status Open, priority Medium, assignee Kuldeep Yadav. No epic, sprint, estimate, comments or linked items. Story points: none.

Description (verbatim, typos kept): "mplement or update the assigned Smart Library Management System feature using the approved pipeline requirements and design. * Existing API behavior remains compatible. * Only books, members, aur loans tables are used. * Duplicate ISBN is rejected. * Email format is validated. * 14-day loan due date is applied. * Error handling exists for every route. * Build aur tests pass."

Scope (Q1 answer): a verify-and-harden pass on existing behaviour covering the 7 bullets. No new features. The application is a Node.js + Express/TypeScript backend with SQLite via `node:sqlite` (AGENTS.md).

## 2. Functional Requirements
| ID | Requirement | Source |
|----|-------------|--------|
| FR-1 | Existing API behaviour remains compatible: routes, methods and response shapes unchanged. Routes: GET/POST `/api/books`; GET/POST `/api/members`; GET `/api/members/search`; GET `/api/loans`; GET `/api/loans/overdue`; POST `/api/loans/issue`, `/api/loans/return`, `/api/loans/:id/pay-fine`, `/api/loans/:id/waive-fine`. | Story bullet 1; Q1 |
| FR-2 | Only the `books`, `members` and `loans` tables are used. | Story bullet 2; AGENTS.md Rule 4 |
| FR-3 | `POST /api/books` rejects a duplicate ISBN (`books.isbn` is unique). Verify the behaviour and harden if a gap is found. | Story bullet 3; AGENTS.md |
| FR-4 | `POST /api/members` validates email format using the current validator in `src/validators.ts`, which stays unchanged. | Story bullet 4; Q1 |
| FR-5 | `POST /api/loans/issue` sets `due_date` to 14 days after the issue date. | Story bullet 5; Q1 |
| FR-6 | Every route handler has error handling, and the existing error response shape stays unchanged. | Story bullet 6; Q1 |

Already present per AGENTS.md (not independently verified, since `src/` is not in the working directory): duplicate-ISBN rejection, email validation in `src/validators.ts`, the 14-day due date in `/api/loans/issue`, try/catch in handlers, and an `npm test` script. This pass verifies each and fixes only gaps found.

## 3. Non-Functional Requirements
| ID | Requirement | Source |
|----|-------------|--------|
| NFR-1 | `npm run build` succeeds. | Story bullet 7; AGENTS.md |
| NFR-2 | `npm test` (`npm run build && tsc -p tsconfig.tests.json && node --test dist/tests/*.test.js`) passes. | Story bullet 7; AGENTS.md |
| NFR-3 | No new performance or security requirements. | Q4 |

## 4. Technical Constraints
- Existing routes, schema and stack are fixed constraints: Node.js (>= 22.5), Express, TypeScript, `node:sqlite`. (Q1; AGENTS.md)
- Schema fixed: books(id, title, author, isbn unique, is_available); members(id, name, email); loans(id, book_id, member_id, issued_date, due_date, returned_date, fine_amount, fine_paid, fine_waived). (AGENTS.md)
- The 14 days are counted from the issue date. (Q1)
- The validator in `src/validators.ts` and the existing error response shape stay unchanged. (Q1)
- The exact email validation rule: [pending] (`src/validators.ts` could not be read).
- Exact status codes and message wording of current error responses: [pending] (source not readable).

## 5. Dependencies
None on other stories or external systems. (Q2)

## 6. Acceptance Criteria
The 7 story bullets are the acceptance criteria (the Jira AC field is empty):
- [ ] AC-1: Existing API behaviour remains compatible (FR-1)
- [ ] AC-2: Only books, members and loans tables are used (FR-2)
- [ ] AC-3: Duplicate ISBN is rejected (FR-3)
- [ ] AC-4: Email format is validated (FR-4)
- [ ] AC-5: 14-day loan due date is applied (FR-5)
- [ ] AC-6: Error handling exists for every route (FR-6)
- [ ] AC-7: Build and tests pass (NFR-1, NFR-2)

## 7. Definition of Done
The 7 bullets above only. (Q3)

## 8. Out of Scope
(Q5)
- New tables, columns or endpoints
- Authentication
- Payment processing
- A unique constraint on email
- Frontend changes

Known limitation (Q4): `pay-fine` and `waive-fine` have no auth check. This is left as is.

## 9. Open Questions
1. For the design stage: AGENTS.md names the Confluence space `AISDLC` and uses `AISDLC-{{NUMBER}}` keys, while this story is `EPMEDUAI-3365`. This looks like naming drift. Which space and key convention applies is [pending].
2. `src/`, `tests/` and `.claude/templates/requirements-template.md` are absent from the working directory (`C:\Users\kuldeep_yadav\Documents\capstone\claude capstone\Claude Capstone`), although AGENTS.md describes them. Existing behaviour and the build/test status cannot be verified until the code is located. [pending]
3. The working directory is not a git repository, which affects the later branch/commit/PR stages. [pending]
4. The exact email validation rule, error status codes and message wording are [pending] (see Section 4).
5. Story points, and any enhancement beyond the 7 bullets, are not stated in Jira. Per Q1, none is assumed.
