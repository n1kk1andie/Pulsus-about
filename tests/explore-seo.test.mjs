// Pulsus Explore About and Compare: findable by search and AI assistants.
// Every JSON-LD block parses, FAQ markup matches the visible text exactly,
// titles and descriptions stay short, the Dataset entry is complete, and the
// pages keep their wording rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const vercel = JSON.parse(read("vercel.json"));
const ENT = { amp: "&", quot: '"', lt: "<", gt: ">", nbsp: " ", rsquo: "’", middot: "·", ndash: "–", mdash: "—", rarr: "→" };
const unescape = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const text = (s) => unescape(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
const nodes = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1])).flatMap((d) => d["@graph"] ?? [d]);
const about = read("sites/explore/index.html");
const compare = read("sites/explore/compare/index.html");
const llms = read("seo/aboutexplore/llms.txt");
const full = read("seo/aboutexplore/llms-full.txt");

for (const [name, html, min, max] of [["about", about, 8, 12], ["compare", compare, 5, 8]]) {
  test(`explore ${name}: JSON-LD parses, FAQ matches the page`, () => {
    const all = nodes(html);
    const faq = all.find((n) => n["@type"] === "FAQPage");
    const onPage = [...html.matchAll(/<details[^>]*>\s*<summary[^>]*>(.*?)<\/summary>(.*?)<\/details>/gs)].map((m) => [text(m[1]), text(m[2])]);
    assert.ok(onPage.length >= min && onPage.length <= max, `${onPage.length} questions`);
    assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
  });
  test(`explore ${name}: short title and description, wording rules`, () => {
    const title = unescape(html.match(/<title>(.*?)<\/title>/)[1]);
    const desc = unescape(html.match(/<meta name="description" content="([^"]*)"/)[1]);
    assert.ok(title.length <= 60, `title ${title.length}`);
    assert.ok(desc.length <= 155, `description ${desc.length}`);
    // Compare names McKinsey's Organizational Health Index on purpose (it is
    // one of the published methods compared); About still does not. Neither
    // page ever abbreviates it, or our own terms, as "OHI".
    const named = name === "compare" ? [] : [/mckinsey/i, /Health Index/];
    for (const bad of [...named, /\bOHI\b/i, /\bproven\b/i, /\bcertified\b/i, /\bcompliant\b/i, /(?<!constitute a )guarantee/i, /Credit Insight/i, /Caribbean/i]) assert.ok(!bad.test(html), String(bad));
  });
}

test("explore about: Who it's for, Dataset entry, Patent pending, links to Compare and methodology", () => {
  assert.ok(about.includes('id="who"'));
  assert.equal([...about.matchAll(/<div><h3>/g)].length, 6);
  const ds = nodes(about).find((n) => n["@type"] === "Dataset");
  for (const k of ["name", "description", "publisher", "spatialCoverage", "temporalCoverage", "isBasedOn", "license", "url"]) assert.ok(ds[k], k);
  assert.equal(ds.temporalCoverage, "2021/2026");
  assert.equal(ds.url, "https://explore.pulsus.tech/");
  assert.ok(about.includes("Patent pending"));
  assert.ok(about.includes('href="/compare/"') && about.includes('href="https://explore.pulsus.tech/methodology"'));
});

test("explore compare: WebPage and breadcrumbs, links to About and methodology", () => {
  const all = nodes(compare);
  assert.ok(all.find((n) => n["@type"] === "WebPage"));
  const bc = all.find((n) => n["@type"] === "BreadcrumbList");
  assert.deepEqual(bc.itemListElement.map((i) => i.item), ["https://aboutexplore.pulsus.tech/", "https://aboutexplore.pulsus.tech/compare/"]);
  assert.ok(compare.includes('href="/"') && compare.includes('href="https://explore.pulsus.tech/methodology"'));
});

test("explore llms.txt and llms-full.txt: routed, full summary, no named provider in llms.txt, never OHI", () => {
  const r = vercel.rewrites.find((x) => x.source === "/llms-full.txt" && x.has?.[0]?.value === "aboutexplore.pulsus.tech");
  assert.equal(r?.destination, "/seo/aboutexplore/llms-full.txt");
  for (const t of [llms, full]) {
    for (const s of ["Financial Health", "Operational Health", "Growth", "Renewal", "45", "89%", "8 quarters", "12%", "Who it's for", "https://aboutexplore.pulsus.tech/compare/", "https://explore.pulsus.tech/methodology"]) assert.ok(t.includes(s), s);
    assert.ok(!/Credit Insight|\bOHI\b/i.test(t));
  }
  // llms.txt names no provider; llms-full.txt mirrors the Compare page, which
  // names McKinsey's Organizational Health Index as one of the methods compared.
  assert.ok(!/mckinsey/i.test(llms));
});

test("Explore about homepage: the stage is labelled 'Strain (Decay)', as on Explore; no bare 'Decay'", async () => {
  const { readFileSync } = await import("node:fs");
  for (const p of ["sites/explore/index.html", "seo/aboutexplore/llms.txt", "seo/aboutexplore/llms-full.txt"]) {
    const t = readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/Strain \(Decay\)/g, "").replace(/DECAY0/g, "");
    assert.ok(!/Decay/.test(t), `${p}: a bare "Decay" label`);
  }
});

test("Explore about: the five stages are listed in the decided order, on the page and in both llms files", async () => {
  const { readFileSync } = await import("node:fs");
  const order = ["Growth", "Stability", "Drift", "Strain (Decay)", "Renewal"];
  for (const p of ["seo/aboutexplore/llms.txt", "seo/aboutexplore/llms-full.txt"]) {
    const t = readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
    const at = order.map((s) => t.indexOf(`\n- ${s}: `));
    assert.ok(at.every((i) => i > 0), `${p}: every stage listed`);
    assert.deepEqual([...at].sort((a, b) => a - b), at, `${p}: in the order ${order.join(", ")}`);
  }
  const html = readFileSync(new URL("../sites/explore/index.html", import.meta.url), "utf8");
  const tabs = [...html.matchAll(/class="stab" role="tab"[^>]*>(?:<i[^>]*><\/i>)?([^<]+)<\/button>/g)].map((m) => m[1]);
  assert.deepEqual(tabs, order);
  const list = [...html.matchAll(/\['(Growth|Stability|Drift|Strain \(Decay\)|Renewal)',\d+,/g)].map((m) => m[1]);
  assert.deepEqual(list, order);
  assert.ok(html.includes("(Growth, Stability, Drift, Strain (Decay), Renewal)"));
});
