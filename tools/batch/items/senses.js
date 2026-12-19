#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes the items file for the `senses` job (is the dictionary's first meaning the one the Vulgate uses?)
// from the Douay-Rheims work files that tools/douay/build.sh writes.
//
//   sh tools/douay/build.sh /tmp/douay-work
//   node tools/batch/items/senses.js /tmp/douay-work senses-items.json [--min-uses 8] [--max-senses 8]
//        [--verses 5] [--max-verse-chars 420] [--cands cands1.json] [--seed S] [--limit N]
//
// An entry gets an item when it is read at least --min-uses times and has two or more meanings. Its verses
// are --verses of its occurrences, chosen by a hash of the entry and the verse (the same every time, not
// the first ones in the book order), preferring verses whose English is not too long; the Latin has the
// word in [[double brackets]]. With --cands only the entries in that analyze.py file are used (the ones
// whose first meaning scored low), which is what the first round did. Items are sorted by uses, most first.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");

const hash01 = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 4294967296;
// the meanings of a card as the popup lists them: separated by semicolons (tools/douay/analyze.py splits the same way)
const splitSenses = (mean, max) => String(mean || "").split(";").map((s) => s.trim()).filter(Boolean).slice(0, max);

function build(aligned, o = {}) {
  const minUses = o.minUses ?? 8, maxSenses = o.maxSenses ?? 8, nVerses = o.verses ?? 5, maxChars = o.maxVerseChars ?? 420, seed = o.seed || "verba";
  const only = o.only ? new Set(o.only) : null;
  const by = new Map();
  aligned.forEach((v, vi) => {
    const seen = new Set();
    v.w.forEach(([word, r], wi) => {
      if (!r || r.id == null) return;
      let e = by.get(r.id);
      if (!e) by.set(r.id, (e = { id: r.id, h: r.h, pos: r.pos, mean: r.mean, n: 0, occ: [] }));
      e.n++;
      if (!seen.has(r.id)) { seen.add(r.id); e.occ.push([vi, wi]); }   // one occurrence per verse
    });
  });
  const items = [];
  for (const e of by.values()) {
    if (e.n < minUses || (only && !only.has(e.id))) continue;
    const senses = splitSenses(e.mean, maxSenses);
    if (senses.length < 2) continue;
    const sorted = e.occ.slice().sort((a, b) => hash01(`${seed}|${e.id}|${aligned[a[0]].ref}`) - hash01(`${seed}|${e.id}|${aligned[b[0]].ref}`));
    const short = sorted.filter(([vi]) => aligned[vi].en.length <= maxChars);
    const pick = short.concat(sorted.filter((x) => !short.includes(x))).slice(0, nVerses);
    if (!pick.length) continue;
    items.push({
      id: String(e.id), h: e.h, pos: e.pos, senses, uses: e.n, baseline: 1,
      verses: pick.map(([vi, wi]) => ({ ref: aligned[vi].ref, la: aligned[vi].w.map(([w], j) => (j === wi ? `[[${w}]]` : w)).join(" "), en: aligned[vi].en })),
    });
  }
  return items.sort((a, b) => b.uses - a.uses || (a.id < b.id ? -1 : 1));
}

if (require.main === module) {
  const argv = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith("--")) { opt[argv[i].slice(2)] = argv[i + 1]; i++; } else pos.push(argv[i]); }
  if (pos.length < 2) { console.log("usage: node tools/batch/items/senses.js <douay work dir> <out.json> [--min-uses 8] [--max-senses 8] [--verses 5] [--max-verse-chars 420] [--cands cands1.json] [--seed S] [--limit N]"); process.exit(1); }
  const aligned = JSON.parse(fs.readFileSync(path.join(pos[0], "aligned.json"), "utf8"));
  const only = opt.cands ? JSON.parse(fs.readFileSync(opt.cands, "utf8")).map((r) => r.id) : null;
  let items = build(aligned, { minUses: opt["min-uses"] != null ? Number(opt["min-uses"]) : undefined, maxSenses: opt["max-senses"] != null ? Number(opt["max-senses"]) : undefined, verses: opt.verses != null ? Number(opt.verses) : undefined, maxVerseChars: opt["max-verse-chars"] != null ? Number(opt["max-verse-chars"]) : undefined, seed: opt.seed, only });
  if (opt.limit) items = items.slice(0, Number(opt.limit));
  fs.writeFileSync(pos[1], JSON.stringify(items, null, 1) + "\n");
  console.log(`${items.length} entries -> ${pos[1]}`);
}
module.exports = { build, splitSenses };
