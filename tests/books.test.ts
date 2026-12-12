import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildTestApp, getJson, postJson, TestApp } from './helpers/build-test-app';

let app: TestApp;

before(async () => { app = await buildTestApp(); });
after(async () => { await app.close(); });

test('POST /api/books creates an available book', async () => {
  const res = await postJson(app.baseUrl, '/api/books', { title: 'Dune', author: 'Frank Herbert', isbn: '9780441013593' });
  assert.equal(res.status, 201);
  assert.equal(res.body.title, 'Dune');
  assert.equal(res.body.is_available, 1);
});

test('POST /api/books rejects a duplicate ISBN with 409', async () => {
  await postJson(app.baseUrl, '/api/books', { title: 'Emma', author: 'Jane Austen', isbn: 'dup-isbn-1' });
  const res = await postJson(app.baseUrl, '/api/books', { title: 'Emma (copy)', author: 'Jane Austen', isbn: 'dup-isbn-1' });
  assert.equal(res.status, 409);
  assert.match(res.body.error, /already exists/);
});

test('POST /api/books requires title, author and isbn', async () => {
  const res = await postJson(app.baseUrl, '/api/books', { title: 'No author' });
  assert.equal(res.status, 400);
});

test('GET /api/books is paginated', async () => {
  for (let i = 0; i < 3; i++) {
    await postJson(app.baseUrl, '/api/books', { title: `Paged ${i}`, author: 'A', isbn: `paged-${i}` });
  }
  const res = await getJson(app.baseUrl, '/api/books?page=1&pageSize=2');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 2);
  assert.equal(res.body.pageSize, 2);
  assert.ok(res.body.total >= 3);
});

test('GET /api/books falls back to defaults for invalid pagination', async () => {
  const res = await getJson(app.baseUrl, '/api/books?page=abc&pageSize=-5');
  assert.equal(res.body.page, 1);
  assert.equal(res.body.pageSize, 20);
});

test('GET /api/books caps pageSize at 100', async () => {
  const res = await getJson(app.baseUrl, '/api/books?pageSize=500');
  assert.equal(res.body.pageSize, 100);
});

test('malformed JSON returns 400', async () => {
  const res = await fetch(`${app.baseUrl}/api/books`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json',
  });
  assert.equal(res.status, 400);
});
