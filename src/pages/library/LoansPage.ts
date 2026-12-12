import type { Locator } from '@playwright/test';
import { LibraryBasePage } from './LibraryBasePage';
import { libraryLocators } from '../locators/library/libraryLocators';

const L = libraryLocators.loans;

export class LoansPage extends LibraryBasePage {
  async issueLoan(bookId: number, memberId: number): Promise<void> {
    await this.byTestId(L.bookId).fill(String(bookId));
    await this.byTestId(L.memberId).fill(String(memberId));
    await this.byTestId(L.submit).click();
  }

  row(loanId: number): Locator {
    return this.byTestId(L.row(loanId));
  }

  dueDate(loanId: number): Locator {
    return this.byTestId(L.dueDate(loanId));
  }
}
