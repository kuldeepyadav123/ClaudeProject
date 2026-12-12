import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

export interface TestApp {
  baseUrl: string;
  /** The app's cached node:sqlite connection (compiled src/db/database.js). */
  db: { prepare(sql: string): { run(...args: unknown[]): unknown; get(...args: unknown[]): unknown } };
  close(): Promise<void>;
}

// Compiled layout: dist/tests/helpers/ -> dist/
const distRoot = path.join(__dirname, '..', '..');

/**
 * Starts an isolated app on a random port, backed by a fresh temp-file DB.
 * LIBRARY_DB_PATH must be set before the compiled db module is first
 * required, because node:sqlite opens the connection at module load.
 * Each test file runs in its own process, so one call per file.
 */
export async function buildTestApp(): Promise<TestApp> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-test-'));
  process.env.LIBRARY_DB_PATH = path.join(tmpDir, 'library.db');

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createApp } = require(path.join(distRoot, 'server.js'));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { db } = require(path.join(distRoot, 'db', 'database.js'));

  const server: Server = await new Promise((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    db,
    close: () => new Promise<void>((resolve) => {
      server.close(() => {
        db.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
        resolve();
      });
    }),
  };
}

export async function postJson(baseUrl: string, url: string, body: unknown) {
  const res = await fetch(`${baseUrl}${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

export async function getJson(baseUrl: string, url: string) {
  const res = await fetch(`${baseUrl}${url}`);
  return { status: res.status, body: await res.json() };
}
