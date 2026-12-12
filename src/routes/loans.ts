import { Router } from 'express';
import { db } from '../db/database';
import { calculateDueDate, calculateFine, daysOverdue, toIsoDate } from '../validators';

export const loansRouter = Router();

interface LoanRow {
  id: number;
  book_id: number;
  member_id: number;
  issued_date: string;
  due_date: string;
  returned_date: string | null;
  fine_amount: number | null;
  fine_paid: number;
  fine_waived: number;
}

const ACTIVE_LOANS_SQL = `
  SELECT l.id, l.book_id, b.title AS book_title, l.member_id, m.name AS member_name,
         l.issued_date, l.due_date
  FROM loans l
  JOIN books b ON b.id = l.book_id
  JOIN members m ON m.id = l.member_id
  WHERE l.returned_date IS NULL`;

function parseId(raw: unknown): number | undefined {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

function findLoan(id: number): LoanRow | undefined {
  return db.prepare('SELECT * FROM loans WHERE id = ?').get(id) as LoanRow | undefined;
}

loansRouter.get('/', (_req, res) => {
  try {
    res.json(db.prepare(`${ACTIVE_LOANS_SQL} ORDER BY l.due_date`).all());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch loans' });
  }
});

loansRouter.get('/overdue', (_req, res) => {
  try {
    const now = new Date();
    const today = toIsoDate(now);
    const rows = db
      .prepare(`
        SELECT l.id, l.book_id, b.title AS book_title, l.member_id, m.name AS member_name,
               l.issued_date, l.due_date, l.fine_paid, l.fine_waived
        FROM loans l
        JOIN books b ON b.id = l.book_id
        JOIN members m ON m.id = l.member_id
        WHERE l.returned_date IS NULL AND l.due_date < ?
        ORDER BY l.due_date`)
      .all(today) as Array<{ id: number; due_date: string }>;

    const update = db.prepare('UPDATE loans SET fine_amount = ? WHERE id = ?');
    const data = rows.map((row) => {
      const fineAmount = calculateFine(row.due_date, now);
      update.run(fineAmount, row.id);
      return { ...row, days_overdue: daysOverdue(row.due_date, now), fine_amount: fineAmount };
    });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch overdue loans' });
  }
});

loansRouter.post('/issue', (req, res) => {
  try {
    const bookId = parseId(req.body?.book_id);
    const memberId = parseId(req.body?.member_id);
    if (!bookId || !memberId) {
      res.status(400).json({ error: 'book_id and member_id are required' });
      return;
    }

    const book = db.prepare('SELECT id, is_available FROM books WHERE id = ?').get(bookId) as
      | { id: number; is_available: number }
      | undefined;
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }
    if (!db.prepare('SELECT 1 FROM members WHERE id = ?').get(memberId)) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }
    if (book.is_available !== 1) {
      res.status(409).json({ error: 'Book is already on loan' });
      return;
    }

    const now = new Date();
    const issuedDate = toIsoDate(now);
    const dueDate = calculateDueDate(now);
    const result = db
      .prepare('INSERT INTO loans (book_id, member_id, issued_date, due_date) VALUES (?, ?, ?, ?)')
      .run(bookId, memberId, issuedDate, dueDate);
    db.prepare('UPDATE books SET is_available = 0 WHERE id = ?').run(bookId);

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      book_id: bookId,
      member_id: memberId,
      issued_date: issuedDate,
      due_date: dueDate,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to issue loan' });
  }
});

loansRouter.post('/return', (req, res) => {
  try {
    const loanId = parseId(req.body?.loan_id);
    if (!loanId) {
      res.status(400).json({ error: 'loan_id is required' });
      return;
    }
    const loan = findLoan(loanId);
    if (!loan) {
      res.status(404).json({ error: 'Loan not found' });
      return;
    }
    if (loan.returned_date) {
      res.status(409).json({ error: 'Loan has already been returned' });
      return;
    }

    const now = new Date();
    const returnedDate = toIsoDate(now);
    const fineAmount = calculateFine(loan.due_date, now);
    db.prepare('UPDATE loans SET returned_date = ?, fine_amount = ? WHERE id = ?')
      .run(returnedDate, fineAmount > 0 ? fineAmount : null, loanId);
    db.prepare('UPDATE books SET is_available = 1 WHERE id = ?').run(loan.book_id);

    res.json({ id: loanId, returned_date: returnedDate, fine_amount: fineAmount > 0 ? fineAmount : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to return loan' });
  }
});

// Status flags only: no payment processing and no auth check (see README).
function settleFine(flag: 'fine_paid' | 'fine_waived') {
  return (req: { params: { id: string } }, res: import('express').Response) => {
    try {
      const loanId = parseId(req.params.id);
      if (!loanId) {
        res.status(400).json({ error: 'Invalid loan id' });
        return;
      }
      const loan = findLoan(loanId);
      if (!loan) {
        res.status(404).json({ error: 'Loan not found' });
        return;
      }
      if (!loan.fine_amount || loan.fine_amount <= 0) {
        res.status(400).json({ error: 'Loan has no fine' });
        return;
      }
      if (loan.fine_paid === 1 || loan.fine_waived === 1) {
        res.status(409).json({ error: 'Fine has already been settled' });
        return;
      }
      db.prepare(`UPDATE loans SET ${flag} = 1 WHERE id = ?`).run(loanId);
      res.json({ ...findLoan(loanId) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to update fine' });
    }
  };
}

loansRouter.post('/:id/pay-fine', settleFine('fine_paid'));
loansRouter.post('/:id/waive-fine', settleFine('fine_waived'));
