// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Make the review items for a round: the tagger's least sure words, each in its sentence with up to
// six numbered readings (the dictionary's, as the popup words them). See README.md, "Review".
//
//   node tools/tags/review_items.js tagged.jsonl scg out-dir [--margin 10] [--per 150] [--books 2-1,2-2]
//
// Writes out-dir/items-NNN.json ({ "<book> <k> <i>": {w, ctx, opts:[{n, sig, gloss}], tagger:<n>} })
// and out-dir/items-NNN.txt (what a reviewer reads). The reviewer answers a number per id, 0 = none.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const T = require(path.join(ROOT, "tests", "lib", "texts.js"));
const L = require(path.join(ROOT, "english.js"));
const { readings } = require("./tagger.js");

const [src, text, out, ...rest] = process.argv.slice(2);
const arg = (n, d) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : d; };
const margin = Number(arg("--margin", 10)), per = Number(arg("--per", 150));
const only = arg("--books") ? new Set(arg("--books").split(",")) : null;
const paras = new Map();
for (const b of T.load(text).books) for (const p of b.paras) paras.set(b.id + " " + p.k, T.words(p.t));
const items = [];
for (const line of fs.readFileSync(src, "utf8").trim().split("\n")) {
  const g = JSON.parse(line);
  if (g.margin >= margin || (only && !only.has(g.book))) continue;
  const ws = paras.get(g.book + " " + g.k);
  const cands = readings(g.w).cands.slice(0, 6);
  if (cands.length < 2) continue;
  const ctx = ws.slice(Math.max(0, g.i - 14), g.i).join(" ") + " [[" + ws[g.i] + "]] " + ws.slice(g.i + 1, g.i + 9).join(" ");
  const opts = cands.map((c, j) => ({ n: j + 1, sig: c.sig, gloss: L.firstGloss(c.r.u ? c.r.u.mean : c.r.e.mean) }));
  items.push({ id: `${g.book} ${g.k} ${g.i}`, w: g.w, ctx, opts, tagger: opts.findIndex((o) => o.sig === g.sig) + 1 });
}
fs.mkdirSync(out, { recursive: true });
let n = 0;
for (let s = 0; s < items.length; s += per) {
  const part = items.slice(s, s + per), name = String(++n).padStart(3, "0");
  fs.writeFileSync(path.join(out, `items-${name}.json`), JSON.stringify(part));
  fs.writeFileSync(path.join(out, `items-${name}.txt`), part.map((it, j) =>
    `#${j + 1} word: ${it.w}\n${it.ctx}\n` + it.opts.map((o) => `  ${o.n}) ${o.sig.split("|").slice(1).join(" ")} — ${o.sig.split("|")[0]}: ${o.gloss}`).join("\n")).join("\n\n") + "\n");
}
console.log(`${items.length} items in ${n} files`);
