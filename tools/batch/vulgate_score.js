#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Scores a `vulgate` trial run (a batch.js run directory made from tools/batch/items/vulgate.js's trial.json).
//   node tools/batch/vulgate_score.js RUNDIR [--show 10]
// 1. John 1:1-18, the only hand-written breakdowns (bible/breakdown/jo.json): precision, recall and F1 of the
//    words marked verb (V), subject (S), object (O) by the first read's parse (Haiku, or Sonnet in a run made with --model sonnet), the second read's parse (if pass 2 was run) and the
//    rule-based breakdown, each against the written one. The parse's V/S/O are derived from its tree
//    (jobs/parse.js `derive`), so this is a measure of the roles, not of every label.
// 2. Every trial item: how often each read agrees with the rules' subjects, verbs and objects (1 - role distance),
//    how often the first read was unsure or failed, by book group.
// 3. First read against second read (parse_agree.js): agreement between models, NOT truth.
// 4. Cost: what the trial billed (from run.json) and what the whole Vulgate would cost at that rate.
// Needs no key and no network. The John verses are 18 items: small numbers, read them as a rough guide.
"use strict";
const fs = require("fs"), path = require("path");
const PJ = require("./jobs/parse.js"), A = require("./parse_agree.js");
const ROOT = path.resolve(__dirname, "..", "..");

const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const pct = (x) => (100 * x).toFixed(1).padStart(5) + "%";

// the written roles of John 1, by word index in the verse: { "1:1": { 0: "V", ... } } (V, S, O only)
function goldRoles() {
  const jo = J(path.join(ROOT, "bible/breakdown/jo.json")), out = {};
  for (const [k, list] of Object.entries(jo)) {
    out[k] = {};
    for (const g of list) for (const c of g.clauses) for (const [i, r] of Object.entries(c.roles || {})) if (/^[VSO]$/.test(r)) out[k][+i] = r;
  }
  return out;
}
class PRF {
  constructor() { this.tp = { V: 0, S: 0, O: 0 }; this.fp = { V: 0, S: 0, O: 0 }; this.fn = { V: 0, S: 0, O: 0 }; }
  add(gold, found, lo, hi) {   // gold and found: { absolute word index: role }
    for (let i = lo; i <= hi; i++) for (const r of ["V", "S", "O"]) {
      const g = gold[i] === r, f = found[i] === r;
      if (g && f) this.tp[r]++; else if (f) this.fp[r]++; else if (g) this.fn[r]++;
    }
  }
  line(name) {
    const parts = ["V", "S", "O"].map((r) => {
      const tp = this.tp[r], p = tp / (tp + this.fp[r] || 1), c = tp / (tp + this.fn[r] || 1);
      return `${r} F1 ${pct(2 * p * c / (p + c || 1))} (P ${pct(p)} R ${pct(c)}, ${tp + this.fn[r]} gold)`;
    });
    return `  ${name.padEnd(10)} ${parts.join("   ")}`;
  }
}
// roles of a parse in the item's own numbering, shifted to the verse's (absolute) numbering
const absRoles = (tokens, lo) => { const o = {}; for (const [i, r] of Object.entries(PJ.derive(tokens))) o[lo + +i] = r; return o; };
const ruleRoles = (baseline, lo) => { const o = {}; for (const [i, r] of Object.entries(baseline || {})) if (/^[VSO]$/.test(r)) o[lo + +i] = r; return o; };

function score(dir, show = 0) {
  const items = J(path.join(dir, "items.json")), run = J(path.join(dir, "run.json"));
  const p1 = J(path.join(dir, "pass1-results.json"));
  const p2f = path.join(dir, "pass2-results.json"), p2 = fs.existsSync(p2f) ? J(p2f) : {};
  const cid = (i) => "i" + String(i).padStart(6, "0");
  const ok = (a) => a && a.status === "ok";
  const lines = [];
  // who read in each pass: Haiku then Sonnet by default, Sonnet then a second Sonnet read in a run made with --model sonnet
  const nm = (id) => (/sonnet-5-6/.test(id) ? "Sonnet 5.6" : /sonnet/.test(id) ? "Sonnet" : /opus-5-6/.test(id) ? "Opus 5.6" : /opus/.test(id) ? "Opus" : /haiku/.test(id) ? "Haiku" : id);
  const sonnetFirst = ["sonnet", "sonnet-5.6", "opus", "opus-5.6"].includes(run.firstModel);   // pass 1 is not Haiku
  const A1 = nm(run.models[1]), A2 = sonnetFirst ? "Sonnet (2nd read)" : nm(run.models[2]);
  lines.push(`Vulgate trial: ${items.length} items, prompt version ${run.promptVersion || "?"}, models ${run.models[1]} / ${run.models[2]}`);

  // 1. John gold
  const gold = goldRoles(), s1 = new PRF(), s2 = new PRF(), sr = new PRF();
  let nGold = 0, n1 = 0, n2 = 0;
  items.forEach((it, i) => {
    if (!it.gold || !gold[it.k]) return;
    nGold++;
    const g = gold[it.k], [lo, hi] = it.w;
    sr.add(g, ruleRoles(it.baseline, lo), lo, hi);
    if (ok(p1[cid(i)])) { s1.add(g, absRoles(p1[cid(i)].tokens, lo), lo, hi); n1++; }
    if (ok(p2[cid(i)])) { s2.add(g, absRoles(p2[cid(i)].tokens, lo), lo, hi); n2++; }
  });
  lines.push("", `1. John 1:1-18 against the hand-written breakdowns (${nGold} verses in the trial; ${A1} read ${n1}, ${A2} ${n2})`);
  lines.push(sr.line("rules"));
  if (n1) lines.push(s1.line(A1));
  if (n2) lines.push(s2.line(sonnetFirst ? "2nd read" : A2));
  if (!nGold) lines.push("  (no gold verses in this run: build it with items/vulgate.js, whose trial always holds them)");

  // 2. per group: unsure, failed, agreement with the rules
  const groups = [...new Set(items.map((x) => x.group))].sort();
  lines.push("", `2. By book group (${A1}'s first read): items, failed, unsure, agreement with the rules' subjects/verbs/objects`);
  const sum = { n: 0, f: 0, u: 0, d: 0, d2: 0, n2: 0 };
  for (const g of groups) {
    let n = 0, f = 0, u = 0, d = 0, nd = 0, d2 = 0, nd2 = 0;
    items.forEach((it, i) => {
      if (it.group !== g) return;
      n++;
      const a = p1[cid(i)];
      if (!ok(a)) { f++; return; }
      if (!a.sure) u++;
      d += 1 - PJ.roleDistance(a.tokens, it.baseline || {}); nd++;
      if (ok(p2[cid(i)])) { d2 += 1 - PJ.roleDistance(p2[cid(i)].tokens, it.baseline || {}); nd2++; }
    });
    lines.push(`  ${g.padEnd(14)} ${String(n).padStart(4)} items  failed ${String(f).padStart(3)}  unsure ${pct(u / (n - f || 1))}  ${A1} agrees with rules ${pct(d / (nd || 1))}${nd2 ? `  ${A2} agrees with rules ${pct(d2 / nd2)} (${nd2} read)` : ""}`);
    sum.n += n; sum.f += f; sum.u += u; sum.d += d; sum.n2 += nd;
  }
  lines.push(`  ${"all".padEnd(14)} ${String(sum.n).padStart(4)} items  failed ${String(sum.f).padStart(3)}  unsure ${pct(sum.u / (sum.n - sum.f || 1))}`);

  // 3. Haiku against Sonnet
  if (Object.keys(p2).length) {
    const rows = A.agree(items, p1, p2), r = A.report(rows);
    lines.push("", `3. ${A1} against ${A2} on the ${rows.length} items both read (agreement between models, not truth)`);
    const l = (name, g) => lines.push(`  ${name.padEnd(14)} ${String(g.sentences).padStart(4)} items  same head ${pct(g.head)}  same head+label ${pct(g.headLabel)}  identical trees ${pct(g.identical)}`);
    l("all", r.all);
    for (const [k, g] of Object.entries(r.bySource)) l(k, g);
    if (show) { lines.push("  least agreement:"); for (const x of rows.slice().sort((a, b) => a.las - b.las).slice(0, show)) lines.push(`    ${x.id}: ${pct(x.las)} (${x.n} words)`); }
  } else lines.push("", `3. ${A1} against a second read: pass 2 not run yet (a ${A1}-only run needs none).`);

  // 4. cost
  const b1 = run.batches[1], b2 = run.batches[2];
  lines.push("", "4. Cost");
  const full = Number(process.env.VULGATE_ITEMS || 35759);
  if (b1 && b1.actualUsd != null) lines.push(`  pass 1 billed ${"$" + b1.actualUsd.toFixed(3)} for ${items.length} items (estimated ${"$" + (b1.estimateUsd || 0).toFixed(3)}): the whole Vulgate (${full} items) would be about ${"$" + (b1.actualUsd / items.length * full).toFixed(2)}`);
  else lines.push("  pass 1 not collected yet");
  if (b2 && b2.actualUsd != null) lines.push(`  pass 2 billed ${"$" + b2.actualUsd.toFixed(3)} for ${b2.requests} items read: about ${"$" + (b2.actualUsd / b2.requests).toFixed(4)} per item read; 1,000 reads would be about ${"$" + (b2.actualUsd / b2.requests * 1000).toFixed(0)}`);
  return lines.join("\n");
}
module.exports = { score, goldRoles };
if (require.main === module) {
  const dir = process.argv[2];
  if (!dir || dir.startsWith("--")) { console.log("usage: node tools/batch/vulgate_score.js RUNDIR [--show 10]"); process.exit(1); }
  const i = process.argv.indexOf("--show");
  console.log(score(dir, i > 0 ? Number(process.argv[i + 1]) || 10 : 0));
}
