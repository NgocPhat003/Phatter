/**
 * Shared k6 configuration.
 *
 * BASE_URL defaults to a local API. Deployed environments (Render free tier, Neon)
 * are refused unless ALLOW_REMOTE=1 is set: load tests there hit free-tier limits
 * and the auth scripts create real guest accounts in the database.
 */
export const BASE_URL = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

export function assertSafeTarget() {
  const remote = /onrender\.com|vercel\.app|neon\.tech/i.test(BASE_URL);
  if (remote && __ENV.ALLOW_REMOTE !== "1") {
    throw new Error(
      `Refusing to load-test a deployed environment (${BASE_URL}). Set ALLOW_REMOTE=1 to override deliberately.`
    );
  }
}

export const JSON_HEADERS = { "Content-Type": "application/json" };

/** Summary output: human-readable stdout + machine-readable JSON for CI artifacts. */
export function buildSummary(name, data) {
  const m = data.metrics;
  const fmt = (metric, stat) =>
    m[metric] && m[metric].values[stat] !== undefined ? m[metric].values[stat].toFixed(2) : "n/a";

  const thresholds = Object.entries(m)
    .filter(([, v]) => v.thresholds)
    .flatMap(([metric, v]) =>
      Object.entries(v.thresholds).map(([expr, res]) => `  ${res.ok ? "PASS" : "FAIL"}  ${metric}: ${expr}`)
    )
    .join("\n");

  const text = [
    ``,
    `=== ${name} — ${BASE_URL} ===`,
    `requests        : ${m.http_reqs ? m.http_reqs.values.count : 0}`,
    `failed rate     : ${fmt("http_req_failed", "rate")}`,
    `p(95) duration  : ${fmt("http_req_duration", "p(95)")} ms`,
    `p(99) duration  : ${fmt("http_req_duration", "p(99)")} ms`,
    `checks passed   : ${fmt("checks", "rate")}`,
    ``,
    `SLA thresholds:`,
    thresholds,
    ``,
  ].join("\n");

  return {
    stdout: text,
    [`results/${name}-summary.json`]: JSON.stringify(data, null, 2),
  };
}
