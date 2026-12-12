import { LibraryBasePage } from './LibraryBasePage';
import { libraryLocators } from '../locators/library/libraryLocators';

const L = libraryLocators.books;

export class BooksPage extends LibraryBasePage {
  async addBook(title: string, author: string, isbn: string): Promise<void> {
    await this.byTestId(L.title).fill(title);
    await this.byTestId(L.author).fill(author);
    await this.byTestId(L.isbn).fill(isbn);
    await this.byTestId(L.submit).click();
  }
}
