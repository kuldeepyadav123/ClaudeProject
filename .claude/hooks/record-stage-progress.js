#!/usr/bin/env node
// PostToolUse hook (matcher: Write|Edit) — real on_complete replacement.
// When requirements-analyst/implementation-planner/solution-architect write
// or edit their docs/{{STORY_ID}}/*.md output, record the stage's real
// checkpoint state in pipeline-log.md and overwrite resume-context.md.
//
// The state comes from the document's own `Status:` line:
//   - `Status: APPROVED`  → the human approved it at the chat checkpoint
//   - anything else       → a draft still waiting for APPROVE/REJECT
// A row is appended only when a document's state changes, so re-saving a
// draft does not flood the log, and a draft is never logged as APPROVE.
const fs = require('fs');
const path = require('path');

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf-8');
  } catch {
    return '';
  }
}

const KIND_ORDER = ['requirements', 'impl-plan', 'design'];

const STAGES = {
  requirements: {
    name: 'Requirements Subagent',
    owner: 'requirements-analyst',
    afterApprove: null,
    next: 'implementation-planner',
  },
  'impl-plan': {
    name: 'Planner Subagent',
    owner: 'implementation-planner',
    afterApprove:
      'create the feature branch, commit requirements + plan, and open the Dev PR (implementation-planner steps 12-13). Skip if the branch and PR already exist',
    next: 'solution-architect',
  },
  design: {
    name: 'Design Subagent',
    owner: 'solution-architect',
    afterApprove:
      'publish the Confluence Design page (solution-architect post-approval step). Skip if the page already exists',
    next: 'code-developer',
  },
};

function docState(docPath) {
  try {
    const head = fs.readFileSync(docPath, 'utf-8').split(/\r?\n/).slice(0, 15).join('\n');
    return /^Status:\s*APPROVED\b/im.test(head) ? 'APPROVE' : 'DRAFT';
  } catch {
    return 'DRAFT';
  }
}

function lastLoggedState(logText, stageName) {
  const rows = logText.split(/\r?\n/).filter((line) => line.includes(`| ${stageName} |`));
  if (rows.length === 0) return null;
  const cells = rows[rows.length - 1].split('|').map((c) => c.trim());
  return cells[4] && cells[4].startsWith('APPROVE') ? 'APPROVE' : 'DRAFT';
}

function main() {
  let input;
  try {
    input = JSON.parse(readStdin());
  } catch {
    process.exit(0);
  }

  if (input.tool_name !== 'Write' && input.tool_name !== 'Edit') process.exit(0);

  const filePath = String((input.tool_input && input.tool_input.file_path) || '').replace(/\\/g, '/');
  const match = filePath.match(/docs\/((?:AISDLC|EPMEDUAI)-\d+)\/(requirements|impl-plan|design)-\1\.md$/);
  if (!match) process.exit(0);

  const storyId = match[1];
  const cwd = input.cwd || process.cwd();
  const storyDir = path.join(cwd, 'docs', storyId);
  const logPath = path.join(storyDir, 'pipeline-log.md');
  const resumePath = path.join(storyDir, 'resume-context.md');
  const timestamp = new Date().toISOString();
  const docPathFor = (k) => path.join(storyDir, `${k}-${storyId}.md`);

  fs.mkdirSync(storyDir, { recursive: true });
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(
      logPath,
      `# Pipeline Log — ${storyId}\n\n| Timestamp | Stage/Agent | Output | Checkpoint Result |\n|---|---|---|---|\n`
    );
  }

  // Log this document only if its state changed since the last row.
  const kind = match[2];
  const stage = STAGES[kind];
  const state = docState(docPathFor(kind));
  const logText = fs.readFileSync(logPath, 'utf-8');
  if (lastLoggedState(logText, stage.name) !== state) {
    const result = state === 'APPROVE' ? 'APPROVE' : 'DRAFT — awaiting APPROVE/REJECT';
    fs.appendFileSync(logPath, `| ${timestamp} | ${stage.name} | docs/${storyId}/${kind}-${storyId}.md | ${result} |\n`);
  }

  // Resume point = the first stage, in pipeline order, that isn't approved yet.
  const present = KIND_ORDER.filter((k) => fs.existsSync(docPathFor(k)));
  const artifacts = present.map((k) => `- docs/${storyId}/${k}-${storyId}.md (${docState(docPathFor(k)) === 'APPROVE' ? 'APPROVED' : 'DRAFT'})`);
  const approved = present.filter((k) => docState(docPathFor(k)) === 'APPROVE');
  const lastApproved = approved.length ? STAGES[approved[approved.length - 1]] : null;
  const pending = KIND_ORDER.find((k) => docState(docPathFor(k)) !== 'APPROVE');

  let nextAction;
  if (pending && fs.existsSync(docPathFor(pending))) {
    const s = STAGES[pending];
    nextAction = `Show docs/${storyId}/${pending}-${storyId}.md to the human for APPROVE/REJECT (owner: ${s.owner}, .claude/agents/${s.owner}.md).
On APPROVE: invoke ${s.owner} in post-approval mode — set its Status line to \`Status: APPROVED\`${s.afterApprove ? `, then ${s.afterApprove}` : ''}.
On REJECT: invoke ${s.owner} for a targeted revision.`;
  } else if (pending) {
    const prev = STAGES[KIND_ORDER[KIND_ORDER.indexOf(pending) - 1]];
    nextAction = `${prev && prev.afterApprove ? `First make sure ${prev.owner} has finished its post-approval step: ${prev.afterApprove}.\nThen invoke` : 'Invoke'}: ${STAGES[pending].owner} (.claude/agents/${STAGES[pending].owner}.md)`;
  } else {
    nextAction = `First make sure ${STAGES.design.owner} has finished its post-approval step: ${STAGES.design.afterApprove}.
Then invoke: code-developer (.claude/agents/code-developer.md)`;
  }

  const resumeContent = `# Resume Context — ${storyId}

> Generated by .claude/hooks/record-stage-progress.js from each document's
> \`Status:\` line. Run \`/resume-story ${storyId}\` in a new session.

## Story
${storyId}

## Last Approved Stage
${lastApproved ? lastApproved.name : 'none yet'}

## Artifacts Produced So Far
${artifacts.join('\n')}

## Next Action
${nextAction}
Hand it: story ID ${storyId} and the artifacts listed above.

Updated: ${timestamp}
`;

  fs.writeFileSync(resumePath, resumeContent);
  process.exit(0);
}

main();
