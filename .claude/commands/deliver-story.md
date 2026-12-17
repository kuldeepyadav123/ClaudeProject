---
description: Run the Agentic SDLC pipeline for a Jira story end to end, starting from Stage 1a. Leave the argument empty to browse the EPMEDUAI backlog instead of naming a story.
argument-hint: [EPMEDUAI-{{NUMBER}}]
---

Run the full Agentic SDLC pipeline for Jira story `$ARGUMENTS`
yourself, in this session — do not spawn a separate "orchestrator"
subagent. You (the main session) directly Task-invoke each top-level
stage agent below, in order, the same way `docs-coordinator.md` already
Task-invokes its own 3 subagents one level down. A called subagent
cannot see this session's conversation history, so pass it context
explicitly in the Task invocation.

- If an argument was given, it is a story ID in the form
  EPMEDUAI-{{NUMBER}}: `$ARGUMENTS`. Task-invoke `story-fetcher`
  (`.claude/agents/story-fetcher.md`) directly in Single Story Mode with
  that ID.
- If no argument was given, Task-invoke `story-fetcher` in Backlog Mode
  so it lists the open EPMEDUAI stories for the human to choose from.
- Optionally, if there's no existing story yet, the human may
  describe a gap/enhancement directly in chat to trigger `story-fetcher`'s
  optional Stage 0 (human-approved Jira story creation) first — it
  hands off into the same Stage 1a flow once the story exists. The
  human can also explicitly ask to scan the repo for enhancements to
  trigger `gap-finder` — or it triggers automatically if
  Backlog Mode's live query comes back with zero open stories.

## Pipeline Flow (ASCII)

```
(optional) Human asks to scan the repo, OR AUTOMATIC when Backlog
           Mode's live query returns zero open stories
         │
         ▼
┌────────────────────────┐
│ Gap Scanner Agent        │──► ranked list of grounded candidates
│ (repo-only, no Jira)    │    human picks zero or more, one at a time
└────────────────────────┘
         │
         ▼
(optional) Human describes a gap/enhancement (directly, or via
           a candidate handed off from Gap Scanner Agent)
         │
         ▼
┌────────────────────────┐
│ Stage 0 Create Story    │──► new EPMEDUAI-{{NUMBER}} story, or an
│ (dedup check, then      │    existing matched story (no duplicate)
│  human-approved create) │    (the only Jira write in the pipeline)
└────────────────────────┘
         │
         ▼
EPMEDUAI Backlog / EPMEDUAI-{{NUMBER}}   ◄── unchanged entry points:
         │                              /deliver-story (backlog) or
         ▼                              /deliver-story EPMEDUAI-{{NUMBER}}
┌────────────────────────┐              skip Stage 0 entirely
│ Stage 1a Jira Lookup     │──► story ID + fetched Jira details
└────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────────┐
│ Stage 1b-3 Documentation Agent                               │
│   ├─ Requirements Subagent → requirements-{{STORY_ID}}.md     │
│   │      ✅ CHECKPOINT — chat APPROVE/REJECT (no PR)          │
│   ├─ Planner Subagent      → impl-plan-{{STORY_ID}}.md        │
│   │      ✅ CHECKPOINT — chat APPROVE/REJECT                  │
│   │      on APPROVE: commits requirements + plan, opens the   │
│   │      one Dev PR early (partial body)                      │
│   └─ Design Subagent       → design-{{STORY_ID}}.md            │
│          ✅ CHECKPOINT — chat APPROVE/REJECT (no PR)          │
│          on APPROVE: publishes Confluence Design page         │
└──────────────────────────────────────────────────────────────┘
         │  full docs/{{STORY_ID}}/ bundle approved, Dev PR open
         ▼
┌────────────────────────┐
│ Stage 4 Development     │──► commits design-{{STORY_ID}}.md + src/
│                          │    onto the same branch, updates the
│                          │    same Dev PR's body (app repo)
└────────────────────────┘
         │
         ▼
┌────────────────────────┐
│ Stage 5 Code Review     │──► PR comments (Issue/Suggestion)
└────────────────────────┘
         │
   ✅ CHECKPOINT — confirm before posting
         ▼
┌────────────────────────┐
│ Stage 6 Merge            │──► Handoff Summary for Testing
└────────────────────────┘
         │
   ✅ CHECKPOINT — human merges Dev PR
         ▼
┌────────────────────────┐   ┌─────────────────────────┐
│ Stage 7 Deploy           │   │ Stage 8 Test Generation │
│ ──► app at localhost:5050│   │ ──► PR (test repo)      │
└────────────────────────┘   └─────────────────────────┘
   both fed directly by Stage 6's Handoff Summary — Stage 8
   (test *generation*, document-driven) does not need the app
   deployed, so it may run concurrently with Stage 7, not strictly
   after it
         │                              │
   ✅ CHECKPOINT — confirm deployed   ✅ CHECKPOINT — confirm scope
         │                              │ before generating
         └───────────────┬──────────────┘
                          ▼
              ┌────────────────────────┐
              │ Stage 9 Test Execution  │──► evidence log (human-reported)
              └────────────────────────┘
   requires BOTH Stage 7 (app deployed) and Stage 8 (tests
   generated) complete — execution genuinely needs the live app
         │
   ✅ CHECKPOINT — wait for pass/fail results
         ▼
┌────────────────────────┐
│ Stage 10 Documentation  │──► Confluence Batch Summary (AISDLC)
└────────────────────────┘
         │
   🎉 PIPELINE COMPLETE
```

## All Stage Agents (Task-invoke directly, in this order)

-   Gap Scanner (optional before Stage 0, auto-triggered by Stage 1a
    Backlog Mode on zero open stories): `.claude/agents/gap-finder.md`
    — repo-only, never calls Jira directly
-   Stage 0 (optional): `.claude/agents/story-fetcher.md` (same agent as
    Stage 1a — see its Stage 0 section)
-   Stage 1a: `.claude/agents/story-fetcher.md`
-   Stage 1b-3: `.claude/agents/docs-coordinator.md`
    -   `.claude/agents/requirements-analyst.md`
    -   `.claude/agents/implementation-planner.md`
    -   `.claude/agents/solution-architect.md`
-   Stage 4: `.claude/agents/code-developer.md`
-   Stage 5–6: `.claude/agents/code-reviewer.md`
-   Stage 7: `.claude/agents/release-deployer.md`
-   Stage 8–9: `.claude/agents/qa-test-engineer.md`
-   Stage 10: `.claude/agents/release-documenter.md`

## All Skill Files

-   `.claude/skills/jira-story-gateway/SKILL.md`
-   `.claude/skills/safe-file-writer/SKILL.md`
-   `.claude/skills/branch-committer/SKILL.md`
-   `.claude/skills/pull-request-manager/SKILL.md`
-   `.claude/skills/review-comment-poster/SKILL.md`
-   `.claude/skills/confluence-page-publisher/SKILL.md`
-   `.claude/skills/test-evidence-logger/SKILL.md`

## Context Flow Between Stages

-   Stage 1a Backlog Mode with zero results → triggers Gap Scanner automatically (no human request needed for the scan itself, since it's repo-only, read-only)
-   Gap Scanner (optional or auto-triggered) → ranked list of grounded candidates, human picks zero or more → each picked candidate feeds into Stage 0 one at a time (title + description only — Gap Scanner never touches Jira itself)
-   Stage 0 (optional) → new EPMEDUAI-{{NUMBER}} story ID, or an existing matched story ID (dedup hit — no duplicate created) → feeds directly into Stage 1a (Single Story Mode), same as any human-provided story ID
-   Stage 1a → story ID + fetched Jira details → used by Stage 1b-3
-   Stage 1b-3 (Documentation Agent) → docs/{{STORY_ID}}/ requirements-{{STORY_ID}}.md, impl-plan-{{STORY_ID}}.md, design-{{STORY_ID}}.md → used by Stage 4 (each subagent's file also feeds the next subagent: requirements feeds planner, both feed design). Planner Subagent additionally commits requirements + plan and opens the one Dev PR (partial body) once approved; Design Subagent additionally publishes a Confluence Design page once approved.
-   Stage 4 → commits design-{{STORY_ID}}.md + src/ onto Planner's existing branch, updates the existing Dev PR's body (app repo) → used by Stages 5, 7
-   Stage 5 → PR comments → used by Stage 6
-   Stage 6 → merged Dev PR + Handoff Summary → used by Stages 7, 8 (both fed directly and concurrently — see Stage 7/8 note below)
-   Stage 7 → running app at localhost:5050 → used by Stage 9 (execution only)
-   Stage 8 → PR (test repo) → used by Stage 9. Stage 8 (test *generation*) is document-driven (Handoff Summary + requirements doc + static repo files) and does not itself require the app to be deployed, so it may run concurrently with Stage 7 rather than strictly after it — Stage 9 (test *execution*) is the part that genuinely needs Stage 7's live app, and still explicitly waits for it.
-   Stage 9 → evidence log (pass/fail) → used by Stage 10
-   Stage 10 → Confluence page URL → pipeline complete

Pass this context explicitly in each Task tool invocation — a called subagent cannot see this session's conversation history.

## Human Checkpoints Detail

A Task-invoked agent ends when it returns its result, so it cannot sit
and wait for a chat reply. Every checkpoint therefore runs like this:

1. The agent writes its draft (or findings) and returns.
2. This session shows the human what the agent produced and asks for
   APPROVE or REJECT. Do not continue until the human answers.
3. On APPROVE, if the stage has an on-APPROVE action (commit/PR,
   Confluence publish, posting PR comments, test PR), invoke the same
   agent again with "APPROVED — post-approval mode" so it does only
   that action. Tell the human that Claude Code may show its own
   permission prompt for the commit, push, PR or publish, and that it
   has to be allowed for the step to happen.
4. Check the agent's report: if the action did not happen (for
   example the permission prompt was declined), say so and offer to
   retry. Do not move to the next stage until it has happened.
5. On REJECT, invoke the same agent with the human's feedback for a
   targeted revision, then go back to step 2.

For the three documentation stages, "approved" is recorded in the
document itself (`Status: APPROVED`), which the
`record-stage-progress` hook turns into the pipeline log and resume
point.

### Gap Scanner (optional, or automatic on an empty backlog)
The scan itself needs no human trigger when it auto-fires on a zero-result Backlog Mode query (repo-only, read-only, no external action). Chat-based checkpoint that does exist: human picks which candidate(s) from the ranked list to pursue, if any. Each pick is handed off individually to Stage 0 — picking a candidate here is not itself an APPROVE for creating a Jira issue; that happens in Stage 0's own checkpoint below.

### Stage 0 — Create Story (optional)
Chat-based, after a Mode 4 dedup check: if a match is found, human decides to use the existing issue (skip creation) or explicitly proceed with creating a new one anyway; if no match, human reviews the create draft — APPROVE → story-fetcher creates exactly one new Jira Story via `jira-story-gateway` Mode 3, then proceeds into Stage 1a Single Story Mode for it. REJECT → ask what's wrong, targeted edit to the draft, re-present (never touches Jira until APPROVEd).

### After Requirements Subagent (Stage 1b-3)
Chat-based, no PR: APPROVE → proceed to Planner Subagent. REJECT → revise requirements-{{STORY_ID}}.md, re-present.

### After Planner Subagent (Stage 1b-3)
Chat-based, on plan content: APPROVE → commit requirements + plan, open the one Dev PR (partial body), then proceed to Design Subagent. REJECT → revise impl-plan-{{STORY_ID}}.md, re-present — no git/GitHub action happens until APPROVEd.

### After Design Subagent (Stage 1b-3)
Chat-based, on design content: APPROVE → publish Confluence Design page, then Documentation Agent hands the full bundle to Stage 4 (Development). REJECT → revise design-{{STORY_ID}}.md, re-present — no Confluence action happens until APPROVEd.

### After Stage 5 — Code Review (before posting)
APPROVE → post PR comments, proceed to Stage 6. REJECT → adjust findings, re-review.

### After Stage 6 — Merge
Human merges Dev PR manually, tells Claude "PR EPMEDUAI-{{NUMBER}} merged" → agent produces Handoff Summary → proceed to Stage 7.

### After Stage 7 — Deploy
Human runs build/deploy locally, tells Claude "deployed" → Stage 7 complete. Stage 8 does not have to wait for this — it may already be running or complete, since it's fed directly by Stage 6, not Stage 7. Stage 9 is what actually waits on this checkpoint.

### Before Stage 8 — Test Generation
Human confirms scope of scenarios to automate → agent generates and opens PR in test repo. May run concurrently with Stage 7 — both are triggered directly off Stage 6's Handoff Summary.

### After Stage 9 — Test Execution
Human runs tests locally, reports "TESTING COMPLETE. Results: X passed, Y failed" → proceed to Stage 10.

## Stage Failure Handling

1.  Show clear error message with stage name and cause
2.  Ask human: retry stage or skip (only Planner Subagent, Design Subagent, and Stage 9 skippable per pipeline-config.md — Stage 1a, Requirements Subagent, Stage 4, Stage 8 never skippable)
3.  Re-run failed stage only, do not restart pipeline

## Session Recovery (crash / token limit / network failure)

If the whole session dies rather than just one stage failing (token limit hit, network drop, session closed by accident), do not try to reconstruct context from memory. Instead:

1.  Open a new Claude Code session
2.  Run `/resume-story EPMEDUAI-{{NUMBER}}`, which reads docs/{{STORY_ID}}/resume-context.md — kept up to date automatically by the `record-stage-progress.js` PostToolUse hook whenever a requirements/plan/design document is written or edited. It reads each document's `Status:` line, so a draft is never shown as approved, and its Next Action says whether to get an APPROVE, run a post-approval step (commit/PR or Confluence), or invoke the next agent
3.  That command invokes the "Next Action" agent it names via the Task tool directly — no orchestrator involved. See `.claude/hooks/record-stage-progress.js` for exactly how that file is written.

## Rules

See `.claude/rules/pipeline-rules.md` — applies to every stage. This
session never calls Jira/GitHub/Confluence directly itself while
running the pipeline; it only Task-invokes the stage agents that do.

## Hooks

Real hooks configured in `.claude/settings.json` (`.claude/hooks/guard-stage-prerequisites.js`, `.claude/hooks/record-stage-progress.js`). This session does not apply on_start/on_complete itself — each delegated stage agent/subagent applies its own (automatically for the three documentation subagents via the hook scripts; explicitly via `safe-file-writer` for the rest), so docs/{{STORY_ID}}/pipeline-log.md ends up with one row per stage regardless of which agent ran it.

## Configuration Reference

-   Pipeline config: `.claude/config/pipeline-config.md`
-   Environment variables: `.env.example`
-   Global rules: `.claude/rules/pipeline-rules.md` (app conventions: `AGENTS.md`)
