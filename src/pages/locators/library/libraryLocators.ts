// data-testid values from public/index.html and src/client/app.ts in the
// ClaudeProject app repo. Keep these in sync with the app, not guessed.
export const libraryLocators = {
  message: 'message',
  tab: (name: 'books' | 'members' | 'loans' | 'overdue') => `tab-${name}`,
  panel: (name: 'books' | 'members' | 'loans' | 'overdue') => `panel-${name}`,

  books: {
    title: 'book-title',
    author: 'book-author',
    isbn: 'book-isbn',
    submit: 'book-submit',
    table: 'books-table',
    row: (id: number) => `book-row-${id}`,
    status: (id: number) => `book-status-${id}`,
  },

  members: {
    name: 'member-name',
    email: 'member-email',
    submit: 'member-submit',
    search: 'member-search',
    searchSubmit: 'member-search-submit',
    searchClear: 'member-search-clear',
    table: 'members-table',
    row: (id: number) => `member-row-${id}`,
  },

  loans: {
    bookId: 'loan-book-id',
    memberId: 'loan-member-id',
    submit: 'loan-submit',
    table: 'loans-table',
    row: (id: number) => `loan-row-${id}`,
    dueDate: (id: number) => `loan-due-${id}`,
    returnButton: (id: number) => `loan-return-${id}`,
  },

  overdue: {
    table: 'overdue-table',
    row: (id: number) => `overdue-row-${id}`,
    fineStatus: (id: number) => `fine-status-${id}`,
    payFine: (id: number) => `pay-fine-${id}`,
    waiveFine: (id: number) => `waive-fine-${id}`,
  },
} as const;
