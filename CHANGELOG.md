# Changelog

All notable changes to the Smart Library Management System. Pipeline stories add an entry
here at Stage 10.

## [1.0.0] - 2026-12-12

### Added
- Books, members and loans, stored in SQLite (`node:sqlite`).
- REST API: paginated book and member lists, member search, loan issue and return,
  overdue loans with fines, and pay/waive fine.
- Duplicate ISBN rejection, email format validation, and a 14-day loan period.
- Web UI with Books, Members, Loans and Overdue tabs.
- `node:test` integration tests, plus `build.js` and `deploy-local.js` for local deploys.
