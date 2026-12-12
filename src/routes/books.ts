import { Router } from 'express';
import { db } from '../db/database';
import { isDuplicateIsbn } from '../validators';
import { parsePagination } from '../utils/pagination';

export const booksRouter = Router();

booksRouter.get('/', (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req.query.page, req.query.pageSize);
    const { total } = db.prepare('SELECT COUNT(*) AS total FROM books').get() as { total: number };
    const data = db
      .prepare('SELECT id, title, author, isbn, is_available FROM books ORDER BY id LIMIT ? OFFSET ?')
      .all(pageSize, offset);
    res.json({ data, page, pageSize, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

booksRouter.post('/', (req, res) => {
  try {
    const title = String(req.body?.title ?? '').trim();
    const author = String(req.body?.author ?? '').trim();
    const isbn = String(req.body?.isbn ?? '').trim();

    if (!title || !author || !isbn) {
      res.status(400).json({ error: 'title, author and isbn are required' });
      return;
    }
    if (isDuplicateIsbn(isbn)) {
      res.status(409).json({ error: `A book with ISBN ${isbn} already exists` });
      return;
    }

    const result = db
      .prepare('INSERT INTO books (title, author, isbn, is_available) VALUES (?, ?, ?, 1)')
      .run(title, author, isbn);
    res.status(201).json({ id: Number(result.lastInsertRowid), title, author, isbn, is_available: 1 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add book' });
  }
});
