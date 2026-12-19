#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Scores model parses against a hand-checked set: unlabelled and labelled attachment scores (UAS, LAS),
// and the share of sentences parsed exactly right. Both files are { "<id>": { tokens: [[head, rel, pos], ...] } }
// (the batch tool's `parse` output format); only the sentences in both are scored.
//   node tools/batch/parse_score.js gold.json parsed.json [--show 10]
// The hand-check set is made by `node tools/batch/items/parse.js OUTDIR` (test-set.json, test-sheet.txt).
// To write the gold file fast, run the test set through the batch tool, then correct the output by hand.
"use strict";
const fs = require("fs");

function score(gold, parsed) {
  let n = 0, uas = 0, las = 0, exact = 0, sents = 0;
  const wrong = [];
  for (const id of Object.keys(gold)) {
    const g = gold[id].tokens, p = parsed[id] && parsed[id].tokens;
    if (!p || p.length !== g.length) continue;
    sents++;
    let ok = 0;
    g.forEach((t, j) => { n++; if (t[0] === p[j][0]) { uas++; if (t[1] === p[j][1]) { las++; ok++; } } });
    if (ok === g.length) exact++; else wrong.push([id, g.length - ok]);
  }
  return { sentences: sents, words: n, UAS: n ? uas / n : 0, LAS: n ? las / n : 0, exact: sents ? exact / sents : 0, worst: wrong.sort((a, b) => b[1] - a[1]) };
}
module.exports = { score };
if (require.main === module) {
  const a = process.argv.slice(2).filter((x) => !x.startsWith("--") && isNaN(x));
  if (a.length < 2) { console.log("usage: node tools/batch/parse_score.js gold.json parsed.json [--show 10]"); process.exit(1); }
  const r = score(JSON.parse(fs.readFileSync(a[0], "utf8")), JSON.parse(fs.readFileSync(a[1], "utf8")));
  const pct = (x) => (100 * x).toFixed(1) + "%";
  console.log(`${r.sentences} sentences, ${r.words} words: UAS ${pct(r.UAS)}, LAS ${pct(r.LAS)}, sentences exactly right ${pct(r.exact)}`);
  const i = process.argv.indexOf("--show");
  if (i > 0) for (const [id, k] of r.worst.slice(0, Number(process.argv[i + 1]) || 10)) console.log(`  ${id}: ${k} words wrong`);
}
