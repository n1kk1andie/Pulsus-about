// Cor's ready answers for each product website: sites/<product>/cor.json,
// served at about<product>.pulsus.tech/cor.json (vercel.json) and read by the
// Cor help button in its public mode (no AI: the visitor's browser matches
// typed questions against these answers).
//
// Made from the owner-approved answer files, one per product
// (<product>.json: product, name, site, greeting, actions, questions[], and
// internal review notes). Only the public fields are published; the wording is
// copied exactly. The approved files are kept outside this repository (they
// hold internal notes), so pass their folder:
//
//   node scripts/cor-answers.mjs /path/to/approved-answers
//
// Each product also gets Cor's short company answers (scripts/cor-company.json),
// with {name} and {site} filled in for that product.
//
// tests/cor.test.mjs checks the published files.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const PRODUCTS = ["accord", "cash", "communique", "connect", "cx", "panorama", "quality", "recon", "risk", "talent", "tech"];
const QUESTION_FIELDS = ["subject", "q", "a", "more", "keywords"];

/** The public part of one approved file. Throws on anything missing. */
export function publicAnswers(src) {
  const need = (v, what) => { if (v === undefined || v === "") throw new Error(`${src.product ?? "?"}: ${what} is missing`); return v; };
  const actions = need(src.actions, "actions");
  return {
    product: need(src.product, "product"),
    name: need(src.name, "name"),
    site: need(src.site, "site"),
    greeting: need(src.greeting, "greeting"),
    actions: { trial: actions.trial ?? null, demo: actions.demo ?? null, contact: actions.contact ?? null },
    questions: need(src.questions, "questions").map((q, i) => {
      const out = {};
      for (const k of QUESTION_FIELDS) out[k] = k === "keywords" ? (q.keywords ?? []) : need(q[k], `question ${i + 1} ${k}`);
      return out;
    }),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const from = process.argv[2];
  if (!from) { console.error("usage: node scripts/cor-answers.mjs <folder with the approved <product>.json files>"); process.exit(2); }
  for (const p of PRODUCTS) {
    const file = path.join(from, `${p}.json`);
    if (!existsSync(file)) { console.error(`missing ${file}`); process.exit(1); }
    const src = JSON.parse(readFileSync(file, "utf8"));
    if (src.product !== p) { console.error(`${file}: product is ${src.product}, expected ${p}`); process.exit(1); }
    const shared = JSON.parse(readFileSync(path.join(ROOT, "scripts", "cor-company.json"), "utf8"));
    const company = shared.questions;
    const fill = (t) => t.replaceAll("{different}", shared.different?.[p] ?? "").replaceAll("{name}", src.name).replaceAll("{site}", src.site);
    const out = publicAnswers({ ...src, questions: [...src.questions, ...company.map((q) => ({ ...q, q: fill(q.q), a: fill(q.a), more: fill(q.more) || src.site }))] });
    writeFileSync(path.join(ROOT, "sites", p, "cor.json"), JSON.stringify(out, null, 2) + "\n");
    console.log(`sites/${p}/cor.json: ${out.questions.length} answers`);
  }
}
