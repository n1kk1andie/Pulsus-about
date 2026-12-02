// Privacy & Trust: the floating panel on the suite pages, and the Analytics
// opt-out that every page honours.
//  - assets/privacy-widget.js is the same file as public/privacy-widget.js in
//    kemar2019/tumblehill-holdings and n1kk1andie/HomeGeoATM, and
//    apps/ev-home/public/privacy-widget.js in n1kk1andie/GEOATM (see the SYNC
//    NOTE at its top). All four repos pin the same SHA-256 below; set
//    PRIVACY_TRUST_OTHER=<path to another copy> to compare two files directly.
//  - Every page that counts visits loads executive.pulsus.tech/t.js through
//    the same small loader, which skips it when the cookie pz_analytics=off is
//    present. The cookie is set for all of pulsus.tech, so a choice made on
//    pulsus.tech also holds on the about<app>.pulsus.tech product pages.
//  - The floating button is on the suite pages only, not on the product pages.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import vm from "node:vm";

const ROOT = new URL("../", import.meta.url);
const WIDGET_PATH = "assets/privacy-widget.js";
const PRIVACY_TRUST_SHA256 = "b87ad521fe999bff4a9f45ca5de4ede6209986bc6c1887f1929f0c14f412c89d";
const LOADER =
  '<script>/* Pulsus visit counter (executive.pulsus.tech/t.js). Not loaded if Analytics was turned off in the Privacy & Trust panel: cookie pz_analytics=off, see privacy-widget.js. */(function(d){if(/(?:^|;\\s*)pz_analytics=off(?:;|$)/.test(d.cookie))return;var s=d.createElement("script");s.src="https://executive.pulsus.tech/t.js";s.async=true;d.head.appendChild(s)})(document);</script>';
const WIDGET_TAG = '<script src="/assets/privacy-widget.js" data-site="pulsus" defer></script>';
const widgetSrc = readFileSync(new URL(WIDGET_PATH, ROOT), "utf8");

function pages(dir = "") {
  const out = [];
  for (const name of readdirSync(new URL(dir || ".", ROOT))) {
    if ([".git", "node_modules", "test-results", "tests"].includes(name)) continue;
    const rel = dir + name;
    if (statSync(new URL(rel, ROOT)).isDirectory()) out.push(...pages(rel + "/"));
    else if (name === "index.html") out.push(rel);
  }
  return out;
}
const counted = pages().filter((p) => readFileSync(new URL(p, ROOT), "utf8").includes("executive.pulsus.tech/t.js"));

// ── The shared file ─────────────────────────────────────────────────────────
// The status answer's real shape (groups and component ids as /api/public/status sends them).
const STATUS_IDS = [
  ...["platform", "panorama", "risk", "quality", "tech", "accord", "talent", "cash", "recon", "communique", "cx", "connect", "track", "explore"].map((id) => [id, "pulsus"]),
  ["geoatm", "geo"], ["geoev", "geo"],
  ...["corporate", "pulsus-site", "geoatm-home", "geoev-home", "astrum"].map((id) => [id, "websites"]),
];
const answer = (down = [], stale = false) => ({
  groups: [{ id: "pulsus", name: "Pulsus apps" }, { id: "geo", name: "Geo apps" }, { id: "websites", name: "Websites" }],
  components: STATUS_IDS.map(([id, group]) => ({ id, group, state: down.includes(id) ? "down" : "operational" })),
  stale,
});

test("privacy-widget.js matches the pinned copy shared with tumblehill-holdings, HomeGeoATM and GEOATM", () => {
  const sha = createHash("sha256").update(readFileSync(new URL(WIDGET_PATH, ROOT))).digest("hex");
  assert.equal(sha, PRIVACY_TRUST_SHA256, "changed? copy it to the other three repos (see its SYNC NOTE) and update the pin in all four");
  assert.match(widgetSrc, /SYNC NOTE/);
  assert.match(widgetSrc, /kemar2019\/tumblehill-holdings {2}public\/privacy-widget\.js/);
  assert.match(widgetSrc, /n1kk1andie\/HomeGeoATM {10}public\/privacy-widget\.js/);
  assert.match(widgetSrc, /n1kk1andie\/GEOATM {14}apps\/ev-home\/public\/privacy-widget\.js/);
  const other = process.env.PRIVACY_TRUST_OTHER;
  if (other) assert.equal(readFileSync(other, "utf8"), widgetSrc, `${other} differs from ${WIDGET_PATH}`);
});

test("privacy-widget.js has no dependencies and spells Trust Center", () => {
  assert.doesNotMatch(widgetSrc, /\bimport\s*\(|^import |\brequire\(|createElement\("(?:script|link)"\)/m);
  const hosts = new Set([...widgetSrc.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]));
  assert.deepEqual([...hosts].sort(), ["executive.pulsus.tech", "www.geoatm.app", "www.geoev.app", "www.tumblehillholdings.com"]);
  assert.doesNotMatch(widgetSrc, /Trust Centre/);
  assert.match(widgetSrc, /https:\/\/www\.tumblehillholdings\.com\/trust/);
});

// ── Where the loader and the button go ─────────────────────────────────────
test("every page that counts visits uses the opt-out loader, never a bare t.js tag", () => {
  assert.ok(counted.length >= 42, `${counted.length} pages`);
  for (const p of counted) {
    const html = readFileSync(new URL(p, ROOT), "utf8");
    assert.equal(html.split(LOADER).length - 1, 1, `${p}: the loader, once`);
    assert.doesNotMatch(html, /<script[^>]+src="https:\/\/executive\.pulsus\.tech\/t\.js"/, `${p}: bare t.js tag`);
  }
});

test("the floating button is on the suite pages and not on the product pages", () => {
  const suite = counted.filter((p) => !p.startsWith("sites/"));
  const product = counted.filter((p) => p.startsWith("sites/"));
  assert.ok(suite.includes("index.html") && suite.includes("privacy/index.html") && suite.length >= 14, suite.join());
  assert.ok(product.length >= 28);
  for (const p of suite) assert.equal(readFileSync(new URL(p, ROOT), "utf8").split(WIDGET_TAG).length - 1, 1, p);
  for (const p of pages().filter((x) => x.startsWith("sites/"))) {
    assert.doesNotMatch(readFileSync(new URL(p, ROOT), "utf8"), /src="[^"]*privacy-widget\.js"/, p);
  }
});

// ── A small cookie jar, as a browser keeps one ─────────────────────────────
function jar() {
  const list = [];
  return {
    set(url, header) {
      const u = new URL(url);
      const [nv, ...attrs] = header.split(/;\s*/);
      const [name, value] = [nv.slice(0, nv.indexOf("=")), nv.slice(nv.indexOf("=") + 1)];
      const a = Object.fromEntries(attrs.map((x) => [x.split("=")[0].toLowerCase(), x.split("=")[1] ?? true]));
      const domain = a.domain ? String(a.domain).replace(/^\./, "") : null;
      if (domain && u.hostname !== domain && !u.hostname.endsWith("." + domain)) return; // the browser refuses it
      if (a.secure && u.protocol !== "https:") return;
      const key = (c) => c.name === name && c.domain === (domain ?? u.hostname) && c.path === (a.path || "/");
      const i = list.findIndex(key);
      if (i >= 0) list.splice(i, 1);
      if (Number(a["max-age"]) > 0) list.push({ name, value, domain: domain ?? u.hostname, hostOnly: !domain, path: a.path || "/" });
    },
    header(url) {
      const u = new URL(url);
      return list
        .filter((c) => (c.hostOnly ? u.hostname === c.domain : u.hostname === c.domain || u.hostname.endsWith("." + c.domain)) && u.pathname.startsWith(c.path))
        .map((c) => `${c.name}=${c.value}`)
        .join("; ");
    },
  };
}

// Runs the page's loader with a given cookie header and navigator; returns the scripts it added.
function runLoader(cookie, navigator = {}) {
  const added = [];
  const document = { cookie, createElement: () => ({}), head: { appendChild: (s) => added.push(s) } };
  vm.runInNewContext(LOADER.replace(/^<script>|<\/script>$/g, ""), { document, navigator, window: { navigator } });
  return added;
}

function loadWidget(location = { hostname: "pulsus.tech", protocol: "https:" }) {
  const window = { location, navigator: {} };
  window.window = window;
  const document = { currentScript: null, cookie: "", readyState: "complete" };
  vm.runInNewContext(widgetSrc, { window, document, navigator: window.navigator, setTimeout, clearTimeout });
  return window.PrivacyTrust;
}

// ── The opt-out ─────────────────────────────────────────────────────────────
test("the visit counter loads by default", () => {
  const added = runLoader("");
  assert.equal(added.length, 1);
  assert.equal(added[0].src, "https://executive.pulsus.tech/t.js");
  assert.equal(added[0].async, true);
  assert.equal(runLoader("pz_demo=x; other=1").length, 1, "other cookies change nothing");
  assert.equal(runLoader("pz_analytics=on").length, 1);
  assert.equal(runLoader("my_pz_analytics=off").length, 1, "only the exact cookie name counts");
});

test("the visit counter does not load after Analytics is turned off", () => {
  for (const c of ["pz_analytics=off", "a=1; pz_analytics=off", "pz_analytics=off; b=2", "a=1;pz_analytics=off;b=2"]) assert.equal(runLoader(c).length, 0, c);
});

test("Do Not Track and Global Privacy Control work as before: the loader leaves them to t.js", () => {
  assert.equal(runLoader("", { globalPrivacyControl: true, doNotTrack: "1" }).length, 1, "still loads; t.js skips the company lookup itself");
  assert.equal(runLoader("pz_analytics=off", { globalPrivacyControl: true }).length, 0);
  assert.doesNotMatch(LOADER, /doNotTrack|globalPrivacyControl/);
});

test("the choice is one cookie for all of pulsus.tech, and holds across pages and subdomains", () => {
  const pt = loadWidget();
  assert.equal(pt.cookieName, "pz_analytics");
  assert.equal(pt.cookieDomain("pulsus.tech"), "pulsus.tech");
  assert.equal(pt.cookieDomain("about.pulsus.tech"), "pulsus.tech");
  assert.equal(pt.cookieDomain("www.tumblehillholdings.com"), "tumblehillholdings.com");
  assert.equal(pt.cookieDomain("localhost"), "");
  const off = pt.cookieString("pulsus.tech", true, true);
  assert.equal(off, "pz_analytics=off; Path=/; Max-Age=31536000; Domain=pulsus.tech; SameSite=Lax; Secure");
  assert.doesNotMatch(off, /HttpOnly/, "the page loaders must be able to read it");

  const j = jar();
  j.set("https://pulsus.tech/", off); // turned off on pulsus.tech
  for (const url of ["https://pulsus.tech/products/", "https://about.pulsus.tech/explore/", "https://aboutrisk.pulsus.tech/", "https://aboutcx.pulsus.tech/es/plans/"]) {
    assert.equal(runLoader(j.header(url)).length, 0, url);
  }
  assert.equal(j.header("https://www.tumblehillholdings.com/"), "", "not sent to other sites");
  assert.equal(j.header("https://pulsus.tech.example.com/"), "");

  j.set("https://about.pulsus.tech/", pt.cookieString("about.pulsus.tech", false, true)); // back on, from another subdomain
  assert.equal(j.header("https://aboutrisk.pulsus.tech/"), "");
  assert.equal(runLoader(j.header("https://aboutrisk.pulsus.tech/")).length, 1);
});

test("the widget and the loader read the cookie the same way", () => {
  const pt = loadWidget();
  for (const c of ["", "pz_analytics=off", "x=1; pz_analytics=off", "pz_analytics=on", "my_pz_analytics=off"]) {
    assert.equal(pt.analyticsOff(c), runLoader(c).length === 0, c);
  }
});

test("the status line reads the public status answer, which CORS now allows from pulsus.tech", () => {
  assert.match(widgetSrc, /pulsus: \{\n\s+privacy: "\/privacy\/",\n\s+scope: "all Pulsus websites",\n\s+liveStatus: true,/);
  const pt = loadWidget();
  const L = (site, down = [], stale = false) => pt.statusLine(answer(down, stale), site);
  // pulsus.tech: the Pulsus apps and the Pulsus website.
  assert.equal(L("pulsus"), "All Pulsus services operational");
  assert.equal(L("pulsus", ["risk", "cx"]), "2 Pulsus services have issues");
  assert.equal(L("pulsus", ["pulsus-site"]), "1 Pulsus service has issues");
  assert.equal(L("pulsus", ["geoatm", "corporate"]), "All Pulsus services operational");
  // home.geoatm.app and home.geoev.app: their app and their website.
  assert.equal(L("geoatm"), "GeoATM is operational");
  assert.equal(L("geoatm", ["geoatm-home"]), "GeoATM has issues");
  assert.equal(L("geoatm", ["geoev", "risk"]), "GeoATM is operational");
  assert.equal(L("geoev"), "GeoEV is operational");
  assert.equal(L("geoev", ["geoev"]), "GeoEV has issues");
  assert.equal(L("geoev", ["geoatm", "geoatm-home"]), "GeoEV is operational");
  // www.tumblehillholdings.com: by brand, no number.
  assert.equal(L("tumblehill"), "Pulsus \u00b7 Geo \u00b7 Websites: all operational");
  assert.equal(L("tumblehill", ["geoev"]), "Issues: Geo");
  assert.equal(L("tumblehill", ["risk", "astrum"]), "Issues: Pulsus, Websites");
  for (const site of ["pulsus", "geoatm", "geoev", "tumblehill"]) {
    assert.doesNotMatch(L(site), /\d/, site);
    assert.equal(L(site, [], true), "Status may be out of date", site);
    assert.equal(pt.statusLine({ nope: 1 }, site), "", site);
    assert.equal(pt.statusLine(null, site), "", site);
  }
  assert.equal(L("nope"), "");
  // Each brand's panel links its own site's Trust Center and status pages (same site, same tab);
  // the Tumblehill website (none set) links the Tumblehill Trust Center and its whole status page.
  const block = (name) => widgetSrc.match(new RegExp(`\\n    ${name}: \\{\\n([\\s\\S]*?)\\n    \\}`))?.[1] ?? "";
  for (const [name, trust, status] of [["pulsus", "/trust/", "/status/"], ["geoatm", "/trust", "/status"], ["geoev", "/trust", "/status"]]) {
    assert.ok(block(name).includes(`trust: "${trust}",`), name);
    assert.ok(block(name).includes(`statusPage: "${status}",`), name);
  }
  assert.doesNotMatch(block("tumblehill"), /trust:|statusPage:|link:/);
  assert.doesNotMatch(widgetSrc, /link: "\?for=/);
  assert.ok(widgetSrc.includes(`'<a class="go" href="' + esc(cfg.trust || TRUST) + '">Visit the Trust Center</a>`));
  assert.ok(widgetSrc.includes(`'<a class="go" href="' + esc(cfg.statusPage || STATUS_PAGE) + '">See system status</a>`));
});

// ── The privacy notice ──────────────────────────────────────────────────────
test("the privacy notice lists the pz_analytics cookie and how to turn the counter off", () => {
  const html = readFileSync(new URL("privacy/index.html", ROOT), "utf8");
  assert.ok(existsSync(new URL("privacy/index.html", ROOT)));
  for (const s of ['id="turn-off"', "<code>pz_analytics</code>", "Privacy &amp; Trust", "1 year"]) assert.ok(html.includes(s), s);
});
