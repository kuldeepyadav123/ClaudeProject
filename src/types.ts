export type Book = {
  id: number;
  title: string;
  author: string;
  available: boolean;
};

export type Member = {
  id: number;
  name: string;
};

export type Loan = {
  id: number;
  bookId: number;
  memberId: number;
  borrowedAt: string;
  returnedAt: string | null;
};
