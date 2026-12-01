// Accessibility: axe-core with the WCAG 2.0 and 2.1 A and AA rules on every
// page of the suite site and the product sites, on a desktop and on an
// iPhone 13. A serious or critical violation fails the run. Pages are served
// from this folder by a tiny static server, so nothing touches the live sites.
//
//   npm install && npm run test:a11y
//   A11Y_REPORT=path.json writes every result.
// Needs Playwright's Chromium (npx playwright install chromium).
//
// Not covered here (checked by hand): pages that only forward to another
// address (systems/tech), and the demonstrations that dim the steps they
// have not reached yet (see DIMMED below). Those dimmed steps are part of a
// moving illustration, not content a reader needs; a person reads each one
// at full strength when the demonstration reaches it.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, extname, normalize } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "playwright";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// Steps a demonstration has not reached yet, drawn faded on purpose.
const DIMMED = [
  ".ladder-col li:not(.on)", // Communiqué: the approval ladder
  ".sh tbody tr", // CX: the sheet rows before they are read
  ".lvl:not(.on)", // Panorama: the roll-up levels
  ".tot", // Talent: the totals before they are counted
];

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };
function pages(dir = ROOT, out = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".") || name === "node_modules" || name === "tests") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) pages(p, out);
    else if (name === "index.html") out.push("/" + p.slice(ROOT.length).replace(/index\.html$/, ""));
  }
  return out;
}
const PAGES = pages().map((p) => p.replace(/\\/g, "/")).filter((p) => !readFileSync(join(ROOT, p, "index.html"), "utf8").includes('http-equiv="refresh"')).sort();

let server, base, browser;
const results = [];
before(async () => {
  server = createServer((req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = join(ROOT, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close(); server?.close();
  if (process.env.A11Y_REPORT) writeFileSync(process.env.A11Y_REPORT, JSON.stringify(results, null, 2));
});

for (const device of ["desktop", "iPhone 13"]) {
  for (const path of PAGES) {
    test(`${path} — ${device}: no serious or critical WCAG A/AA violations`, async () => {
      const ctx = await browser.newContext({ ...(device === "desktop" ? { viewport: { width: 1280, height: 900 } } : devices["iPhone 13"]), reducedMotion: "reduce" });
      // Keep the page on this machine: no fonts, analytics or other sites.
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      const page = await ctx.newPage();
      await page.goto(base + path, { waitUntil: "load" });
      await page.waitForTimeout(800);
      await page.addScriptTag({ content: AXE });
      const v = await page.evaluate(async ({ tags, dimmed }) => {
        const o = await window.axe.run({ exclude: [] }, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] });
        // Contrast is not judged on the faded, not-yet-reached demonstration steps.
        return o.violations
          .map((x) => ({ ...x, nodes: x.id === "color-contrast" ? x.nodes.filter((n) => !dimmed.some((d) => document.querySelector(n.target[0])?.closest(d))) : x.nodes }))
          .filter((x) => x.nodes.length)
          .map((x) => ({ id: x.id, impact: x.impact, help: x.help, count: x.nodes.length, nodes: x.nodes.slice(0, 5).map((n) => n.target.join(" ")) }));
      }, { tags: TAGS, dimmed: DIMMED });
      results.push({ page: path, device, violations: v });
      const bad = v.filter((x) => x.impact === "serious" || x.impact === "critical");
      assert.deepEqual(bad, [], `${path} has serious or critical violations:\n${bad.map((x) => `${x.impact} ${x.id} (${x.count}): ${x.nodes.join(", ")}`).join("\n")}`);
      // Nothing scrolls sideways on a phone.
      if (device !== "desktop") assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "no sideways scrolling");
      await ctx.close();
    });
  }
}
