// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Where the popup of a tagged text would say "X or Y" (two dictionary words close together, popup.js couldBe) and the
// tagger is sure which word it is, puts "~" at the end of the word's tag (tags.js), so that the popup gives one answer.
// "~" is about the word, not its case. Run it last, after write_tags.js and fixups.js:
//
//   node tools/tags/alone.js model.json.gz scg summa [talks]  (the model that made the tags; it is idempotent)
//   node tools/tags/alone.js model.json.gz --measure gold.jsonl scg   (nothing written: how often the one answer is right,
//        by the tagger's lead, against the lines of ittb_scg.js / ittb_summa.js. The treebank is only read, never copied)
//
// The lead is the tagger's best score for the word shown first less its best for any other word offered. How large it must be
// depends on how often the tagger takes the form for that word in the whole of the texts ("natura" is nearly always "nature").
"use strict";
const fs = require("fs"), path = require("path");
const G = require("./tagger.js"), H = require("../breakdown/harness.js"), U = require("./ud.js");
const L = require("../../lookup.js"), EN = require("../../english.js"), Tags = require("../../tags.js"), S = require("../../sentence.js"), P = require("../../popup.js");
const en = H.en;
P.setEngine(en);

const LEADS = [[40, 0], [30, 0.95], [20, 0.98]]; // [lead, share]: sure if both are reached
// Left as they are: words the tagger takes for the wrong one again and again ("aere" is the air, not copper; "considerentur"
// is from considero, not consido), and words whose first meaning is no better here than the second ("convenit" is seldom "comes together")
// or that the treebank mostly takes for the second ("alias" is also "otherwise")
const KEEP = /^(aere|considerentur|considerem|mediantibus|conuenit|alias|consequens|sui|absit|odit|odimus|deseruit|reg)$/;
// Sure whatever the lead: "one", not "alone"
const ALWAYS = (w, r) => Tags.sig(en, r).startsWith("unus|NUM|");
const IN = /^(in|sub|super|subter)$/; // in or into: the case of the next word tells (sentence.js)

const wordOf = (r) => { const [h, p] = Tags.sig(en, r).split("|"); return h.replace(/ [A-Z]+$/, "") + "|" + p; };
const best = (g) => g.items.slice().sort((a, b) => b.score - a.score)[0];

// every word of a text's paragraph the popup says "X or Y" of: [{ i, w, opts: [{ r, items }], lead }]
function hedged(p, tags, model) {
  const s = S.read(en, { words: p.ws, punct: p.seq.map((x) => x.p), tags, markTags: true }), tagged = G.decode(model, p.seq), out = [];
  p.ws.forEach((w, i) => {
    const here = s.popup(i), res = P.readAs(en.analyze(w), here);
    if (!res.length || (here.nb && L.compound(res, here.nb))) return;
    const opts = P.couldBe(L.groupResults(res));
    if (!opts) return;
    const lead = (g) => { const sigs = new Set(g.items.map((r) => Tags.sig(en, r))); return Math.max(-1e3, ...tagged[i].all.filter((x) => sigs.has(x.c.sig)).map((x) => x.s)); };
    out.push({ i, w, n: U.norm(w), opts: opts.map((o) => ({ r: best(o.g), items: o.g.items })), lead: lead(opts[0].g) - Math.max(...opts.slice(1).map((o) => lead(o.g))) });
  });
  return out;
}
const plain = (tags) => Object.fromEntries(Object.entries(tags || {}).map(([i, t]) => [i, t.endsWith("~") ? Tags.named(t) : t]).filter(([, t]) => t));

// how often the tagger takes a form for each word, over both texts
function shares(texts) {
  const by = new Map();
  for (const { seq } of texts) for (const [k, d] of G.decode(MODEL, seq).entries()) {
    if (!d) continue;
    const n = seq[k].n;
    let c = by.get(n);
    if (!c) by.set(n, (c = { all: 0 }));
    const x = wordOf(d.best.c.r);
    c.all++; c[x] = (c[x] || 0) + 1;
  }
  return (n, r) => { const c = by.get(n); return c ? (c[wordOf(r)] || 0) / c.all : 0; };
}
let MODEL, share;
function sure(x) {
  const r = x.opts[0].r;
  if (IN.test(x.n) || KEEP.test(x.n)) return false;
  return ALWAYS(x.n, r) || LEADS.some(([m, s]) => x.lead >= m && share(x.n, r) >= s);
}

if (require.main === module) {
  const args = process.argv.slice(2), mi = args.indexOf("--measure"), gold = mi >= 0 ? args.splice(mi, 2)[1] : null;
  const [file, ...names] = args;
  if (!names.length) throw new Error("usage: alone.js model.json.gz [--measure gold.jsonl] scg|summa ...");
  MODEL = G.load(file);
  const texts = new Map(["scg", "summa"].map((n) => [n, G.siteSequences(n)]));
  share = shares([...texts.values()].flat()); // (from the two Summas only, so another text's tags don't change theirs)
  for (const n of names) if (!texts.has(n)) texts.set(n, G.siteSequences(n));
  if (gold) measure(gold, texts.get(names[0]), names[0]);
  else for (const name of names) {
    let words = 0, was = 0, now = 0;
    const files = new Map();
    for (const p of texts.get(name)) {
      if (!files.has(p.book)) files.set(p.book, {});
      const t = plain(H.tagsFor(name, p.book)[p.k]);
      words += p.ws.length;
      for (const x of hedged(p, t, MODEL)) {
        if (IN.test(x.n)) continue;
        was++;
        if (sure(x)) { t[x.i] = (t[x.i] || "") + "~"; now++; }
      }
      if (Object.keys(t).length) files.get(p.book)[p.k] = t;
    }
    for (const [book, t] of files) fs.writeFileSync(path.join(H.ROOT, name, "tags", book + ".json"), JSON.stringify(t) + "\n");
    console.log(`${name}: ${words} words; "X or Y" ${was} (${(100 * was / words).toFixed(1)}%), now one answer for ${now} of them`);
  }
}

function measure(file, paras, name) {
  const gold = new Map(fs.readFileSync(file, "utf8").trim().split("\n").map(JSON.parse).map((g) => [`${g.book} ${g.k} ${g.i}`, g]));
  const same = (f, o) => o.items.includes(f) || (wordOf(f) === wordOf(o.r));
  const by = new Map(), miss = new Map(), add = (k, ok) => { const c = by.get(k) || by.set(k, [0, 0]).get(k); c[0]++; if (ok) c[1]++; };
  for (const p of paras) {
    if (!p.ws.some((w, i) => gold.has(`${p.book} ${p.k} ${i}`))) continue;
    for (const x of hedged(p, plain(H.tagsFor(name, p.book)[p.k]), MODEL)) {
      const g = gold.get(`${p.book} ${p.k} ${x.i}`);
      if (!g || IN.test(x.n)) continue;
      const { fits } = U.bestFits(en, en.analyze(x.w), g);
      if (!fits.length) continue;
      const ok = fits.some((f) => same(f, x.opts[0])), part = name === "scg" ? "Contra Gentiles " + p.book[0] : "Summa";
      add(`${part} ${sure(x) ? "one answer" : "still X or Y"}`, ok);
      if (sure(x) && !ok) { const k = `${x.n}: ${wordOf(x.opts[0].r)}, not ${wordOf(fits[0])}`; miss.set(k, (miss.get(k) || 0) + 1); }
    }
  }
  for (const [k, [n, ok]] of [...by].sort()) console.log(`${k.padEnd(34)} ${String(n).padStart(6)} words, the first one right ${(100 * ok / n).toFixed(1)}%`);
  for (const [k, n] of [...miss].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(String(n).padStart(6), k);
}
