// Every page on every host of this project (pulsus.tech, about.pulsus.tech and
// the about<app>.pulsus.tech product sites) sends the basic browser security
// headers. The policy only limits framing, plugins and <base>, so the pages,
// their inline scripts and the shared t.js keep working.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const all = (cfg.headers || []).find((x) => x.source === "/(.*)");
const get = (k) => all?.headers.find((x) => x.key.toLowerCase() === k)?.value;

test("security headers apply to every path", () => {
  assert.ok(all, "a /(.*) header rule");
  assert.equal(cfg.headers[0], all, "first, so narrower rules (like /webby) can override");
  assert.match(get("strict-transport-security"), /max-age=63072000; includeSubDomains; preload/);
  assert.equal(get("x-content-type-options"), "nosniff");
  assert.equal(get("x-frame-options"), "SAMEORIGIN");
  assert.equal(get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(get("permissions-policy"), /camera=\(\)/);
  const csp = get("content-security-policy");
  assert.match(csp, /frame-ancestors 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /unsafe-eval/);
});
