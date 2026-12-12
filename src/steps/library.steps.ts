import { expect } from '@playwright/test';
import { Given, When, Then } from './bddTest';
import type { LibraryTab } from '../pages/library/LibraryBasePage';
import { DataLoader } from '../utils/DataLoader';

interface TestData {
  book: { title: string; author: string; isbn: string };
  member: { name: string; email: string };
  loanPeriodDays: number;
}

const data = DataLoader.load<TestData>('library-testdata');

function isoDateInDays(days: number): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days))
    .toISOString()
    .slice(0, 10);
}

// ---------- Given ----------

Given('I open the Smart Library app', async ({ booksPage }) => {
  await booksPage.open();
});

Given('a book with a unique ISBN already exists', async ({ request, ctx }) => {
  ctx.isbn = DataLoader.unique(data.book.isbn);
  const res = await request.post('/api/books', {
    data: { title: data.book.title, author: data.book.author, isbn: ctx.isbn },
  });
  expect(res.status()).toBe(201);
});

Given('a member named {string} exists', async ({ request }, name: string) => {
  const res = await request.post('/api/members', {
    data: { name, email: DataLoader.unique(data.member.email) },
  });
  expect(res.status()).toBe(201);
});

Given('an available book and a member exist', async ({ request, ctx }) => {
  const book = await request.post('/api/books', {
    data: { title: data.book.title, author: data.book.author, isbn: DataLoader.unique(data.book.isbn) },
  });
  const member = await request.post('/api/members', {
    data: { name: data.member.name, email: DataLoader.unique(data.member.email) },
  });
  expect(book.status()).toBe(201);
  expect(member.status()).toBe(201);
  ctx.bookId = (await book.json()).id;
  ctx.memberId = (await member.json()).id;
});

// ---------- When ----------

When('I open the {string} tab', async ({ booksPage }, tab: string) => {
  await booksPage.openTab(tab as LibraryTab);
});

When('I add a book with a unique ISBN', async ({ booksPage }) => {
  await booksPage.addBook(data.book.title, data.book.author, DataLoader.unique(data.book.isbn));
});

When('I add another book with the same ISBN', async ({ booksPage, ctx }) => {
  await booksPage.addBook(`${data.book.title} (copy)`, data.book.author, ctx.isbn!);
});

When('I add a member with the email {string}', async ({ membersPage }, email: string) => {
  await membersPage.addMember(data.member.name, email);
});

When('I search members for {string}', async ({ membersPage }, query: string) => {
  await membersPage.search(query);
});

When('I issue a loan for that book to that member', async ({ loansPage, ctx }) => {
  await loansPage.issueLoan(ctx.bookId!, ctx.memberId!);
});

// ---------- Then ----------

Then('I see the message {string}', async ({ booksPage }, text: string) => {
  await booksPage.expectMessage(text);
});

Then('the members table shows {string}', async ({ membersPage }, name: string) => {
  await expect(membersPage.table).toContainText(name);
});

Then('the loan is due {int} days from today', async ({ loansPage }, days: number) => {
  // The success message reads "Loan <id> issued, due <YYYY-MM-DD>".
  await expect(loansPage.message).toContainText(`due ${isoDateInDays(days)}`);
});
