// Comparison pages: routed on the product's own address, in its sitemap and
// llms.txt, no prices (prices live only on Plans pages), sources and the
// trademark disclosure present.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const vercel = JSON.parse(read("vercel.json"));

for (const key of ["risk", "tech", "quality", "accord", "communique", "cx", "talent", "panorama", "cash", "connect", "recon"]) {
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
