/**
 * Smoke test — 1 VU for 15s.
 * Proves the API is up and that the core read paths meet a tight baseline
 * before any heavier load profile is attempted.
 *
 *   k6 run -e BASE_URL=http://localhost:3000 tests/performance/smoke.k6.js
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { BASE_URL, assertSafeTarget, buildSummary } from "./lib/config.js";

export const options = {
  vus: 1,
  duration: "15s",
  thresholds: {
    http_req_failed: ["rate==0"],
    http_req_duration: ["p(95)<300"],
    checks: ["rate==1"],
  },
};

export function setup() {
  assertSafeTarget();
}

export default function () {
  const status = http.get(`${BASE_URL}/api/status`, { tags: { endpoint: "status" } });
  check(status, {
    "status: 200": (r) => r.status === 200,
    "status: live": (r) => r.json("status") === "live",
  });

  const feed = http.get(`${BASE_URL}/api/posts`, { tags: { endpoint: "feed" } });
  check(feed, {
    "feed: 200": (r) => r.status === 200,
    "feed: posts array": (r) => Array.isArray(r.json("posts")),
  });

  sleep(1);
}

export function handleSummary(data) {
  return buildSummary("smoke", data);
}
