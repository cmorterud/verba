// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The Index Thomisticus Treebank also has some 3,300 sentences around the word forma from Thomas's other works
// ("ittb-forma"), without saying where each comes from. This finds the ones that stand word for word in the
// site's Summa Theologiae, so its context tags can be measured too (measure.js).
//
//   node tools/tags/ittb_summa.js /tmp/UD_Latin-ITTB out.jsonl
//
// Same lines as ittb_scg.js, and as there the file stays out of the repository (CC BY-NC-SA). Only whole
// sentences of six words or more that occur once are used.
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../../tests/lib/texts.js");
const U = require("./ud.js");

const MIN = 6;
const [dir, out] = process.argv.slice(2);
if (!out) throw new Error("usage: ittb_summa.js UD_Latin-ITTB out.jsonl");
const sents = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".conllu"))) {
  for (const s of U.readConllu(path.join(dir, f))) if (/^ittb-forma-/.test(s.ref) && s.toks.length >= MIN) sents.push({ s, n: s.toks.map((t) => U.norm(t.form)) });
}
const starts = new Map(); // the first words of each sentence -> the sentences that begin so
for (const x of sents) { const k = x.n.slice(0, MIN).join(" "); if (!starts.has(k)) starts.set(k, []); starts.get(k).push(x); }
for (const b of T.load("summa").books) {
  for (const p of b.paras) {
    const ws = T.words(p.t), n = ws.map((w) => U.norm(w));
    for (let i = 0; i + MIN <= n.length; i++) {
      for (const x of starts.get(n.slice(i, i + MIN).join(" ")) || []) {
        if (x.n.every((w, j) => w === n[i + j])) (x.at = x.at || []).push({ book: b.id, k: p.k, i, ws });
      }
    }
  }
}
const lines = new Map();
let used = 0;
for (const { s, at } of sents) {
  if (!at || at.length !== 1) continue;
  used++;
  const { book, k, i, ws } = at[0];
  s.toks.forEach((t, j) => {
    const ud = U.mainPart(t);
    lines.set(`${book} ${k} ${i + j}`, JSON.stringify({ book, k, i: i + j, w: ws[i + j], s: s.ref, lemma: ud.lemma, upos: ud.upos, feats: ud.feats, mwt: t.parts.length > 1 ? 1 : undefined }));
  });
}
fs.writeFileSync(out, [...lines.values()].join("\n") + "\n");
console.log(`${used} of ${sents.length} sentences found once in the Summa, ${lines.size} words`);
