# Phatter — Master Test Plan

| | |
|---|---|
| **Document ID** | PHT-QA-TP-001 |
| **Version** | 1.0 (2026-11-23) |
| **Structure** | IEEE 829 sections, adapted for an Agile, CI-driven workflow |
| **System under test** | Phatter web app: React 19 client · Express 5 + Socket.io API · PostgreSQL (Prisma 8 contract) |
| **Related** | [TEST_CASES.md](TEST_CASES.md) (RTM) · [test-cases.csv](test-cases.csv) · [DEFECT_LOG.md](DEFECT_LOG.md) |

---

## 1. Introduction & objectives

Phatter is a Twitter/X-style social app with cookie-based dual-token auth, real-time direct messages and a cold-start gateway for free-tier hosting. This plan defines how quality is assured at every layer of the test pyramid:

1. Catch regressions on every pull request, automatically, in under 10 minutes.
2. Prove that security-critical behaviour holds (token rotation, reuse detection, CORS, authorization) and keeps holding.
3. Verify data-integrity rules **in the database engine**, not only in application code.
4. Exercise real user journeys in real browsers on **desktop and mobile** viewports, including multi-user real-time flows.
5. Establish performance baselines with explicit SLAs.

## 2. Scope

### In scope

| Area | Features |
|---|---|
| Authentication | Register, login, guest sandbox, logout, refresh-token rotation and reuse detection, OAuth fallback behaviour, cookie flags |
| Content | Create/delete posts, likes, bookmarks, hashtags, comments (schema level) |
| Social | Follows (schema + API), user directory navigation |
| Real-time | Socket.io direct messages, typing indicators, read receipts, HTTP fallback |
| Gateway | Atmospheric Shield cold-start interception and lazy router mount |
| Security config | CORS allowlist, mock-OAuth exposure, production secret validation |
| Data | Unique / FK / NOT NULL constraints, cascade graphs, token storage model |
| Performance | Read paths (status, feed, trending), auth session throughput |

### Out of scope (this release)

- Real GitHub/Google OAuth round-trips (third-party; covered by redirect-behaviour tests only)
- Cloudinary image upload (third-party; needs credentials)
- Visual regression and pixel comparison
- Load testing the live Render/Neon deployment (free-tier ToS and limits)

## 3. Test levels & approach

| Level | Tooling | Location | Runs | Data strategy |
|---|---|---|---|---|
| **Unit** | Vitest | `packages/validation`, `apps/server/src/__tests__/unit`, `apps/client/src/__tests__` | every PR | pure functions and mocks |
| **API integration (mocked DB)** | Vitest + Supertest | `apps/server/src/__tests__/integration` | every PR | in-memory DB double (`helpers/mockDb.ts`) |
| **SQL integrity** | Vitest + `pg` | `apps/server/src/__tests__/db` | every PR (CI Postgres 16) | each test in a transaction, rolled back |
| **API contract (live stack)** | Playwright `APIRequestContext` | `tests/e2e/specs/api` | every PR | unique users per test via factories |
| **E2E UI** | Playwright, Page Object Model | `tests/e2e/specs/ui` | every PR (Chromium desktop + Pixel 5) | API-seeded data, `storageState` auth |
| **Performance** | Grafana k6 | `tests/performance` | on demand (`workflow_dispatch`) | disposable DB only |

### Design principles

- **Lowest effective level.** Each risk is tested at the cheapest layer that can catch it. E2E is reserved for behaviour that needs a browser: rendering, routing, cookies, WebSockets.
- **Hybrid API → UI.** E2E tests create preconditions through the REST API (`ApiClient`) and only drive the UI for the behaviour under test.
- **Isolation.** Every test creates its own users (`buildUser()`), so tests run fully in parallel against one database without ordering dependencies.
- **Stable locators.** Page objects use accessible roles or names first, with `data-testid` as the fallback; selectors never live in specs.
- **Regression-first bug fixing.** Every fixed defect gets a test that fails without the fix (see the DEFECT_LOG "Regression test" column).

## 4. Test environment

| Environment | Client | API | Database | Used by |
|---|---|---|---|---|
| Local dev | Vite dev `:5173` | `tsx` `:3000` | local PostgreSQL | developers, ad-hoc E2E |
| CI (GitHub Actions, `ubuntu-24.04`, pinned) | `vite preview :4173` (production build) | `tsx` `:3000`, `NODE_ENV=test` | `postgres:16-alpine` service | unit, SQL, E2E |
| Production | Vercel | Render (free tier) | Neon serverless Postgres | **not** a test target |

Browser matrix: **Chromium Desktop** and **Mobile Chrome (Pixel 5)** in CI, plus **Firefox Desktop** configured for local cross-browser runs (`pnpm --filter @project-phatter/e2e test -- --project=firefox-desktop`).

CI secrets: JWT secrets are generated per run with `openssl rand`. The repository holds no real credentials, and the suites refuse to run against `onrender.com`, `vercel.app` or `neon.tech` unless explicitly overridden.

## 5. Entry & exit criteria

**Entry:** feature merged to a branch with a PR; `pnpm install --frozen-lockfile` succeeds; schema can be created with `pnpm --filter phatter-db db:init`.

**Exit (merge gate):**

- All CI jobs green (`unit-build`, `db-tests`, `e2e`)
- 0 open S1/S2 defects in the changed module
- New behaviour has traceable test cases in the RTM
- Known open defects have a linked `test.fail` / characterisation test, so their status is visible in every run

**Performance gate (release):** `smoke` and `api-load` thresholds pass on the CI stack.

## 6. Defect management

Defects follow this lifecycle:

```
New ─► Triaged ─► In Progress ─► Fixed ─► Verified ─► Closed
          │                                   │
          ├─► Rejected / Duplicate            └─► Reopened ─► In Progress
          └─► Deferred
```

- **Severity** is impact: S1 Critical, S2 Major, S3 Minor, S4 Trivial. **Priority** is urgency: P1 Immediate, P2 Next sprint, P3 Backlog.
- Defects are logged with `.github/ISSUE_TEMPLATE/bug_report.yml` and tracked in [DEFECT_LOG.md](DEFECT_LOG.md) with root-cause analysis.
- "Verified" requires an automated regression test linked by ID.

## 7. Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Real-time tests are timing-sensitive | Flaky CI | Web-first assertions (auto-retrying `expect`), no fixed sleeps, `retries: 2` on CI, traces on first retry; a repeat-each=5 stress run is part of the change process |
| Shared DB across parallel workers | Cross-test interference | Unique users and content per test; SQL tests roll back |
| Prisma 8 is a release candidate (CLI rc.15 / runtime rc.11) | Tooling drift | CI creates the schema from the contract on every run (`db:init`), so drift fails fast |
| Free-tier cold starts in production | Misleading perf numbers | Perf runs only on the CI stack; the cold-start UX itself is covered by TC-E2E-GW-01 |

## 8. Deliverables

- Automated suites (see the table in section 3) plus HTML/JUnit Playwright reports and traces as CI artifacts
- k6 summary JSON per run
- RTM ([TEST_CASES.md](TEST_CASES.md), [test-cases.csv](test-cases.csv))
- Defect log with RCA ([DEFECT_LOG.md](DEFECT_LOG.md))

## 9. How to run

```bash
pnpm test                      # Vitest: validation + server + client (offline, fast)
export TEST_DB=postgresql://postgres:postgres@localhost:5432/phatter_test
DATABASE_URL=$TEST_DB pnpm --filter phatter-db db:init   # one-off: create schema in the disposable DB
TEST_DATABASE_URL=$TEST_DB pnpm test:db                  # SQL integrity suite
pnpm dev                        # then, in another shell:
pnpm --filter @project-phatter/e2e exec playwright install chromium
pnpm test:e2e                   # Playwright: api + chromium-desktop + mobile-chrome
pnpm --filter @project-phatter/e2e report               # open HTML report
k6 run -e BASE_URL=http://localhost:3000 tests/performance/smoke.k6.js
```
