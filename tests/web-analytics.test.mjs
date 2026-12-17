// Vercel Web Analytics (cookieless; no IP address stored): next to the visit
// counter on every page that has one, honouring the same pz_analytics=off
// opt-out; named in the privacy notice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pages = (d = ROOT) => readdirSync(d).flatMap((f) => {
  const p = path.join(d, f);
  if (f === "node_modules" || f.startsWith(".")) return [];
  return statSync(p).isDirectory() ? pages(p) : f.endsWith(".html") ? [p] : [];
});
const COUNTER = "executive.pulsus.tech/t.js";

test("every page with the visit counter loads Vercel Web Analytics, after the opt-out check", () => {
  const withCounter = pages().filter((p) => readFileSync(p, "utf8").includes(`/* Pulsus visit counter (${COUNTER})`));
  assert.ok(withCounter.length >= 40, `${withCounter.length} pages`);
  for (const p of withCounter) {
    const html = readFileSync(p, "utf8");
    const tags = html.match(/<script>\/\* Vercel Web Analytics[^\n]*<\/script>/g) || [];
    assert.equal(tags.length, 1, path.relative(ROOT, p));
    const t = tags[0];
    assert.ok(t.indexOf("pz_analytics=off") < t.indexOf("/_vercel/insights/script.js"), "the opt-out is checked first");
    assert.match(t, /\.test\(d\.cookie\)\)return;/);
    assert.ok(!/document\.cookie\s*=|localStorage|sessionStorage/.test(t), "sets nothing");
  }
});

test("the privacy notice names Vercel Web Analytics in one sentence", () => {
  const html = readFileSync(path.join(ROOT, "privacy/index.html"), "utf8");
  assert.ok(html.includes("<li>We use Vercel Web Analytics, which records anonymous page views, country and referrer without cookies or IP addresses.</li>"));
});

test("every Compare page loads Vercel Web Analytics once, after the opt-out check (no visit counter added)", () => {
  const compare = pages().filter((p) => /[\\/]compare[\\/]index\.html$/.test(p));
  assert.ok(compare.length >= 15, `${compare.length} pages`);
  for (const p of compare) {
    const html = readFileSync(p, "utf8");
    const tags = html.match(/<script>\/\* Vercel Web Analytics[^\n]*<\/script>/g) || [];
    assert.equal(tags.length, 1, path.relative(ROOT, p));
    assert.ok(tags[0].indexOf("pz_analytics=off") < tags[0].indexOf("/_vercel/insights/script.js"));
  }
});
