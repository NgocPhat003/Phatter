# Performance Testing: A Beginner's Guide (with Grafana k6)

This is the companion to [BEGINNER_GUIDE.md](BEGINNER_GUIDE.md). Functional tests (Vitest, Playwright) answer *"does it work?"*. Performance tests answer *"does it still work, and how fast, when many people use it at once?"*

Everything here refers to the real scripts in [`tests/performance/`](../../tests/performance/).

**Contents**

1. [Why performance testing is different](#1-why-performance-testing-is-different)
2. [The six kinds of performance test](#2-the-six-kinds-of-performance-test)
3. [Core concepts you must know](#3-core-concepts-you-must-know)
4. [Percentiles: the most important idea](#4-percentiles-the-most-important-idea)
5. [k6 in 10 minutes](#5-k6-in-10-minutes)
6. [Our three scripts, explained](#6-our-three-scripts-explained)
7. [Running k6 on Windows](#7-running-k6-on-windows)
8. [Reading the results](#8-reading-the-results)
9. [Making results trustworthy](#9-making-results-trustworthy)
10. [Case study: the bottleneck hiding in Phatter's feed](#10-case-study-the-bottleneck-hiding-in-phatters-feed)
11. [From "it's slow" to "this is why": a debugging method](#11-from-its-slow-to-this-is-why-a-debugging-method)
12. [Performance testing in CI](#12-performance-testing-in-ci)
13. [Exercises](#13-exercises)
14. [Glossary](#14-glossary)

---

## 1. Why performance testing is different

| | Functional test | Performance test |
|---|---|---|
| Question | Is the answer **correct**? | Is the answer **fast enough, for enough users, reliably**? |
| Result | pass / fail | numbers (latency, throughput, errors) compared to **targets** |
| Users simulated | 1 (or 2 for chat) | 1 to thousands, at the same time |
| Typical bug found | wrong value, broken button | slow query, memory leak, crash at 40 users, connection pool exhausted |
| Repeatability | identical every run | varies run to run, so you measure several times |

A key insight: **many performance bugs are invisible with one user.** Phatter's feed is fast on your laptop with 10 posts, and slow with 2,000 posts and 50 visitors (see [section 10](#10-case-study-the-bottleneck-hiding-in-phatters-feed)). Functional tests will never show you that.

---

## 2. The six kinds of performance test

They all use the same tool. What changes is the **shape of the load over time**:

```
 Users
   │
   │  SMOKE           LOAD               STRESS              SPIKE          SOAK                    BREAKPOINT
   │                  ┌──────┐               ┌──┐             │              ┌─────────────────────┐        ╱
   │                 ╱        ╲          ┌──┘  └──┐           │╲             │                     │      ╱
   │                ╱          ╲      ┌──┘        └──┐        │ ╲           ╱                       ╲   ╱
   │  ▁▁▁▁▁        ╱            ╲  ┌──┘              └──┐  ___│  ╲___     ╱                         ╲ ╱  (ramp until it breaks)
   └────────────────────────────────────────────────────────────────────────────────────────────────────► time
     minutes       ~10–60 min         push past normal      sudden burst    hours                   until failure
```

| Type | Question it answers | Phatter script |
|---|---|---|
| **Smoke** | "Does the script work, and is the system basically healthy?" Run it first, always. | ✅ `smoke.k6.js`: 1 user, 15 s |
| **Load** | "Under *expected* traffic, do we meet our targets?" | ✅ `api-load.k6.js`: ramps to 50 users |
| **Stress** | "What happens *above* normal traffic? Does it degrade gracefully?" | 🟡 partly: `api-load` peaks at 50 |
| **Spike** | "Can we survive a sudden burst (a post goes viral)?" | ✅ `auth-stress.k6.js`: jumps 10 → 30 users in 5 s |
| **Soak** (endurance) | "After *hours* of steady load, do we leak memory or connections?" | ❌ not written yet ([exercise 3](#13-exercises)) |
| **Breakpoint** | "At what load exactly do we fall over?" | ❌ not written yet ([exercise 4](#13-exercises)) |

---

## 3. Core concepts you must know

### Virtual User (VU)
A simulated person running your script in a loop. 50 VUs means 50 independent loops running at the same time, each with its **own cookie jar**, like 50 separate browsers.

### Iteration
One run of the script's main function by one VU, for example "check status → load feed → load trending → pause".

### Think time
The pause a real person takes between actions (reading, typing). In k6 that's `sleep(...)`. **Without think time, 50 VUs act like thousands of humans**, because each VU fires requests as fast as the server answers.

### Latency (response time)
How long one request takes, from sending to receiving the full response. k6 calls it `http_req_duration`.

### Throughput
How much work the system completes per second: requests per second (**RPS**). k6 reports it as `http_reqs` (count and rate).

### Error rate
The share of requests that failed. In k6, `http_req_failed` counts responses outside 200–399 and network errors.

### Concurrency vs. throughput (Little's Law)
These three are linked:

```
  concurrent users in the system  =  throughput (req/s)  ×  time each spends (s)
```

Example: 50 VUs, each iteration taking ~1.2 s (0.2 s of requests + ~1 s of `sleep`) gives about 50 / 1.2 ≈ **42 iterations/s**. If the server slows down, iterations take longer and throughput **drops**, even though the VU count is the same. That's why you always look at latency and throughput together.

### SLA / SLO / threshold

- **SLO** (objective): an internal target, e.g. "95 % of feed requests finish under 500 ms."
- **SLA** (agreement): a promise to customers, usually looser than the SLO.
- **Threshold**: the SLO written in code. If it's breached, **k6 exits with an error code**, which fails the CI job. That turns performance into a pass/fail test.

---

## 4. Percentiles: the most important idea

Say 10 requests took these times (ms):

```
 80  85  90  90  95  100  105  110  120  2400
```

- **Average** = 327 ms. It suggests every request is a bit slow, which **describes no actual user**.
- **Median (p50)** = 97.5 ms. Half of requests were faster than this.
- **p90** = 120 ms. 90 % were faster than this.
- **Max / p100** = 2,400 ms. One user waited 2.4 s.

**pXX = "XX % of requests were at or below this time."** Percentiles show you what real users experience; averages hide the slow ones.

Why we use **p95 and p99** in thresholds:

- With 1,000 requests, p99 is still the **10 slowest experiences**. On a busy site that's many real people every minute.
- A user who loads 20 resources per page will very likely hit at least one "p95-slow" request on every page.
- A big gap between p95 and p99 usually means **queueing**: something (a DB pool, the event loop) is occasionally full.

**Rule:** never set a performance target on the average. Use p95 (typical bad case) and p99 (tail).

---

## 5. k6 in 10 minutes

[Grafana k6](https://grafana.com/docs/k6/latest/) is a load-testing tool. You write scripts in **JavaScript**, but k6 runs them in its own fast engine (written in Go), **not Node.js**. So `import fs from "fs"` and npm packages don't work; you use k6's built-in modules (`k6/http`, `k6/metrics`, …).

### Anatomy of a script

```js
import http from "k6/http";
import { check, sleep } from "k6";

// ① OPTIONS — how much load, for how long, and what counts as "pass"
export const options = {
  vus: 10,                      // 10 virtual users …
  duration: "30s",              // … for 30 seconds
  thresholds: {
    http_req_duration: ["p(95)<500"],   // 95% of requests under 500 ms
    http_req_failed: ["rate<0.01"],     // fewer than 1% errors
  },
};

// ② SETUP — runs ONCE before the test (e.g. check the server is up)
export function setup() { /* ... */ }

// ③ DEFAULT FUNCTION — what EACH virtual user does, in a loop, until time is up
export default function () {
  const res = http.get("http://localhost:3000/api/posts");
  check(res, { "status is 200": (r) => r.status === 200 });
  sleep(1);                     // think time
}

// ④ TEARDOWN — runs ONCE at the end;  ⑤ handleSummary — formats the final report
```

Lifecycle:

```
setup() ──► [VU 1: default() → default() → default() …]  ──► teardown() ──► handleSummary()
            [VU 2: default() → default() → default() …]
            [VU …                                       ]
```

### `check` vs `threshold`: a common beginner confusion

| | `check(...)` | `thresholds` |
|---|---|---|
| Is | an assertion on **one response** | a rule about **all responses together** |
| On failure | records it and **keeps going** (no exception) | k6 **exits non-zero**, so the build fails |
| Example | "this response had status 200" | "≥ 99 % of checks passed", "p95 < 500 ms" |

Checks alone **never fail the test**. That's why our scripts also add `checks: ["rate>0.99"]` as a threshold.

### Load shapes with `stages`

```js
stages: [
  { duration: "10s", target: 20 },   // ramp from 0 to 20 VUs over 10 s
  { duration: "20s", target: 20 },   // hold 20 VUs for 20 s
  { duration: "10s", target: 50 },   // ramp to 50
  { duration: "10s", target: 50 },   // hold
  { duration: "10s", target: 0 },    // ramp down
],
```

Ramp up gradually: hitting a cold server with 50 users at second 0 measures startup, not steady-state performance.

### Tags, groups and custom metrics

```js
http.get(url, { tags: { endpoint: "feed" } });                 // label the request
thresholds: { "http_req_duration{endpoint:status}": ["p(95)<100"] }  // threshold for ONE endpoint
```

Without tags, a super-fast `/api/status` (1 ms) gets averaged with a slow feed (400 ms), and the overall p95 looks fine while the feed is actually bad.

```js
import { Trend, Rate, Counter } from "k6/metrics";
const feedLatency = new Trend("feed_latency", true);   // a distribution: gives p95/p99
const businessErrors = new Rate("business_errors");    // a percentage of true/false
const sessionsCreated = new Counter("sessions_created");  // a running total
```

### Cookies

k6 gives **each VU its own cookie jar**, like a browser. When `POST /api/auth/guest` sets the `access_token` cookie, the next request from that VU sends it automatically. That's how `auth-stress.k6.js` stays "logged in" without handling tokens itself.

---

## 6. Our three scripts, explained

All three share [`lib/config.js`](../../tests/performance/lib/config.js), which:

- reads `BASE_URL` (default `http://localhost:3000`),
- **refuses** to run against `onrender.com` / `vercel.app` / `neon.tech` unless `ALLOW_REMOTE=1` (load-testing a free tier can get it throttled or suspended, and `auth-stress` creates real users),
- builds a short text summary plus a JSON file in `results/`.

### `smoke.k6.js`: "is everything basically OK?"

- **Load:** 1 VU for 15 s.
- **Does:** `GET /api/status` and `GET /api/posts`, then sleeps 1 s.
- **Thresholds:** 0 errors, p95 < 300 ms, 100 % of checks pass.
- **Use:** run it first, every time. If smoke fails, a load test is pointless.

### `api-load.k6.js`: "normal busy traffic for anonymous visitors"

- **Load:** 0 → 20 → 50 → 0 VUs over 60 s.
- **Does** (in `group`s): status probe → global feed → trending hashtags, then sleeps 0.5–1.5 s (random think time, so users don't move in lockstep).
- **Custom metrics:** `feed_latency`, `trending_latency`, `business_errors`.
- **Thresholds:**

  | Metric | Target | Why |
  |---|---|---|
  | `http_req_failed` | < 1 % | basic reliability |
  | `http_req_duration` | p95 < 500 ms, p99 < 1 s | overall user experience |
  | `http_req_duration{endpoint:status}` | p95 < 100 ms | the cold-start shield polls this; it must stay instant |
  | `feed_latency`, `trending_latency` | p95 < 500 ms | the expensive pages, measured on their own |

### `auth-stress.k6.js`: "a burst of new sign-ins"

- **Load:** spike, 0 → 10 → **30** VUs (in 5 s) → hold → 0.
- **Does per iteration:** `POST /api/auth/guest` (creates a user, issues tokens) → `GET /api/auth/me` (cookie round-trip) → `POST /api/auth/refresh` (token rotation) → clears cookies (next iteration is a "new browser").
- **Why it matters:** each guest sign-in **writes** to `user` and `refresh_tokens`. Under concurrency this is where duplicate-key or locking problems appear. (We already fixed one such bug, a same-second token collision: BUG-006 in the [defect log](DEFECT_LOG.md).)
- ⚠️ Creates one user per iteration, so only run it against a disposable database.

---

## 7. Running k6 on Windows

### Install (pick one)

```powershell
winget install k6 --source winget      # Windows Package Manager
choco install k6                       # if you use Chocolatey
```

Or with Docker (no install; Docker Desktop must be running):

```powershell
docker run --rm -i -v "${PWD}/tests/performance:/scripts" -w /scripts grafana/k6 run -e BASE_URL=http://host.docker.internal:3000 smoke.k6.js
```

Check: `k6 version`.

### Prepare the app

Use the same throwaway database setup as the Playwright guide ([BEGINNER_GUIDE.md §9](BEGINNER_GUIDE.md#9-running-the-tests-on-your-machine)), then start **only the API** (k6 doesn't need the React client):

```powershell
pnpm --filter server dev
```

### Run

```powershell
mkdir tests/performance/results -Force
k6 run -e BASE_URL=http://localhost:3000 tests/performance/smoke.k6.js
k6 run -e BASE_URL=http://localhost:3000 tests/performance/api-load.k6.js
k6 run -e BASE_URL=http://localhost:3000 tests/performance/auth-stress.k6.js
```

`-e NAME=value` passes a variable that the script reads as `__ENV.NAME`.

Handy flags while learning:

```powershell
k6 run --vus 5 --duration 10s tests/performance/smoke.k6.js   # override the load quickly
k6 run --http-debug="full" ... smoke.k6.js                    # print every request/response (use with 1 VU!)
```

---

## 8. Reading the results

At the end, k6 prints the default summary, then ours. **The numbers below are illustrative**; we haven't recorded a real baseline yet ([exercise 1](#13-exercises)).

```
     ✓ feed 200
     ✓ feed has posts[]
     ✗ trending 200
      ↳  99% — ✓ 2971 / ✗ 3

     checks.........................: 99.96% ✓ 8916  ✗ 3
     http_req_duration..............: avg=84ms   min=1ms  med=31ms  max=1.9s  p(90)=210ms  p(95)=340ms
       { endpoint:status }..........: avg=2ms    min=1ms  med=2ms   max=40ms  p(90)=3ms    p(95)=4ms
     http_req_failed................: 0.03%  ✓ 3     ✗ 8916
     http_reqs......................: 8919   148.6/s
     iteration_duration.............: avg=1.25s  ...
     vus_max........................: 50

=== api-load — http://localhost:3000 ===
SLA thresholds:
  PASS  http_req_duration: p(95)<500
  PASS  http_req_duration: p(99)<1000
  PASS  http_req_failed: rate<0.01
  FAIL  feed_latency: p(95)<500          ← the feed alone is too slow
```

How to read it, top to bottom:

1. **Did the thresholds pass?** That's the verdict. Here one failed, so the run exits with an error.
2. **Errors:** `http_req_failed` 0.03 %. Find *which* check failed (`trending 200`) and look at the server log for those 3.
3. **Latency by endpoint:** the overall p95 (340 ms) looks fine, but `feed_latency` failed. **Tagged/custom metrics reveal what the overall number hides.**
4. **Throughput:** 148.6 req/s. Compare between runs; a drop at the same VU count means the server got slower.
5. **Tail:** a `max` of 1.9 s with a p95 of 340 ms means a few requests queued badly. Look for pool exhaustion or a slow query.

The full raw data is also in `tests/performance/results/<name>-summary.json`.

---

## 9. Making results trustworthy

Performance numbers are easy to get wrong. Checklist:

| Pitfall | Why it misleads | Do this instead |
|---|---|---|
| Empty database | 10 posts are always fast | **Seed realistic data** first (e.g. 2,000 posts, likes, comments) |
| Testing `tsx watch` dev mode | file watcher + on-the-fly TypeScript add overhead | test the server the way production runs it, with `NODE_ENV` set like production |
| k6 and the server on the same laptop | they fight for the same CPU | for serious numbers, run k6 on another machine (or at least note it) |
| One run | results vary ±10–20 % | run **3 times**, compare the median run |
| No warm-up | the first requests pay for JIT compilation and opening DB connections | ramp up (our `stages` do), or ignore the first ~10 s |
| No think time | 50 VUs behave like 500 users | always `sleep()` with some randomness |
| Testing production | can take the real site down; free tiers suspend you | test a copy (local, or CI as `performance.yml` does) |
| Only watching the average | hides the slow users | thresholds on **p95 / p99** |

---

## 10. Case study: the bottleneck hiding in Phatter's feed

Here's a real finding from reading the code, the kind of problem performance tests exist to catch.

`GET /api/posts` in [`posts.controller.ts`](../../apps/server/src/modules/posts/posts.controller.ts) does this:

```ts
let posts = await db.orm.public.Post.all();          // 1 query: EVERY post in the database

const enrichedPosts = await Promise.all(
  posts.map(async (post) => {
    const author   = await db.orm.public.User.where({ id: post.authorId }).first();   // +1 per post
    const likes    = await db.orm.public.Like.where({ postId: post.id }).all();       // +1 per post
    const comments = await db.orm.public.Comment.where({ postId: post.id }).all();    // +1 per post
    ...
```

This is the classic **N+1 query problem**. There's no pagination, and each post needs 3 extra queries:

| Posts in DB | DB queries for **one** feed request | Rows of likes/comments loaded just to `.length` them |
|---|---|---|
| 10 | ~31 | small |
| 1,000 | ~3,001 | every like and comment ever made |
| 10,000 | ~30,001 | … |

Multiply by 50 concurrent visitors and the database connection pool becomes the bottleneck. Every request queues for connections, so p99 explodes, then requests time out. **No functional test would ever notice**, because with 10 posts the response is correct and fast.

How to prove it with k6 (this is [exercise 2](#13-exercises)):

1. Run `api-load` on an empty DB and note `feed_latency` p95.
2. Seed 2,000 posts, run again.
3. Plot p95 against the post count. A line that keeps climbing means the cost grows with data size.

How it would be fixed (for discussion, not done yet):

- **Paginate:** `?limit=20&cursor=...` (`PaginationQuerySchema` already exists in `packages/validation`).
- **Batch instead of per-post queries:** fetch authors for all post IDs in one `WHERE id IN (...)` query, and like/comment **counts** with a `GROUP BY` instead of loading every row.
- Then re-run the same k6 script and show the before/after numbers. That's the evidence a performance fix needs.

Other places worth load-testing in Phatter:

- **`POST /api/auth/register` and `login`** use bcrypt (cost 10). Bcrypt is **deliberately** CPU-heavy (~50–100 ms per hash) and blocks a CPU core, so 30 simultaneous logins can stall a small server. (`auth-stress` uses guest sign-in, which skips bcrypt; a login stress test is [exercise 5](#13-exercises).)
- **`GET /api/posts/hashtags/trending`** likely scans posts too; measure it with the same seeded data.
- **Socket.io** (live chat) isn't covered by HTTP load tests at all. k6 has a WebSocket module, but Socket.io's protocol makes it awkward; dedicated tools (e.g. Artillery's Socket.io engine) handle it better.

---

## 11. From "it's slow" to "this is why": a debugging method

1. **Reproduce with numbers.** Smoke passes, load fails `feed_latency`. Now you have a measurable target.
2. **Isolate.** Use tags: is it one endpoint or all of them? If only `/api/status` is fine, the Node process itself is healthy and the problem is in the work an endpoint does (usually the DB).
3. **Find the resource that's saturated.** While k6 runs, watch:
   - server CPU (Task Manager): ~100 % on one core points to CPU-bound work (bcrypt, big JSON, loops over all posts),
   - database: number of active queries / slow query log,
   - server log: timeouts, pool errors.
4. **Form a hypothesis** ("N+1 queries in the feed") and **change one thing**.
5. **Re-run the exact same script** on the same data. Compare p95/p99 and throughput before vs after.
6. **Lock it in:** keep the threshold in the script, so a future change that brings the slowness back fails the build.

---

## 12. Performance testing in CI

[`.github/workflows/performance.yml`](../../.github/workflows/performance.yml) runs these scripts on GitHub's servers, but **only when you click "Run workflow"** (see [BEGINNER_GUIDE.md §14](BEGINNER_GUIDE.md#14-using-ci-day-to-day)). It starts a fresh Postgres and the API inside the runner, runs the chosen script, and uploads the JSON summaries as an artifact.

Why it isn't automatic on every PR, like the functional tests:

- **CI machines are shared and noisy:** the same code can measure ±20 % between runs, so a strict threshold would fail randomly.
- **It takes minutes**, and every PR would wait for it.

Common practice is to run smoke on every PR (cheap, catches "it's completely broken"), the full load test nightly or before a release, and to **track the numbers over time** instead of only pass/fail.

---

## 13. Exercises

1. **Record a baseline.** Install k6, run all three scripts 3 times each on an empty local DB, and write the median p95/p99/RPS into `tests/performance/README.md`.
2. **Prove the N+1 problem.** Write a small seed script (via the API or SQL) that creates 500, 1,000 and 2,000 posts. Run `api-load` after each and chart `feed_latency` p95 against the post count.
3. **Write a soak test.** Copy `api-load.k6.js`, change `stages` to 20 VUs for 30 minutes, and watch the server's memory in Task Manager. Does it keep growing? (That would be a leak.)
4. **Write a breakpoint test.** Use the `ramping-arrival-rate` executor to increase **requests per second** steadily (10 → 300 over 5 min) with `abortOnFail: true` on the `http_req_failed` threshold. The RPS where it aborts is your capacity.
5. **Login stress (bcrypt).** In `setup()`, register 50 users via the API and return their credentials. In `default()`, each VU logs in with one of them (`__VU` is the VU number). Compare `login` p95 at 5 VUs vs 30 VUs. How much does bcrypt cost under contention?

---

## 14. Glossary

| Term | Meaning |
|---|---|
| **VU (virtual user)** | One simulated user running the script in a loop, with its own cookies |
| **Iteration** | One run of the default function by one VU |
| **Think time** | `sleep()` between actions to mimic a real person |
| **Latency / response time** | Time for one request to complete (`http_req_duration`) |
| **Throughput / RPS** | Requests completed per second (`http_reqs` rate) |
| **pXX (percentile)** | XX % of requests were at or below this time |
| **Tail latency** | The slowest requests (p99, max), often caused by queueing |
| **Threshold** | A pass/fail rule on a metric; breaching it fails the run |
| **Check** | A per-response assertion; records failures but doesn't stop the test |
| **Stage** | One segment of the load shape (ramp to N VUs over T) |
| **Executor** | How k6 schedules work: by VUs (`ramping-vus`) or by request rate (`ramping-arrival-rate`) |
| **Closed vs open model** | Closed: a fixed number of users, so a slow server means fewer requests. Open: a fixed arrival rate, so a slow server means a growing queue. Real public websites behave like the open model. |
| **Saturation** | A resource (CPU, DB pool, memory) is at its limit and work starts queueing |
| **N+1 queries** | 1 query for a list, then 1+ extra queries per item; cost grows with data size |
| **Baseline** | Recorded numbers from a known-good version, used for comparison |
| **SLO / SLA** | Internal performance target / external promise |

### Where to go next

- k6 docs: <https://grafana.com/docs/k6/latest/>. Start with *Get started → Running k6*, then *Using k6 → Thresholds* and *Scenarios*.
- In this repo: [`tests/performance/README.md`](../../tests/performance/README.md) (quick reference), [TEST_PLAN.md](TEST_PLAN.md) (where perf fits in the strategy).
