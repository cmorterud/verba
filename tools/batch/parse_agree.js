#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// How far two model reads of the same sentences agree: Haiku 5.5 (pass 1) against Sonnet 5.5 (pass 2) in a
// `parse` run directory. This measures AGREEMENT BETWEEN MODELS, not truth: where both are wrong in the same
// way it still says "agree". Use it to find the sentences worth a human's time, and as a rough ceiling check.
//   node tools/batch/parse_agree.js RUNDIR [--show 10]
// Reports, over the sentences that have a usable answer in both passes: share of words with the same head
// (UAS-like), same head and same label (LAS-like), sentences where the two trees are identical, and the same
// split by text (scg / summa) and by sentence length. Reads RUNDIR/items.json, pass1-results.json and
// pass2-results.json (the files `batch.js collect` writes). Needs no key and no network.
"use strict";
const fs = require("fs"), path = require("path");

function agree(items, p1, p2) {
  const rows = [];
  items.forEach((it, i) => {
    const cid = "i" + String(i).padStart(6, "0");
    const a = p1[cid], b = p2[cid];
    if (!a || !b || a.status !== "ok" || b.status !== "ok" || a.tokens.length !== b.tokens.length || !a.tokens.length) return;
    let h = 0, l = 0;
    a.tokens.forEach((t, j) => { if (t[0] === b.tokens[j][0]) { h++; if (t[1] === b.tokens[j][1]) l++; } });
    const n = a.tokens.length;
    rows.push({ id: it.id, src: it.group || it.src, n, uas: h / n, las: l / n, same: l === n, bothSure: a.sure === true && b.sure === true });
  });
  return rows;
}
const group = (rows) => {
  const words = rows.reduce((s, r) => s + r.n, 0);
  return {
    sentences: rows.length,
    words,
    head: rows.reduce((s, r) => s + r.uas * r.n, 0) / (words || 1),
    headLabel: rows.reduce((s, r) => s + r.las * r.n, 0) / (words || 1),
    identical: rows.filter((r) => r.same).length / (rows.length || 1),
  };
};
const band = (n) => (n < 10 ? "under 10 words" : n < 20 ? "10-19 words" : "20 or more words");
function report(rows) {
  const out = { all: group(rows), bySource: {}, byLength: {} };
  for (const s of [...new Set(rows.map((r) => r.src))].sort()) out.bySource[s] = group(rows.filter((r) => r.src === s));
  for (const b of ["under 10 words", "10-19 words", "20 or more words"]) out.byLength[b] = group(rows.filter((r) => band(r.n) === b));
  return out;
}
// sentences whose root is a form of sum, in each read (a flag to look at, not an error: "Deus est" is right)
function sumRoots(items, p1, p2) {
  const rootIsSum = require("./jobs/parse.js").rootIsSum, out = { first: [], second: [] };
  items.forEach((it, i) => {
    const cid = "i" + String(i).padStart(6, "0");
    const a = p1[cid], b = p2[cid];
    if (!a || !b || a.status !== "ok" || b.status !== "ok") return;     // only sentences both models read
    if (rootIsSum(a.tokens, it.words)) out.first.push(it.id);
    if (rootIsSum(b.tokens, it.words)) out.second.push(it.id);
  });
  return out;
}
module.exports = { agree, report, group, sumRoots };

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir || dir.startsWith("--")) { console.log("usage: node tools/batch/parse_agree.js RUNDIR [--show 10]"); process.exit(1); }
  const J = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const rows = agree(J("items.json"), J("pass1-results.json"), J("pass2-results.json"));
  const r = report(rows), pct = (x) => (100 * x).toFixed(1).padStart(5) + "%";
  const line = (name, g) => console.log(`  ${name.padEnd(18)} ${String(g.sentences).padStart(5)} sentences  same head ${pct(g.head)}  same head+label ${pct(g.headLabel)}  identical trees ${pct(g.identical)}`);
  console.log("Haiku 5.5 vs Sonnet 5.5 (agreement between models, not truth)");
  line("all", r.all);
  for (const [k, g] of Object.entries(r.bySource)) line(k, g);
  for (const [k, g] of Object.entries(r.byLength)) line(k, g);
  const sr = sumRoots(J("items.json"), J("pass1-results.json"), J("pass2-results.json"));
  const run = fs.existsSync(path.join(dir, "run.json")) ? J("run.json") : {};
  console.log(`prompt version: ${run.promptVersion || 1 + " (run made before versions were recorded)"}; sentences whose head is a form of sum: Haiku ${sr.first.length}, Sonnet ${sr.second.length}`);
  const i = process.argv.indexOf("--show");
  if (i > 0) {
    console.log("least agreement:");
    for (const x of rows.slice().sort((a, b) => a.las - b.las).slice(0, Number(process.argv[i + 1]) || 10)) console.log(`  ${x.id}: ${pct(x.las)} (${x.n} words)`);
  }
}
