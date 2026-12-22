// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The Contra Gentiles' reviewed Book I as training lines for the tagger ("--site" in tagger.js): each word with the
// reading its popup shows first, from the shipped tags, and none where the reviewer found no right reading.
//   node tools/tags/site_training.js /tmp/own1.jsonl
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const T = require(path.join(ROOT, "tests", "lib", "texts.js")), Engine = require(path.join(ROOT, "engine.js")), Tags = require(path.join(ROOT, "tags.js"));
const L = require(path.join(ROOT, "lookup.js"));
const { firstShown } = require("./measure.js");
if (!process.argv[2]) throw new Error("usage: site_training.js out.jsonl");
const en = new Engine(T.readJSON("data.json"));
L.setEngine(en);
const review = T.readJSON("sources/tags/scg-review.json"), out = [];
for (const b of T.load("scg").books) {
  if (!b.id.startsWith("1-")) continue;
  const tags = T.readJSON(`scg/tags/${b.id}.json`);
  for (const p of b.paras) T.words(p.t).forEach((w, i) => {
    const res = en.analyze(w), read = review[`${b.id} ${p.k} ${i}`];
    if (!res.length) return;
    out.push(JSON.stringify({ book: b.id, k: p.k, i, w, sig: read && !read.sig ? null : (tags[p.k] || {})[i] || Tags.sig(en, firstShown(res)) }));
  });
}
fs.writeFileSync(process.argv[2], out.join("\n") + "\n");
console.log(`${out.length} words`);
