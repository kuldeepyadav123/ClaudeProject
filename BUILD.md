# Build and Deploy

The app runs on Node.js 22.5 or later (it uses the built-in `node:sqlite` module).

## Develop

```bash
npm install
npm run dev        # build, then start on http://localhost:5050
npm test           # build, compile tests, run node:test
```

`npm run build` compiles two things:

- the backend (`tsconfig.json`): `src/` → `dist/`
- the frontend (`tsconfig.client.json`): `src/client/app.ts` → `public/app.js`

## Build an artifact

```bash
npm run build:artifact
```

`build.js` runs `npm run build`, then packages `dist/`, `public/`, `package.json` and
`package-lock.json` into `artifacts/smart-library-<version>-<timestamp>.tar.gz`.
Compiled tests are left out.

## Deploy locally

```bash
npm run deploy:local
```

`deploy-local.js`:

1. picks the newest archive in `artifacts/`
2. clears `deploy/` and extracts the archive into it
3. runs `npm ci --omit=dev` inside `deploy/`
4. starts `deploy/dist/server.js` on http://localhost:5050

Stop the app with Ctrl+C.

## Database persistence

The SQLite file is `data/library.db` at the repo root, outside `deploy/`. Redeploying wipes
`deploy/` but keeps `data/`, so books, members and loans survive. Set `LIBRARY_DB_PATH`
to use a different file. The schema is created and migrated on every start
(`src/db/database.ts`), additively, so an older database is upgraded in place.

`data/`, `dist/`, `artifacts/` and `deploy/` are gitignored.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5050` | HTTP port |
| `LIBRARY_DB_PATH` | `data/library.db` | SQLite database file |
