import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildTestApp, getJson, postJson, TestApp } from './helpers/build-test-app';

let app: TestApp;
let isbnCounter = 0;

before(async () => { app = await buildTestApp(); });
after(async () => { await app.close(); });

async function createBookAndMember() {
  isbnCounter++;
  const book = await postJson(app.baseUrl, '/api/books', { title: `Book ${isbnCounter}`, author: 'Author', isbn: `loan-isbn-${isbnCounter}` });
  const member = await postJson(app.baseUrl, '/api/members', { name: `Member ${isbnCounter}`, email: `m${isbnCounter}@example.com` });
  return { bookId: book.body.id as number, memberId: member.body.id as number };
}

/** Moves a loan's due date into the past so it is overdue. */
function makeOverdue(loanId: number, days: number) {
  const due = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  app.db.prepare('UPDATE loans SET due_date = ? WHERE id = ?').run(due, loanId);
}

test('POST /api/loans/issue sets a 14-day due date and marks the book on loan', async () => {
  const { bookId, memberId } = await createBookAndMember();
  const res = await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  assert.equal(res.status, 201);

  const issued = Date.parse(`${res.body.issued_date}T00:00:00Z`);
  const due = Date.parse(`${res.body.due_date}T00:00:00Z`);
  assert.equal((due - issued) / (24 * 60 * 60 * 1000), 14);

  const books = await getJson(app.baseUrl, '/api/books?pageSize=100');
  const book = books.body.data.find((b: { id: number }) => b.id === bookId);
  assert.equal(book.is_available, 0);
});

test('POST /api/loans/issue rejects a book that is already on loan', async () => {
  const { bookId, memberId } = await createBookAndMember();
  await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  const res = await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  assert.equal(res.status, 409);
});

test('POST /api/loans/issue returns 404 for an unknown book or member', async () => {
  const { bookId, memberId } = await createBookAndMember();
  assert.equal((await postJson(app.baseUrl, '/api/loans/issue', { book_id: 99999, member_id: memberId })).status, 404);
  assert.equal((await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: 99999 })).status, 404);
});

test('POST /api/loans/issue requires book_id and member_id', async () => {
  const res = await postJson(app.baseUrl, '/api/loans/issue', {});
  assert.equal(res.status, 400);
});

test('GET /api/loans lists active loans only', async () => {
  const { bookId, memberId } = await createBookAndMember();
  const loan = await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  let active = await getJson(app.baseUrl, '/api/loans');
  assert.ok(active.body.some((l: { id: number }) => l.id === loan.body.id));

  await postJson(app.baseUrl, '/api/loans/return', { loan_id: loan.body.id });
  active = await getJson(app.baseUrl, '/api/loans');
  assert.ok(!active.body.some((l: { id: number }) => l.id === loan.body.id));
});

test('POST /api/loans/return makes the book available and rejects a second return', async () => {
  const { bookId, memberId } = await createBookAndMember();
  const loan = await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  const first = await postJson(app.baseUrl, '/api/loans/return', { loan_id: loan.body.id });
  assert.equal(first.status, 200);
  assert.equal(first.body.fine_amount, null);

  const second = await postJson(app.baseUrl, '/api/loans/return', { loan_id: loan.body.id });
  assert.equal(second.status, 409);
});

test('POST /api/loans/return returns 404 for an unknown loan', async () => {
  const res = await postJson(app.baseUrl, '/api/loans/return', { loan_id: 99999 });
  assert.equal(res.status, 404);
});

test('GET /api/loans/overdue includes days_overdue and fine fields', async () => {
  const { bookId, memberId } = await createBookAndMember();
  const loan = await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  makeOverdue(loan.body.id, 4);

  const res = await getJson(app.baseUrl, '/api/loans/overdue');
  const row = res.body.find((l: { id: number }) => l.id === loan.body.id);
  assert.ok(row, 'overdue loan should be listed');
  assert.equal(row.days_overdue, 4);
  assert.equal(row.fine_amount, 2);
  assert.equal(row.fine_paid, 0);
  assert.equal(row.fine_waived, 0);
});

test('pay-fine and waive-fine set their flags once', async () => {
  const a = await createBookAndMember();
  const loanA = await postJson(app.baseUrl, '/api/loans/issue', { book_id: a.bookId, member_id: a.memberId });
  makeOverdue(loanA.body.id, 2);
  await getJson(app.baseUrl, '/api/loans/overdue');

  const paid = await postJson(app.baseUrl, `/api/loans/${loanA.body.id}/pay-fine`, {});
  assert.equal(paid.status, 200);
  assert.equal(paid.body.fine_paid, 1);
  assert.equal((await postJson(app.baseUrl, `/api/loans/${loanA.body.id}/waive-fine`, {})).status, 409);

  const b = await createBookAndMember();
  const loanB = await postJson(app.baseUrl, '/api/loans/issue', { book_id: b.bookId, member_id: b.memberId });
  makeOverdue(loanB.body.id, 3);
  await getJson(app.baseUrl, '/api/loans/overdue');

  const waived = await postJson(app.baseUrl, `/api/loans/${loanB.body.id}/waive-fine`, {});
  assert.equal(waived.status, 200);
  assert.equal(waived.body.fine_waived, 1);
});

test('pay-fine rejects a loan with no fine', async () => {
  const { bookId, memberId } = await createBookAndMember();
  const loan = await postJson(app.baseUrl, '/api/loans/issue', { book_id: bookId, member_id: memberId });
  const res = await postJson(app.baseUrl, `/api/loans/${loan.body.id}/pay-fine`, {});
  assert.equal(res.status, 400);
});

test('unknown API routes return a JSON 404', async () => {
  const res = await getJson(app.baseUrl, '/api/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'Not found');
});
