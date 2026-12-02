// /trust/ and /status/: the Pulsus Trust Center and service status, on this
// site, in its look, filled by assets/trust-center.js from the one central
// source (the Tumblehill Trust Center's feed and the service monitor). Without
// JavaScript, or if a source can't be reached, the page links the Tumblehill page.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ROOT = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const js = read("assets/trust-center.js");

function load() {
  const window = {};
  const root = { getAttribute: () => null };
  vm.runInNewContext(js, { window, document: { getElementById: () => root }, URL, location: { hash: "" }, setTimeout, clearTimeout });
  return window.PulsusTrustCenter;
}

const IDS = [
  ...["platform", "risk", "cx", "explore"].map((id) => [id, "pulsus"]),
  ["geoatm", "geo"], ["geoev", "geo"],
  ...["corporate", "pulsus-site", "geoatm-home", "geoev-home", "astrum"].map((id) => [id, "websites"]),
];
const status = (down = [], stale = false) => ({
  version: 1, checkedAt: "2026-12-02T19:30:14.998Z", stale, intervalMinutes: 15, dates: ["2026-12-01", "2026-12-02"],
  groups: [{ id: "pulsus", name: "Pulsus apps" }, { id: "geo", name: "Geo apps" }, { id: "websites", name: "Websites" }],
  components: IDS.map(([id, group]) => ({ id, name: id, group, state: down.includes(id) ? "down" : "operational", uptime: { h24: 100, d7: 99.5, d90: 99.9 }, daily: { uptime: [100, 98], state: ["operational", "operational"] } })),
  incidents: [
    { component: "cx", name: "Pulsus CX", state: "degraded", start: "2026-12-02T12:00:17.396Z", end: "2026-12-02T12:30:15.613Z", minutes: 30 },
    { component: "geoev", name: "GeoEV", state: "down", start: "2026-12-02T13:00:00.000Z", end: null, minutes: 45 },
  ],
});

for (const [page, h1, central] of [
  ["trust", "Pulsus Trust Center", '<a href="https://www.tumblehillholdings.com/trust">Full Trust Center <span aria-hidden="true">→</span></a>'],
  ["status", "Pulsus service status", '<a href="https://www.tumblehillholdings.com/trust/status">View all Tumblehill services <span aria-hidden="true">→</span></a>'],
]) {
  test(`/${page}/: the site's header and footer, its own canonical, the central link and a no-JavaScript fallback`, () => {
    const html = read(`${page}/index.html`);
    assert.ok(html.includes(`<link rel="canonical" href="https://about.pulsus.tech/${page}/">`));
    assert.ok(html.includes(`<meta property="og:url" content="https://about.pulsus.tech/${page}/">`));
    assert.equal(html.match(/<h1\b/g).length, 1);
    assert.ok(html.includes(`<h1>${h1}</h1>`));
    assert.ok(html.includes(central));
    if (page === "trust") assert.ok(html.includes("Part of Tumblehill Holdings · "));
    assert.ok(html.includes(`<main class="tc" id="tc-root" data-page="${page}">`));
    assert.match(html, /<noscript>[\s\S]*href="https:\/\/www\.tumblehillholdings\.com\/trust[^"]*"[\s\S]*<\/noscript>/);
    assert.ok(html.includes('<script src="/assets/trust-center.js" defer></script>'));
    assert.ok(html.includes('<link rel="stylesheet" href="/assets/trust-center.css">'));
    assert.ok(html.includes('<a href="/" class="wordmark">'), "the site's header");
    assert.ok(read("seo/about/sitemap.xml").includes(`<loc>https://about.pulsus.tech/${page}/</loc>`), "in the sitemap");
  });
}

test("the script reads the Pulsus view from the central sources, and builds with text only", () => {
  assert.ok(js.includes('var FEED = "https://www.tumblehillholdings.com/api/trust/content?for=" + BRAND;'));
  assert.ok(js.includes('var STATUS = "https://executive.pulsus.tech/api/public/status?for=" + BRAND;'));
  assert.ok(js.includes('var BRAND = "pulsus";'));
  // The only HTML it writes is its own badge icon.
  assert.deepEqual(js.match(/innerHTML|insertAdjacentHTML|outerHTML|document\.write/g), ["innerHTML"]);
  assert.ok(js.includes("b.innerHTML = '<svg width=\"14\" height=\"14\" viewBox=\"0 0 16 16\" aria-hidden=\"true\" focusable=\"false\">' + ICON[a] + \"</svg>\";"));
  assert.doesNotMatch(js, /localStorage|sessionStorage|document\.cookie/);
});

test("links from an answer: https, mailto or a place on the page", () => {
  const { safeHref } = load();
  for (const ok of ["https://executive.pulsus.tech/legal/privacy", "mailto:security@pulsus.tech", "#data-privacy"]) assert.ok(safeHref(ok), ok);
  for (const bad of ["javascript:alert(1)", "http://x.example", "data:text/html,1", "//evil.example", "/admin", "https://u:p@x.example", ""]) assert.equal(safeHref(bad), null, bad);
});

test("the status page shows the Pulsus applications and the Pulsus website only", () => {
  const { parseStatus } = load();
  const v = JSON.parse(JSON.stringify(parseStatus(status(["geoatm"]))));
  assert.deepEqual(v.components.map((c) => c.id), ["platform", "risk", "cx", "explore", "pulsus-site"]);
  assert.deepEqual(v.groups.map((g) => g.name), ["Pulsus apps", "Websites"]);
  assert.equal(v.overall, "operational", "a GeoATM outage is not Pulsus's");
  assert.deepEqual(v.incidents.map((i) => i.name), ["cx"]); // named as the component is
  assert.equal(parseStatus(status(["pulsus-site"])).overall, "down");
  assert.equal(parseStatus(status([], true)).overall, "unknown");
  assert.equal(parseStatus({ version: 2 }), null);
  assert.equal(parseStatus(null), null);
});

test("a feed for another brand, or without its request route, is not shown", () => {
  const { feedOk } = load();
  const f = { version: 1, brand: "pulsus", parts: [{}], requestAccess: { email: "nexus@tumblehillholdings.com", href: "mailto:nexus@tumblehillholdings.com" } };
  assert.ok(feedOk(f));
  assert.ok(!feedOk({ ...f, brand: "geo" }));
  assert.ok(!feedOk({ ...f, requestAccess: { email: "x", href: "https://evil.example" } }));
  assert.ok(!feedOk(null));
});
