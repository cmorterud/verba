#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes the items files for the `confessions` job: the Confessions as the site draws it (confessions/*.json),
// one item per sentence. A sentence ends at . ? or !; one over --max-words is cut at its ; and : (then at
// commas), and a stretch of under 4 words (a source like "(Rom. 10, 14)") stays with the words before it.
//   node tools/batch/items/confessions.js OUTDIR [--trial 200] [--seed S]
// writes OUTDIR/trial.json  whole sections, chosen by hash, holding about --trial items
//        OUTDIR/rest.json   every other item, so that the trial is not paid for twice
// The same command makes the same files.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const H = require("../../breakdown/harness.js");
const T = require(path.join(H.ROOT, "tests", "lib", "texts.js"));
const S = require(path.join(H.ROOT, "site.js"));
const Engine = require(path.join(H.ROOT, "engine.js"));
const { pieces } = require("./vulgate.js");

const MIN = 4;
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");

// what follows each word: "." (. ? !), ";" (; :), "," or ""
function marks(t) {
  const parts = S.verseHTML(Engine.norm, t, false)[0].split(/<span class="w[^"]*">([^<]*)<\/span>/);
  const out = [];
  for (let k = 1; k < parts.length; k += 2) {
    const after = parts[k + 1].replace(/<[^>]+>/g, "");
    out.push(/[.?!]/.test(after) ? "." : /[;:]/.test(after) ? ";" : /,/.test(after) ? "," : "");
  }
  if (out.length) out[out.length - 1] = ".";
  return out;
}

// [[first, last], ...] word indices of the items of one paragraph
function spans(m, maxWords = 45) {
  const whole = [];
  for (let i = 0; i < m.length;) { let j = i; while (j < m.length - 1 && m[j] !== ".") j++; whole.push([i, j]); i = j + 1; }
  const cut = [];
  for (const [lo, hi] of whole) {
    // within a long sentence, "." to pieces() means any stop
    const inner = m.slice(lo, hi + 1).map((x) => (x === ";" ? "." : x));
    for (const [a, b] of pieces(inner, maxWords)) cut.push([lo + a, lo + b]);
  }
  const out = [];
  for (const [lo, hi] of cut) {
    const last = out[out.length - 1];
    if (last && (hi - lo + 1 < MIN || last[1] - last[0] + 1 < MIN) && hi - last[0] + 1 <= maxWords) last[1] = hi;
    else out.push([lo, hi]);
  }
  return out;
}

function build(opt = {}) {
  const o = { trial: 200, seed: "verba", ...opt };
  const paras = [];
  for (const bk of T.load("confessions").books) {
    for (const p of bk.paras) {
      if (p.title || p.k === "sum") continue;
      const { words, punct } = H.paraWords(p.t);
      if (!words.length) continue;
      const out = H.sentences("confessions", bk.id, p.k, p.t).out;
      const items = spans(marks(p.t)).map(([lo, hi]) => {
        const w = words.slice(lo, hi + 1), pu = punct.slice(lo, hi + 1), baseline = {};
        for (const s of out) for (const [i, x] of Object.entries(H.roles(s.s))) if (i >= lo && i <= hi) baseline[i - lo] = x;
        return {
          id: `confessions ${bk.id} ${p.k} ${lo}`, src: "confessions", book: String(bk.id), k: p.k, w: [lo, hi],
          words: w, punct: pu, text: w.map((x, i) => x + (pu[i] === "," || (pu[i] === "." && i === w.length - 1) ? pu[i] : "")).join(" "), baseline,
        };
      });
      paras.push({ key: `${bk.id} ${p.k}`, items });
    }
  }
  const chosen = new Set();
  let n = 0;
  for (const p of paras.slice().sort((a, b) => hash(o.seed + a.key).localeCompare(hash(o.seed + b.key)))) {
    if (n >= o.trial) break;
    chosen.add(p.key); n += p.items.length;
  }
  const pick = (yes) => paras.filter((p) => chosen.has(p.key) === yes).flatMap((p) => p.items);
  return { trial: pick(true), rest: pick(false) };
}

if (require.main === module) {
  const argv = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) { opt[argv[i].slice(2)] = argv[++i]; } else pos.push(argv[i]);
  }
  if (!pos[0]) { console.log("usage: node tools/batch/items/confessions.js OUTDIR [--trial 200] [--seed S]"); process.exit(1); }
  if (opt.trial != null) opt.trial = Number(opt.trial);
  const r = build(opt);
  fs.mkdirSync(pos[0], { recursive: true });
  for (const [name, items] of Object.entries(r)) fs.writeFileSync(path.join(pos[0], name + ".json"), JSON.stringify(items) + "\n");
  console.log(`trial ${r.trial.length} items, rest ${r.rest.length} items -> ${pos[0]}`);
}
module.exports = { build, spans, marks };
