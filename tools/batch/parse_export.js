#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Writes one pass of a `parse` run (every sentence that has a usable answer) as a parse file, in the shape
// `node tools/breakdown/measure.js ittb DIR --parsed FILE` reads, so a model's parses can be scored against the
// Index Thomisticus Treebank (measuring only). Unlike `finish` it writes only to FILE, never to
// sources/parse/, so it is safe on the 300 test sentences.
//   node tools/batch/parse_export.js RUNDIR --pass 1|2 OUT.json
"use strict";
const fs = require("fs"), path = require("path");
function exportPass(items, results) {
  const out = {};
  items.forEach((it, i) => {
    const a = results["i" + String(i).padStart(6, "0")];
    if (!a || a.status !== "ok" || !a.tokens || a.tokens.length !== it.words.length) return;
    out[it.id] = { src: it.src, book: it.book, k: it.k, w: it.w, words: it.words, tokens: a.tokens };
  });
  return out;
}
if (require.main === module) {
  const args = process.argv.slice(2), pi = args.indexOf("--pass");
  const pass = pi >= 0 ? args[pi + 1] : "1", pos = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--pass");
  if (pos.length !== 2 || !/^[12]$/.test(pass)) { console.log("usage: node tools/batch/parse_export.js RUNDIR --pass 1|2 OUT.json"); process.exit(1); }
  const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const items = J(path.join(pos[0], "items.json")), res = J(path.join(pos[0], `pass${pass}-results.json`));
  const out = exportPass(items, res);
  fs.writeFileSync(pos[1], JSON.stringify(out) + "\n");
  console.log(`${Object.keys(out).length} of ${items.length} sentences -> ${pos[1]}`);
}
module.exports = { exportPass };
