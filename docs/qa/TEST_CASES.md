# Phatter — Test Cases & Requirement Traceability Matrix

Generated from the same source as [test-cases.csv](test-cases.csv). Every SQL, API and E2E test name starts with its TC ID, so a CI failure maps straight back to a row here; unit-level rows point to the test file.

## Coverage by requirement

| Requirement | Test cases |
|---|---|
| REQ-AUTH-01 Dual-token sessions | TC-AUTH-U-01, TC-AUTH-U-03, TC-E2E-AUTH-03 |
| REQ-AUTH-02 Token storage | TC-AUTH-U-02, TC-SQL-UNQ-05, TC-SQL-AUTH-01 |
| REQ-AUTH-03 Rotation & reuse detection | TC-AUTH-I-01, TC-SQL-AUTH-02, TC-API-AUTH-06 |
| REQ-AUTH-04 Cookie hardening | TC-API-AUTH-01, TC-E2E-AUTH-04 |
| REQ-AUTH-05 Protected routes | TC-API-AUTH-05 |
| REQ-AUTH-06 Guest sandbox | TC-E2E-AUTH-06 |
| REQ-AUTH-07 Logout | TC-E2E-AUTH-07 |
| REQ-DATA-01 Unique identities | TC-SQL-UNQ-01, TC-SQL-UNQ-02, TC-API-AUTH-03 |
| REQ-DATA-02 Idempotent reactions | TC-SQL-UNQ-03, TC-SQL-UNQ-04 |
| REQ-DATA-03 Social graph | TC-SQL-UNQ-06, TC-SQL-GAP-02 |
| REQ-DATA-04 Referential integrity | TC-SQL-FK-01..05, TC-SQL-NN-01, TC-SQL-GAP-01 |
| REQ-DATA-05 Account deletion | TC-SQL-CASCADE-01, TC-SQL-CASCADE-02, TC-SQL-CASCADE-03 |
| REQ-GW-01 Cold-start gateway | TC-GW-U-01, TC-API-01, TC-E2E-GW-01 |
| REQ-MSG-01 Real-time delivery | TC-MSG-U-02, TC-E2E-MSG-01 |
| REQ-MSG-02 HTTP fallback delivery | TC-MSG-U-01 |
| REQ-MSG-03 Typing indicator | TC-E2E-MSG-02 |
| REQ-MSG-04 Chat deep link | TC-E2E-MSG-03 |
| REQ-NAV-01 URL routing | TC-E2E-NAV-01, TC-E2E-NAV-02 |
| REQ-OPS-01 Health | TC-API-02 |
| REQ-PERF-01 Baseline | TC-PERF-01 |
| REQ-PERF-02 Read-path SLA | TC-PERF-02 |
| REQ-PERF-03 Auth throughput | TC-PERF-03 |
| REQ-POST-01 Create post | TC-API-POST-01, TC-E2E-POST-01, TC-E2E-POST-02 |
| REQ-POST-02 Ownership | TC-API-POST-02, TC-API-POST-03, TC-E2E-POST-04, TC-E2E-POST-05 |
| REQ-POST-03 Likes | TC-E2E-POST-03 |
| REQ-POST-04 Bookmarks | TC-E2E-POST-06 |
| REQ-SEC-01 CORS allowlist | TC-SEC-U-01, TC-SEC-I-02, TC-API-CORS-01 |
| REQ-SEC-02 No mock OAuth in prod | TC-SEC-I-01, TC-API-AUTH-07 |
| REQ-SEC-03 Production secrets | TC-SEC-U-02 |
| REQ-SEC-04 No user enumeration | TC-API-AUTH-04, TC-E2E-AUTH-05 |
| REQ-VAL-01 Shared validation | TC-VAL-U-01, TC-API-AUTH-02, TC-E2E-AUTH-01, TC-E2E-AUTH-02 |

## Coverage by level

| Level | Rows |
|---|---|
| Unit | 8 |
| Integration | 3 |
| Unit (component) | 1 |
| SQL | 15 |
| API | 13 |
| E2E | 19 |
| Performance | 3 |

Some rows group related assertions (e.g. `TC-SQL-FK-01..05`). Each Playwright UI case runs on **Chromium desktop** and **Pixel 5 mobile** in CI.

## Test case catalogue

| ID | Requirement | Title | Level | Type | Automated in | Status |
|---|---|---|---|---|---|---|
| TC-AUTH-U-01 | REQ-AUTH-01 Dual-token sessions | Access/refresh tokens sign & verify with separate secrets | Unit | Positive/Negative | [`jwt.util.test.ts`](../../apps/server/src/__tests__/unit/jwt.util.test.ts) | Automated |
| TC-AUTH-U-02 | REQ-AUTH-02 Token storage | Refresh tokens hashed with SHA-256 before storage | Unit | Positive | [`jwt.util.test.ts`](../../apps/server/src/__tests__/unit/jwt.util.test.ts) | Automated |
| TC-AUTH-U-03 | REQ-AUTH-01 Dual-token sessions | Same-second tokens are unique (jti) [BUG-006] | Unit | Regression | [`jwt.util.test.ts`](../../apps/server/src/__tests__/unit/jwt.util.test.ts) | Automated |
| TC-AUTH-I-01 | REQ-AUTH-03 Rotation & reuse detection | Register/login/refresh/logout flow with mocked DB | Integration | Positive/Negative | [`auth.integration.test.ts`](../../apps/server/src/__tests__/integration/auth.integration.test.ts) | Automated |
| TC-SEC-U-01 | REQ-SEC-01 CORS allowlist | Exact-match origin policy; lookalikes rejected | Unit | Security | [`security-config.test.ts`](../../apps/server/src/__tests__/unit/security-config.test.ts) | Automated |
| TC-SEC-U-02 | REQ-SEC-03 Production secrets | Boot refuses default/short/equal JWT secrets | Unit | Security | [`security-config.test.ts`](../../apps/server/src/__tests__/unit/security-config.test.ts) | Automated |
| TC-SEC-I-01 | REQ-SEC-02 No mock OAuth in prod | mock-oauth 404 + safe OAuth fallback in production | Integration | Security | [`security.integration.test.ts`](../../apps/server/src/__tests__/integration/security.integration.test.ts) | Automated |
| TC-SEC-I-02 | REQ-SEC-01 CORS allowlist | No CORS grant for untrusted origins incl. preflight | Integration | Security | [`security.integration.test.ts`](../../apps/server/src/__tests__/integration/security.integration.test.ts) | Automated |
| TC-MSG-U-01 | REQ-MSG-02 HTTP fallback delivery | HTTP-sent message emitted to receiver room [BUG-009] | Unit | Regression | [`messages.controller.test.ts`](../../apps/server/src/__tests__/unit/messages.controller.test.ts) | Automated |
| TC-MSG-U-02 | REQ-MSG-01 Real-time delivery | Socket client never double-connects [BUG-010] | Unit | Regression | [`socket.test.ts`](../../apps/client/src/__tests__/socket.test.ts) | Automated |
| TC-VAL-U-01 | REQ-VAL-01 Shared validation | Zod auth/post/message/user schemas accept & reject boundaries | Unit | Boundary | [`schemas.test.ts`](../../packages/validation/src/__tests__/schemas.test.ts) | Automated |
| TC-GW-U-01 | REQ-GW-01 Cold-start gateway | Shield polls /api/status and unlocks on 200 | Unit (component) | Positive | [`AtmosphericShield.test.tsx`](../../apps/client/src/__tests__/AtmosphericShield.test.tsx) | Automated |
| TC-SQL-UNQ-01 | REQ-DATA-01 Unique identities | Duplicate username rejected (23505) | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-UNQ-02 | REQ-DATA-01 Unique identities | Duplicate email rejected (23505) | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-UNQ-03 | REQ-DATA-02 Idempotent reactions | Like once per user/post | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-UNQ-04 | REQ-DATA-02 Idempotent reactions | Bookmark once per user/post | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-UNQ-05 | REQ-AUTH-02 Token storage | Refresh token hash unique | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-UNQ-06 | REQ-DATA-03 Social graph | Follows composite PK; reverse edge allowed | SQL | Negative/Positive | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-FK-01..05 | REQ-DATA-04 Referential integrity | Orphan post/token/comment/reply/DM rejected (23503) | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-NN-01 | REQ-DATA-04 Referential integrity | Required columns reject NULL (23502) | SQL | Negative | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-CASCADE-01 | REQ-DATA-05 Account deletion | User delete cascades posts/likes/bookmarks/comments/tokens/follows/DMs/notifications | SQL | Positive | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-CASCADE-02 | REQ-DATA-05 Account deletion | Parent comment delete removes nested replies only | SQL | Positive | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-CASCADE-03 | REQ-DATA-05 Account deletion | Tag delete removes links, keeps posts | SQL | Positive | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-AUTH-01 | REQ-AUTH-02 Token storage | Lookup by SHA-256 hash; raw token never stored | SQL | Security | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-AUTH-02 | REQ-AUTH-03 Rotation & reuse detection | Token family revocable in one statement | SQL | Positive | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated |
| TC-SQL-GAP-01 | REQ-DATA-04 Referential integrity | Dangling notification after post delete [BUG-007] | SQL | Characterisation | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated (known gap) |
| TC-SQL-GAP-02 | REQ-DATA-03 Social graph | DB permits self-follow [BUG-008] | SQL | Characterisation | [`sql-integrity.db.test.ts`](../../apps/server/src/__tests__/db/sql-integrity.db.test.ts) | Automated (known gap) |
| TC-API-01 | REQ-GW-01 Cold-start gateway | /api/status zero-DB liveness contract | API | Contract | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-02 | REQ-OPS-01 Health | /api/health reports DB connectivity | API | Contract | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-01 | REQ-AUTH-04 Cookie hardening | Register 201, safe DTO, HttpOnly + scoped refresh cookie | API | Contract/Security | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-02 | REQ-VAL-01 Shared validation | Invalid register returns structured field errors | API | Negative | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-03 | REQ-DATA-01 Unique identities | Duplicate username rejected | API | Negative | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-04 | REQ-SEC-04 No user enumeration | Wrong password and unknown user return identical 401 | API | Security | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-05 | REQ-AUTH-05 Protected routes | 401 without session | API | Negative | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-06 | REQ-AUTH-03 Rotation & reuse detection | Replayed refresh token revokes session | API | Security | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-AUTH-07 | REQ-SEC-02 No mock OAuth in prod | mock-oauth 404 against prod-mode server | API | Security | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated (prod-mode only) |
| TC-API-CORS-01 | REQ-SEC-01 CORS allowlist | Untrusted origins get no CORS grant | API | Security | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-POST-01 | REQ-POST-01 Create post | Content length bounds enforced | API | Boundary | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-POST-02 | REQ-POST-02 Ownership | Cannot delete another user's post (403) | API | Security | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-API-POST-03 | REQ-POST-02 Ownership | Deleting missing post returns 404 | API | Negative | [`api-contracts.spec.ts`](../../tests/e2e/specs/api/api-contracts.spec.ts) | Automated |
| TC-E2E-GW-01 | REQ-GW-01 Cold-start gateway | Shield holds router until /api/status 200 (route interception) | E2E | Positive | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-01 | REQ-VAL-01 Shared validation | Password mismatch blocked client-side; no API call | E2E | Negative | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-02 | REQ-VAL-01 Shared validation | Zod messages shown for username/email/password | E2E | Boundary | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-03 | REQ-AUTH-01 Dual-token sessions | Register lands on timeline | E2E | Positive | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-04 | REQ-AUTH-04 Cookie hardening | Login; HttpOnly cookie hidden from JS; survives reload [BUG-006] | E2E | Positive/Security | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-05 | REQ-SEC-04 No user enumeration | Wrong password shows generic error | E2E | Negative | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-06 | REQ-AUTH-06 Guest sandbox | One-click guest sign-in | E2E | Positive | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-AUTH-07 | REQ-AUTH-07 Logout | Logout clears session across reload | E2E | Positive | [`auth-and-gateway.spec.ts`](../../tests/e2e/specs/ui/auth-and-gateway.spec.ts) | Automated |
| TC-E2E-POST-01 | REQ-POST-01 Create post | Publish via composer | E2E | Positive | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-POST-02 | REQ-POST-01 Create post | Publish disabled for whitespace | E2E | Negative | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-POST-03 | REQ-POST-03 Likes | Like/unlike updates count | E2E | Positive | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-POST-04 | REQ-POST-02 Ownership | ConfirmModal cancel/confirm delete persists after refresh | E2E | Positive | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-POST-05 | REQ-POST-02 Ownership | No delete control on other users' posts | E2E | Security | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-POST-06 | REQ-POST-04 Bookmarks | Bookmarked post listed in /bookmarks | E2E | Positive | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-NAV-01 | REQ-NAV-01 URL routing | Hashtag deep link + back/forward history | E2E | Positive | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-NAV-02 | REQ-NAV-01 URL routing | Sidebar updates URL for every section (desktop & mobile rail) | E2E | Positive | [`posts-crud-and-routing.spec.ts`](../../tests/e2e/specs/ui/posts-crud-and-routing.spec.ts) | Automated |
| TC-E2E-MSG-01 | REQ-MSG-01 Real-time delivery | Two browsers exchange messages live [BUG-009/010] | E2E | Positive | [`realtime-chat.spec.ts`](../../tests/e2e/specs/ui/realtime-chat.spec.ts) | Automated |
| TC-E2E-MSG-02 | REQ-MSG-03 Typing indicator | Partner sees typing indicator | E2E | Positive | [`realtime-chat.spec.ts`](../../tests/e2e/specs/ui/realtime-chat.spec.ts) | Automated |
| TC-E2E-MSG-03 | REQ-MSG-04 Chat deep link | /messages/:username opens working chat [BUG-005] | E2E | Regression | [`realtime-chat.spec.ts`](../../tests/e2e/specs/ui/realtime-chat.spec.ts) | Expected fail (open defect) |
| TC-PERF-01 | REQ-PERF-01 Baseline | Smoke: 0% errors, p95<300ms | Performance | Load | [`smoke.k6.js`](../../tests/performance/smoke.k6.js) | Automated (on demand) |
| TC-PERF-02 | REQ-PERF-02 Read-path SLA | 50 VU ramp: errors<1%, p95<500ms, p99<1s | Performance | Load | [`api-load.k6.js`](../../tests/performance/api-load.k6.js) | Automated (on demand) |
| TC-PERF-03 | REQ-PERF-03 Auth throughput | 30 VU spike: guest p95<800ms, me p95<300ms | Performance | Stress | [`auth-stress.k6.js`](../../tests/performance/auth-stress.k6.js) | Automated (on demand) |
