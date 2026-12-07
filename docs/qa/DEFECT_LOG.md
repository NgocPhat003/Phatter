# Phatter — Defect Log & Root-Cause Analysis

Lifecycle: `New → Triaged → In Progress → Fixed → Verified → Closed` (see [TEST_PLAN.md §6](TEST_PLAN.md#6-defect-management)).
Severity = impact (S1–S4) · Priority = urgency (P1–P3). "Verified" means an automated regression test exists and passes.

## Summary

| ID | Title | Module | Sev | Pri | Status | Found by | Fix | Regression test |
|---|---|---|---|---|---|---|---|---|
| BUG-001 | Vercel build cannot resolve `@project-phatter/validation` | CI/Infra | S2 | P1 | Closed | Deployment | `951965c` | `pnpm build` (CI `unit-build`) |
| BUG-002 | OAuth callback hard-coded to `localhost` | Auth | S2 | P1 | Closed | Deployment | `bea38b4` | — (manual; third-party) |
| BUG-003 | Cross-domain cookies/CORS blocked Vercel → Render | Auth/Infra | S1 | P1 | Closed | Deployment | `ff18cfd` (see SEC-001) | TC-API-CORS-01 |
| BUG-004 | 502/504s and broken auth state during cold start | Gateway | S2 | P2 | Closed | Production use | `fdfaad4` | TC-E2E-GW-01, `AtmosphericShield.test.tsx` |
| BUG-005 | Deep link `/messages/:username` opens a chat with no partner id | Messages | S3 | P2 | **Open** | E2E (TC-E2E-MSG-03) | — | TC-E2E-MSG-03 (`test.fail`) |
| BUG-006 | Login/register returns 500 when two sessions are issued in the same second | Auth | S2 | P1 | Verified | E2E (TC-E2E-AUTH-04) | this branch | `jwt.util.test.ts` › Token uniqueness, TC-E2E-AUTH-04 |
| BUG-007 | Notifications keep dangling `post_id` after the post is deleted | Database | S4 | P3 | **Open (Deferred)** | SQL suite | — | TC-SQL-GAP-01 (characterisation) |
| BUG-008 | Database allows self-follow rows (app-level guard only) | Database | S4 | P3 | **Open (Deferred)** | SQL suite | — | TC-SQL-GAP-02 (characterisation) |
| BUG-009 | Message sent via the HTTP fallback is not delivered in real time | Messages | S3 | P2 | Verified | E2E (TC-E2E-MSG-01) | this branch | `messages.controller.test.ts` |
| BUG-010 | Duplicate `connect()` force-closes the Socket.io connection, dropping live events | Messages | S2 | P1 | Verified | E2E (TC-E2E-MSG-01/02, intermittent) | this branch | `socket.test.ts`, TC-E2E-MSG-01/02 (×5 stress) |
| BUG-011 | 3 client tests fail on `main`: jest-dom matchers not registered | CI/Infra | S3 | P1 | Verified | Test run | this branch | client suite (20/20 green) |
| BUG-012 | `prisma db push` (README + `db:push` script) does not exist in Prisma 8 | Database/Docs | S3 | P2 | Verified | SQL suite setup | this branch | CI `db-tests` (`db:init`) |
| SEC-001 | CORS trusts any `*.vercel.app` origin and any origin containing `localhost` | Security | S1 | P1 | Verified | Code review | this branch | `security-config.test.ts`, `security.integration.test.ts`, TC-API-CORS-01 |
| SEC-002 | `GET /api/auth/mock-oauth` (passwordless login) exposed in production | Security | S1 | P1 | Verified | Code review | this branch | `security.integration.test.ts`, TC-API-AUTH-07 |
| SEC-003 | Server boots in production with public fallback JWT secrets | Security | S1 | P1 | Verified | Code review | this branch | `security-config.test.ts` |

---

## Details

### BUG-005: Deep link `/messages/:username` has no partner id *(Open)*

- **Steps:** sign in → open `/messages/<existing username>` directly → type a message.
- **Expected:** the conversation loads and messages send.
- **Actual:** the client requests `GET /api/messages/undefined`, and `send_message` is emitted with `receiverId: undefined` (rejected by the server).
- **Root cause:** `MessagesRoute` in `routes/Home.tsx` builds `initialPartner = { username }` without resolving the user. `MessagesView` then uses `activePartner.id` everywhere.
- **Proposed fix:** resolve `GET /api/users/:username` before selecting the partner, or make the messages API accept usernames.
- **Tracking:** `TC-E2E-MSG-03` is marked `test.fail`. When the bug is fixed, Playwright reports "unexpectedly passed", which prompts removing the annotation.

### BUG-006: Identical refresh tokens within the same second *(Verified)*

- **Found by:** TC-E2E-AUTH-04 registers a user through the API and immediately signs in through the UI. Login failed with "Failed to sign in"; the server log showed `duplicate key value violates unique constraint "refresh_tokens_token_hash_key"`.
- **Root cause:** refresh JWTs only contained `{ userId, isGuestSandbox, iat, exp }`. `iat` has one-second resolution, so two tokens issued to the same user in the same second were byte-identical. Their SHA-256 hashes then collided on the UNIQUE `token_hash` column. A rotation inside the same second also re-issued the *same* token.
- **Real-world impact:** double-clicking "Sign in", two tabs or devices signing in together, or register followed by an immediate login all returned a 500.
- **Fix:** `jwt.util.ts` adds a random `jwtid` (`jti`, UUID v4) to access and refresh tokens.
- **Regression:** `jwt.util.test.ts` › "issues distinct refresh tokens … within the same second". It was confirmed to fail on the pre-fix code.

### BUG-009: HTTP fallback skips real-time delivery *(Verified)*

- **Root cause:** `MessagesView` falls back to `POST /api/messages/:partnerId` when its socket is not connected. The controller saved the message but never emitted `new_message` to the receiver's room, so the receiver only saw it after a reload.
- **Fix:** `sendMessageHttp` emits `new_message` to `partnerId` through `getSocketIO()`, the same as the socket path.
- **Regression:** `apps/server/src/__tests__/unit/messages.controller.test.ts`.

### BUG-010: Socket force-closed by a duplicate CONNECT *(Verified)*

- **Symptom:** TC-E2E-MSG-01/02 failed intermittently: messages and typing events never reached the partner, although both users showed as online. The server log showed `disconnected (forced server close)` right after each connect.
- **Root cause:** `connectSocket()` is called from `Home`, `useOnlineUsers` and `MessagesView`. It called `socket.connect()` whenever `!socket.connected`, including while the first handshake was still in flight. That sent a second CONNECT packet on the same Engine.IO connection; Socket.IO (`client.js`, "invalid state") closes the transport in that case. Events emitted during the reconnect gap were lost.
- **Fix:** `lib/socket.ts` only calls `connect()` when the socket is idle (`!socket.connected && !socket.active`).
- **Regression:** `apps/client/src/__tests__/socket.test.ts` fails on the old code. TC-E2E-MSG-01/02 passed 10 of 10 in a `--repeat-each=5` run across desktop and mobile.

### BUG-011: jest-dom matchers missing *(Verified)*

- `import "@testing-library/jest-dom/vitest"` did not attach its matchers under Vitest 5, so 3 of 16 client tests failed on `main` with `Invalid Chai property: toBeInTheDocument`.
- **Fix:** `setup.ts` registers `@testing-library/jest-dom/matchers` explicitly with `expect.extend`.

### BUG-012: Broken schema bootstrap command *(Verified)*

- The README and `packages/db` `db:push` script used `prisma db push`, which Prisma 8 rejects with `CLI.UNKNOWN_COMMAND`.
- **Fix:** scripts `db:init` (`prisma db init`: create and sign an empty DB) and `db:update`. The README is updated. CI runs `db:init` on every job, so this can't silently regress.

### SEC-001: Over-broad CORS allowlist *(Verified)*

- **Before:** `origin.endsWith(".vercel.app") || origin.includes("localhost")`, with `credentials: true` and `SameSite=None` cookies in production. Any site deployed on Vercel, or any hostname such as `localhost.attacker.com`, could make credentialed cross-site requests and read the responses as the logged-in victim.
- **Fix:** `shared/config/cors.ts` defines a single exact-match policy used by Express and Socket.io: `CLIENT_ORIGIN` + production URL + `CORS_EXTRA_ORIGINS`. Loopback is allowed only outside production and is matched on the parsed hostname. Disallowed origins receive no CORS headers instead of a 500.
- **Note:** Vercel *preview* deployments now need their URL added to `CORS_EXTRA_ORIGINS`.

### SEC-002: Mock OAuth backdoor in production *(Verified)*

- `GET /api/auth/mock-oauth` signs anyone in as the shared demo GitHub/Google accounts without credentials. It was mounted unconditionally, and `/api/auth/github` redirected to it whenever OAuth keys were missing.
- **Fix:** mounted only when `NODE_ENV !== "production"` or `ENABLE_MOCK_OAUTH=true`. In production, unconfigured providers redirect back to the client with an `auth_error`.

### SEC-003: Public fallback JWT secrets *(Verified)*

- `env.ts` defaulted `JWT_SECRET` / `JWT_REFRESH_SECRET` to strings committed in the repository. If the env vars were missing, anyone could forge tokens.
- **Fix:** `productionEnvSchema` refuses to boot in production when a secret is a default value, shorter than 32 characters, or the two secrets are equal.

### BUG-007 / BUG-008: Schema gaps *(Deferred)*

- `notifications.post_id` / `comment_id` have no foreign key, so deleting a post leaves notifications pointing at nothing. The app tolerates it today. Fix: add relations with `onDelete: Cascade` (or `SetNull`) in `contract.prisma`.
- `follows` has no `CHECK ("followerId" <> "followingId")`. `follows.controller.ts` already rejects self-follow, so this is defence-in-depth only.
- Both are pinned by characterisation tests (TC-SQL-GAP-01/02), so fixing the schema intentionally flips those tests.

### Historical (BUG-001 to BUG-004)

Reconstructed from commit history (2026-10-18 to 2026-10-31) during the first cloud deployment. They were found manually in production-like environments and are now covered by the automated checks listed in the summary table where automation is possible.
