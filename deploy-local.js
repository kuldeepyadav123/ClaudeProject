#!/usr/bin/env node
// Extracts the newest artifact into deploy/, installs production
// dependencies and starts the app on http://localhost:5050.
// The database lives in data/ at the repo root, outside deploy/, so it
// survives redeployments.
const { execSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const artifactsDir = path.join(root, 'artifacts');
const deployDir = path.join(root, 'deploy');
const dbPath = process.env.LIBRARY_DB_PATH || path.join(root, 'data', 'library.db');

const artifacts = fs.existsSync(artifactsDir)
  ? fs.readdirSync(artifactsDir).filter((f) => f.endsWith('.tar.gz')).sort()
  : [];
if (artifacts.length === 0) {
  console.error('No artifact found. Run "npm run build:artifact" first.');
  process.exit(1);
}
const latest = artifacts[artifacts.length - 1];

console.log(`Deploying ${latest}`);
fs.rmSync(deployDir, { recursive: true, force: true });
fs.mkdirSync(deployDir, { recursive: true });
execSync(`tar -xzf "${path.join('..', 'artifacts', latest)}"`, { cwd: deployDir, stdio: 'inherit' });
execSync('npm ci --omit=dev --no-audit --no-fund', { cwd: deployDir, stdio: 'inherit' });

console.log(`Database: ${dbPath}`);
const child = spawn(process.execPath, ['dist/server.js'], {
  cwd: deployDir,
  stdio: 'inherit',
  env: { ...process.env, LIBRARY_DB_PATH: dbPath },
});
child.on('exit', (code) => process.exit(code ?? 0));
