#!/usr/bin/env node
// UserPromptSubmit hook — automatic evidence for human checkpoints (Rule 6).
// When the human's chat reply is a checkpoint decision (APPROVE / REJECT /
// YES), take a full-screen screenshot in the background and save it under
// approval-screenshots/{{STORY_ID}}/, plus a row in approval-screenshots/index.md.
//
// Never blocks or alters the prompt: always exits 0 and prints nothing.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const DECISION = /^\s*(APPROVE[D]?|REJECT(?:ED)?|YES)\b/i;
const STORY_ID = /\b((?:AISDLC|EPMEDUAI)-\d+)\b/i;
const KIND_ORDER = ['requirements', 'impl-plan', 'design'];

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf-8');
  } catch {
    return '';
  }
}

// Story named in the reply, else the most recently touched docs/{{STORY_ID}}/ folder.
function findStoryId(prompt, cwd) {
  const named = prompt.match(STORY_ID);
  if (named) return named[1].toUpperCase();
  const docsDir = path.join(cwd, 'docs');
  try {
    const dirs = fs
      .readdirSync(docsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && STORY_ID.test(d.name))
      .map((d) => ({ name: d.name, mtime: fs.statSync(path.join(docsDir, d.name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    if (dirs.length) return dirs[0].name;
  } catch {}
  return 'no-story';
}

// The stage being decided is the first doc in pipeline order not yet APPROVED.
function findStage(storyId, cwd) {
  for (const kind of KIND_ORDER) {
    const doc = path.join(cwd, 'docs', storyId, `${kind}-${storyId}.md`);
    if (!fs.existsSync(doc)) continue;
    const head = fs.readFileSync(doc, 'utf-8').split(/\r?\n/).slice(0, 15).join('\n');
    if (!/^Status:\s*APPROVED\b/im.test(head)) return kind;
  }
  return 'checkpoint';
}

function main() {
  if (process.platform !== 'win32') return;
  let input;
  try {
    input = JSON.parse(readStdin());
  } catch {
    return;
  }
  const prompt = String(input.prompt || '');
  const match = prompt.match(DECISION);
  if (!match) return;

  const cwd = input.cwd || process.cwd();
  const decision = match[1].toUpperCase().replace(/ED$/, '').replace(/^APPROV$/, 'APPROVE');
  const storyId = findStoryId(prompt, cwd);
  const stage = findStage(storyId, cwd);

  const root = path.join(cwd, 'approval-screenshots');
  const outDir = path.join(root, storyId);
  fs.mkdirSync(outDir, { recursive: true });

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const fileName = `${stamp}_${stage}_${decision}.png`;
  const outFile = path.join(outDir, fileName);

  // Synchronous on purpose: detached/background children are killed (or
  // blocked by endpoint policy) once the hook exits, so capture inline.
  spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy', 'Bypass',
      '-File', path.join(__dirname, 'capture-screen.ps1'),
      '-OutFile', outFile,
      '-DelayMs', '0',
    ],
    { stdio: 'ignore', windowsHide: true, timeout: 15000 }
  );
  if (!fs.existsSync(outFile)) return; // capture failed — don't log a missing file

  const indexPath = path.join(root, 'index.md');
  if (!fs.existsSync(indexPath)) {
    fs.writeFileSync(
      indexPath,
      '# Approval Screenshots\n\nCaptured automatically by `.claude/hooks/capture-approval-screenshot.js`.\n\n| Timestamp | Story | Stage | Decision | Screenshot |\n|---|---|---|---|---|\n'
    );
  }
  fs.appendFileSync(
    indexPath,
    `| ${now.toISOString()} | ${storyId} | ${stage} | ${decision} | [${fileName}](${storyId}/${fileName}) |\n`
  );
}

try {
  main();
} catch {}
process.exit(0);
