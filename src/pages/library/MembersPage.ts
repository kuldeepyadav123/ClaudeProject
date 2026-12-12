import type { Locator } from '@playwright/test';
import { LibraryBasePage } from './LibraryBasePage';
import { libraryLocators } from '../locators/library/libraryLocators';

const L = libraryLocators.members;

export class MembersPage extends LibraryBasePage {
  async addMember(name: string, email: string): Promise<void> {
    await this.byTestId(L.name).fill(name);
    await this.byTestId(L.email).fill(email);
    await this.byTestId(L.submit).click();
  }

  async search(query: string): Promise<void> {
    await this.byTestId(L.search).fill(query);
    await this.byTestId(L.searchSubmit).click();
  }

  get table(): Locator {
    return this.byTestId(L.table);
  }
}
