// Cor, the help button, in its public mode (no AI) on the product websites.
//  - Each product site has its ready answers at sites/<product>/cor.json,
//    served at about<product>.pulsus.tech/cor.json (vercel.json), made by
//    scripts/cor-answers.mjs from the owner-approved files with only the
//    public fields (never the internal review notes: gaps, source).
//  - For now Cor is switched on for the Pulsus Cash site only: every Cash page
//    loads it once, in public mode; no other page does.
//  - Cor never shares a page with the Privacy & Trust cookie button
//    (assets/privacy-widget.js), and never appears on Geo or Astrum pages.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { PRODUCTS, publicAnswers } from "../scripts/cor-answers.mjs";

const ROOT = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const vercel = JSON.parse(read("vercel.json"));
const COR_LINE = '<script src="https://executive.pulsus.tech/cor.js" data-product="cash" data-mode="public" data-answers="/cor.json" data-accent="#c8102e" defer></script>';
const SUBJECTS = ["product", "suits", "pricing", "integrations", "setup", "trust", "support", "company"];

function pages(dir = "") {
  const out = [];
  for (const name of readdirSync(new URL(dir || ".", ROOT))) {
    if ([".git", "node_modules", "test-results", "tests"].includes(name)) continue;
    const rel = dir + name;
    if (statSync(new URL(rel, ROOT)).isDirectory()) out.push(...pages(rel + "/"));
    else if (name.endsWith(".html")) out.push(rel);
  }
  return out;
}
const all = pages();
const withCor = all.filter((p) => /executive\.pulsus\.tech\/cor\.js/.test(read(p)));

const SITES = ["accord", "cash", "communique", "connect", "cx", "panorama", "quality", "recon", "risk", "talent", "tech"];
const lineFor = (p) => `<script src="https://executive.pulsus.tech/cor.js" data-product="${p}" data-mode="public" data-answers="/cor.json" data-accent="#c8102e" defer></script>`;

test("Cor is on every English page of every Pulsus product site, once, in public mode, for its own product", () => {
  for (const site of SITES) {
    const pagesOf = all.filter((p) => p.startsWith(`sites/${site}/`) && !p.includes("/es/"));
    assert.ok(pagesOf.length >= 3, `${site}: home, plans and compare`);
    for (const p of pagesOf) {
      const html = read(p);
      assert.equal(html.split(lineFor(site)).length - 1, 1, `${p}: the Cor line for ${site}, exactly once`);
      assert.match(html, /--red:#c8102e/, `${p}: the accent is the site's red`);
      assert.ok(html.indexOf(lineFor(site)) > html.lastIndexOf("<main") && html.indexOf(lineFor(site)) < html.indexOf("</body>"), `${p}: at the end of the body`);
    }
  }
});

test("Cor appears on the product sites' English pages only: never beside the cookie button, never on Geo or Astrum", () => {
  for (const p of withCor) assert.match(p, /^sites\/[a-z]+\/(?!es\/)/, `${p}: a product site page`);
  assert.ok(!withCor.some((p) => p.includes("/es/")), "the answers are in English: no Cor on Spanish pages yet");
  for (const p of all) {
    const html = read(p);
    if (/privacy-widget\.js"/.test(html) && /<script[^>]+src="[^"]*privacy-widget\.js"/.test(html)) assert.ok(!/cor\.js/.test(html), `${p} has the cookie button and Cor`);
    if (/geo|astrum/i.test(p)) assert.ok(!/cor\.js/.test(html), `${p}: no Cor on Geo or Astrum`);
  }
  for (const p of withCor) assert.ok(!/<script[^>]+src="[^"]*privacy-widget\.js"/.test(read(p)), `${p} loads the cookie button`);
});

test("each product site has its ready answers, public fields only (no gaps, no source)", () => {
  assert.equal(PRODUCTS.length, 11);
  for (const p of PRODUCTS) {
    const raw = read(`sites/${p}/cor.json`);
    const d = JSON.parse(raw);
    assert.deepEqual(Object.keys(d), ["product", "name", "site", "greeting", "actions", "questions"], p);
    assert.equal(d.product, p);
    assert.equal(d.site, `https://about${p}.pulsus.tech/`);
    assert.doesNotMatch(raw, /"gaps"|"source"|"note"/, `${p}: internal review notes`);
    assert.deepEqual(Object.keys(d.actions), ["trial", "demo", "contact"]);
    assert.ok(d.actions.demo && d.actions.contact, `${p}: demo and talk to us`);
    for (const v of Object.values(d.actions)) if (v !== null) assert.match(v, /^(?:https:\/\/|mailto:)/);
    assert.ok(d.questions.length >= 10, p);
    for (const q of d.questions) {
      assert.deepEqual(Object.keys(q), ["subject", "q", "a", "more", "keywords"], `${p}: ${q.q}`);
      assert.ok(SUBJECTS.includes(q.subject), `${p}: subject ${q.subject}`);
      assert.ok(q.q && q.a, p);
      assert.match(q.more, /^(?:https:\/\/|mailto:)/, `${p}: ${q.q}`);
      assert.ok(Array.isArray(q.keywords));
    }
    assert.deepEqual(publicAnswers({ ...d, gaps: [{ note: "x" }], questions: d.questions.map((q) => ({ ...q, source: "x" })) }), d, `${p}: the script keeps exactly the public fields`);
    // No model, no keys: plain text only.
    assert.doesNotMatch(raw, /<script|api[_-]?key|sk-[a-z0-9]/i);
  }
});

test("about<product>.pulsus.tech/cor.json is served from the site's own folder", () => {
  for (const p of PRODUCTS) {
    const host = `about${p}.pulsus.tech`;
    const r = vercel.rewrites.filter((x) => x.source === "/cor.json" && x.has?.[0]?.value === host);
    assert.equal(r.length, 1, host);
    assert.equal(r[0].destination, `/sites/${p}/cor.json`);
  }
  assert.ok(!vercel.rewrites.some((x) => x.source === "/cor.json" && (!x.has || x.has[0].value === "about.pulsus.tech")), "not on the suite site");
});

test("Cor's company answers: brief, on every product site, never about a named person or the other Tumblehill products", () => {
  for (const p of ["accord", "cash", "communique", "connect", "cx", "panorama", "quality", "recon", "risk", "talent", "tech"]) {
    const d = JSON.parse(read(`sites/${p}/cor.json`));
    const company = d.questions.filter((q) => q.subject === "company");
    assert.ok(company.length >= 5, `${p}: the company answers are there`);
    const all = JSON.stringify(d);
    assert.doesNotMatch(all, /Nicola|Anderson|founder|GeoATM|GeoEV|Astrum/i, `${p}: no named people, no other Tumblehill products`);
    for (const q of company) assert.ok(q.a.length <= 220, `${p}: "${q.q}" is brief`);
    assert.ok(d.questions.some((q) => q.q === `What makes ${d.name} different?` && q.more.endsWith("/compare/")), `${p}: "different" points to the compare page`);
  }
});
