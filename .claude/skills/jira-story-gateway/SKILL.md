---
name: jira-story-gateway
description: Fetch a single story, query the backlog, search by title (dedup check), or (Mode 3 only, human-approved) create a new Story issue via the project's `jira-mcp` MCP server. GET-only except Mode 3's narrow create exception — never updates/transitions/deletes issues. Use when story-fetcher needs to browse the EPMEDUAI backlog, fetch one story's details, check whether a similar story already exists, or create a new story from an approved gap/enhancement draft.
---

# Jira Reader Skill

## Purpose
Fetch a single story or query the backlog from Jira via the
project-scoped `jira-mcp` server (configured in `.mcp.json`, backed
by `mcp-atlassian`). Mode 3 is the one narrow
exception to read-only: creating a new Story issue, and only from a
human-approved draft (see Rule 1, AGENTS.md's Pipeline Rules section).

## Used By
- `story-fetcher` (`.claude/agents/story-fetcher.md`) — the only agent
  permitted to invoke this skill

## Required Tools
The project's MCP server is `jira-mcp` (`mcp-atlassian`, see
`.mcp.json`), so tools are named `mcp__jira-mcp__*`:
- `mcp__jira-mcp__jira_get_issue` — Mode 1 (issue key as argument)
- `mcp__jira-mcp__jira_search` — Modes 2 and 4 (pass the JQL shown)
- `mcp__jira-mcp__jira_create_issue` — Mode 3 only, and only with the
  exact human-approved content (the server converts markdown to ADF)
- **Never call** any other `mcp__jira-mcp__*` tool (update, transition,
  comment, delete, etc.) — this skill is only ever allowed the three
  above. Anything else would violate Rule 1 (AGENTS.md's Pipeline
  Rules section) regardless of what the caller intended.

## Pre-flight Checks
The `jira-mcp` server holds its Jira URL and credentials itself
(passed through `.mcp.json` from your environment at startup) — this
skill never reads `.env` or handles credentials directly. Before
calling a tool:
- If mode is single-story: verify ID matches format EPMEDUAI-{{NUMBER}}
- If the `mcp__jira-mcp__*` tools aren't available, stop and tell the
  human: "The `jira-mcp` server isn't connected — run `claude mcp
  list` to check its status, or restart the session after approving
  it."

## Modes

### Mode 1 — Fetch Single Story
Input: Story ID EPMEDUAI-{{NUMBER}}
Steps:
1. Call `mcp__jira-mcp__jira_get_issue` with
   `issue_key: "{{STORY_ID}}"`
2. Extract: summary, description, status.name,
   assignee.displayName, acceptance criteria, and story points —
   the story points custom field ID is instance-specific
   (commonly `customfield_10016`, but not guaranteed); if that
   field is absent from the response, search the returned fields
   for a numeric field whose name/description mentions "points" or
   "story points" before giving up and marking points `[pending]`
3. Return structured story data

### Mode 2 — Query Backlog
Input: none (queries whole EPMEDUAI project)
Steps:
1. Call `mcp__jira-mcp__jira_search` with
   `jql: "project=\"EPMEDUAI\" AND status!=Done AND issuetype=Story ORDER BY parent ASC"`
   and `limit: 50`
   (quote the project key — Atlassian's JQL parser rejects an
   unquoted value followed by AND with a 400 error)
   Only issuetype=Story is returned — Sub-tasks, Tasks, and Bugs
   are excluded so the human only picks from real user stories
2. Group results by Epic
3. Return numbered list grouped by Epic for human to choose from
4. This mode is READ-ONLY — never creates or modifies issues

### Mode 4 — Search by Title (dedup check before drafting/creating)
Input: a candidate title (e.g. from `gap-finder` or a human's
Stage 0 description)
Steps:
1. Call `mcp__jira-mcp__jira_search` with
   `jql: "project=\"EPMEDUAI\" AND summary ~ \"\\\"{{candidate_title}}\\\"\""`
   (the escaped double-quotes force Jira's text search to match the
   quoted phrase as a whole — this is an exact/near-exact phrase
   match, not a loose keyword/OR match, so a genuinely different
   story is never mistaken for a duplicate)
2. Return matches: list of {story_id, summary, status} — empty list
   if no near-exact match found
3. This mode is READ-ONLY — never creates or modifies issues. It
   only informs whether Stage 0 should skip straight to presenting
   an existing match instead of drafting a new Story.

### Mode 3 — Create Story (the one write exception, human-approved only)
Input: human-approved title, description, acceptance_criteria (from
story-fetcher's optional Stage 0 — never invoke this mode without a
prior explicit human APPROVE of this exact content, per Rule 6)
Steps:
1. Build the description as markdown: the approved description,
   then an `## Acceptance Criteria` heading and the approved
   criteria as a bullet list — exactly as approved, nothing added
2. Call `mcp__jira-mcp__jira_create_issue` with
   `project_key: "EPMEDUAI"`, `issue_type: "Story"`,
   `summary: "{{title}}"`, `description: "{{markdown from step 1}}"`
   (the server converts markdown to ADF — do not hand-build ADF)
3. Return the new issue key (e.g. EPMEDUAI-{{NUMBER}}) and its URL
4. This mode may ONLY create — never update, transition, comment on,
   or delete any issue, including the one it just created. That
   means never calling `jira_update_issue`, `jira_transition_issue`,
   `jira_add_comment` or `jira_delete_issue` even if
   it would be convenient to "fix up" the just-created issue.

## Output
Mode 1: title, description, acceptance_criteria, story_points,
status, assignee, story_id
Mode 2: list of {epic, story_id, summary, status} grouped by epic
— Story-type issues only, no sub-tasks
Mode 3: new story_id and its URL
Mode 4: list of {story_id, summary, status} matches, or empty list

## Error Handling
- 401 Unauthorized: → "The `jira-mcp` server's credentials are
  invalid — check the Jira variables in `.mcp.json`'s env and restart the
  session so the MCP server reloads them"
- 404 Not Found: → "Story EPMEDUAI-{{NUMBER}} not found.
  Verify story exists in EPMEDUAI project"
- 400 Bad Request (Mode 1/2/4): → "Invalid request. Check the JQL/issue key passed to jira_search/jira_get_issue"
- 400/422 Bad Request (Mode 3 — create payload rejected): →
  "Story creation failed — check the project/issuetype fields are
  valid for this Jira instance". If retrying, use the exact same
  approved content, never a regenerated draft
- MCP tool call times out or errors with a connection failure:
  → "Cannot reach the `jira-mcp` server. Run `claude mcp list` to
  check its status"
- Missing fields: return available fields, flag missing ones
- Empty backlog query result: → "No pending stories found in EPMEDUAI"
