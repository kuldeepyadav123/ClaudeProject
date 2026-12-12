# Smart Library Management System

A small library app for tracking books, members and loans. It is also the target application
for the Agentic SDLC pipeline in `.claude/` (see `AGENTS.md`).

- Backend: Node.js, Express, TypeScript, SQLite via the built-in `node:sqlite`
- Frontend: plain HTML, CSS and vanilla TypeScript (no framework, no bundler)
- One server on port 5050 serves the UI and the JSON API

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5050. Run the tests with `npm test`. Build and deploy steps are in
[BUILD.md](BUILD.md).

## Features

- **Books**: add books (title, author, ISBN) and browse them page by page. Duplicate ISBNs
  are rejected.
- **Members**: add members with a validated email address, browse them, and search by
  name or email.
- **Loans**: issue a book to a member with a 14-day due date, and return it.
- **Overdue loans**: see loans past their due date with days overdue and a fine of 0.50 per
  day, and mark a fine as paid or waived.

## API

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/books` | Paginated (`page`, `pageSize`) |
| POST | `/api/books` | `title`, `author`, `isbn`; 409 on duplicate ISBN |
| GET | `/api/members` | Paginated |
| GET | `/api/members/search` | `?q=` matches name or email; paginated |
| POST | `/api/members` | `name`, `email`; 400 on invalid email |
| GET | `/api/loans` | Active (unreturned) loans |
| GET | `/api/loans/overdue` | Active and past due, with `days_overdue`, `fine_amount`, `fine_paid`, `fine_waived` |
| POST | `/api/loans/issue` | `book_id`, `member_id`; due date is 14 days later |
| POST | `/api/loans/return` | `loan_id` |
| POST | `/api/loans/:id/pay-fine` | Marks a fine paid |
| POST | `/api/loans/:id/waive-fine` | Marks a fine waived |

Pagination defaults to 20 per page, is capped at 100, and falls back to defaults for invalid
values. Errors are returned as `{ "error": "message" }` with a 400, 404, 409 or 500 status.

## Intentional Limitations

These are deliberate, to keep the app small. Each one is a candidate for a pipeline story.

- No authentication or user roles. Anyone can pay or waive a fine.
- "Pay fine" only sets a flag. There is no real payment processing.
- Member email addresses are not required to be unique.
- Books can't be edited or deleted, and neither can members.
- No reservations or holds on books that are on loan.
- The fine rate (0.50 per day) and loan period (14 days) are constants in
  `src/validators.ts`, not configurable settings.
- Books can't be searched or filtered, only paged through.
