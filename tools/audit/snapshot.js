#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Snapshot of the first reading the popup shows for every distinct word of the four texts, and the
// before/after diff of two snapshots (the PR 38 regression check, as a script).
//   node tools/audit/snapshot.js snap OUT.json
//   node tools/audit/snapshot.js diff BEFORE.json AFTER.json [OUT.txt]
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const [cmd, a, b, c] = process.argv.slice(2);
if (cmd === "snap") {
  const Engine = require(ROOT + "/engine.js"), L = require(ROOT + "/lookup.js"), EN = require(ROOT + "/english.js"), T = require(ROOT + "/tests/lib/texts.js");
  const en = new Engine(require(ROOT + "/data.json")); L.setEngine(en);
  const out = {}, count = {}, spell = {};
  for (const name of T.NAMES) {
    const t = T.load(name);
    for (const w of (t.words ? t.words : [])) {}
    const paras = t.books ? t.books.flatMap((x) => x.paras) : t.paras || [];
    for (const p of paras) for (const w of T.words(p.t)) { const n = Engine.norm(w); count[n] = (count[n] || 0) + 1; (spell[n] = spell[n] || {})[w] = (spell[n][w] || 0) + 1; }
  }
  // read each word as it is mostly written: a capital can mean a name (engine.js, capitals)
  for (const n in spell) {
      const w = Object.entries(spell[n]).sort((x, y) => y[1] - x[1])[0][0];
      const gs = L.groupResults(en.analyze(w)); if (!gs.length) { out[n] = null; continue; }
      const g = gs[0], r = g.items.slice().sort((x, y) => y.score - x.score)[0];
      out[n] = [(g.fam ? en.dictionaryForm(g.fam) : L.headword(r)).text, EN.describe(r, en).english];
  }
  fs.writeFileSync(a, JSON.stringify({ first: out, count }));
  console.log("distinct words", Object.keys(out).length);
} else {
  const A = JSON.parse(fs.readFileSync(a, "utf8")), B = JSON.parse(fs.readFileSync(b, "utf8"));
  const rows = []; let tot = 0, uses = 0;
  for (const w in B.first) { tot++; const x = JSON.stringify(A.first[w]), y = JSON.stringify(B.first[w]); if (x !== y) { rows.push([B.count[w], w, A.first[w], B.first[w]]); uses += B.count[w]; } }
  rows.sort((p, q) => q[0] - p[0]);
  const txt = `${rows.length} of ${tot} distinct words changed (${uses} uses)\n` + rows.map((r) => `${r[0]}\t${r[1]}\t${r[2] ? r[2][0] + " = " + r[2][1] : "-"}\t=>\t${r[3] ? r[3][0] + " = " + r[3][1] : "-"}`).join("\n") + "\n";
  if (c) fs.writeFileSync(c, txt); else process.stdout.write(txt);
  console.log(rows.length, "of", tot, "changed;", uses, "uses");
}
