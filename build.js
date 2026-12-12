#!/usr/bin/env node
// Builds the app and packages a deployable archive into artifacts/.
// The archive holds dist/, public/, package.json and package-lock.json.
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const artifactsDir = path.join(root, 'artifacts');
const contents = ['dist', 'public', 'package.json', 'package-lock.json'];

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, { cwd: root, stdio: 'inherit' });
}

run('npm run build');

for (const item of contents) {
  if (!fs.existsSync(path.join(root, item))) {
    console.error(`Missing ${item}. Run "npm install" first.`);
    process.exit(1);
  }
}

// Compiled tests are not part of the deployable app.
fs.rmSync(path.join(root, 'dist', 'tests'), { recursive: true, force: true });

const { version } = require('./package.json');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '');
const name = `smart-library-${version}-${stamp}.tar.gz`;
fs.mkdirSync(artifactsDir, { recursive: true });

// tar ships with Windows 10+, macOS and Linux.
run(`tar -czf "artifacts/${name}" ${contents.join(' ')}`);
console.log(`\nArtifact created: artifacts/${name}`);
