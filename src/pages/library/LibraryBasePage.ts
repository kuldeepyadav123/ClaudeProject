import { expect, type Locator, type Page } from '@playwright/test';
import { libraryLocators } from '../locators/library/libraryLocators';

export type LibraryTab = 'books' | 'members' | 'loans' | 'overdue';

/** Shared behaviour for every Smart Library tab. Page objects extend this. */
export class LibraryBasePage {
  constructor(protected readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/');
    await expect(this.page.getByTestId(libraryLocators.panel('books'))).toBeVisible();
  }

  async openTab(tab: LibraryTab): Promise<void> {
    await this.page.getByTestId(libraryLocators.tab(tab)).click();
    await expect(this.page.getByTestId(libraryLocators.panel(tab))).toBeVisible();
  }

  get message(): Locator {
    return this.page.getByTestId(libraryLocators.message);
  }

  async expectMessage(text: string | RegExp): Promise<void> {
    await expect(this.message).toBeVisible();
    await expect(this.message).toContainText(text);
  }

  protected byTestId(testId: string): Locator {
    return this.page.getByTestId(testId);
  }
}
