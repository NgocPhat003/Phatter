# Performance & Load Tests (Grafana k6)

| Script | Profile | SLA thresholds (build fails if breached) |
|---|---|---|
| `smoke.k6.js` | 1 VU · 15 s | 0 % errors, p95 < 300 ms, 100 % checks |
| `api-load.k6.js` | 0 → 20 → 50 → 0 VUs · 60 s | errors < 1 %, p95 < 500 ms, p99 < 1 s, `/api/status` p95 < 100 ms |
| `auth-stress.k6.js` | spike to 30 VUs · 35 s | errors < 1 %, guest p95 < 800 ms, `/auth/me` p95 < 300 ms, refresh p95 < 500 ms |

## Safety

- `BASE_URL` defaults to `http://localhost:3000`.
- The scripts **refuse** `onrender.com`, `vercel.app` and `neon.tech` targets unless you also pass `ALLOW_REMOTE=1`. Free-tier hosts throttle or suspend under load.
- `auth-stress` creates one guest user per iteration, so only run it against a disposable database.

## Run locally

```bash
# with the k6 CLI (https://grafana.com/docs/k6/latest/set-up/install-k6/)
mkdir -p tests/performance/results
k6 run -e BASE_URL=http://localhost:3000 tests/performance/smoke.k6.js
k6 run -e BASE_URL=http://localhost:3000 tests/performance/api-load.k6.js
k6 run -e BASE_URL=http://localhost:3000 tests/performance/auth-stress.k6.js

# or with Docker (host networking so the container can reach your local API)
docker run --rm -i --network host -v "$PWD/tests/performance:/scripts" -w /scripts \
  grafana/k6 run -e BASE_URL=http://localhost:3000 smoke.k6.js
```

Each run writes `results/<name>-summary.json` (uploaded as a CI artifact by `.github/workflows/performance.yml`).

## Reading the results

- **`http_req_failed`**: share of non-2xx/3xx responses. Anything above 1 % under load points to saturation (the DB connection pool, or bcrypt CPU on auth routes).
- **p95 / p99**: tail latency. Compare p99 with p95. A large gap usually means queueing, such as Neon cold connections or event-loop blocking.
- **Custom metrics**: `feed_latency`, `trending_latency` and `session_round_trip` isolate the business flows from the cheap `/api/status` probe, so a fast probe can't hide a slow feed.
- **Known hotspot:** `GET /api/posts` returns the full feed with no pagination, so its latency grows linearly with the number of posts. Seed realistic volumes before treating a pass as meaningful.
