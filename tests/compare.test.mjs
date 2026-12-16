// Comparison pages: routed on the product's own address, in its sitemap and
// llms.txt, no prices (prices live only on Plans pages), sources and the
// trademark disclosure present.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const vercel = JSON.parse(read("vercel.json"));

for (const key of ["risk", "tech", "quality", "accord", "communique", "cx", "talent", "panorama", "cash", "connect", "recon", "explore"]) {
  const host = `about${key}.pulsus.tech`;
  const html = read(`sites/${key}/compare/index.html`);
  test(`${key}/compare: routed, canonical, in the sitemap and llms.txt`, () => {
    for (const src of ["/compare", "/compare/"]) {
      const r = vercel.rewrites.find((x) => x.source === src && x.has?.[0]?.value === host);
      assert.equal(r?.destination, `/sites/${key}/compare/index.html`);
    }
    assert.ok(html.includes(`<link rel="canonical" href="https://${host}/compare/">`));
    assert.ok(read(`seo/about${key}/sitemap.xml`).includes(`https://${host}/compare/`));
    assert.ok(read(`seo/about${key}/llms.txt`).includes(`https://${host}/compare/`));
  });
  test(`${key}/compare: no prices, sources and trademarks present, one h1`, () => {
    assert.ok(!/\$\s?\d/.test(html), "no prices on a comparison page");
    assert.equal(html.match(/<h1\b/g).length, 1);
    assert.ok(html.includes('id="s1"') && html.includes("Sources and disclosures"));
    assert.match(html, /<title>[^<]* vs [^<]*\| [^<]*Comparison<\/title>/);
    assert.ok(/not affiliated with, endorsed by or sponsored by/.test(html));
    for (const [, p] of html.matchAll(/src="(\/[^"]+)"/g)) assert.ok(existsSync(new URL(`..${p}`, import.meta.url)), p);
  });
}

// Spanish comparison pages for Latin America (CX, Talent, Panorama).
for (const key of ["cx", "talent", "panorama"]) {
  const host = `about${key}.pulsus.tech`;
  const html = read(`sites/${key}/es/compare/index.html`);
  const en = read(`sites/${key}/compare/index.html`);
  test(`${key}/es/compare: routed, canonical, paired with English, in sitemap and llms.txt`, () => {
    for (const src of ["/es/compare", "/es/compare/"]) {
      const r = vercel.rewrites.find((x) => x.source === src && x.has?.[0]?.value === host);
      assert.equal(r?.destination, `/sites/${key}/es/compare/index.html`);
    }
    assert.ok(html.includes('<html lang="es"'));
    assert.ok(html.includes(`<link rel="canonical" href="https://${host}/es/compare/">`));
    for (const page of [html, en]) {
      assert.ok(page.includes(`hreflang="es" href="https://${host}/es/compare/"`));
      assert.ok(page.includes(`hreflang="en" href="https://${host}/compare/"`));
    }
    assert.ok(read(`seo/about${key}/sitemap.xml`).includes(`https://${host}/es/compare/`));
    assert.ok(read(`seo/about${key}/llms.txt`).includes(`https://${host}/es/compare/`));
  });
  test(`${key}/es/compare: no prices, one h1, sources and trademark notice`, () => {
    assert.ok(!/\$\s?\d|US\$/.test(html), "no prices on a comparison page");
    assert.equal(html.match(/<h1\b/g).length, 1);
    assert.ok(/Fuentes y avisos/.test(html));
    assert.ok(/afiliad/.test(html));
    for (const [, p] of html.matchAll(/src="(\/[^"]+)"/g)) assert.ok(existsSync(new URL(`..${p}`, import.meta.url)), p);
  });
}

// A file at /compare/ in the repo root would be served on every host before
// any host rewrite, hiding each product's own comparison page. The suite hub
// lives in suite/compare/ and is routed on about.pulsus.tech only.
test("no root compare/ folder; suite hub routed on about.pulsus.tech", () => {
  assert.ok(!existsSync(new URL("../compare/index.html", import.meta.url)));
  for (const src of ["/compare", "/compare/"]) {
    const r = vercel.rewrites.find((x) => x.source === src && x.has?.[0]?.value === "about.pulsus.tech");
    assert.equal(r?.destination, "/suite/compare/index.html");
  }
});

// Evidence only: no "ask the vendor" placeholders on any comparison page.
test("comparison pages carry no ask-the-vendor placeholders", () => {
  const pages = ["risk", "tech", "quality", "accord", "cash", "recon", "connect", "communique", "cx", "panorama", "talent"].map((k) => `sites/${k}/compare/index.html`)
    .concat(["cx", "talent", "panorama"].map((k) => `sites/${k}/es/compare/index.html`));
  for (const p of pages) {
    const text = read(p).replace(/<a [^>]*>[\s\S]*?<\/a>/g, "").replace(/<[^>]+>/g, " ");
    assert.ok(!/\bask (each|the|about|for|whether|how)\b|depends on how|\bpregunt|\bconsult[ae] (al|a cada|por)|pide a cada/i.test(text), p);
    assert.ok(!read(p).includes('class="span"'), `${p}: no spanning placeholder rows`);
  }
});

// Every comparison page keeps the same shape: a capability table that holds
// what Pulsus does beyond the like-for-like rows, and an honest "which to
// choose" section.
for (const page of ["risk", "tech", "quality", "accord", "communique", "cx", "talent", "panorama", "cash", "connect", "recon", "cx/es", "talent/es", "panorama/es"]) {
  test(`${page}/compare: capability table and which-to-choose section`, () => {
    const html = read(`sites/${page}/compare/index.html`);
    const cap = html.match(/<table class="cap">[\s\S]*?<\/table>/);
    assert.ok(cap, "capability table present");
    assert.ok((cap[0].match(/<th scope="row">/g) || []).length >= 8, "capability table has at least 8 rows");
    assert.match(html, /<h2>(Which to choose, and when|Cuál elegir[^<]*)<\/h2>/);
    assert.match(html, /<th scope="row">(Focus|Enfoque)<\/th>/, "Focus row in the side-by-side table");
  });
}

test("explore/compare: back-test figures as published for D2-2026-12d (12% of survivors flagged; only the one-quarter AUC, 0.89)", () => {
  const html = read("sites/explore/compare/index.html");
  const full = read("seo/aboutexplore/llms-full.txt");
  const page = full.slice(full.indexOf("## Pulsus Explore vs survey-based organisational health models (full page text)"));
  for (const t of [html, page]) {
    assert.ok(!t.includes("15%"), "the surviving-banks figure is 12%, not 15%");
    assert.ok(t.includes("12%"));
    for (const v of ["0.85", "0.83", "0.77"]) assert.ok(!t.includes(v), `${v} isn't saved anywhere, so it isn't cited`);
    assert.ok(t.includes("0.89"));
    assert.match(t, /Reported model discrimination \(internal back-test\)/);
  }
  assert.ok(!/2 quarters before failure|4 quarters before failure|8 quarters before failure/.test(html));
});

test("Explore about pages: the back-test's surviving-banks figure is 12% everywhere, and no banned claim words", () => {
  for (const p of ["sites/explore/index.html", "sites/explore/compare/index.html", "seo/aboutexplore/llms.txt", "seo/aboutexplore/llms-full.txt"]) {
    const t = read(p);
    assert.ok(!t.includes("15%"), `${p}: 15% is not the published figure`);
    assert.ok(!/\bguarantee|\bcertified\b|\bproven\b|\bcompliant\b/i.test(t), `${p}: a banned claim word`);
  }
  assert.ok(read("sites/explore/compare/index.html").includes("They do not predict with certainty whether an institution will fail or survive."));
});
