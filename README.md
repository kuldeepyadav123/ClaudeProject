# ClaudeProject-tests

UI tests for the Smart Library app in
[ClaudeProject](https://github.com/kuldeepyadav123/ClaudeProject), written in Gherkin
and run with Playwright through [playwright-bdd](https://github.com/vitalets/playwright-bdd).
The pipeline's `qa-test-engineer` agent adds a feature file here for each story (Stage 8).

## Run

Start the app first, from the ClaudeProject repo:

```bash
npm run dev            # http://localhost:5050
```

Then, in this repo:

```bash
npm install
npx playwright install chromium
npm test               # bddgen + playwright test
npm run report         # open the HTML report
```

Set `BASE_URL` to test a different address.

If `npx playwright install chromium` can't download (for example on a corporate network),
run on the installed Microsoft Edge instead:

```bash
PW_CHANNEL=msedge npm test                       # bash
$env:PW_CHANNEL="msedge"; npm test               # PowerShell
```

## Layout

| What | Where |
|---|---|
| Gherkin features | `features/*.feature` (story files: `features/library-EPMEDUAI-<number>.feature`) |
| Step definitions | `src/steps/library.steps.ts` |
| Shared test + fixtures | `src/steps/bddTest.ts` (`createBdd()`; import `Given`/`When`/`Then` from here) |
| Page objects | `src/pages/library/*.ts`, each extending `LibraryBasePage` |
| Locators | `src/pages/locators/library/libraryLocators.ts` (`data-testid` values from the app) |
| Test data | `src/data/library-testdata.json`, loaded with `DataLoader` |

Locators come from `public/index.html` and `src/client/app.ts` in the app repo. Don't guess
them. The app keeps its database between runs, so use `DataLoader.unique()` for ISBNs and
emails.
