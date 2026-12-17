---
name: confluence-page-publisher
description: Create or update a Confluence page (Batch Summary or Design), scoped to the AISDLC space, one named page per story per caller, via the project's `confluence-mcp` server. Use only from release-documenter or solution-architect, and never invent page content — missing info stays [pending].
---

# Confluence Publisher Skill

## Purpose
Create or update a Confluence page via the project-scoped
`confluence-mcp` server (configured in `.mcp.json`, backed by
`mcp-atlassian` with only Confluence credentials set) — either the
Batch Summary page (release-documenter) or the Design page
(solution-architect). The create/update mechanics (search-by-title,
then update-or-create) are identical for both; only
`page_title`/`page_content` differ.

## Used By
- `release-documenter` (`.claude/agents/release-documenter.md`) — Batch
  Summary page
- `solution-architect` (`.claude/agents/solution-architect.md`) — Design
  page

## Required Tools
The server is `confluence-mcp`, so tools are named
`mcp__confluence-mcp__*`. This skill only ever uses:
- `mcp__confluence-mcp__confluence_search` — find an existing page by
  title (CQL)
- `mcp__confluence-mcp__confluence_get_page` — read a page's current
  content
- `mcp__confluence-mcp__confluence_create_page` — create a new page
- `mcp__confluence-mcp__confluence_update_page` — update an existing
  page (the server bumps the version number itself)
- **Never call** `mcp__confluence-mcp__confluence_delete_page` or any
  other `confluence-mcp` tool — Rule 3 (
  `.claude/rules/pipeline-rules.md`) forbids deleting pages entirely. `.mcp.json` also limits
  the server to these four tools via `ENABLED_TOOLS`.

## Required Environment Variables (for context only — do not read these)
The `confluence-mcp` server holds `CONFLUENCE_URL`/`CONFLUENCE_USERNAME`/
`CONFLUENCE_API_TOKEN` itself (passed through `.mcp.json` from your
environment at server startup). This skill still needs, via the
agent's normal config/env lookup (not by reading `.env` into context):
- `CONFLUENCE_SPACE_KEY`: target space key (AISDLC)

## Optional Environment Variables
- `CONFLUENCE_PARENT_PAGE_ID`: parent page to nest under

## Configuration
Read from `.claude/config/pipeline-config.md`:
- Page title format
- Batch Summary sections structure

## Input
- page_title: EPMEDUAI-{{NUMBER}} - {{story-title}} - Batch Summary
- page_content: full page content in markdown, covering all 7
  Batch Summary sections
- parent_page_id: optional, from `CONFLUENCE_PARENT_PAGE_ID`

## Pre-flight Checks
- Verify `CONFLUENCE_SPACE_KEY` is set (this is the only credential-
  adjacent value this skill needs directly; the MCP server handles
  the rest)
- Verify page_title is not empty
- Verify page_content is not empty
- Never invent facts — any missing input must be marked [pending]
- If the `mcp__confluence-mcp__*` tools aren't available, stop and
  tell the human: "The `confluence-mcp` server isn't connected — run
  `claude mcp list` to check its status, or restart the session
  after approving it."

## Steps
1. Run pre-flight checks
2. Search for an existing page with the same title in the space —
   call `mcp__confluence-mcp__confluence_search` with
   `query: "space = \"{{CONFLUENCE_SPACE_KEY}}\" AND type = page AND title = \"{{page_title}}\""`
   and `limit: 5`
3. If a page with that exact title exists:
   - Call `mcp__confluence-mcp__confluence_update_page` with
     `page_id`, `title: "{{page_title}}"`, `content: "{{page_content}}"`,
     `content_format: "markdown"`, and a short `version_comment`
     (e.g. "Updated for EPMEDUAI-{{NUMBER}}")
4. If no page exists:
   - Call `mcp__confluence-mcp__confluence_create_page` with
     `space_key: "{{CONFLUENCE_SPACE_KEY}}"`, `title: "{{page_title}}"`,
     `content: "{{page_content}}"`, `content_format: "markdown"`, and
     `parent_id: "{{CONFLUENCE_PARENT_PAGE_ID}}"` if provided
5. Return page URL and page ID

## API Details
- Send `page_content` as markdown with `content_format: "markdown"` —
  the server converts it to Confluence storage format. Do not
  hand-build storage XHTML.
- Do not pass a version number on update — `confluence_update_page`
  reads the current version and increments it itself.

## Output
On success:
- page_url: full URL to Confluence page
- page_id: Confluence page ID
- version: page version number
- action: created or updated
- status: success

## Error Handling
- 401 from a tool call:
  → Show: "The `confluence-mcp` server's credentials are invalid —
    check CONFLUENCE_USERNAME/CONFLUENCE_API_TOKEN in your environment
    and restart the session so the MCP server reloads them"
- `CONFLUENCE_SPACE_KEY` missing:
  → Show: "Set CONFLUENCE_SPACE_KEY in your environment"
- Space not found:
  → Show: "Space AISDLC not found.
           Check CONFLUENCE_SPACE_KEY in your environment"
- Permission denied (403):
  → Show: "Token lacks permission to write to this space"
- Page title conflict:
  → Append story ID to make title unique, retry creation
- Content too large:
  → Split into parent page and child pages
- MCP tool call times out or errors with a connection failure:
  → "Cannot reach the `confluence-mcp` server. Run `claude mcp list`
    to check its status"
