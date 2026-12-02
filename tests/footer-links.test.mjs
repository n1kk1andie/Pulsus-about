// Every page's footer links Privacy, Terms, the Trust Center and Status, to the
// right places (the Trust Center and Status are the Pulsus site's own pages): the suite pages and the about<app>.pulsus.tech product sites
// alike. On the suite pages Privacy is this site's own notice (/privacy/). On a
// product site Privacy and Terms are the app's own where it has them, else the
// Pulsus Platform's, and "Website privacy" is this site's notice.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
// The site's own Trust Center and status pages (fed from the Tumblehill Trust
// Center): relative on the suite pages, at about.pulsus.tech on the product sites.
const TRUST = "/trust/";
const STATUS = "/status/";
const TRUST_ABS = "https://about.pulsus.tech/trust/";
const STATUS_ABS = "https://about.pulsus.tech/status/";
const PRIVACY = "https://about.pulsus.tech/privacy/";
const PLATFORM_TERMS = "https://executive.pulsus.tech/legal/terms";
const OWN_TERMS = {
  cash: "https://cash.pulsus.tech/terms", quality: "https://quality.pulsus.tech/terms", risk: "https://risk.pulsus.tech/terms",
  cx: "https://cx.pulsus.tech/terms", tech: "https://tech.pulsus.tech/terms", connect: "https://connect.pulsus.tech/terms.html",
};
const OWN_PRIVACY = Object.fromEntries(Object.entries(OWN_TERMS).map(([k, v]) => [k, v.replace("/terms", "/privacy")]));
const PLATFORM_PRIVACY = "https://executive.pulsus.tech/legal/privacy";
const APPS = ["quality", "cash", "panorama", "risk", "accord", "talent", "recon", "cx", "tech", "communique", "connect"];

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
const footerOf = (html) => {
  const i = html.lastIndexOf('<nav class="sitemap"');
  if (i >= 0) return html.slice(i, html.indexOf("</nav>", i));
  return html.match(/<div class="legal">.*?<\/div>/s)?.[0] ?? "";
};
const links = (s) => Object.fromEntries([...s.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => [m[2], m[1]]));

const all = pages().filter((p) => readFileSync(new URL(p, ROOT), "utf8").includes("<footer") || p === "index.html");

test("every page with a footer is checked, including all eleven product sites and the home page", () => {
  for (const a of APPS) assert.ok(all.includes(`sites/${a}/index.html`), a);
  assert.ok(all.includes("index.html") && all.includes("privacy/index.html"));
  assert.ok(all.length >= 50, `${all.length} pages`);
});

for (const p of all) {
  test(`${p}: footer links Privacy, Terms, Trust Center and Status`, () => {
    const html = readFileSync(new URL(p, ROOT), "utf8");
    const f = footerOf(html);
    assert.ok(f, "footer found");
    const l = links(f);
    const app = p.startsWith("sites/") ? p.split("/")[1] : null;
    const es = /^sites\/[^/]+\/es\//.test(p);
    const [privacy, terms, status, site] = es ? ["Privacidad", "Términos", "Estado", "Privacidad del sitio web"] : ["Privacy", "Terms", "Status", "Website privacy"];
    assert.equal(l[privacy], app ? OWN_PRIVACY[app] ?? PLATFORM_PRIVACY : "/privacy/", "Privacy");
    if (app) assert.equal(l[site], PRIVACY, "Website privacy");
    assert.equal(l[terms], app ? OWN_TERMS[app] ?? PLATFORM_TERMS : PLATFORM_TERMS, "Terms");
    assert.equal(l["Trust Center"], app ? TRUST_ABS : TRUST, "Trust Center");
    assert.equal(l[status], app ? STATUS_ABS : STATUS, "Status");
    assert.ok(!/Trust Centre/.test(html), "spelled Trust Center");
  });
}

test("/privacy/ is the Pulsus websites' notice: version, entity, contact, and what the audit found", () => {
  const html = readFileSync(new URL("privacy/index.html", ROOT), "utf8");
  assert.ok(existsSync(new URL("privacy/index.html", ROOT)));
  assert.ok(html.includes('<link rel="canonical" href="https://about.pulsus.tech/privacy/">'));
  assert.equal(html.match(/<h1\b/g).length, 1);
  for (const s of [
    "Version 1.1 · 2 December 2026",
    "Tumblehill Labs, a product studio of Tumblehill Holdings LLC",
    "mailto:nexus@tumblehillholdings.com",
    "executive.pulsus.tech/t.js", "<code>pzt:v</code>", "<code>pzt:f</code>", "utm_source", "reverse DNS",
    "Do Not Track", "Global Privacy Control", "48 hours", "90 days",
    "fonts.googleapis.com", "fonts.gstatic.com",
    "<code>pz_demo</code>", "180 days", "pulsus-cl-autorotate", "Resend",
  ]) assert.ok(html.includes(s), s);
  assert.ok(!/lawyer|counsel|review(ed)? by legal|draft/i.test(html), "no internal review note on the page");
  // The counter now loads through the opt-out loader (tests/privacy-trust.test.mjs).
  assert.ok(html.includes('s.src="https://executive.pulsus.tech/t.js"'), "the visit counter stays on");
});
