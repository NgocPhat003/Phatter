/**
 * Read-path load test — staged ramp 0 → 20 → 50 → 0 VUs over ~60s.
 * Exercises the public endpoints a logged-out visitor and the cold-start
 * gateway hit most: liveness probe, global feed, trending hashtags.
 *
 *   k6 run -e BASE_URL=http://localhost:3000 tests/performance/api-load.k6.js
 */
import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";
import { BASE_URL, assertSafeTarget, buildSummary } from "./lib/config.js";

const feedLatency = new Trend("feed_latency", true);
const trendingLatency = new Trend("trending_latency", true);
const businessErrors = new Rate("business_errors");

export const options = {
  stages: [
    { duration: "10s", target: 20 },
    { duration: "20s", target: 20 },
    { duration: "10s", target: 50 },
    { duration: "10s", target: 50 },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500", "p(99)<1000"],
    "http_req_duration{endpoint:status}": ["p(95)<100"],
    feed_latency: ["p(95)<500"],
    trending_latency: ["p(95)<500"],
    business_errors: ["rate<0.01"],
  },
};

export function setup() {
  assertSafeTarget();
  const res = http.get(`${BASE_URL}/api/status`);
  if (res.status !== 200) {
    throw new Error(`API not reachable at ${BASE_URL} (status ${res.status})`);
  }
}

export default function () {
  group("gateway probe", () => {
    const r = http.get(`${BASE_URL}/api/status`, { tags: { endpoint: "status" } });
    businessErrors.add(!check(r, { "status 200": (x) => x.status === 200 }));
  });

  group("global feed", () => {
    const r = http.get(`${BASE_URL}/api/posts`, { tags: { endpoint: "feed" } });
    feedLatency.add(r.timings.duration);
    businessErrors.add(
      !check(r, {
        "feed 200": (x) => x.status === 200,
        "feed has posts[]": (x) => Array.isArray(x.json("posts")),
      })
    );
  });

  group("trending hashtags", () => {
    const r = http.get(`${BASE_URL}/api/posts/hashtags/trending`, { tags: { endpoint: "trending" } });
    trendingLatency.add(r.timings.duration);
    businessErrors.add(!check(r, { "trending 200": (x) => x.status === 200 }));
  });

  sleep(Math.random() * 1 + 0.5);
}

export function handleSummary(data) {
  return buildSummary("api-load", data);
}
