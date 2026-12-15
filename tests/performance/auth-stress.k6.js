/**
 * Auth stress test — concurrent session creation and cookie round-trips.
 * Each iteration creates a guest sandbox session (bcrypt-free path), then
 * calls /auth/me with the HttpOnly cookies k6 captured, and finally rotates
 * the refresh token. Spikes to 30 VUs to surface contention on refresh_tokens.
 *
 * NOTE: creates a guest user per iteration — run only against disposable databases.
 *
 *   k6 run -e BASE_URL=http://localhost:3000 tests/performance/auth-stress.k6.js
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";
import { BASE_URL, assertSafeTarget, buildSummary } from "./lib/config.js";

const sessionRoundTrip = new Trend("session_round_trip", true);
const sessionsCreated = new Counter("sessions_created");

export const options = {
  scenarios: {
    spike: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "10s", target: 10 },
        { duration: "5s", target: 30 },
        { duration: "15s", target: 30 },
        { duration: "5s", target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:guest}": ["p(95)<800"],
    "http_req_duration{endpoint:me}": ["p(95)<300"],
    "http_req_duration{endpoint:refresh}": ["p(95)<500"],
    session_round_trip: ["p(95)<1500"],
    checks: ["rate>0.99"],
  },
};

export function setup() {
  assertSafeTarget();
}

export default function () {
  const start = Date.now();

  // k6 keeps a per-VU cookie jar, so HttpOnly cookies flow like a browser.
  const guest = http.post(`${BASE_URL}/api/auth/guest`, null, { tags: { endpoint: "guest" } });
  const ok = check(guest, {
    "guest 201": (r) => r.status === 201,
    "sets access_token cookie": (r) => !!r.cookies.access_token,
  });
  if (!ok) return;
  sessionsCreated.add(1);

  const me = http.get(`${BASE_URL}/api/auth/me`, { tags: { endpoint: "me" } });
  check(me, { "me 200": (r) => r.status === 200 });

  const refresh = http.post(`${BASE_URL}/api/auth/refresh`, null, { tags: { endpoint: "refresh" } });
  check(refresh, { "refresh 200": (r) => r.status === 200 });

  sessionRoundTrip.add(Date.now() - start);

  // Start each iteration with a clean jar (a new "browser").
  http.cookieJar().clear(BASE_URL);
  sleep(0.5);
}

export function handleSummary(data) {
  return buildSummary("auth-stress", data);
}
