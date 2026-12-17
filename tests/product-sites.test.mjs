// The product sites served at about<app>.pulsus.tech (vercel.json rewrites the
// host to /sites/<app>/). Each page is one static file: every local asset it
// names exists under its own folder, "Try Demo" opens that app's demo
// registration, "Sign in" goes to the app, and the suite footer is present.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const SITES = [
  { key: "quality", page: "quality", name: "Quality", signin: "https://quality.pulsus.tech/login", demo: "demo-quality.pulsus.tech" },
  { key: "cash", page: "cash", name: "Cash", signin: "https://cash.pulsus.tech/login", demo: "demo-cash.pulsus.tech" },
  { key: "panorama", page: "panorama", name: "Panorama", signin: "https://panorama.pulsus.tech/login", demo: "demo-panorama.pulsus.tech" },
  { key: "risk", page: "risk", name: "Risk", signin: "https://risk.pulsus.tech/login", demo: "demo-risk.pulsus.tech" },
  { key: "accord", page: "accord", name: "Accord", signin: "https://stats.pulsus.tech/login", demo: "demo-stats.pulsus.tech" },
  { key: "talent", page: "talent", name: "Talent", signin: "https://talent.pulsus.tech/login", demo: "demo-talent.pulsus.tech" },
  { key: "recon", page: "recon", name: "Recon", signin: "https://recon.pulsus.tech/login", demo: "demo-recon.pulsus.tech" },
  { key: "cx", page: "cx", name: "CX", signin: "https://cx.pulsus.tech/login", demo: "demo-cx.pulsus.tech" },
  { key: "cx", page: "cx/es", name: "CX", signin: "https://cx.pulsus.tech/login", demo: "demo-cx.pulsus.tech", es: true },
  { key: "panorama", page: "panorama/es", name: "Panorama", signin: "https://panorama.pulsus.tech/login", demo: "demo-panorama.pulsus.tech", es: true },
  { key: "talent", page: "talent/es", name: "Talent", signin: "https://talent.pulsus.tech/login", demo: "demo-talent.pulsus.tech", es: true },
];
const vercel = JSON.parse(readFileSync(new URL("vercel.json", ROOT), "utf8"));

for (const s of SITES) {
  const html = readFileSync(new URL(`sites/${s.page}/index.html`, ROOT), "utf8");
  const site = `https://about${s.key}.pulsus.tech/`;

  test(`${s.page}: every local asset exists in the site's own folder`, () => {
    const refs = [...html.matchAll(/(?:src|href|content)="(\/[^"#?]*)"/g)].map((m) => m[1]).filter((p) => !p.startsWith("/_vercel/")).filter((p) => !["/", "/en/", "/es/", "/plans/", "/en/plans/", "/es/plans/", "/compare/", "/es/compare/"].includes(p));
    assert.ok(refs.length >= 3);
    for (const p of refs) {
      assert.ok(p.startsWith(`/sites/${s.key}/assets/`), `${p} is outside /sites/${s.key}/assets/`);
      assert.ok(existsSync(new URL(p.slice(1), ROOT)), `${p} is missing`);
    }
  });

  test(`${s.page}: Try Demo registers for the demo; Sign in goes to the app`, () => {
    const demo = `https://executive.pulsus.tech/demo/register?app=${s.key}&amp;next=${encodeURIComponent(`https://${s.demo}/`)}`;
    assert.ok(html.includes(`href="${demo}"`), "Try Demo link");
    assert.ok(html.includes(`href="${s.signin}"`), "Sign in link");
  });

  test(`${s.page}: one h1, canonical, Open Graph image, footer, zoom allowed`, () => {
    assert.equal(html.match(/<h1\b/g).length, 1);
    const sub = s.page.includes("/") ? s.page.split("/")[1] + "/" : "";
    assert.ok(html.includes(`<link rel="canonical" href="${site}${sub}">`), "canonical");
    const og = html.match(/<meta property="og:image" content="([^"]+)"/)[1];
    assert.ok(og.startsWith(`${site}sites/${s.key}/assets/`));
    assert.ok(existsSync(new URL(og.slice(site.length), ROOT)), "og image exists");
    const footer = s.es
      ? [`Pulsus ${s.name} · Parte de Pulsus Intelligence Suite`, "Un producto de Tumblehill Labs, estudio de productos de Tumblehill Holdings LLC."]
      : [`Pulsus ${s.name} · Part of the Pulsus Intelligence Suite`, "A product of Tumblehill Labs, a product studio of Tumblehill Holdings LLC."];
    for (const line of footer) assert.ok(html.includes(line), line);
    assert.ok(!/user-scalable\s*=\s*no|maximum-scale/i.test(html), "pinch-zoom stays allowed");
    assert.ok(!/Tumblehill Holdings LLC Product|plain (english|language)/i.test(html));
  });

  test(`${s.page}: the about${s.key} host is routed to the page`, () => {
    const r = vercel.rewrites.find((x) => x.source === (s.page.includes("/") ? `/${s.page.split("/")[1]}/` : "/") && x.has?.[0]?.value === `about${s.key}.pulsus.tech`);
    assert.ok(r, "host rewrite");
    assert.equal(r.destination, `/sites/${s.page}/index.html`);
  });
}

// Plans & features: the second page of a product site (Quality first).
const PLANS = [
  { key: "quality", dir: "quality", price: ["US$500 a month", "US$50 each", "Assurance", "US$1,450 a month"], gone: ["$250", "$30 each", "together for $1,000"] },
  { key: "cash", dir: "cash", price: ["US$500", "US$29", "US$59", "US$19", "10 ATMs"], gone: ["$407 a month", "per user or per ATM"] },
  { key: "panorama", dir: "panorama", price: ["US$750 a month", "Includes 5 users. Extra users US$50 each a month.", "Pulsus Panorama + Accord", "Pulsus Panorama and Pulsus Accord together for US$1,350 a month with 5 users, then US$100 for each extra user."], gone: ["$500", "up to 50 people", "$1,000 a month", "Accord included", "covers both"] },
  { key: "risk", dir: "risk", price: ["US$1,200 a month", "US$75 each", "Assurance", "US$1,450 a month"], gone: ["$350", "$40 each", "$500", "$750"] },
  { key: "accord", dir: "accord", price: ["US$750 a month", "US$50 each", "Pulsus Panorama + Accord", "Pulsus Panorama and Pulsus Accord together for US$1,350 a month with 5 users, then US$100 for each extra user."], gone: ["$1,000 a month", "More than 50 users", "included with Pulsus Panorama", "comes with", "for both products together"] },
  { key: "talent", dir: "talent", price: ["US$11"] },
  { key: "recon", dir: "recon", price: ["US$500", "US$400", "US$300", "US$3,800"] },
  { key: "cx", dir: "cx", price: ["US$249"], gone: ["US$149"] },
  { key: "cx", dir: "cx/es", price: ["US$249"], gone: ["US$149"] },
  { key: "panorama", dir: "panorama/es", price: ["US$750 al mes", "Incluye 5 usuarios. Usuarios adicionales, US$50 al mes cada uno.", "Pulsus Panorama + Accord", "Pulsus Panorama y Pulsus Accord juntos por US$1.350 al mes con 5 usuarios, y US$100 por cada usuario adicional."], gone: ["hasta 50 personas", "US$1.000 al mes", "US$500", "Accord incluido", "cubren ambos"] },
  { key: "talent", dir: "talent/es", price: ["US$11"] },
  { key: "tech", dir: "tech", price: ["US$1,000", "US$75", "base:1000", "extra:75", "US$1,525"], gone: ["$500", "$50 each", "base:500", "$750", "base:750"] },
  { key: "communique", dir: "communique", price: ["US$750 a month", "+US$50 a month", "US$20 a block", "US$15 each"], gone: ["$200", "users are $20"] },
  { key: "connect", dir: "connect", price: ["US$33,000", "US$2,750 a month", "US$50 per extra user", "US$50,000", "US$4,166.67 a month", "US$40 per extra user", "US$12,000", "US$1", "Contact sales", "signup?product=connect\"", "signup?product=connectpro\"", "US$52,800", "US$52,800"] },
];
for (const { key, dir, price, gone = [] } of PLANS) {
  const html = readFileSync(new URL(`sites/${dir}/plans/index.html`, ROOT), "utf8");
  const story = readFileSync(new URL(`sites/${dir}/index.html`, ROOT), "utf8");
  const en = dir.includes("/") ? dir.split("/")[1] + "/" : "";
  test(`${dir}/plans: assets, one h1, canonical, prices, links both ways, routed`, () => {
    for (const m of html.matchAll(/(?:src|href)="(\/sites\/[^"#?]*)"/g)) assert.ok(existsSync(new URL(m[1].slice(1), ROOT)), `${m[1]} is missing`);
    assert.equal(html.match(/<h1\b/g).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="https://about${key}.pulsus.tech/${en}plans/">`));
    for (const p of price) assert.ok(html.includes(p), `price ${p}`);
    for (const p of gone) assert.ok(!html.includes(p) && !story.includes(p), `old price ${p} still shown`);
    const band = story.match(/<section class="pband".*?<\/section>/s)?.[0] ?? "";
    assert.ok(band && !/\$\d/.test(band), "prices belong on the plans page only, not the story page's band");
    assert.ok(/href="\/((en|es)\/)?"/.test(html) && story.includes(`href="/${en}plans/"`), "story <-> plans links");
    for (const src of [`/${en}plans`, `/${en}plans/`]) {
      const r = vercel.rewrites.find((x) => x.source === src && x.has?.[0]?.value === `about${key}.pulsus.tech`);
      assert.equal(r?.destination, `/sites/${dir}/plans/index.html`);
    }
  });
}

// Every price shown is in US dollars and says so: "US$500", never a bare "$500".
// Screenshot descriptions (alt text) and the "Example ·" KRI ladder show
// demonstration figures, not prices, so they are left out of the check.
const BARE = /(?<![A-Za-z$])\$\d/;
const BARE_JS = /['"`]\$['"`]\s*\+|\$\$\{/;
for (const dir of [...new Set(PLANS.map((p) => p.dir))]) {
  test(`${dir}/plans: every price says US$, never a bare $`, () => {
    const html = readFileSync(new URL(`sites/${dir}/plans/index.html`, ROOT), "utf8");
    const text = html.replace(/\balt="[^"]*"/g, "").replace(/<span class="lm">Example ·[^<]*<\/span>/g, "");
    const bare = text.match(new RegExp(`.{0,40}${BARE.source}.{0,20}`))?.[0];
    assert.ok(!bare, `bare $ price: ${bare}`);
    assert.ok(!BARE_JS.test(html), "a script writes a price with a bare $");
  });
}
for (const d of readdirSync(new URL("sites/", ROOT))) {
  test(`${d}: the story page's structured-data price says US$`, () => {
    const story = readFileSync(new URL(`sites/${d}/index.html`, ROOT), "utf8");
    for (const m of story.matchAll(/"offers":\{[^}]*"description":"([^"]*)"/g)) assert.ok(!BARE.test(m[1]), `bare $ in offer: ${m[1]}`);
  });
}
test("llms.txt price sections say US$, never a bare $", () => {
  for (const d of readdirSync(new URL("seo/", ROOT))) {
    const f = new URL(`seo/${d}/llms.txt`, ROOT);
    if (!existsSync(f)) continue;
    const price = readFileSync(f, "utf8").match(/## Price[\s\S]*?(?=\n## |$)/)?.[0] ?? "";
    assert.ok(!BARE.test(price), `${d}/llms.txt: ${price.match(new RegExp(`.{0,40}${BARE.source}`))?.[0]}`);
  }
});

// Pulsus Cash: US$500 a month minimum including 12 tills, 1 vault and 10 ATMs;
// extras US$29 a till, US$59 a vault, US$19 an ATM on a US$407 base. Every
// statement of the price says the same, and the worked example adds up.
test("cash: every price statement agrees, and the worked example adds up", () => {
  const plans = readFileSync(new URL("sites/cash/plans/index.html", ROOT), "utf8");
  const story = readFileSync(new URL("sites/cash/index.html", ROOT), "utf8");
  const llms = readFileSync(new URL("seo/aboutcash/llms.txt", ROOT), "utf8");
  const offers = [...plans.matchAll(/"offers":\{[^}]*"description":"([^"]*)"/g), ...story.matchAll(/"offers":\{[^}]*"description":"([^"]*)"/g)].map((m) => m[1]);
  assert.equal(offers.length, 2);
  for (const t of [...offers, llms, plans.match(/How is the price worked out\?<\/summary>.*?<\/details>/s)[0]]) {
    for (const p of ["US$500 a month minimum", "12 tills, 1 vault and 10 ATMs", "extra till is US$29", "extra vault US$59", "extra ATM US$19", "US$407 base", "whichever is more"]) assert.ok(t.includes(p), `${p} missing from: ${t.slice(0, 80)}`);
  }
  assert.ok(plans.includes("including 12 tills, 1 vault and 10 ATMs; extra tills US$29, vaults US$59 and ATMs US$19"), "lede");
  const ex = plans.match(/<p class="ex">.*?<\/p>/s)[0].replace(/<[^>]+>/g, "");
  const m = ex.match(/twenty tills, three vaults and twenty ATMs .*US\$407 base \+ 8 × US\$29 \+ 2 × US\$59 \+ 10 × US\$19 = US\$947 a month/);
  assert.ok(m, ex);
  const price = (t, v, a) => Math.max(500, 407 + 29 * Math.max(0, t - 12) + 59 * Math.max(0, v - 1) + 19 * Math.max(0, a - 10));
  assert.equal(price(20, 3, 20), 947);
  assert.equal(price(12, 1, 10), 500);
  assert.ok(plans.includes("Math.max(500,407+29*Math.max(0,n(et)-12)+59*Math.max(0,n(ev)-1)+19*Math.max(0,n(ea)-10))"), "estimator formula");
  assert.ok(plans.includes('aria-live="polite">US$947</output>'), "estimator default");
});

// Pulsus Cash, CX, Connect, Risk, Quality and Tech link their privacy policy
// and terms (served by each app) from the footer of every page, in English and
// Spanish. Connect serves them as .html pages.
const legalExt = { connect: ".html" };
for (const app of ["cash", "cx", "connect", "risk", "quality", "tech"]) {
  const ext = legalExt[app] ?? "";
  const pages = ["", "plans/", "compare/", "es/", "es/plans/", "es/compare/"].filter((p) => existsSync(new URL(`sites/${app}/${p}index.html`, ROOT)));
  for (const p of pages) {
    test(`${app}/${p}: footer links the privacy policy and terms`, () => {
      const legal = readFileSync(new URL(`sites/${app}/${p}index.html`, ROOT), "utf8").match(/<div class="legal">.*?<\/div>/s)?.[0] ?? "";
      const es = p.startsWith("es/");
      assert.ok(legal.includes(`<a href="https://${app}.pulsus.tech/privacy${ext}">${es ? "Privacidad" : "Privacy"}</a>`), "privacy link");
      assert.ok(legal.includes(`<a href="https://${app}.pulsus.tech/terms${ext}">${es ? "Términos" : "Terms"}</a>`), "terms link");
    });
  }
}

// Pulsus Panorama has no legal pages of its own: its footer links the
// Platform's public privacy policy and terms, in English and Spanish.
for (const p of ["", "plans/", "compare/", "es/", "es/plans/", "es/compare/"]) {
  test(`panorama/${p}: footer links the Platform's privacy policy and terms`, () => {
    const legal = readFileSync(new URL(`sites/panorama/${p}index.html`, ROOT), "utf8").match(/<div class="legal">.*?<\/div>/s)?.[0] ?? "";
    const es = p.startsWith("es/");
    assert.ok(legal.includes(`<a href="https://executive.pulsus.tech/legal/privacy">${es ? "Privacidad" : "Privacy"}</a>`), "privacy link");
    assert.ok(legal.includes(`<a href="https://executive.pulsus.tech/legal/terms">${es ? "Términos" : "Terms"}</a>`), "terms link");
  });
}

// Panorama's sample scorecard shows money with a plain "$" and no currency:
// never "J$", and never "US$" on a sample amount ("US$157M"). Panorama's own
// prices (US$750 a month, US$50 per user) keep US$. English and Spanish.
for (const p of ["", "plans/", "compare/", "es/", "es/plans/", "es/compare/"]) {
  test(`panorama/${p}: sample amounts use a plain $, never J$ or US$`, () => {
    const html = readFileSync(new URL(`sites/panorama/${p}index.html`, ROOT), "utf8");
    assert.ok(!html.includes("J$"), "no J$ anywhere, including the scripts that draw the figures");
    assert.deepEqual([...html.matchAll(/US\$\s?\d[\d.,]*\s?M\b/g)].map((m) => m[0]), [], "no US$ on a sample amount in millions");
  });
}

// Pulsus Accord follows the Platform's terms: its footer links the Platform's
// public privacy policy and terms on every page.
for (const p of ["", "plans/", "compare/"]) {
  test(`accord/${p}: footer links the Platform's privacy policy and terms`, () => {
    const legal = readFileSync(new URL(`sites/accord/${p}index.html`, ROOT), "utf8").match(/<div class="legal">.*?<\/div>/s)?.[0] ?? "";
    assert.ok(legal.includes('<a href="https://executive.pulsus.tech/legal/privacy">Privacy</a>'), "privacy link");
    assert.ok(legal.includes('<a href="https://executive.pulsus.tech/legal/terms">Terms</a>'), "terms link");
  });
}
