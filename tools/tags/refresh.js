#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// After a dictionary change, repairs the context tags (<text>/tags) in place: a tag that names a
// reading the word no longer has, or one the dictionary now steps back ("yields" and capitals, engine.js),
// moves to the same case and number of the word that took its place, or is dropped if there is none.
// Only the words listed in the before/after file are touched: elsewhere a tag for the rarer word is right.
//   node tools/audit/snapshot.js diff before.json after.json changes.txt
//   node tools/tags/refresh.js changes.txt        (then node --test tests/tags.test.js)
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(ROOT + "/engine.js"), L = require(ROOT + "/lookup.js"), Tags = require(ROOT + "/tags.js"), T = require(ROOT + "/tests/lib/texts.js");
const en = new Engine(require(ROOT + "/data.json"));
L.setEngine(en);
if (!process.argv[2]) throw new Error("usage: refresh.js changes.txt");
const words = new Set(fs.readFileSync(process.argv[2], "utf8").split("\n").slice(1).map((l) => l.split("\t")[1]));
const first = (res) => L.groupResults(res)[0].items.slice().sort((a, b) => b.score - a.score)[0];
const CASE = /\b(NOM|GEN|DAT|ACC|ABL|VOC|LOC) ([SP])\b/;
let moved = 0, dropped = 0;
for (const name of ["scg", "summa", "confessions", "bible"]) {
  for (const book of T.load(name).books) {
    const file = path.join(ROOT, name, "tags", book.id + ".json");
    if (!fs.existsSync(file)) continue;
    const tags = JSON.parse(fs.readFileSync(file, "utf8"));
    let changed = false;
    for (const k in tags) {
      const ws = T.words(book.paras.find((p) => p.k === k).t);
      for (const i in tags[k]) {
        const res = en.analyze(ws[i]), tag = Tags.named(tags[k][i]);
        if (!tag) continue; // "~": no reading named
        const named = res.filter((r) => Tags.sig(en, r) === tag);
        if (named.length && !(words.has(Engine.norm(ws[i])) && named.every((r) => r.back))) continue;
        changed = true;
        delete tags[k][i];
        const top = res.length && first(res), c = CASE.exec(tag);
        const same = top && c && res.find((r) => r.e === top.e && r.x && r.x.a.case === c[1] && r.x.a.num === c[2]);
        if (same && Tags.sig(en, same) !== Tags.sig(en, top)) { tags[k][i] = Tags.sig(en, same); moved++; } else dropped++;
      }
      if (!Object.keys(tags[k]).length) delete tags[k];
    }
    if (changed) fs.writeFileSync(file, JSON.stringify(tags) + "\n");
  }
}
console.log(`${moved} tags moved to the new word, ${dropped} dropped`);
