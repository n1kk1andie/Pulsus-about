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
const SUBJECTS = ["product", "suits", "pricing", "integrations", "setup", "trust", "support"];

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

test("Cor is on every Pulsus Cash page, once, in public mode, in the site's accent", () => {
  const cash = all.filter((p) => p.startsWith("sites/cash/"));
  assert.deepEqual(cash.sort(), ["sites/cash/compare/index.html", "sites/cash/index.html", "sites/cash/plans/index.html"]);
  for (const p of cash) {
    const html = read(p);
    assert.equal(html.split(COR_LINE).length - 1, 1, `${p}: the Cor line, exactly once`);
    assert.match(html, /--red:#c8102e/, `${p}: the accent is the site's red`);
    assert.ok(html.indexOf(COR_LINE) > html.lastIndexOf("<main") && html.indexOf(COR_LINE) < html.indexOf("</body>"), `${p}: at the end of the body`);
  }
});

test("Cor appears on the Cash pages only: never beside the cookie button, never on Geo or Astrum", () => {
  assert.deepEqual(withCor.sort(), ["sites/cash/compare/index.html", "sites/cash/index.html", "sites/cash/plans/index.html"]);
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
