// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The context tags (tags.js, scg/tags/, made by tools/tags/): each one still names a reading the
// dictionary gives the word at its place. A rebuilt text that shifts the words, or a dictionary
// change that renames a reading, would make a tag point at the wrong word or at nothing; it
// fails here, and the tags are made again with tools/tags/write_tags.js.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const T = require("./lib/texts.js");
const Engine = require(path.join(T.ROOT, "engine.js"));
const L = require(path.join(T.ROOT, "lookup.js"));
const Tags = require(path.join(T.ROOT, "tags.js"));
const en = new Engine(require(path.join(T.ROOT, "data.json")));
L.setEngine(en);

const first = (res) => L.groupResults(res)[0].items.slice().sort((a, b) => b.score - a.score)[0];

for (const name of ["scg", "summa", "confessions", "bible"]) {
  const dir = path.join(T.ROOT, name, "tags");
  if (!fs.existsSync(dir)) continue;
  test(`tags: every ${name} tag names a reading of the word at its place`, () => {
    const books = new Map(T.load(name).books.map((b) => [b.id, b]));
    const bad = [];
    let n = 0;
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json")) {
      const id = f.slice(0, -5), book = books.get(id);
      if (!book) { bad.push(`${f}: no such chapter`); continue; }
      const tags = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const [k, words] of Object.entries(tags)) {
        const p = book.paras.find((x) => x.k === k);
        const ws = p ? T.words(p.t) : [];
        for (const [i, sig] of Object.entries(words)) {
          n++;
          const w = ws[i];
          const res = w ? en.analyze(w) : [];
          if (!res.some((r) => Tags.sig(en, r) === Tags.named(sig))) bad.push(`${id} ${k} word ${i} (${w || "none"}): no reading ${sig}`);
        }
      }
    }
    assert.ok(n > 0, "no tags");
    assert.deepStrictEqual(bad.slice(0, 20), []);
  });
}

test("tags: the Bible's index lists the books that have tags", () => {
  const dir = path.join(T.ROOT, "bible", "tags");
  const files = fs.readdirSync(dir).filter((f) => f !== "index.json").map((f) => f.slice(0, -5)).sort();
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")), files);
});

test("tags: a sure tag stands alone in the popup, any other keeps the second word beside it", () => {
  const P = require(path.join(T.ROOT, "popup.js"));
  P.setEngine(en);
  const top = (tag) => P.popHTML("generis", tag, null, true).split("<details")[0];
  const tag = "genus, generis|N|GEN S X";
  assert.ok(en.analyze("generis").some((r) => Tags.sig(en, r) === tag), "the dictionary's reading was renamed");
  assert.match(top(null), /son-in-law/);
  assert.match(top(tag + "!"), /of the kind/);
  assert.doesNotMatch(top(tag + "!"), /son-in-law/);
  assert.match(top(tag), /of the kind.*son-in-law/s);
});

test("careful tags: cases need little, another word or a rare one needs a sure tagger", () => {
  const { careful } = require(path.join(T.ROOT, "tools", "tags", "careful.js"));
  const pick = (w, want, margin) => { const res = en.analyze(w), r = res.find((x) => Tags.sig(en, x).startsWith(want)); assert.ok(r, `${w}: no reading ${want}`); return careful(en, res, { sig: Tags.sig(en, r), margin }); };
  assert.match(pick("rebus", "res, rei|N|ABL P", 3), /ABL P/);
  assert.strictEqual(pick("rebus", "res, rei|N|ABL P", 0.5), null);
  assert.strictEqual(pick("generis", "genus, generis|N|GEN S", 3), null);
  assert.match(pick("generis", "genus, generis|N|GEN S", 30), /!$/);
  assert.strictEqual(pick("mare", "mas, maris|N|ABL S", 90), null); // "by the male" for "the sea"
  assert.strictEqual(pick("eram", "era, erae|N|ACC S", 90), null); // "the mistress" for "I was"
});

test("tags: the tagged reading comes first (in rebus, Contra Gentiles I 1, is ablative)", () => {
  const tag = JSON.parse(fs.readFileSync(path.join(T.ROOT, "scg", "tags", "1-1.json"), "utf8")).p1["4"];
  const res = en.analyze("rebus");
  assert.strictEqual(first(res).x.a.case, "DAT"); // the dictionary alone: a tie, dative first
  const r = first(Tags.apply(en, en.analyze("rebus"), tag));
  assert.strictEqual(r.x.a.case, "ABL");
  assert.strictEqual(L.headword(r).text, "res, rei");
});
