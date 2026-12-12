import { db } from './db/database';

export const LOAN_PERIOD_DAYS = 14;
export const FINE_PER_DAY = 0.5;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Formats a date as YYYY-MM-DD (UTC). */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Due date is LOAN_PERIOD_DAYS after the issue date, as YYYY-MM-DD. */
export function calculateDueDate(issuedDate: Date): string {
  const due = new Date(Date.UTC(
    issuedDate.getUTCFullYear(),
    issuedDate.getUTCMonth(),
    issuedDate.getUTCDate() + LOAN_PERIOD_DAYS,
  ));
  return toIsoDate(due);
}

/** Whole days between the due date and the given date; 0 if not overdue. */
export function daysOverdue(dueDate: string, asOf: Date): number {
  const due = Date.parse(`${dueDate}T00:00:00Z`);
  const today = Date.parse(`${toIsoDate(asOf)}T00:00:00Z`);
  return Math.max(0, Math.floor((today - due) / MS_PER_DAY));
}

/** Fine is FINE_PER_DAY for each day past the due date. */
export function calculateFine(dueDate: string, asOf: Date): number {
  return daysOverdue(dueDate, asOf) * FINE_PER_DAY;
}

export function isDuplicateIsbn(isbn: string): boolean {
  return db.prepare('SELECT 1 FROM books WHERE isbn = ?').get(isbn) !== undefined;
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}
