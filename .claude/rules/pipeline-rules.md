# Pipeline Rules

Every agent and subagent in the Agentic SDLC pipeline (`.claude/agents/`,
`.claude/skills/`) follows these numbered rules. They live in this one
file so a guardrail only ever needs to change in one place, and every
agent/skill's own `## Rules` section just points back here by number.
These rules govern pipeline behavior and take precedence over the
general app conventions in `AGENTS.md` when the two overlap.

## 1. Jira — Read-Only, One Narrow Create Exception
- Only `story-fetcher` may call the project's `jira-mcp` MCP server
  (`.mcp.json`, backed by `mcp-atlassian`), and only via the
  `jira-story-gateway` skill
- `jira-story-gateway` is read-only (`mcp__jira-mcp__jira_get_issue`,
  `mcp__jira-mcp__jira_search`) for browsing the backlog or fetching
  a story (Modes 1-2, 4). The **only** write action permitted
  anywhere in the pipeline is `jira-story-gateway` Mode 3 — creating
  exactly one new Story issue via `mcp__jira-mcp__jira_create_issue`,
  from a human-approved title/description/acceptance criteria draft
  (optional Stage 0, see `story-fetcher.md`). No agent — `story-fetcher`
  included — may call `jira_update_issue`, `jira_transition_issue`,
  `jira_add_comment`, `jira_delete_issue` or any other `jira-mcp`
  write tool, ever, even though the MCP server exposes those tools
- If a stage would normally reflect a status change back to Jira
  (e.g. "story now in development"), it must NOT do this
  automatically — tell the human to update Jira manually if needed
- No agent other than `story-fetcher` may be granted the `mcp__jira-mcp__*`
  tools or attempt to reach Jira directly
- Stage 0 (create) is optional and additive — the existing Stage 1a
  entry points (`/deliver-story`, `/deliver-story EPMEDUAI-{{NUMBER}}`)
  are unchanged and do not require it

## 2. GitHub — Scoped Write Access
- Only `branch-committer` may commit/push (via local `git`, not the
  MCP server); only `pull-request-manager` may open or update a PR (via the
  project's `github-mcp` MCP server, `.mcp.json`, backed by
  `@modelcontextprotocol/server-github`); only `review-comment-poster` may
  post PR comments (also via the `github-mcp` MCP server) — no agent
  writes git history or calls `mcp__github-mcp__*` tools outside these
  skills
- No agent ever calls `mcp__github-mcp__merge_pull_request` or otherwise
  merges a PR — merging is always a manual human action, confirmed
  back to the agent in chat
- No agent pushes directly to `main`/`GITHUB_DEFAULT_BRANCH` —
  always via a feature branch per `pipeline-config.md` naming rules
- Requirements/Design subagents never commit or open a PR (local
  files only). Planner Subagent is the one exception: on APPROVE of
  the plan, it may create the feature branch, commit the
  already-approved requirements + plan docs, and open the one Dev PR
  with a partial body — Developer Agent (Stage 4) reuses that same
  branch/PR rather than opening a second one, and updates its body
  once code exists — see `docs-coordinator.md` / `implementation-planner.md`

## 3. Confluence — Two Named Pages, Scoped Space
- Only `release-documenter` and `solution-architect` may call
  `confluence-page-publisher`, which talks to the project's
  `confluence-mcp` MCP server (`.mcp.json`, a separate
  `mcp-atlassian` instance with only Confluence credentials) via
  `mcp__confluence-mcp__confluence_search`/`confluence_get_page`/
  `confluence_create_page`/`confluence_update_page`
- Each may only create or update its own one named page per story,
  in space `AISDLC` — `release-documenter`: the Batch Summary page;
  `solution-architect`: the Design page — never call
  `confluence_delete_page`, never touch pages outside that
  space or that don't match the story's title format

## 4. Data Integrity — Never Invent
- Every fact in a generated document must trace back to a real
  source: a Jira API response, a file actually read, or a human's
  answer in chat — never fabricated
- If information is genuinely missing, mark it `[pending]` (or ask
  the human) — never guess or fill a gap silently
- App schema constraint: tables are only `books`, `members`,
  `loans` — never invent additional tables, columns, or endpoints

## 5. Security
- Never hardcode credentials, tokens, or passwords in generated
  code or docs — always read from environment variables
- `.env` is never read into context, written to, or committed by
  any skill (enforced in `safe-file-writer` and `branch-committer`)

## 6. Checkpoints
- Never skip a human checkpoint silently, even on a stage marked
  skippable in `pipeline-config.md` — skipping still requires
  explicit human confirmation, and gets logged in
  `docs/{{STORY_ID}}/pipeline-log.md` with a note that it was
  skipped
- Nothing that posts or publishes externally (PR comments,
  Confluence page) proceeds without the human seeing the exact
  content first and confirming

## 7. Scope Discipline
- Each stage only touches the files it owns — e.g. Design Subagent
  never edits `impl-plan-{{STORY_ID}}.md`, Developer Agent only
  implements what's in the approved design/plan, not extra
  "while I'm here" changes
- A rejected checkpoint routes back to the agent that owns the
  rejected file — it does not restart the whole pipeline
- On REJECT: ask what specifically is wrong, then make a targeted
  edit to just the affected section(s) — never regenerate an
  entire document/review from scratch on a REJECT. This keeps
  revisions fast and makes it obvious to the human what actually
  changed between attempts.
