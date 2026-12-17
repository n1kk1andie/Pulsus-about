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
    for (const [, p] of html.matchAll(/src="(\/[^"]+)"/g)) if (!p.startsWith("/_vercel/")) assert.ok(existsSync(new URL(`..${p}`, import.meta.url)), p);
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
    for (const [, p] of html.matchAll(/src="(\/[^"]+)"/g)) if (!p.startsWith("/_vercel/")) assert.ok(existsSync(new URL(`..${p}`, import.meta.url)), p);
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

// The Compare page's mirror in llms-full.txt: everything from its "(full page
// text)" heading to the end of the file.
const EXPLORE_MIRROR_H = "## Organisational health compared with credit ratings, CAMELS and McKinsey’s Organizational Health Index (full page text)";
function explorePageMirror(full) {
  const i = full.indexOf(EXPLORE_MIRROR_H);
  assert.ok(i >= 0, "llms-full.txt has the Compare page's full text section");
  return full.slice(i);
}

test("explore/compare: back-test figures as published for D2-2026-12d (12% of survivors flagged; only the one-quarter AUC, 0.89)", () => {
  const html = read("sites/explore/compare/index.html");
  const full = read("seo/aboutexplore/llms-full.txt");
  const page = explorePageMirror(full);
  for (const t of [html, page]) {
    assert.ok(!t.includes("15%"), "the surviving-banks figure is 12%, not 15%");
    assert.ok(t.includes("12%"));
    for (const v of ["0.85", "0.83", "0.77"]) assert.ok(!t.includes(v), `${v} isn't saved anywhere, so it isn't cited`);
    assert.ok(t.includes("0.89"));
    assert.match(t, /Reported model discrimination \(in-house back-test\)/);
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

// Explore Compare sets organisational health (ISAK RATINGS, on Pulsus Explore)
// beside six published methodologies. It names each authority with a link to
// its published method, keeps the disclosure and the back-test figures, never
// claims to beat anyone, never estimates CAMELS and never writes "OHI".
const EXPLORE_DISCLOSURE = "Isak Ratings provides analytical assessments of organisational health, performance and evolution. Its assessments are not credit ratings, regulatory determinations or investment advice. Isak Ratings is not registered as a credit rating agency and does not express opinions on an entity's ability to meet its financial obligations.";
const EXPLORE_INTRO = "Isak Ratings measures an organisation’s capacity to grow, operate in an orderly manner and renew itself over time. Its methodology uses measurable financial, operational and institutional signals. It can be applied internally using organisational data or externally using publicly available data, as demonstrated through Pulsus Explore.";
const EXPLORE_EMM = "The Entropic Markov Model (EMM) assesses organisational health through measurable signals of momentum and disorder, tracking changes in organisational condition over time. It can use internal organisational data or publicly available institutional data.";
const EXPLORE_QUESTION = "Can an organisation remain creditworthy while its organisational health deteriorates?";
const AUTHORITIES = [
  ["Moody’s", /href="https:\/\/(www\.)?moodys\.com\/[^"]*"/],
  ["Fitch Ratings", /href="https:\/\/www\.fitchratings\.com\/[^"]*"/],
  ["S&P Global Ratings", /href="https:\/\/www\.spglobal\.com\/ratings\/[^"]*"/],
  ["AM Best", /href="https:\/\/www\.ambest\.com\/[^"]*"/],
  ["CAMELS", /href="https:\/\/www\.(federalreserve|fdic|ffiec)\.gov\/[^"]*"/],
  ["McKinsey’s Organizational Health Index", /href="https:\/\/www\.mckinsey\.com\/[^"]*organizational-health-index[^"]*"/],
];
const exploreText = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const BANNED = /\boutperform|\bmore accurate\b|\bbetter than\b|\bsuperior\b|\bproven\b|\bguarantee|\bcertified\b|\bcompliant\b|\bpatented\b|patent[- ]pending|\bAstrum\b|\bGeo\b/i;
const CAMELS_ESTIMATE = /CAMELS[^.]{0,30}\b(rating|composite|score)s?\s+(of|is|was|would be|at|=)\s*[1-5]\b|\b(estimated|implied|shadow|predicted) CAMELS\b|CAMELS[- ][1-5]\b|\b[1-5]-rated\b/i;

test("explore/compare: six authorities named, each with a link to its published methodology", () => {
  const html = read("sites/explore/compare/index.html");
  const text = exploreText(html);
  for (const [name, link] of AUTHORITIES) {
    assert.ok(text.includes(name), `${name} is named`);
    assert.match(html, link, `${name}: https link to its published methodology`);
  }
  assert.ok(text.includes("Uniform Financial Institutions Rating System"));
  assert.match(text, /Capital adequacy, Asset quality, Management, Earnings, Liquidity and Sensitivity to market risk/);
  assert.ok(text.includes("Explore does not estimate CAMELS ratings"));
  // One authority row each, plus ours, in the side-by-side table, with all six columns.
  const table = html.match(/<table class="auth">[\s\S]*?<\/table>/)[0];
  assert.equal((table.match(/<th scope="row">/g) || []).length, 7);
  for (const col of ["Objective", "Inputs", "Method", "Outputs", "Strengths", "Limitations"]) assert.ok(table.includes(`<th scope="col">${col}</th>`), col);
});

test("explore/compare: ISAK RATINGS roles, disclosure, research question, brand descriptor", () => {
  const html = read("sites/explore/compare/index.html");
  const text = exploreText(html);
  for (const t of [text, explorePageMirror(read("seo/aboutexplore/llms-full.txt"))]) {
    assert.ok(t.includes(EXPLORE_QUESTION), "research question, verbatim");
    assert.match(t, /open research question/i);
    assert.ok(t.includes("ISAK RATINGS (Organisational Health Ratings)"), "brand with its descriptor");
    assert.ok(t.includes("ISAK RATINGS is the rating provider for Organisational Health Ratings. EMM, the Entropic Markov Model, is its methodology. Pulsus Platform is its internal application, using an organisation’s own data. Pulsus Explore is its external application, using publicly available data."), "brand architecture FAQ");
    assert.ok(t.includes(EXPLORE_DISCLOSURE), "disclosure, verbatim");
  }
  // The disclosure near the top (before the comparison) and in the footer disclosures.
  assert.ok(html.indexOf(EXPLORE_DISCLOSURE) < html.indexOf('id="side-by-side"'), "disclosure near the top");
  const disclose = html.match(/<div class="disclose wrap">[\s\S]*?<\/div>/)[0];
  assert.ok(disclose.includes(EXPLORE_DISCLOSURE), "disclosure in the footer disclosures");
  for (const mark of ["Moody’s", "Fitch Ratings", "S&amp;P Global Ratings", "AM Best", "McKinsey", "Organizational Health Index"]) assert.ok(disclose.includes(mark), `trademark notice names ${mark}`);
  assert.match(disclose, /trademarks of their respective owners/);
  // "Isak Ratings" in mixed case only in the owner's intro description and the
  // disclosure; "ISAK RATINGS" in capitals everywhere else, including the
  // title, meta tags and JSON-LD.
  for (const [name, t] of [["page", html], ["llms-full mirror", explorePageMirror(read("seo/aboutexplore/llms-full.txt"))]]) {
    assert.ok(!/Isak Ratings/.test(t.split(EXPLORE_INTRO).join(" ").split(EXPLORE_DISCLOSURE).join(" ")), `${name}: mixed-case Isak Ratings only in the intro and the disclosure`);
  }
});

test("explore/compare: back-test figures kept, no claims of superiority, no CAMELS estimate, never OHI", () => {
  const html = read("sites/explore/compare/index.html");
  const pages = [["page", html, exploreText(html)], ["llms-full mirror", null, explorePageMirror(read("seo/aboutexplore/llms-full.txt"))]];
  for (const [name, raw, t] of pages) {
    assert.ok(t.includes("12%") && t.includes("0.89"), `${name}: 12% and 0.89`);
    assert.match(t, /Reported model discrimination \(in-house back-test\)/, `${name}: labelled as an in-house back-test`);
    for (const v of ["15%", "0.85", "0.83", "0.77"]) assert.ok(!t.includes(v), `${name}: ${v} is not cited`);
    for (const s of ["8 quarters", "45 failures", "2015 to 2026", "2008 to 2014"]) assert.ok(t.includes(s), `${name}: ${s}`);
    assert.ok(!/\bOHI\b/i.test(raw ?? t), `${name}: never "OHI"`);
    assert.ok(!BANNED.test(raw ?? t), `${name}: ${(raw ?? t).match(BANNED)?.[0]}`);
    assert.ok(!CAMELS_ESTIMATE.test(t), `${name}: ${t.match(CAMELS_ESTIMATE)?.[0]}`);
    // Only D2 is cited: no D3 model, and no claim about enforcement actions.
    assert.ok(!/\bD3\b/.test(raw ?? t), `${name}: no D3`);
    assert.ok(!/enforcement action/i.test(raw ?? t), `${name}: no enforcement-action claim`);
  }
  // Every JSON-LD block parses and none abbreviates the index.
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
  assert.ok(blocks.length >= 1);
  for (const [, b] of blocks) { JSON.parse(b); assert.ok(!/\bOHI\b/i.test(b)); }
});

test("explore/compare: the ISAK RATINGS card in 'Which to choose' isn't tied to Explore or to public data", () => {
  const card = "You want to assess an organisation’s health, understand whether it is strengthening or deteriorating over time, and identify emerging signs of growth, disorder or renewal using measurable data rather than perception alone.";
  const html = read("sites/explore/compare/index.html");
  assert.ok(html.includes(`<div class="when">Use ISAK RATINGS if</div><p>${card}</p>`));
  assert.ok(!html.includes("Use ISAK RATINGS on Pulsus Explore if"));
  const full = read("seo/aboutexplore/llms-full.txt");
  assert.ok(full.includes(`- Use ISAK RATINGS if: ${card}`));
  assert.ok(!full.includes("Use ISAK RATINGS on Pulsus Explore if"));
});

test("explore/compare: Isak Ratings isn't defined as public-data-only; public data is what Explore uses; the decided stage set", () => {
  const html = read("sites/explore/compare/index.html");
  const full = read("seo/aboutexplore/llms-full.txt");
  for (const t of [html, full]) {
    assert.ok(!t.includes("Renewal, Drift and Decay"), "the old stage names and order");
    assert.ok(t.includes("Growth, Stability, Drift, Strain (Decay) and Renewal"));
    assert.ok(!t.includes("it is answered from public data only."), "Isak Ratings itself isn't public-data-only");
    assert.ok(t.includes(EXPLORE_INTRO), "the methodology is described as internal and external, Explore as one application");
    assert.ok(t.includes("On Explore: quarterly, from figures that regulators and governments publish"));
    assert.ok(t.includes("On Explore: public data only, with no analyst judgement and no examination"));
    assert.ok(t.includes("On Explore, our approach uses public data only"));
    assert.ok(!/ISAK RATINGS \(Organisational Health Ratings\), on Pulsus Explore/.test(t));
  }
  assert.ok(!/<meta name="description" content="[^"]*from public data/.test(html));
  assert.ok(!/og:description" content="[^"]*Isak Ratings/.test(html), "mixed-case Isak Ratings only inside the disclosure");
});

// The owner's positioning: Isak Ratings / EMM is the methodology; Pulsus
// Platform applies it internally and Pulsus Explore externally. McKinsey's
// Organizational Health Index is organisational health measured by survey.
test("explore/compare: positioning, EMM, McKinsey as organisational health, brand cards, back-test scope", () => {
  const html = read("sites/explore/compare/index.html");
  const text = exploreText(html);
  const mirror = explorePageMirror(read("seo/aboutexplore/llms-full.txt"));
  // Sentences, also cut at table cells, list items and paragraphs, so a cell
  // without a full stop is not run into the next one.
  const sentences = (t) => t.split(/(?<=[.?!])\s+|\s\|\s|\n+/);
  const blocks = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<\/(td|th|p|li|div|h\d|b|span)>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ");
  for (const [name, t] of [["page", text], ["llms-full mirror", mirror]]) {
    const split = name === "page" ? blocks : t;
    // The intro, verbatim, with the disclosure right after it.
    const i = t.indexOf(EXPLORE_INTRO);
    assert.ok(i >= 0, `${name}: intro verbatim`);
    assert.equal(t.slice(i + EXPLORE_INTRO.length).trimStart().indexOf(EXPLORE_DISCLOSURE), 0, `${name}: disclosure right after the intro`);
    assert.ok(!/narrower/i.test(t), `${name}: a different question, not a narrower one`);
    // EMM, verbatim; no "every quarter" or "figures that regulators publish" in any EMM sentence.
    assert.ok(t.includes(EXPLORE_EMM), `${name}: EMM text`);
    for (const s of sentences(split).filter((s) => /\bEMM\b|Entropic Markov Model/.test(s))) {
      assert.ok(!/every quarter|figures that regulators and governments publish/.test(s), `${name}: EMM sentence tied to Explore: ${s}`);
    }
    assert.ok(!/scientific methodology|patent/i.test(t), `${name}: no "scientific methodology" or patent wording`);
    // Section renamed.
    assert.ok(t.includes("What each methodology can see") && !/go(es)? deeper/i.test(t), `${name}: "What each methodology can see"`);
    // Four questions; McKinsey is organisational health, measured by survey.
    assert.ok(t.includes("Four different questions") && !t.includes("Five different questions"), `${name}: four questions`);
    assert.ok(t.includes("Organisational effectiveness is a separate question; none of the methods compared here primarily measures it."), `${name}: effectiveness kept distinct`);
    assert.ok(!/Organisational effectiveness[^.]{0,40}McKinsey|McKinsey’s Organizational Health Index[^.]{0,20}Organisational effectiveness/.test(t), `${name}: McKinsey is not classed as organisational effectiveness`);
    assert.ok(t.includes("Survey-based: McKinsey’s Organizational Health Index") || t.includes("Survey-based (McKinsey’s Organizational Health Index)"), `${name}: McKinsey under organisational health`);
    // Back-test additions, verbatim.
    for (const s of [
      "About two years (median)",
      "for the 38 of the 45 failures with a reading one quarter before failure",
      "The bank back-test used financial momentum signals only (none of the failed banks had complaints data), so it does not yet show the separate contribution of operational disorder.",
      "Back-tested on Explore's external, public-data reading of US banks; the internal application has not been back-tested.",
    ]) assert.ok(t.includes(s), `${name}: ${s}`);
    assert.ok(!t.includes("Up to two years"), `${name}: the median, not "up to"`);
    // No claim that the internal application is validated.
    assert.ok(!/validat/i.test(t), `${name}: nothing is called validated`);
    for (const s of sentences(split).filter((s) => /\binternal/i.test(s) && /back-tested/i.test(s))) {
      assert.ok(/the internal application has not been back-tested/i.test(s), `${name}: ${s}`);
    }
  }
  // Median-warning card.
  assert.ok(html.includes('<span class="l">Median warning</span><b>8 quarters</b><span>About two years (median)</span>'));
  // Two-column table: McKinsey's Organizational Health Index vs ISAK RATINGS, 7 rows, no peer benchmarking.
  const hv = html.match(/<table class="two hv">[\s\S]*?<\/table>/)[0];
  assert.ok(hv.includes("McKinsey’s Organizational Health Index") && hv.includes(">ISAK RATINGS</th>"));
  const rows = [...hv.matchAll(/<tr><th scope="row">(.*?)<\/th><td>(.*?)<\/td><td class="us">(.*?)<\/td><\/tr>/g)].map((m) => m.slice(1));
  assert.deepEqual(rows, [
    ["Construct", "Organisational health", "Organisational health"],
    ["Measurement", "Survey-based", "Data-driven"],
    ["Evidence", "Employee and management perceptions", "Measurable institutional indicators"],
    ["Application", "Internal", "Internal and external"],
    ["Assessment", "Survey-based diagnostic", "Rules-based analytical assessment"],
    ["Longitudinal tracking", "Recurring surveys", "Available reporting cycles"],
    ["External assessment", "Requires participation", "Possible without participation"],
  ]);
  assert.ok(!/benchmark/i.test(hv), "no peer-benchmarking row");
  // Five brand cards.
  const cards = [...html.matchAll(/<div class="role[^"]*"><span class="k">(.*?)<\/span><b[^>]*>(.*?)<\/b>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(cards, [
    ["Assessment discipline", "Organisational Health Ratings"],
    ["Rating provider", "ISAK RATINGS™"],
    ["Methodology", "Entropic Markov Model (EMM)"],
    ["Internal assessment", "Organisational data, on Pulsus Platform"],
    ["External assessment", "Public data, on Pulsus Explore"],
  ]);
  // Title rules: the title, og:title and h1 stay as decided; no sub-heading.
  assert.ok(html.includes("<title>Organisational health vs ratings and CAMELS | Comparison</title>"));
  assert.ok(html.includes('<meta property="og:title" content="Organisational health compared with credit ratings, CAMELS and McKinsey’s Organizational Health Index">'));
  assert.ok(html.includes("<h1>Organisational health, beside credit ratings, CAMELS and survey models.</h1>"));
  assert.ok(!html.includes('class="subhead"'));
});

test("explore/compare: findable by search engines (no noindex anywhere, allowed in robots.txt, in the sitemap with today's lastmod, canonical, title and description)", () => {
  const html = read("sites/explore/compare/index.html");
  assert.ok(!/<meta[^>]+name="(robots|googlebot|bingbot)"[^>]*noindex/i.test(html), "no noindex meta");
  for (const h of vercel.headers ?? []) {
    const robots = h.headers.find((x) => /x-robots-tag/i.test(x.key));
    if (robots && /noindex/i.test(robots.value)) assert.ok(!/^\/(compare|:path|\(\.\*\))/.test(h.source) || h.source.startsWith("/webby"), `X-Robots-Tag noindex on ${h.source}`);
  }
  const robots = read("seo/aboutexplore/robots.txt");
  const general = robots.slice(robots.indexOf("User-agent: Googlebot"));
  assert.ok(/Allow: \//.test(general) && !/Disallow: \/compare/.test(general), "Googlebot and Bingbot may read /compare/");
  assert.match(robots, /Sitemap: https:\/\/aboutexplore\.pulsus\.tech\/sitemap\.xml/);
  assert.match(read("seo/aboutexplore/sitemap.xml"), /<loc>https:\/\/aboutexplore\.pulsus\.tech\/compare\/<\/loc>\s*<lastmod>2026-12-16<\/lastmod>/);
  assert.ok(html.includes('<link rel="canonical" href="https://aboutexplore.pulsus.tech/compare/">'));
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? "";
  assert.ok(title.length >= 20 && title.length <= 60, `title ${title.length}`);
  const desc = /<meta name="description" content="([^"]+)"/.exec(html)?.[1] ?? "";
  assert.ok(desc.length >= 110 && desc.length <= 160, `description ${desc.length}`);
});
