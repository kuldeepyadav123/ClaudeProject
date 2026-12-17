# Approval Screenshots

Automatic screenshot evidence of human checkpoints (Pipeline Rule 6, `.claude/rules/pipeline-rules.md`).

## How it works

`.claude/hooks/capture-approval-screenshot.js` runs as a `UserPromptSubmit`
hook (registered in `.claude/settings.json`). When your chat reply **starts
with** `APPROVE`, `APPROVED`, `REJECT`, `REJECTED` or `YES` (any case), it
captures the full screen (all monitors) via `.claude/hooks/capture-screen.ps1`
and saves:

```
approval-screenshots/
  index.md                         <- one row per capture
  <STORY_ID>/
    <timestamp>_<stage>_<DECISION>.png
```

- **Story ID**: taken from the reply if it names one (`EPMEDUAI-123`,
  `AISDLC-4`), otherwise the most recently modified `docs/<STORY_ID>/` folder.
- **Stage**: the first of `requirements` → `impl-plan` → `design` whose doc is
  not yet `Status: APPROVED`; `checkpoint` for later stages (PR comments,
  Confluence publish, deploy, etc.).

The capture runs inline and adds roughly 1 second before your reply is sent.
Any other message is ignored. Windows only, and it never blocks the prompt:
if a capture fails, nothing is logged.

Keep the checkpoint content visible on screen when you reply so it appears
in the screenshot. Screenshots show the whole desktop, so check for anything
sensitive before committing them.
