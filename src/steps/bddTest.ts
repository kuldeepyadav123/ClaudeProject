import { test as base, createBdd } from 'playwright-bdd';
import { BooksPage } from '../pages/library/BooksPage';
import { MembersPage } from '../pages/library/MembersPage';
import { LoansPage } from '../pages/library/LoansPage';

/** Values one scenario's steps share, e.g. ids created in a Given step. */
export interface ScenarioContext {
  isbn?: string;
  bookId?: number;
  memberId?: number;
  loanId?: number;
}

interface LibraryFixtures {
  booksPage: BooksPage;
  membersPage: MembersPage;
  loansPage: LoansPage;
  ctx: ScenarioContext;
}

// Use this test (not a separate baseTest.ts) in every step file.
export const test = base.extend<LibraryFixtures>({
  booksPage: async ({ page }, use) => { await use(new BooksPage(page)); },
  membersPage: async ({ page }, use) => { await use(new MembersPage(page)); },
  loansPage: async ({ page }, use) => { await use(new LoansPage(page)); },
  ctx: async ({}, use) => { await use({}); },
});

export const { Given, When, Then } = createBdd(test);
