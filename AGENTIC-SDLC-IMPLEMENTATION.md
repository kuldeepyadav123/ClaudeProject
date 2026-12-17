# Agentic SDLC Pipeline — Implementation Guide (Demo Reference)

This document explains the Agentic SDLC pipeline implemented under
`.claude/` in this repo, as it runs in **Claude Code**: 11 agents,
7 skills, 2 slash commands, 3 executable hooks and one config file.
Use it as the reference when demoing the pipeline end to end.

The authoritative definitions are the files themselves:
`.claude/rules/pipeline-rules.md` (Pipeline Rules), `.claude/config/pipeline-config.md`
and `.claude/commands/deliver-story.md`. If this guide and those
files ever disagree, the files win.

---

## 1. The Big Idea

A Jira story (`EPMEDUAI-{{NUMBER}}`) goes from requirements to a
published Confluence summary through a chain of specialist Claude
Code agents. The agents write the documents, code, tests, PRs and
review comments, and a human approves at every meaningful checkpoint.
Nothing irreversible or external (merge, publish, post a comment,
create a Jira issue) happens without an explicit human action.

The target application is the **Smart Library Management System** in
this repo: Node.js + Express + TypeScript, SQLite via `node:sqlite`,
plain HTML/CSS/TypeScript frontend, one server on port 5050. It has
three tables only: `books`, `members`, `loans` (see `README.md`).

```
.claude/
├── agents/                    ← 11 agents (one file each)
│   ├── gap-finder.md            optional: scan repo for gaps
│   ├── story-fetcher.md         Stage 0 (optional) + Stage 1a
│   ├── docs-coordinator.md      Stage 1b-3 parent, calls the next three
│   ├── requirements-analyst.md  Stage 1b-3 subagent
│   ├── implementation-planner.md Stage 1b-3 subagent
│   ├── solution-architect.md    Stage 1b-3 subagent
│   ├── code-developer.md        Stage 4
│   ├── code-reviewer.md         Stages 5-6
│   ├── release-deployer.md      Stage 7
│   ├── qa-test-engineer.md      Stages 8-9
│   └── release-documenter.md    Stage 10
├── commands/
│   ├── deliver-story.md       ← /deliver-story — runs the pipeline
│   └── resume-story.md        ← /resume-story — crash recovery
├── skills/                    ← 7 reusable actions (SKILL.md each)
├── hooks/                     ← 3 executable hooks (Node.js + PowerShell)
├── templates/                 ← output shape for requirements/plan/design
├── config/pipeline-config.md  ← single source for formats and rules
└── settings.json              ← registers the hooks
.mcp.json                      ← jira-mcp, confluence-mcp, github-mcp servers
AGENTS.md                      ← app conventions
.claude/rules/pipeline-rules.md ← the 7 Pipeline Rules
```

Supporting folders at the repo root:
- `docs/{{STORY_ID}}/` — each story's documents, `pipeline-log.md`
  and `resume-context.md`
- `approval-screenshots/` — automatic screenshot evidence of human
  checkpoints
- `tests/evidence/` — human-reported test-run logs
- `CHANGELOG.md` — updated by Stage 10

---

## 2. How It Runs in Claude Code

- **Agents** (`.claude/agents/*.md`) have frontmatter (`name`,
  `description`, `tools`, `model`). The `tools` list is the
  enforcement point: an agent can only call the tools it is granted,
  so for example only `story-fetcher` has any `mcp__jira-mcp__*` tool.
- **Slash commands** start the pipeline: `/deliver-story
  EPMEDUAI-{{NUMBER}}` (or no argument to browse the backlog), and
  `/resume-story EPMEDUAI-{{NUMBER}}` to continue after a crash.
- **Skills** (`.claude/skills/*/SKILL.md`) are the low-level verbs
  agents call: committing, opening a PR, writing a file safely.
- **MCP servers** (`.mcp.json`) give access to external systems:
  `jira-mcp` and `confluence-mcp` (two separate `mcp-atlassian`
  instances, each with only its own credentials) and `github-mcp`
  (`@modelcontextprotocol/server-github`).
- **Hooks** (`.claude/settings.json`) are real scripts that Claude
  Code runs automatically on tool calls and prompts (section 5b).

---

## 3. The Pipeline Flow

| Stage | Agent | Output | Human checkpoint |
|---|---|---|---|
| Optional | gap-finder | ranked list of grounded gap candidates | pick zero or more |
| 0 (optional) | story-fetcher | one new Jira Story, after a dedup check | APPROVE the draft |
| 1a | story-fetcher | story ID + Jira details | pick a story (no approval gate) |
| 1b-3 | docs-coordinator → requirements-analyst | `docs/{{STORY_ID}}/requirements-{{STORY_ID}}.md` | **APPROVE/REJECT** |
| 1b-3 | docs-coordinator → implementation-planner | `impl-plan-{{STORY_ID}}.md`; on APPROVE, feature branch + commit + Dev PR (partial body) | **APPROVE/REJECT** |
| 1b-3 | docs-coordinator → solution-architect | `design-{{STORY_ID}}.md`; on APPROVE, Confluence Design page | **APPROVE/REJECT** |
| 4 | code-developer | code in `src/` + design doc committed, Dev PR body completed | none (reviewed at Stage 5) |
| 5 | code-reviewer | review findings as PR comments | **confirm before posting** |
| 6 | code-reviewer | Handoff Summary for testing | **human merges the PR** |
| 7 | release-deployer | app running at `localhost:5050` | **confirm deployed** |
| 8 | qa-test-engineer | Playwright/Gherkin tests + Test PR | **confirm test scope** |
| 9 | qa-test-engineer | evidence log in `tests/evidence/` | **human reports pass/fail** |
| 10 | release-documenter | Confluence Batch Summary + `CHANGELOG.md` | **confirm before publishing** |

### Context handoff between stages
Each stage's output is the next stage's input: Jira details feed
requirements; requirements feed the plan; both feed the design; the
docs bundle feeds Stage 4; the merged PR and Handoff Summary feed
Stages 7 and 8; reported test results feed Stage 10. Stage 8
(test generation) works from documents, so it can run alongside
Stage 7; Stage 9 (test execution) waits for the deployed app.

### Failure handling
On a failure, the pipeline names the stage and the cause, then asks
the human to retry or skip. Only the Planner and Design subagents and
Stage 9 can be skipped, and only with explicit confirmation, logged in
`pipeline-log.md`. Stage 1a, the Requirements subagent, Stage 4 and
Stage 8 can never be skipped. A failed or rejected stage is re-run on
its own; the pipeline never restarts from scratch.

---

## 4. The Agents

### Optional — gap-finder
Scans this repo for grounded enhancement candidates (README
"Intentional Limitations", missing validation, missing routes),
ranks them, and hands the human's picks to Stage 0 one at a time.
Read-only against the repo, never touches Jira. Runs automatically
when the backlog query returns zero open stories.

### Stage 0 (optional) + Stage 1a — story-fetcher
The only agent allowed to talk to Jira, through the
`jira-story-gateway` skill. Stage 1a browses the `EPMEDUAI` backlog
or fetches one story (summary, description, acceptance criteria,
story points, status, assignee). Stage 0 first searches for a
similar existing story, then, only after APPROVE, creates exactly one
new Story — the single Jira write the pipeline allows.

### Stage 1b-3 — docs-coordinator (+ 3 subagents)
Runs three subagents in sequence via the Task tool. Each writes a
local file in `docs/{{STORY_ID}}/` and stops for APPROVE/REJECT
before the next one runs. On REJECT, the same subagent makes a
targeted edit to the affected section only.

- **requirements-analyst** asks 5 clarifying questions in one
  message, then writes `requirements-{{STORY_ID}}.md`. No commit,
  no PR.
- **implementation-planner** breaks the requirements into a
  dependency-ordered task plan, `impl-plan-{{STORY_ID}}.md`. On
  APPROVE it is the one subagent that touches git: it creates the
  feature branch, commits requirements + plan, and opens the story's
  one Dev PR with a partial body (sections not yet knowable are
  marked `[pending]`).
- **solution-architect** writes `design-{{STORY_ID}}.md`:
  Architecture (Mermaid or ASCII diagram), HLD, LLD and one ASCII
  wireframe per affected screen, plus a self-review for security,
  scalability and consistency. On APPROVE it publishes the design to
  a Confluence Design page.

A document's `Status: APPROVED` line is what marks it approved; the
hooks read that line.

### Stage 4 — code-developer
Checks out the branch the planner created, implements the approved
design task by task in dependency order, and commits after each task
via `branch-committer`, including the design doc. Then updates the
same Dev PR to fill in the `[pending]` sections. It never opens a
second PR and only implements what the design and plan say.

### Stages 5-6 — code-reviewer
**Stage 5:** Reviews the Dev PR across 7 areas (Correctness, Scope
Discipline, Error Handling, Consistency, Security, Regression Risk,
Test Coverage Gaps), tags each finding Issue or Suggestion, shows them
to the human, and posts them as PR comments only after confirmation.
**Stage 6:** After the human merges the PR and says so, produces a
Handoff Summary for Testing in chat.

### Stage 7 — release-deployer
A manual gate with no external tools: it walks the human through
building and starting the app locally (see `BUILD.md`) and waits for
confirmation that `localhost:5050` is reachable.

### Stages 8-9 — qa-test-engineer
**Stage 8:** Confirms scope, builds a requirement-to-scenario
traceability list, then writes Gherkin features and Playwright
TypeScript in the test repo: the `test-automation` branch of the same
GitHub repo, checked out at `../ClaudeProject-tests`. It follows that
framework's conventions (page objects extend `LibraryBasePage`,
steps use `bddTest.ts` + `createBdd()`, data via `DataLoader`) and
uses real selectors from `public/index.html`, `src/client/app.ts` and
`src/routes/*.ts`. Opens a Test PR.
**Stage 9:** Never runs tests itself. It waits for the human to
report "TESTING COMPLETE. Results: …" and records it with
`test-evidence-logger`.

### Stage 10 — release-documenter
Publishes the Confluence **Batch Summary** page in space `AISDLC`
(story overview, design link, code changes, review findings, QA
results, deploy outcome, PR links) and updates `CHANGELOG.md`.
Missing facts are marked `[pending]`, never guessed. Confirmation
before publishing.

---

## 5. The 7 Skills

| Skill | Purpose | Used by |
|---|---|---|
| `jira-story-gateway` | Fetch a story, query the backlog, dedup search, or (Mode 3, approved) create one Story | story-fetcher |
| `safe-file-writer` | Write repo files; blocks path traversal and `.env` writes | document-writing agents |
| `branch-committer` | Stage, commit, push to a feature branch; refuses to stage `.env` | implementation-planner, code-developer, qa-test-engineer |
| `pull-request-manager` | Create or update a PR, enforcing required body sections; never merges | implementation-planner, code-developer, qa-test-engineer |
| `review-comment-poster` | Post review findings as PR comments, only after confirmation | code-reviewer |
| `confluence-page-publisher` | Create/update the Design or Batch Summary page in `AISDLC` | solution-architect, release-documenter |
| `test-evidence-logger` | Record human-reported pass/fail results; never fabricates | qa-test-engineer |

Common safety patterns:
- Pre-flight checks before acting, with a clear message when an MCP
  server isn't connected or a credential is missing
- `.env` is never read, written or committed
- Anything posted externally is shown to the human first
- Exact error messages for each failure (auth, missing branch,
  422, existing PR), so agents never guess

---

## 5b. Hooks

Registered in `.claude/settings.json` and run by Claude Code itself,
so they work even if an agent forgets a step:

- **`guard-stage-prerequisites.js`** (PreToolUse, Write) — blocks
  writing `impl-plan-*.md` before requirements exists, or
  `design-*.md` before requirements and plan exist.
- **`record-stage-progress.js`** (PostToolUse, Write|Edit) — when a
  stage document is written, appends a row to `pipeline-log.md` only
  if its state changed (DRAFT or APPROVE, read from the `Status:`
  line), and rewrites `resume-context.md` with the next action.
- **`capture-approval-screenshot.js`** (UserPromptSubmit) — when the
  human's reply starts with APPROVE, REJECT or YES, captures the full
  screen (via `capture-screen.ps1`, Windows only) into
  `approval-screenshots/{{STORY_ID}}/` and adds a row to
  `approval-screenshots/index.md`.

The result is an audit trail per story — which stage ran, what it
produced, the checkpoint decision and a screenshot of it — without
reconstructing anything from chat scrollback.

---

## 5c. Rules

`.claude/rules/pipeline-rules.md` (**Pipeline Rules**) is the one shared, numbered
rule set; every agent's `## Rules` section points to it by number:

1. **Jira — read-only, one narrow create exception.** Only
   story-fetcher, only via `jira-story-gateway`; the only write is
   creating one approved Story in Stage 0.
2. **GitHub — scoped write access.** Only `branch-committer` commits,
   only `pull-request-manager` opens/updates PRs, only
   `review-comment-poster` comments. No agent merges, no pushes to
   `main`.
3. **Confluence — two named pages, scoped space.** Design page
   (solution-architect) and Batch Summary (release-documenter), space
   `AISDLC` only, never delete.
4. **Data integrity — never invent.** Every fact traces to Jira, a
   file actually read, or the human; gaps are `[pending]`. Only the
   tables `books`, `members`, `loans`.
5. **Security.** No hardcoded credentials; `.env` never touched.
6. **Checkpoints.** Never skipped silently; nothing published
   without the human seeing the exact content first.
7. **Scope discipline.** Each stage touches only its own files; a
   REJECT gets a targeted edit, never a full regeneration.

---

## 6. Pipeline Configuration

`.claude/config/pipeline-config.md` is the single source every agent
and skill reads from:

- **Repos:** app repo `kuldeepyadav123/ClaudeProject` (`main`); test
  repo = same GitHub repo, `test-automation` branch
- **Jira:** project `EPMEDUAI` at `https://jiraeu.epam.com`, story
  format `EPMEDUAI-{{NUMBER}}`, fields to extract, minimum 3
  clarifying questions
- **Branch naming:** `feature/claude-{{STORY_ID}}-{{short-description}}`
  (app) and `feature/tests-{{STORY_ID}}` (test)
- **Commit format:** `[{{STORY_ID}}] {{description}}`, imperative,
  under 72 characters
- **PR conventions:** one Dev PR per story, opened early by the
  planner and completed by the developer; required sections for the
  Dev PR (Summary, Changes Made, Known Limitations, Reviewer
  Checklist) and Test PR (Summary, Scenarios Covered, Files Changed)
- **Code review:** the 7 review areas, Issue vs. Suggestion
- **Confluence:** space `AISDLC`, title formats, Batch Summary
  sections in order
- **Stages:** 10-minute timeout (excluding checkpoints), 1 retry on
  API failure, which stages can never be skipped
- **Outputs:** per-story folder `docs/{{STORY_ID}}/`

---

## 7. Credentials

There is no `.env.example` in this repo. The MCP servers in
`.mcp.json` read their credentials from the environment:

- **Jira (`jira-mcp`):** `JIRA_URL`, `JIRA_PERSONAL_TOKEN`
- **Confluence (`confluence-mcp`):** `CONFLUENCE_URL`,
  `CONFLUENCE_USERNAME`, `CONFLUENCE_API_TOKEN`,
  `CONFLUENCE_SPACES_FILTER`
- **GitHub (`github-mcp`):** `GITHUB_PERSONAL_ACCESS_TOKEN`. It needs
  **Pull requests: Read and write** and **Contents: Read and write**
  on the repo, or PR creation fails with "Resource not accessible by
  personal access token".

The real `.env` is git-ignored and never touched by any skill.

---

## 8. Human Checkpoints — Full List

1. Gap Scanner (optional) — pick candidates
2. Stage 0 (optional) — APPROVE the new Jira story draft
3. After requirements-analyst — APPROVE/REJECT
4. After implementation-planner — APPROVE/REJECT (APPROVE opens the Dev PR)
5. After solution-architect — APPROVE/REJECT (APPROVE publishes the Design page)
6. Before posting Stage 5 review comments — confirm findings
7. After Stage 6 — human merges the Dev PR and confirms
8. After Stage 7 — human confirms the app is deployed
9. Before Stage 8 — human confirms test scope
10. After Stage 9 — human reports actual pass/fail counts
11. Before Stage 10 publish — confirm the Confluence content

Stage 4 has no checkpoint by design; its code is reviewed at Stage 5.
Stage 1a only asks the human to pick a story.

---

## 9. Demo Script Suggestion

1. Show the app at `http://localhost:5050` (`npm run dev`) and the
   README's "Intentional Limitations" — each one is a possible story.
2. Open `.claude/rules/pipeline-rules.md`: one rule set governs every agent.
3. Show `.claude/agents/` and point out that each agent's `tools`
   list limits what it can do (only story-fetcher can reach Jira).
4. Run `/deliver-story` with no argument to browse the `EPMEDUAI`
   backlog, or `/deliver-story EPMEDUAI-{{NUMBER}}` for one story.
5. Pause at each documentation checkpoint: show the file in
   `docs/{{STORY_ID}}/`, reply APPROVE, then open
   `pipeline-log.md` and `approval-screenshots/index.md` to show the
   decision and its screenshot recorded automatically.
6. After the planner's APPROVE, show the feature branch and the
   early Dev PR with `[pending]` sections; after Stage 4, show the
   same PR completed.
7. Stage 5: show the findings *before* they are posted — the
   confirm-before-post rule.
8. Stage 6: merge the PR yourself; the agents can't.
9. Stage 10: show the Confluence Batch Summary and `CHANGELOG.md`.
10. **Crash recovery:** open `docs/{{STORY_ID}}/resume-context.md`,
    start a brand-new Claude Code session, run `/resume-story
    {{STORY_ID}}`, and show it continues at the right next step with
    no re-explanation.
11. Close on `.claude/config/pipeline-config.md` as the single config
    source and `.claude/settings.json` hooks as the automatic guards.
