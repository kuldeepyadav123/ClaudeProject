import { Router } from 'express';
import { db } from '../db/database';
import { isValidEmail } from '../validators';
import { parsePagination } from '../utils/pagination';

export const membersRouter = Router();

membersRouter.get('/', (req, res) => {
  try {
    const { page, pageSize, offset } = parsePagination(req.query.page, req.query.pageSize);
    const { total } = db.prepare('SELECT COUNT(*) AS total FROM members').get() as { total: number };
    const data = db
      .prepare('SELECT id, name, email FROM members ORDER BY id LIMIT ? OFFSET ?')
      .all(pageSize, offset);
    res.json({ data, page, pageSize, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch members' });
  }
});

membersRouter.get('/search', (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.status(400).json({ error: 'Query parameter q is required' });
      return;
    }
    const { page, pageSize, offset } = parsePagination(req.query.page, req.query.pageSize);
    const pattern = `%${q}%`;
    const { total } = db
      .prepare('SELECT COUNT(*) AS total FROM members WHERE name LIKE ? OR email LIKE ?')
      .get(pattern, pattern) as { total: number };
    const data = db
      .prepare('SELECT id, name, email FROM members WHERE name LIKE ? OR email LIKE ? ORDER BY id LIMIT ? OFFSET ?')
      .all(pattern, pattern, pageSize, offset);
    res.json({ data, page, pageSize, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to search members' });
  }
});

membersRouter.post('/', (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim();

    if (!name || !email) {
      res.status(400).json({ error: 'name and email are required' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Invalid email format' });
      return;
    }

    const result = db.prepare('INSERT INTO members (name, email) VALUES (?, ?)').run(name, email);
    res.status(201).json({ id: Number(result.lastInsertRowid), name, email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add member' });
  }
});
