# Comparison pages: the Tumblehill standard

The reference page is `sites/risk/compare/index.html` (live at
https://aboutrisk.pulsus.tech/compare/). Every comparison page for a Tumblehill
product copies its structure, design and rules. Only the product, competitors,
facts and sources change.

## Header and footer

A comparison page is part of its product's site, not a separate page. It
uses exactly the product's own header (suite bar, lockup, full menu with
"Compare" marked as the current page, language switch where the site has
one, Sign in, Try Demo, heartbeat line, mobile menu) and the product's own
suite footer, with the product site's page width and background. The
disclosures sit just above that footer.

## Structure, in this order

Keep the top light: the reader should reach the table within one screen.

1. **Positioning (hero).** An eyebrow naming the comparison ("Product vs A, B, C
   and D"), one headline stating the product's position (not price, not size),
   one short sentence, Start free trial and Try the demo. No screenshot and no
   tiles above the table.
2. **Side by side.** One table. The product's column has the navy tint and
   navy labels, with its emblem in the header. Competitor columns stay neutral.
   Short labels (chips), not sentences. No ticks or crosses. Only rows where
   every competitor cell is a public, sourced fact.
3. **What the product does.** A compact capability table for Pulsus strengths
   that can't be compared row by row (including how it works with the rest of
   the suite), plus the lifecycle strip where the product has one.
4. **Built for…** A dark band naming the operational differentiator, with
   real screenshots from the demo, labelled as demo data with a fictional
   organisation.
5. **Which to choose, and when.** Compact cards: the product, each
   competitor, and the do-nothing option (spreadsheets, the status quo). Each
   competitor card says honestly when it is the better choice.
6. **Demo, trial and pricing.** Links only. Prices stay on the Plans page.
7. **Sources and disclosures.** Numbered sources. Each competitor's source
   numbers sit under its name in the table header, not in the cells. Then the
   trademark notice ("not affiliated with, endorsed by or sponsored by").

## Rules

- **No prices on a comparison page,** ours or theirs. The pricing row says
  "Published plans" against "Quote" and links to Plans.
- **Every competitor statement has a public source,** checked in the month
  shown on the page. Use the competitor's current names (for example Optro,
  formerly AuditBoard) and keep the former name where people still search for
  it.
- **Only compare what you can evidence.** Every competitor cell states what
  that vendor says publicly, with a numbered source. If a fact can't be cited
  for every competitor in a row, the row comes out. Never write "ask the
  vendor", "ask each vendor", "depends on configuration" or similar.
- **Nothing Pulsus does is lost.** Anything that can't be evidenced for every
  competitor, or is too detailed for the side-by-side table (imports, audit
  trail, sign-in), goes in the capability table, described as Pulsus only.
  When a row or chip leaves the side-by-side table, check it is in the
  capability table before publishing.
- **Like for like.** Pulsus cells use the same length and level of detail as
  the competitor cells. Pulsus may list more product areas than any
  competitor, but at the same level of detail.
- **Never claim a competitor lacks something** unless their own material says
  so, and cite it.
- **Our own claims must match the product.** Check the code or the live app
  before writing them.
- **Logos:** our product emblems only. Competitors are named in plain text,
  with no logos, so nothing suggests a partnership.
- **No hidden keyword lists.** Search visibility comes from the page title
  ("Product vs A, B, C and D | Category Comparison"), the description, the
  headings, the sitemap and the product's `llms.txt`.
- **Wiring:** routed on the product's own address (`/compare`, `/compare/`
  in `vercel.json`), listed in its sitemap and `llms.txt`, linked from the
  story page and the Plans navigation, and covered by `tests/compare.test.mjs`.
- **Review every six months (May and November):** re-check competitor names, products, trials and
  sources, and update the "checked" month.
