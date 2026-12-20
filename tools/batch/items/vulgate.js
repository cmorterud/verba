#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes the items files for the `vulgate` job: the whole Vulgate as the site draws it (the Hetzenauer 1914
// scan text, bible/*.json), one item per verse; a verse over --max-words is cut at its own stops (and, if one
// sentence is still too long, at commas) into the fewest pieces that fit. Every item has the shape the
// `parse` job reads, plus the rules' subject/verb/object guesses (`baseline`), so the same checks work.
//
//   node tools/batch/items/vulgate.js OUTDIR [--max-words 45] [--trial 500] [--seed S] [--no-baseline]
//        [--max-unknown 0.8] [--books gn,jo] [--readings]
//   --books: only those book ids, for trying it out; --testament NT (or OT): only that testament's books.
//   --readings: add each word's popup reading to the items as `readings` (prompt version 3, as items/parse.js --readings);
//   needs tools/batch/readings.js (PR 67). Use the same choice for the trial and for the overnight run.
//
// writes OUTDIR/items.json     every item to parse (the whole Vulgate except skipped verses), in book order
//        OUTDIR/trial.json     --trial items, stratified by book group (see GROUPS); John 1:1-18 (the only
//                              hand-written breakdowns, bible/breakdown/jo.json) is always in it, as `gold`
//        OUTDIR/skipped.json   verses left out, each with the reason (so they are not lost silently)
//        OUTDIR/summary.json   counts per group and reason
// The same command makes the same files: choices are by a hash of the address and --seed.
//
// An item's id is `bible <book> <chapter>:<verse> <first word index>`, e.g. `bible jo 1:1 0`: the book id of
// bible/books.json, the paragraph key of the reader, and where in the verse the piece begins. `w` is [first, last]
// word index in the verse, as tags and scan maps count them, so a result maps straight back onto the verse.
//
// Skipped (never sent): a verse with a digit in it (OCR left a number inside a word or a stray figure), an empty
// verse, and a verse in which more than --max-unknown (default 0.8) of the words are unknown to the dictionary
// (a list of Hebrew names is mostly known to the engine, so lists of names stay unless nearly all are unknown) - damaged OCR is not worth paying to parse.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const H = require("../../breakdown/harness.js");
const B = require(path.join(H.ROOT, "breakdown.js"));
const T = require(path.join(H.ROOT, "tests", "lib", "texts.js"));

const hash01 = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 4294967296;
const split = (s) => s.split(/\s+/).filter(Boolean);
// Book groups for the stratified trial. Every book is in exactly one (tests check this).
const GROUPS = {
  pentateuch: split("gn ex lv nm dt"),
  history: split("jos jdc rt 1rg 2rg 3rg 4rg 1par 2par esr neh tob jdt est 1mcc 2mcc"),
  wisdom: split("job ps pr ecl ct sap sir"),
  prophets: split("is jr lam bar ez dn os joel am abd jon mch nah hab soph agg zach mal"),
  gospels: split("mt mc lc jo"),
  paul: split("rom 1cor 2cor gal eph phlp col 1thes 2thes 1tim 2tim tit phlm hbr"),
  "acts-catholic": split("act jac 1ptr 2ptr 1jo 2jo 3jo jud"),
  apocalypse: ["apc"],
};
const groupOf = (book) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(book));
const GOLD = { book: "jo", ch: 1, from: 1, to: 18 };   // the verses with hand-written breakdowns
const isGold = (book, ch, v) => book === GOLD.book && ch === GOLD.ch && v >= GOLD.from && v <= GOLD.to;

// the pieces of one verse: [[lo, hi], ...]. Stops of the verse first (as breakdown.js splits sentences), then neighbours
// joined while they fit in maxWords; a single stretch still too long is cut at commas, the last comma that fits.
function pieces(punct, maxWords) {
  const n = punct.length, spans = [];
  for (let i = 0; i < n;) { const [lo, hi] = B.sentenceSpan(punct, i); spans.push([lo, hi]); i = hi + 1; }
  const out = [];
  let cur = null;
  const flush = () => { if (cur) out.push(cur); cur = null; };
  for (const [lo, hi] of spans) {
    if (cur && hi - cur[0] + 1 <= maxWords) { cur[1] = hi; continue; }
    flush();
    if (hi - lo + 1 <= maxWords) { cur = [lo, hi]; continue; }
    let a = lo;                                   // one sentence over the limit: cut at commas
    while (hi - a + 1 > maxWords) {
      let cut = -1;
      for (let j = a; j < a + maxWords && j < hi; j++) if (punct[j] === ",") cut = j;
      if (cut < a + 4) cut = a + maxWords - 1;   // no comma worth cutting at: cut by length
      out.push([a, cut]); a = cut + 1;
    }
    cur = [a, hi];
  }
  flush();
  return out;
}

// the rules' roles for the words lo..hi of a verse, in the item's own word numbers (0 = first word of the piece)
function baselineFor(para, lo, hi) {
  const roles = {};
  for (const s of para.out) {
    const r = H.roles(s.s);
    for (const [i, x] of Object.entries(r)) if (i >= lo && i <= hi && i >= s.lo && i <= s.hi) roles[i - lo] = x;
  }
  return roles;
}

function build(opt = {}) {
  const o = { maxWords: 45, trial: 500, seed: "verba", baseline: true, maxUnknown: 0.8, ...opt };
  const R = o.readings ? require("../readings.js") : null;   // only with --readings: describes the first reading of each word
  const items = [], skipped = [], summary = { items: 0, verses: 0, skipped: {}, split: 0, byGroup: {} };
  for (const bk of T.load("bible").books) {
    if (o.books && !o.books.includes(bk.id)) continue;
    const group = groupOf(bk.id);
    if (!group) throw new Error("book " + bk.id + " is in no group");
    const g = (summary.byGroup[group] = summary.byGroup[group] || { verses: 0, items: 0, words: 0, skipped: 0 });
    for (const p of bk.paras) {
      summary.verses++; g.verses++;
      const skip = (why, extra = {}) => { skipped.push({ book: bk.id, k: p.k, why, text: p.t, ...extra }); summary.skipped[why] = (summary.skipped[why] || 0) + 1; g.skipped++; };
      const { words, punct } = H.paraWords(p.t);
      if (!words.length) { skip("empty"); continue; }
      if (/\d/.test(p.t)) { skip("digit"); continue; }
      const unknown = words.filter((w) => !H.en.analyze(w).length);
      if (unknown.length / words.length > o.maxUnknown) { skip("unknown-words", { unknown }); continue; }
      const para = o.baseline || R ? H.sentences("bible", bk.id, p.k, p.t) : null;
      const ps = pieces(punct, o.maxWords);
      if (ps.length > 1) summary.split++;
      for (const [lo, hi] of ps) {
        const w = words.slice(lo, hi + 1), pu = punct.slice(lo, hi + 1);
        items.push({
          id: `bible ${bk.id} ${p.k} ${lo}`, src: "bible", book: bk.id, k: p.k, w: [lo, hi], group,
          ref: `${bk.entry.code} ${p.k}`,
          words: w, punct: pu,
          text: w.map((x, i) => x + (pu[i] === "," || (pu[i] === "." && i === w.length - 1) ? pu[i] : "")).join(" "),
          baseline: para ? baselineFor(para, lo, hi) : {},
          ...(R ? { readings: para.readings.slice(lo, hi + 1).map((rs) => R.describe(rs[0])) } : {}),
          ...(isGold(bk.id, p.ch, p.v) ? { gold: true } : {}),
        });
        g.items++; g.words += w.length;
      }
    }
  }
  summary.items = items.length;
  return { items, skipped, summary, trial: trial(items, o) };
}

// --trial N items: the gold verses first, then the rest shared equally among the book groups, each group's by hash.
function trial(items, o) {
  const gold = items.filter((x) => x.gold);
  const rest = o.trial - gold.length;
  const groups = Object.keys(GROUPS), per = Math.floor(rest / groups.length), extra = rest - per * groups.length;
  const pool = (g) => items.filter((x) => x.group === g && !x.gold).sort((a, b) => hash01(`trial|${o.seed}|${a.id}`) - hash01(`trial|${o.seed}|${b.id}`));
  const out = gold.slice();
  groups.forEach((g, j) => out.push(...pool(g).slice(0, per + (j < extra ? 1 : 0))));
  const order = new Map(items.map((x, i) => [x.id, i]));
  return out.sort((a, b) => order.get(a.id) - order.get(b.id));
}

if (require.main === module) {
  const argv = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--no-baseline") opt.baseline = false;
    else if (argv[i] === "--readings") opt.readings = true;
    else if (argv[i].startsWith("--")) { opt[argv[i].slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = argv[i + 1]; i++; } else pos.push(argv[i]);
  }
  if (!pos[0]) { console.log("usage: node tools/batch/items/vulgate.js OUTDIR [--max-words 45] [--trial 500] [--seed S] [--max-unknown 0.8] [--books gn,jo | --testament NT] [--readings] [--no-baseline]"); process.exit(1); }
  for (const k of ["maxWords", "trial", "maxUnknown"]) if (opt[k] != null) opt[k] = Number(opt[k]);
  if (opt.books) opt.books = opt.books.split(",");
  if (opt.testament) {   // --testament NT (or OT): the books of that testament, from bible/books.json
    const idx = JSON.parse(fs.readFileSync(path.join(H.ROOT, "bible", "books.json"), "utf8")).filter((b) => b.testament === String(opt.testament).toUpperCase());
    if (!idx.length) throw new Error("--testament must be NT or OT");
    opt.books = idx.map((b) => b.id);
  }
  const r = build(opt);
  fs.mkdirSync(pos[0], { recursive: true });
  const w = (f, o) => fs.writeFileSync(path.join(pos[0], f), JSON.stringify(o) + "\n");
  w("items.json", r.items); w("trial.json", r.trial); w("skipped.json", r.skipped); w("summary.json", r.summary);
  const s = r.summary;
  console.log(`${s.verses} verses -> ${s.items} items (${s.split} verses cut into pieces); skipped ${r.skipped.length}: ${JSON.stringify(s.skipped)}`);
  for (const [g, x] of Object.entries(s.byGroup)) console.log(`  ${g.padEnd(14)} ${String(x.verses).padStart(6)} verses ${String(x.items).padStart(6)} items ${String(x.words).padStart(8)} words, ${x.skipped} skipped`);
  console.log(`trial: ${r.trial.length} items (${r.trial.filter((x) => x.gold).length} gold). -> ${pos[0]}/items.json, trial.json, skipped.json`);
}
module.exports = { build, pieces, trial, GROUPS, groupOf, isGold };
