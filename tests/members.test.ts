import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildTestApp, getJson, postJson, TestApp } from './helpers/build-test-app';

let app: TestApp;

before(async () => { app = await buildTestApp(); });
after(async () => { await app.close(); });

test('POST /api/members creates a member', async () => {
  const res = await postJson(app.baseUrl, '/api/members', { name: 'Asha Rao', email: 'asha@example.com' });
  assert.equal(res.status, 201);
  assert.equal(res.body.email, 'asha@example.com');
});

test('POST /api/members rejects an invalid email with 400', async () => {
  const res = await postJson(app.baseUrl, '/api/members', { name: 'Bad Email', email: 'not-an-email' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Invalid email format');
});

test('POST /api/members requires name and email', async () => {
  const res = await postJson(app.baseUrl, '/api/members', { name: 'No email' });
  assert.equal(res.status, 400);
});

test('GET /api/members/search finds by name or email', async () => {
  await postJson(app.baseUrl, '/api/members', { name: 'Ravi Kumar', email: 'ravi@library.test' });
  const byName = await getJson(app.baseUrl, '/api/members/search?q=Ravi');
  assert.equal(byName.status, 200);
  assert.ok(byName.body.data.some((m: { name: string }) => m.name === 'Ravi Kumar'));

  const byEmail = await getJson(app.baseUrl, '/api/members/search?q=library.test');
  assert.ok(byEmail.body.data.some((m: { email: string }) => m.email === 'ravi@library.test'));
});

test('GET /api/members/search requires q', async () => {
  const res = await getJson(app.baseUrl, '/api/members/search');
  assert.equal(res.status, 400);
});

test('GET /api/members is paginated', async () => {
  const res = await getJson(app.baseUrl, '/api/members?page=1&pageSize=1');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 1);
  assert.ok(res.body.total >= 2);
});
