---
description: Resume the Agentic SDLC pipeline for a story after a crash, token-limit, or network failure, using its saved resume-context.md.
argument-hint: EPMEDUAI-{{NUMBER}}
---

Read `docs/$ARGUMENTS/resume-context.md` in full. It shows the last
approved stage, every artifact produced so far with its DRAFT or
APPROVED state, and the Next Action.

Do exactly what the Next Action says, following the checkpoint
procedure in `.claude/commands/deliver-story.md` (Human Checkpoints
Detail):

- If it says to show a document for APPROVE/REJECT, show it and wait
  for the human's answer before doing anything else.
- If it says a post-approval step must happen first (branch + commit +
  Dev PR, or the Confluence Design page), check whether it already
  happened (the branch/PR exists on GitHub, the page exists in
  Confluence). If not, invoke the owning agent with
  "APPROVED — post-approval mode" and confirm it worked before moving on.
- Then invoke the next agent it names via the Task tool, handing it
  what that section specifies, and continue the pipeline from there.

Do not re-run any stage that resume-context.md already shows as
approved, and never treat a DRAFT document as approved.

If `docs/$ARGUMENTS/resume-context.md` does not exist, tell the human
this story has no saved resume point and offer to start it fresh with
`/deliver-story $ARGUMENTS` instead.
