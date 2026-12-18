// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Line up the Index Thomisticus Treebank's Summa contra Gentiles (UD_Latin-ITTB, every word
// tagged by hand with its lemma, part of speech and grammar) with the site's Contra Gentiles,
// word for word, so each tappable word gets the treebank's reading of it in its sentence.
//
//   git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-ITTB /tmp/ittb
//   node tools/tags/ittb_scg.js /tmp/ittb out.jsonl
//
// Writes one line per site word the treebank has: {book, k, i, w, lemma, upos, feats}. The
// treebank is CC BY-NC-SA 3.0, so this file stays out of the repository.
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../../tests/lib/texts.js");
const U = require("./ud.js");

function ittbStream(dir) {
  const sents = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".conllu"))) {
    for (const s of U.readConllu(path.join(dir, f))) {
      const m = s.ref.match(/^ittb-scg-s(\d+)$/);
      if (m) sents.push([Number(m[1]), s]);
    }
  }
  sents.sort((a, b) => a[0] - b[0]);
  const toks = [];
  for (const [n, s] of sents) for (const t of s.toks) toks.push(Object.assign(t, { sent: n, n: U.norm(t.form) }));
  return toks;
}
function siteStream() {
  const out = [];
  for (const b of T.load("scg").books) {
    for (const p of b.paras) T.words(p.t).forEach((w, i) => out.push({ book: b.id, k: p.k, i, w, n: U.norm(w) }));
  }
  return out;
}

// Greedy alignment with resynchronisation: walk both streams while the words agree; where they
// don't, find the nearest place where four words in a row agree again (the treebank has chapter
// titles and references the readers keep apart; the scan text has OCR slips) and skip to it.
function align(A, B) {
  const pairs = [];
  const grams = new Map();
  for (let b = 0; b + 6 <= B.length; b++) {
    const g = gram(B, b);
    if (!grams.has(g)) grams.set(g, []);
    grams.get(g).push(b);
  }
  let i = 0, j = 0;
  const run = (a, b, n) => { for (let t = 0; t < n; t++) if (!A[a + t] || !B[b + t] || A[a + t].n !== B[b + t].n) return false; return true; };
  while (i < A.length && j < B.length) {
    if (A[i].n === B[j].n) { pairs.push([i, j]); i++; j++; continue; }
    let found = null;
    for (let d = 1; d < 60 && !found; d++) {
      for (let x = 0; x <= d && !found; x++) {
        const a = i + x, b = j + (d - x);
        if (run(a, b, 4)) found = [a, b];
      }
    }
    // further apart (a stretch one side lacks): the next place six words in a row recur ahead
    if (!found) found = jump(A, B, i, j, grams);
    if (!found) break;
    // a one-for-one slip (an OCR misreading) is not paired: its tag may not fit the site's word
    [i, j] = found;
  }
  return pairs;
}

const gram = (X, a) => X.slice(a, a + 6).map((t) => t.n).join(" ");
function jump(A, B, i, j, grams) {
  // the nearest such place, counting words skipped on both sides
  let best = null, cost = Infinity;
  for (let a = i; a + 6 <= A.length && a - i < cost; a++) {
    for (const b of grams.get(gram(A, a)) || []) {
      if (b < j) continue;
      const c = a - i + (b - j);
      if (c < cost) { cost = c; best = [a, b]; }
    }
  }
  return best;
}

if (require.main === module) {
  const [dir, out] = process.argv.slice(2);
  const A = siteStream(), B = ittbStream(dir);
  const pairs = align(A, B);
  const lines = pairs.map(([a, b]) => {
    const s = A[a], t = B[b], ud = U.mainPart(t);
    return JSON.stringify({ book: s.book, k: s.k, i: s.i, w: s.w, s: t.sent, lemma: ud.lemma, upos: ud.upos, feats: ud.feats, mwt: t.parts.length > 1 ? 1 : undefined });
  });
  fs.writeFileSync(out, lines.join("\n") + "\n");
  console.log(`site words ${A.length}, treebank words ${B.length}, paired ${pairs.length} (${(100 * pairs.length / A.length).toFixed(1)}% of the site's)`);
}
module.exports = { ittbStream, siteStream, align };
