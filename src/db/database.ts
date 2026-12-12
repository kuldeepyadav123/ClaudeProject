import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// The connection is opened once, at module load, and cached. Tests set
// LIBRARY_DB_PATH before the first import so each test file gets its own DB.
const dbPath = process.env.LIBRARY_DB_PATH || path.join(process.cwd(), 'data', 'library.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON');

function columnExists(table: string, column: string): boolean {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return columns.some((c) => c.name === column);
}

// Additive, idempotent migration: add a column only if it is missing.
function addColumnIfMissing(table: string, column: string, definition: string): void {
  if (!columnExists(table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id),
      member_id INTEGER NOT NULL REFERENCES members(id),
      issued_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      returned_date TEXT
    );
  `);

  // Fine tracking columns were added after the first release.
  addColumnIfMissing('loans', 'fine_amount', 'REAL');
  addColumnIfMissing('loans', 'fine_paid', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('loans', 'fine_waived', 'INTEGER NOT NULL DEFAULT 0');

  // Only create the unique ISBN index when existing data allows it.
  const duplicate = db
    .prepare('SELECT isbn FROM books GROUP BY isbn HAVING COUNT(*) > 1 LIMIT 1')
    .get();
  if (!duplicate) {
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_books_isbn_unique ON books(isbn)');
  } else {
    console.warn('Duplicate ISBNs found: idx_books_isbn_unique was not created.');
  }
}

initSchema();
