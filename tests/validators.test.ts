import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// validators.js imports the db module, so point it at a temp DB first.
let v: {
  calculateDueDate(d: Date): string;
  calculateFine(due: string, asOf: Date): number;
  daysOverdue(due: string, asOf: Date): number;
  isValidEmail(e: string): boolean;
};

before(() => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-validators-'));
  process.env.LIBRARY_DB_PATH = path.join(tmpDir, 'library.db');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  v = require(path.join(__dirname, '..', 'validators.js'));
});

test('calculateDueDate adds 14 days, across month and year boundaries', () => {
  assert.equal(v.calculateDueDate(new Date('2026-03-10T12:00:00Z')), '2026-03-24');
  assert.equal(v.calculateDueDate(new Date('2026-01-25T00:00:00Z')), '2026-02-08');
  assert.equal(v.calculateDueDate(new Date('2026-12-25T23:00:00Z')), '2027-01-08');
});

test('daysOverdue is 0 on or before the due date', () => {
  assert.equal(v.daysOverdue('2026-03-24', new Date('2026-03-24T18:00:00Z')), 0);
  assert.equal(v.daysOverdue('2026-03-24', new Date('2026-03-20T00:00:00Z')), 0);
});

test('calculateFine charges 0.50 per day overdue', () => {
  assert.equal(v.calculateFine('2026-03-24', new Date('2026-03-27T09:00:00Z')), 1.5);
});

test('isValidEmail accepts normal addresses and rejects bad ones', () => {
  assert.equal(v.isValidEmail('reader@example.com'), true);
  assert.equal(v.isValidEmail('first.last@sub.example.org'), true);
  assert.equal(v.isValidEmail('no-at-sign.com'), false);
  assert.equal(v.isValidEmail('two@@example.com'), false);
  assert.equal(v.isValidEmail('spaces in@example.com'), false);
  assert.equal(v.isValidEmail('missing@tld'), false);
});
