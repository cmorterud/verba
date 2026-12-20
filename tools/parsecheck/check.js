#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Runs the deterministic parse checks (parsecheck.js) over the model parses of the Vulgate and reports what they flag.
//   node tools/parsecheck/check.js [PARSES] [--json OUT] [--show 20] [--rule agree-verb]
// PARSES: a bible/parse-style directory (default bible/parse) or a merged verba-parse-vulgate-1 file (.json/.json.gz).
// --json writes every flag: { "<book> <c>:<v>": [{ piece, i, word, rule, msg, soft }] }, for a review list or the site.
// No model, no network.
"use strict";
const fs = require("fs");
const L = require("./lib.js"), Rules = require("../../parsecheck.js");

function run(parses) {
  const flags = {}, stats = { verses: 0, pieces: 0, words: 0, verseFlagged: 0, pieceFlagged: 0, byRule: {}, unsure: { n: 0, flagged: 0 }, sure: { n: 0, flagged: 0 }, missing: 0 };
  for (const [key, pieces] of Object.entries(parses)) {
    const vw = L.verseWords(key);
    if (!vw) { stats.missing++; continue; }
    stats.verses++;
    let vf = false;
    pieces.forEach((p, pi) => {
      const words = vw.words.slice(p.w[0], p.w[1] + 1);
      if (words.length !== p.t.length) { stats.missing++; return; }
      stats.pieces++; stats.words += words.length;
      const fl = Rules.check(p.t, words, words.map(L.allReadings));
      const hard = fl.filter((f) => !f.soft);
      const bucket = p.s === 0 ? stats.unsure : stats.sure;
      bucket.n++;
      if (hard.length) { stats.pieceFlagged++; bucket.flagged++; vf = true; }
      for (const f of fl) {
        stats.byRule[f.rule] = (stats.byRule[f.rule] || 0) + 1;
        (flags[key] = flags[key] || []).push({ piece: pi, i: p.w[0] + f.i, word: words[f.i], rule: f.rule, msg: f.msg, soft: f.soft });
      }
    });
    if (vf) stats.verseFlagged++;
  }
  return { flags, stats };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const src = a[0] && !a[0].startsWith("--") ? a[0] : null;
  const { flags, stats } = run(L.loadParses(src));
  const pc = (x, n) => (n ? (100 * x / n).toFixed(1) : "0.0") + "%";
  console.log(`${stats.verses} verses, ${stats.pieces} pieces, ${stats.words} words checked${stats.missing ? ` (${stats.missing} skipped: verse text missing or word count differs)` : ""}`);
  console.log(`verses with a flag: ${stats.verseFlagged} (${pc(stats.verseFlagged, stats.verses)}); pieces: ${stats.pieceFlagged} (${pc(stats.pieceFlagged, stats.pieces)})`);
  console.log(`  pieces the model marked sure:   ${pc(stats.sure.flagged, stats.sure.n)} flagged of ${stats.sure.n}`);
  console.log(`  pieces the model marked unsure: ${pc(stats.unsure.flagged, stats.unsure.n)} flagged of ${stats.unsure.n}`);
  console.log("flags by rule (soft rules don't flag a verse):");
  for (const [r, c] of Object.entries(stats.byRule).sort((x, y) => y[1] - x[1])) console.log(`  ${r.padEnd(11)} ${String(c).padStart(6)}${Rules.SOFT.has(r) ? "  (soft)" : ""}`);
  const show = +opt("--show", 0), only = opt("--rule", null);
  if (show) {
    let k = 0;
    for (const [key, fl] of Object.entries(flags)) for (const f of fl) {
      if ((only && f.rule !== only) || k >= show) continue;
      k++; console.log(`  ${key}  [${f.rule}] ${f.msg}`);
    }
  }
  const out = opt("--json", null);
  if (out) { fs.writeFileSync(out, JSON.stringify(flags) + "\n"); console.log("wrote " + out); }
}
module.exports = { run };
