# How Phatter's Test Automation Works: A Beginner's Guide

This guide explains the test setup in this repo from zero. It assumes you know TypeScript and the Phatter app, but **not** Playwright or GitHub Actions. Every example is real code from this repo, so you can open the file and follow along.

**Contents**

1. [The big picture](#1-the-big-picture)
2. [Playwright in 5 minutes](#2-playwright-in-5-minutes)
3. [How our Playwright project is organised](#3-how-our-playwright-project-is-organised)
4. [Walking through one real test](#4-walking-through-one-real-test)
5. [Page Objects: why the tests read like English](#5-page-objects-why-the-tests-read-like-english)
6. [Fixtures: where `feedPage` and `sessionApi` come from](#6-fixtures-where-feedpage-and-sessionapi-come-from)
7. [Logging in once: the `setup` project and `storageState`](#7-logging-in-once-the-setup-project-and-storagestate)
8. [Three advanced tricks used in this suite](#8-three-advanced-tricks-used-in-this-suite)
9. [Running the tests on your machine](#9-running-the-tests-on-your-machine)
10. [Debugging a failing test](#10-debugging-a-failing-test)
11. [Write your first test (exercise)](#11-write-your-first-test-exercise)
12. [GitHub Actions from zero](#12-github-actions-from-zero)
13. [Our CI workflow, line by line](#13-our-ci-workflow-line-by-line)
14. [Using CI day to day](#14-using-ci-day-to-day)
15. [Glossary](#15-glossary)

---

## 1. The big picture

Different kinds of tests catch different kinds of bugs. Cheap, fast tests go at the bottom and slow, realistic ones at the top. This is called the **test pyramid**:

```
          ▲ slower, more realistic, fewer tests
          │
   k6       Performance   "Does it stay fast with 50 users at once?"
   Playwright  E2E UI      "Can a real user, in a real browser, do X?"
   Playwright  API         "Does the HTTP API behave as documented?"
   Vitest + pg SQL         "Does the database itself enforce the rules?"
   Vitest      Unit        "Does this one function return the right value?"
          │
          ▼ faster, cheaper, more tests
```

| Layer | Folder | Command | Needs |
|---|---|---|---|
| Unit / integration | `apps/*/src/__tests__`, `packages/validation` | `pnpm test` | nothing (runs offline) |
| SQL | `apps/server/src/__tests__/db` | `pnpm test:db` | a PostgreSQL database |
| API + E2E | `tests/e2e` | `pnpm test:e2e` | the app running (API + client + DB) |
| Performance | `tests/performance` | `k6 run ...` | the app running + the k6 tool (see [PERFORMANCE_GUIDE.md](PERFORMANCE_GUIDE.md)) |

**GitHub Actions** is the robot that runs all of this automatically every time someone opens a pull request. That's covered in [section 12](#12-github-actions-from-zero).

---

## 2. Playwright in 5 minutes

**Playwright** is a library that controls real browsers (Chrome, Firefox, Safari) from code. It does what you would do by hand: open a page, click, type, check what's on screen.

The four things you use in almost every test:

| Thing | What it is | Example |
|---|---|---|
| `test(...)` | declares one test | `test("user can log in", async ({ page }) => { ... })` |
| `page` | one browser tab | `await page.goto("/")` |
| **Locator** | a way to *find* an element (doesn't search yet) | `page.getByTestId("composer-input")` |
| `expect(...)` | an assertion: "this must be true" | `await expect(locator).toBeVisible()` |

A complete minimal test:

```ts
import { test, expect } from "@playwright/test";

test("home page shows the guest button", async ({ page }) => {
  await page.goto("/");                                   // open the app
  const guest = page.getByTestId("guest-signin");         // describe the element
  await expect(guest).toBeVisible();                      // assert it appears
  await guest.click();                                    // act on it
});
```

### Two ideas that make Playwright different

**1. Auto-waiting.** You never write `sleep(2000)`. When you `click()`, Playwright waits until the element exists, is visible, is enabled and isn't moving. When you `expect(...).toBeVisible()`, it **retries** for up to 10 seconds (our setting) before failing. This is why our tests don't flake when the API is a bit slow.

**2. Locators are lazy.** `page.getByTestId("post-card")` doesn't touch the page. It only searches when you act on it or assert on it, and it searches *fresh* every time. So it still works after React re-renders.

### How to find elements (in order of preference)

```ts
page.getByRole("button", { name: "Sign In" })   // how a screen reader sees it. Best.
page.getByLabel("Post content")                  // form fields with a label / aria-label
page.getByText("Passwords do not match")         // visible text
page.getByTestId("composer-input")               // data-testid="..." we added on purpose
page.locator('input[name="password"]')           // CSS: last resort
```

We added `data-testid` attributes to the React components (e.g. `PostCard.tsx`, `Login.tsx`). They don't change how the app looks; they give tests a stable handle that won't break when someone renames a CSS class or changes button text.

---

## 3. How our Playwright project is organised

```
tests/e2e/
├── playwright.config.ts      ← global settings + the "projects" list
├── src/
│   ├── config/env.ts         ← URLs of the app under test, safety checks
│   ├── api/ApiClient.ts      ← helper to call the REST API (create users, posts…)
│   ├── data/factories.ts     ← generates unique test users / post text
│   ├── pages/                ← Page Objects (one class per screen)
│   │   ├── BasePage.ts
│   │   ├── LoginPage.ts
│   │   ├── FeedPage.ts
│   │   └── MessagesPage.ts
│   ├── components/           ← Component Objects (reusable pieces of a screen)
│   │   ├── SidebarNav.ts
│   │   ├── PostCard.ts
│   │   └── ConfirmDialog.ts
│   └── fixtures/fixtures.ts  ← injects pages/clients into tests
└── specs/                    ← the actual tests
    ├── auth.setup.ts         ← runs first: creates + logs in a user
    ├── api/api-contracts.spec.ts
    └── ui/
        ├── auth-and-gateway.spec.ts
        ├── posts-crud-and-routing.spec.ts
        └── realtime-chat.spec.ts
```

### The config file: `playwright.config.ts`

The important part is **projects**. A project is "run these test files, with these settings". We have five:

| Project | Runs | Browser / device | Logged in? |
|---|---|---|---|
| `setup` | `auth.setup.ts` | none (API only) | creates the login |
| `api` | `specs/api/*` | none (pure HTTP) | each test handles it |
| `chromium-desktop` | `specs/ui/*` | Desktop Chrome | yes (via `setup`) |
| `mobile-chrome` | `specs/ui/*` | Pixel 5 phone screen | yes (via `setup`) |
| `firefox-desktop` | `specs/ui/*` | Firefox (local only) | yes (via `setup`) |

So **the same UI test file runs twice in CI**: once at desktop size and once at phone size. You write it once and get mobile coverage for free.

`dependencies: ["setup"]` means "run the `setup` project before me". You never have to run it yourself.

Other settings worth knowing:

```ts
baseURL: E2E_BASE_URL,             // page.goto("/") means http://localhost:5173/
retries: isCI ? 2 : 0,             // in CI, retry a failed test up to 2 times
trace: "on-first-retry",           // record a full "replay" when a test is retried
screenshot: "only-on-failure",     // save a PNG when something fails
video: "retain-on-failure",        // keep the video only when something fails
```

---

## 4. Walking through one real test

From `specs/ui/posts-crud-and-routing.spec.ts`:

```ts
test("TC-E2E-POST-04: delete via ConfirmModal — cancel keeps it, confirm removes it, refresh proves persistence",
  async ({ feedPage, sessionApi }) => {
    const content = buildPostContent();          // ①
    await sessionApi.createPost(content);        // ②
    await feedPage.reload();                     // ③

    const dialog = await feedPage.post(content).requestDelete();   // ④
    await dialog.cancel();
    await feedPage.expectPostVisible(content);

    await feedPage.deletePostWithConfirmModal(content);            // ⑤

    await feedPage.reload();                                       // ⑥
    await feedPage.expectPostAbsent(content);
});
```

What happens step by step:

| Step | Code | What actually happens |
|---|---|---|
| — | `async ({ feedPage, sessionApi })` | Playwright opens a browser that's **already logged in** and hands us two helpers (see [section 6](#6-fixtures-where-feedpage-and-sessionapi-come-from)). `beforeEach` already opened the feed. |
| ① | `buildPostContent()` | Makes unique text like `E2E post a1b2c3`, so we can find *our* post among many. |
| ② | `sessionApi.createPost` | Creates the post through **the API**, not the UI. That's faster and more reliable; we're not testing "create post" here. |
| ③ | `feedPage.reload()` | Reloads the page so the new post shows up. |
| ④ | `requestDelete()` then `cancel()` | Clicks the trash icon, checks the confirm dialog opened, clicks Cancel, checks the post is **still there**. |
| ⑤ | `deletePostWithConfirmModal` | Clicks trash, clicks Delete, **waits for the `DELETE /api/posts/...` response**, checks the post disappeared. |
| ⑥ | reload + `expectPostAbsent` | Proves it was really deleted on the server, not just hidden in React state. |

The test name starts with `TC-E2E-POST-04`. That ID is listed in [TEST_CASES.md](TEST_CASES.md), so anyone can trace a failure back to the requirement it covers.

---

## 5. Page Objects: why the tests read like English

Imagine 20 tests that each contain `page.getByTestId("composer-input").fill(...)`. If the composer changes, you edit 20 files. A **Page Object** is a class that wraps one screen, so selectors live in **one** place and tests call meaningful methods instead.

```
            BasePage  (abstract)
            ├─ navigate(), reload(), waitForApi(), expectPath()
            ├─ waitForGateway()   ← waits for the cold-start shield to disappear
            └─ sidebar: SidebarNav  ← a component every page has
               ▲            ▲             ▲
          LoginPage     FeedPage     MessagesPage
          login()       createPost() selectConversation()
          register()    post(text)   sendMessage()
                           │
                           └─ returns a PostCard component
                                 like(), bookmark(), requestDelete() → ConfirmDialog
```

Excerpt from `src/pages/FeedPage.ts`:

```ts
export class FeedPage extends BasePage {           // inherits navigate(), reload(), sidebar…
  protected readonly path = "/";                    // where goto() navigates

  private readonly composerInput: Locator;          // private: tests can't touch it directly
  private readonly publishBtn: Locator;

  constructor(page: Page) {
    super(page);
    this.composerInput = page.getByTestId("composer-input");
    this.publishBtn = page.getByTestId("composer-submit");
  }

  async waitUntilLoaded() {                         // "how do I know this page is ready?"
    await expect(this.composerInput).toBeVisible();
  }

  async createPost(content: string) {
    await this.composerInput.fill(content);
    const created = this.waitForApi("/api/posts", 201, "POST"); // start listening BEFORE clicking
    await this.publishBtn.click();
    await created;                                               // wait for the server to confirm
    ...
  }
}
```

Two patterns to notice:

- **`waitForApi` is started *before* the click.** If you start listening after clicking, a fast response might already be gone and you'd wait forever.
- **Component objects** (`PostCard`, `ConfirmDialog`, `SidebarNav`) wrap a piece of a page. `PostCard` is scoped to one `<article>`, so `card.like()` can never accidentally click the like button of a different post.

---

## 6. Fixtures: where `feedPage` and `sessionApi` come from

In `async ({ feedPage, sessionApi }) => {...}` we never wrote `new FeedPage(page)`. That's a **fixture**: Playwright builds what the test asks for and cleans it up afterwards. We define ours in `src/fixtures/fixtures.ts`:

```ts
export const test = base.extend<Fixtures>({
  feedPage: async ({ page }, use) => {
    await use(new FeedPage(page));      // give the test a FeedPage for this tab
  },
  sessionApi: async ({ page }, use) => {
    await use(new ApiClient(page.request));   // API client that SHARES the browser's cookies
  },
  createUserSession: async ({ browser }, use) => {
    const sessions = [];
    await use(async (prefix) => { ... });     // test calls this to get extra users
    await Promise.all(sessions.map((s) => s.context.close()));   // ← cleanup after the test
  },
});
```

Everything before `use(...)` is **setup**, `use(...)` runs the test, and everything after is **teardown**. That's why specs import `test` from `../../src/fixtures/fixtures` instead of from `@playwright/test`.

**Which API client should I use?**

| Fixture | Cookies | Use it when |
|---|---|---|
| `sessionApi` | same as the browser tab (logged in as the primary user) | seeding data *for the user on screen* |
| `apiClient` | its own empty jar (anonymous) | API checks, or registering a user the UI will then log in as |
| `createUserSession()` | brand-new browser + brand-new user | tests that need **a second person** (e.g. chat) |

---

## 7. Logging in once: the `setup` project and `storageState`

Logging in through the UI before every test would be slow and fragile. Instead, `specs/auth.setup.ts` runs once:

```ts
setup("register primary user and persist session", async ({ request }) => {
  const api = new ApiClient(request);
  const user = await api.registerUser(buildUser("primary")); // server sets HttpOnly cookies
  await request.storageState({ path: PRIMARY_USER_STATE });   // save those cookies to a JSON file
});
```

Then the UI projects start every browser with that file:

```ts
use: { ...devices["Desktop Chrome"], storageState: PRIMARY_USER_STATE }
```

Result: every UI test opens **already logged in**. The file lives in `tests/e2e/.auth/` and is git-ignored, because it contains session cookies.

Tests that must start **logged out** override it:

```ts
test.use({ storageState: { cookies: [], origins: [] } });   // empty cookies = logged out
```

---

## 8. Three advanced tricks used in this suite

### a) Faking a sleeping server with `page.route()`

`TC-E2E-GW-01` tests the "Atmospheric Shield" without a real cold start. `page.route` intercepts network requests *inside the browser*:

```ts
await page.route("**/api/status", async (route) => {
  probes += 1;
  if (probes <= 2) await route.fulfill({ status: 503 });   // pretend the server is asleep
  else await route.continue();                              // then let real requests through
});
```

### b) Two users in two browsers

`TC-E2E-MSG-01` needs Alice and Bob online at the same time. A **BrowserContext** is like a separate incognito window, with its own cookies and its own Socket.io connection:

```ts
const alice = await createUserSession("alice");   // context #1
const bob   = await createUserSession("bob");     // context #2
await alicePage.sendMessage(ping);
await bobPage.expectMessageVisible(ping, "partner");   // arrives live, no reload
```

This test found two real bugs (BUG-009, BUG-010 in the [defect log](DEFECT_LOG.md)).

### c) Tracking a known bug with `test.fail`

```ts
test.fail(true, "BUG-005: /messages/:username deep link has no partner id");
```

This says "this test is **expected** to fail right now". The run stays green, but the bug stays visible. When someone fixes BUG-005, the test starts passing and Playwright reports it as *unexpectedly passed*, which reminds you to remove the line.

---

## 9. Running the tests on your machine

### One-time setup

```powershell
pnpm install
pnpm --filter @project-phatter/e2e exec playwright install chromium   # downloads the browser (~150 MB)
```

### You need a database and the app running

The easiest way to get a database is Docker (open Docker Desktop first):

```powershell
docker run -d --name phatter-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=phatter_dev -p 5432:5432 postgres:16-alpine
```

Create the tables (PowerShell sets env vars with `$env:`):

```powershell
$env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/phatter_dev"
pnpm --filter phatter-db db:init
```

Set the same `DATABASE_URL` in `apps/server/.env`, then start the app in **terminal 1**:

```powershell
pnpm dev          # client on http://localhost:5173, API on http://localhost:3000
```

> ⚠️ The tests create lots of users and posts. Always point them at a **throwaway** database, never at the live Neon one. The suite refuses to run against `onrender.com` / `vercel.app` URLs for this reason.

### Run tests in terminal 2

```powershell
pnpm test:e2e                                              # what CI runs: api + desktop + mobile

pnpm --filter @project-phatter/e2e test:api                # only API tests (fast, no browser)
pnpm --filter @project-phatter/e2e test:desktop            # only desktop UI
pnpm --filter @project-phatter/e2e test:mobile             # only phone-size UI

# one file, watching the browser:
pnpm --filter @project-phatter/e2e exec playwright test specs/ui/posts-crud-and-routing.spec.ts --project=chromium-desktop --headed

# one test by name:
pnpm --filter @project-phatter/e2e exec playwright test -g "TC-E2E-POST-04" --project=chromium-desktop
```

### ⭐ The best way to learn: UI mode

```powershell
pnpm --filter @project-phatter/e2e test:ui
```

This opens a window where you can click any test to run it, watch every step, see the page at each step (time-travel), and pick elements to get their locators. **Start here.**

### See the report

```powershell
pnpm --filter @project-phatter/e2e report
```

This opens an HTML page with every test, its steps, screenshots and videos of failures.

### If your servers use other ports

```powershell
$env:E2E_BASE_URL = "http://localhost:5174"
$env:E2E_API_URL  = "http://localhost:3100"
pnpm test:e2e
```

---

## 10. Debugging a failing test

When a test fails, Playwright prints something like:

```
Error: expect(locator).toBeVisible() failed
Locator: getByTestId('message-bubble').filter({ hasText: 'ping 061c00' })
Timeout: 10000ms
  at ..\src\pages\MessagesPage.ts:55
attachment #1: screenshot … test-results\...\test-failed-1.png
Error Context: test-results\...\error-context.md
```

Read it in this order:

1. **The locator line:** *what* it was looking for.
2. **The screenshot:** *what was actually on screen*.
3. **`error-context.md`:** a text snapshot of the page (great for spotting a wrong label or an error banner).
4. **The trace:** a full step-by-step replay. Locally, add `--trace on` to record one:

   ```powershell
   pnpm --filter @project-phatter/e2e exec playwright test -g "TC-E2E-MSG-01" --trace on
   pnpm --filter @project-phatter/e2e report      # click the test, then "Trace"
   ```

5. **Step through it live:** add `--debug` to pause on every action, or put `await page.pause();` in the test.

**Is it the test or the app?** A real example from building this suite: the screenshot showed Alice had sent "ping" but Bob's screen never showed it. The **server log** said `disconnected (forced server close)`. That pointed to a real app bug (BUG-010), not a test bug. Always check the app's own logs too.

---

## 11. Write your first test (exercise)

**Goal:** the Directory page loads after clicking the sidebar link.

1. Create `tests/e2e/specs/ui/directory.spec.ts`:

   ```ts
   import { test, expect } from "../../src/fixtures/fixtures";

   test.describe("Directory @directory", () => {
     test("TC-E2E-DIR-01: sidebar opens the user directory", async ({ page, feedPage }) => {
       await feedPage.goto();                     // open the timeline (already logged in)
       await feedPage.sidebar.open("directory");  // reuse the SidebarNav component
       await feedPage.expectPath("/directory");   // URL changed
       // TODO: add an assertion that something on the Directory page is visible.
       // Tip: run `test:ui`, use the "pick locator" tool on the page heading.
     });
   });
   ```

2. Run it: `pnpm --filter @project-phatter/e2e exec playwright test directory --project=chromium-desktop --headed`
3. Make it pass on mobile too: `--project=mobile-chrome`.
4. Add a row for `TC-E2E-DIR-01` to `docs/qa/test-cases.csv`.

Rules of thumb:

- One behaviour per test, named with a TC ID.
- Create your own data (`buildUser()`, `buildPostContent()`); never rely on data another test created.
- No `waitForTimeout(…)`. Wait for something meaningful (an element, a URL, an API response).
- If you need the same selector twice, it belongs in a Page Object.

---

## 12. GitHub Actions from zero

**GitHub Actions** is GitHub's built-in automation. You put YAML files in `.github/workflows/`, and GitHub runs them on its own computers when something happens in your repo, such as a push or a pull request.

Why bother? So that **nobody can merge broken code by accident**. Every PR gets a green ✅ or red ❌ next to it, automatically.

### The vocabulary

```
Workflow  (a .yml file)            ← "CI"
 └─ triggered by an EVENT          ← push to main, pull request, manual button
 └─ has JOBS (run in parallel)     ← unit-build, db-tests, e2e
     └─ each job runs on a RUNNER  ← a fresh Ubuntu virtual machine, deleted afterwards
     └─ may have SERVICES          ← extra containers, e.g. a PostgreSQL database
     └─ has STEPS (run in order)   ← "checkout code", "install", "run tests"
         └─ a step is either `run:` (a shell command)
            or `uses:` (a ready-made ACTION someone published, e.g. actions/checkout)
 └─ can save ARTIFACTS             ← files you can download after (e.g. the Playwright report)
```

Key fact: **the runner starts empty every time.** It doesn't have your code, Node, pnpm or a database, so the workflow must set all of that up from scratch. That's also why CI catches "works on my machine" problems.

### Our two workflows

| File | When it runs | What it does |
|---|---|---|
| `.github/workflows/ci.yml` | every push to `main` and every PR targeting `main` | unit tests, build, SQL tests, Playwright |
| `.github/workflows/performance.yml` | only when you click **Run workflow** | k6 load tests |

---

## 13. Our CI workflow, line by line

### The header

```yaml
name: CI                         # name shown on GitHub

on:                              # TRIGGERS
  push:
    branches: [main]             # someone pushes/merges into main
  pull_request:
    branches: [main]             # someone opens/updates a PR into main

permissions:
  contents: read                 # security: the workflow may only READ the repo

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true       # push twice quickly? cancel the older run
```

`${{ ... }}` is GitHub's expression syntax: it inserts a value at run time.

### Job 1: `unit-build` (the fast safety net)

```yaml
unit-build:
  runs-on: ubuntu-24.04                  # the runner VM (pinned: see note below)
  steps:
    - uses: actions/checkout@v4          # download our code onto the VM
    - uses: pnpm/action-setup@v4         # install pnpm (version from package.json)
    - uses: actions/setup-node@v4
      with:
        node-version: "24"
        cache: pnpm                      # reuse downloaded packages between runs (faster)
    - run: pnpm install --frozen-lockfile   # install EXACTLY what's in pnpm-lock.yaml
    - run: pnpm test                     # all Vitest tests
    - run: pnpm --filter client exec eslint src/__tests__
    - run: pnpm build                    # does the production build still compile?
```

If any step fails, the job stops and turns red ❌.

> **Why `ubuntu-24.04` and not `ubuntu-latest`?** `ubuntu-latest` is a moving label. When GitHub switched it to Ubuntu 26.04, our first CI run failed with *"Playwright does not support chromium on ubuntu26.04-x64"*. Pinning an exact version makes CI reproducible; you upgrade the OS deliberately, together with Playwright.

### Job 2: `db-tests` (a real database in CI)

```yaml
db-tests:
  services:
    postgres:                            # GitHub starts this container next to the job
      image: postgres:16-alpine
      env:
        POSTGRES_PASSWORD: postgres      # throwaway password, the DB is deleted after the run
        POSTGRES_DB: phatter_test
      ports: ["5432:5432"]               # reachable at localhost:5432
      options: --health-cmd "pg_isready -U postgres" ...   # wait until Postgres is ready
  env:
    TEST_DATABASE_URL: postgresql://postgres:postgres@localhost:5432/phatter_test
  steps:
    - ...checkout / pnpm / node / install (same as above)...
    - run: pnpm --filter phatter-db db:init   # create tables from the Prisma schema
    - run: pnpm test:db                       # run the SQL tests
```

A **service container** is how you get a database in CI without installing anything.

### Job 3: `e2e` (the whole app, then Playwright)

This job does what you did by hand in [section 9](#9-running-the-tests-on-your-machine):

```yaml
- name: Generate throwaway JWT secrets for this run
  run: |
    echo "JWT_SECRET=$(openssl rand -hex 32)" >> "$GITHUB_ENV"
```

Writing to `$GITHUB_ENV` makes a variable available to all **later** steps. The secrets are random per run, so no real secret ever lives in the repo.

```yaml
- run: pnpm --filter phatter-db db:init          # tables
- run: pnpm build                                # production client build
- name: Start API and client preview
  run: |
    nohup pnpm --filter server exec tsx src/index.ts > server.log 2>&1 &   # API in background
    nohup pnpm --filter client exec vite preview --port 4173 ... &          # client in background
    for i in $(seq 1 60); do ... curl ... done                              # wait until both answer 200
- run: pnpm --filter @project-phatter/e2e exec playwright install --with-deps chromium
- run: pnpm test:e2e
```

- `&` = run in the background so the next step can start.
- `nohup … > server.log` = keep it running and save its output to a file.
- The `for` loop polls until the servers are actually ready. Never assume they start instantly.

```yaml
- name: Upload Playwright report & traces
  if: ${{ !cancelled() }}             # run this step EVEN IF the tests failed
  uses: actions/upload-artifact@v4
  with:
    name: playwright-report
    path: |
      tests/e2e/playwright-report/
      tests/e2e/test-results/
      server.log
```

The VM is deleted after the run, so we **upload** the report, screenshots, videos, traces and server log as an **artifact** you can download.

### `performance.yml`: the manual button

```yaml
on:
  workflow_dispatch:                  # = a "Run workflow" button on GitHub
    inputs:
      script:
        type: choice
        options: [smoke, api-load, auth-stress, all]
```

It boots the same throwaway stack inside the runner and runs k6 against it, never against the live site.

---

## 14. Using CI day to day

### ⚠️ When does CI actually run?

`ci.yml` runs on **pushes to `main`** and on **pull requests into `main`**. Pushing a feature branch alone does **not** trigger it. The normal flow:

```
git switch -c feat/my-change
… commit …
git push -u origin feat/my-change
→ open a Pull Request on GitHub into main
→ CI runs automatically on the PR ✅/❌
→ fix, push again → CI re-runs
→ merge when green
```

### Where to look

1. On GitHub, open the repo, then the **Actions** tab.
2. Click a run to see the three jobs. Click a job, then a step, to see its log.
3. On a PR, the checks appear at the bottom with a **Details** link.

### When the e2e job is red

1. Open the run and scroll to **Artifacts** at the bottom.
2. Download `playwright-report` and unzip it.
3. Open the HTML report: `pnpm --filter @project-phatter/e2e exec playwright show-report path\to\playwright-report`
4. Failed tests that were retried have a **trace**. Open it and step through what happened.
5. Check `server.log` in the same artifact for backend errors.

### Running the performance tests

**Actions** tab → **Performance (k6)** → **Run workflow** → choose a script → **Run**. GitHub only shows this button once the workflow file is on the `main` branch.

### Optional: block merging when CI is red

GitHub repo **Settings** → **Branches** → add a branch protection rule for `main` → tick **Require status checks to pass** and select the three CI jobs.

### The badge

The README's CI badge shows the status of the latest `main` run, green or red, for anyone visiting the repo.

---

## 15. Glossary

| Term | Meaning |
|---|---|
| **E2E** | End-to-end: testing the whole system through its real UI, as a user would |
| **Locator** | Playwright's description of how to find an element; evaluated lazily, auto-retried |
| **Auto-waiting** | Playwright waits for elements to be ready before acting / asserting |
| **Page Object (POM)** | A class wrapping one screen's elements and actions |
| **Component Object** | Same idea for a reusable piece of a page (a post card, a dialog) |
| **Fixture** | Something Playwright builds for a test and cleans up afterwards (`page`, `feedPage`…) |
| **BrowserContext** | An isolated browser session (own cookies), like a separate incognito window |
| **storageState** | A saved JSON of cookies/localStorage, used to start tests already logged in |
| **Project** (Playwright) | A named group of tests + settings (browser, device, auth) |
| **Trace** | A recorded replay of a test: every action, DOM snapshot, network call |
| **Flaky test** | A test that sometimes passes and sometimes fails without code changes |
| **Workflow** (GitHub Actions) | A YAML automation file in `.github/workflows/` |
| **Runner** | The fresh virtual machine that executes a job |
| **Job / Step** | Jobs run in parallel; steps inside a job run in order |
| **Action** (`uses:`) | A reusable step published by someone else, e.g. `actions/checkout` |
| **Service container** | An extra container (e.g. PostgreSQL) started alongside a job |
| **Artifact** | A file saved from a run that you can download afterwards |
| **`workflow_dispatch`** | A trigger that adds a manual "Run workflow" button |

### Where to go next

- Playwright docs: <https://playwright.dev/docs/intro> (read *Writing tests*, *Locators*, *Fixtures*, *Trace viewer*)
- GitHub Actions quickstart: <https://docs.github.com/actions/quickstart>
- In this repo: [TEST_PLAN.md](TEST_PLAN.md) for the strategy, [TEST_CASES.md](TEST_CASES.md) for what's covered, [DEFECT_LOG.md](DEFECT_LOG.md) for the bugs these tests found.
