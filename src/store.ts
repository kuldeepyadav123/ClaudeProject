import type { Book, Loan, Member } from "./types";

export class LibraryStore {
  private books: Book[] = [
    { id: 1, title: "Clean Code", author: "Robert C. Martin", available: true },
    { id: 2, title: "Design Patterns", author: "Erich Gamma", available: true },
    { id: 3, title: "The Pragmatic Programmer", author: "Andrew Hunt", available: true },
  ];

  private members: Member[] = [
    { id: 1, name: "Asha Patel" },
    { id: 2, name: "Daniel Kim" },
  ];

  private loans: Loan[] = [];
  private nextLoanId = 1;

  getBooks(search = "", sort = "title", order = "asc"): Book[] {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = normalizedSearch
      ? this.books.filter((book) =>
          `${book.title} ${book.author}`.toLowerCase().includes(normalizedSearch),
        )
      : [...this.books];

    const direction = order === "desc" ? -1 : 1;
    return filtered.sort((left, right) => {
      const leftValue = sort === "author" ? left.author : left.title;
      const rightValue = sort === "author" ? right.author : right.title;
      return leftValue.localeCompare(rightValue) * direction;
    });
  }

  getMembers(): Member[] {
    return [...this.members];
  }

  getLoans(): Loan[] {
    return this.loans.map((loan) => ({ ...loan }));
  }

  borrowBook(memberId: number, bookId: number): Loan {
    const member = this.members.find((item) => item.id === memberId);
    if (!member) {
      throw new Error("Member not found");
    }

    const book = this.books.find((item) => item.id === bookId);
    if (!book) {
      throw new Error("Book not found");
    }
    if (!book.available) {
      throw new Error("Book is unavailable");
    }

    book.available = false;
    const loan: Loan = {
      id: this.nextLoanId++,
      bookId,
      memberId,
      borrowedAt: new Date().toISOString(),
      returnedAt: null,
    };
    this.loans.push(loan);
    return { ...loan };
  }

  returnBook(loanId: number): Loan {
    const loan = this.loans.find((item) => item.id === loanId && item.returnedAt === null);
    if (!loan) {
      throw new Error("Active loan not found");
    }

    const book = this.books.find((item) => item.id === loan.bookId);
    if (!book) {
      throw new Error("Book not found");
    }

    loan.returnedAt = new Date().toISOString();
    book.available = true;
    return { ...loan };
  }
}
