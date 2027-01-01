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

// every reading's signature, worked out once per word
const known = new Map();
const sigs = (w) => { if (!known.has(w)) known.set(w, new Set(w ? en.analyze(w).map((r) => Tags.sig(en, r)) : [])); return known.get(w); };

for (const name of ["scg", "summa", "prayers", "talks"]) {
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
          if (sig !== "~" && !sigs(w).has(Tags.named(sig))) bad.push(`${id} ${k} word ${i} (${w || "none"}): no reading ${sig}`);
        }
      }
    }
    assert.ok(n > 0, "no tags");
    assert.deepStrictEqual(bad.slice(0, 20), []);
  });
}

test("tags: every book of the Bible and the Confessions has a parse, which picks its words' readings instead", () => {
  for (const text of ["bible", "confessions"]) {
    const parsed = JSON.parse(fs.readFileSync(path.join(T.ROOT, text, "parse", "index.json"), "utf8"));
    assert.deepStrictEqual(parsed, T.load(text).books.map((b) => String(b.id)).sort(), text);
  }
});

test("tags: a sure tag stands alone in the popup, any other keeps the second word beside it", () => {
  const P = require(path.join(T.ROOT, "popup.js"));
  P.setEngine(en);
  const top = (tag) => P.popHTML("avi", { tag }, true).split("<details")[0];
  const tag = "avis, avis|N|DAT S X";
  assert.ok(en.analyze("avi").some((r) => Tags.sig(en, r) === tag), "the dictionary's reading was renamed");
  assert.match(top(null), /grandfather/);
  assert.match(top(tag + "!"), /for the bird/);
  assert.doesNotMatch(top(tag + "!"), /grandfather/);
  assert.match(top(tag), /for the bird.*grandfather/s);
});

test("tags: \"~\" gives one answer in the popup and leaves the case marks as they are", () => {
  const P = require(path.join(T.ROOT, "popup.js")), S = require(path.join(T.ROOT, "sentence.js"));
  P.setEngine(en);
  const read = (tag) => S.read(en, { words: ["avi"], punct: ["."], tags: tag ? { 0: tag } : {}, markTags: true });
  const top = (tag) => P.popHTML("avi", read(tag).popup(0), true).split("<details")[0];
  const dat = "avis, avis|N|DAT S X";
  assert.match(top(dat), /for the bird.*grandfather/s);
  assert.match(top(dat + "~"), /for the bird/);
  assert.doesNotMatch(top(dat + "~"), /grandfather/);
  // on its own: the dictionary's first word, as it would be shown first with no tag
  assert.match(top(null), /grandfather.*bird/s);
  assert.match(top("~"), /grandfather/);
  assert.doesNotMatch(top("~"), /bird/);
  for (const t of [dat, ""]) assert.deepStrictEqual(read(t + "~").mark(0), read(t || null).mark(0));
});

test("tags: in is \"in\" before an ablative and \"into\" before an accusative (Summas)", () => {
  const P = require(path.join(T.ROOT, "popup.js")), S = require(path.join(T.ROOT, "sentence.js"));
  P.setEngine(en);
  const top = (words, gap) => P.popHTML("in", S.read(en, { words, punct: words.map(() => ""), gap, tags: {}, markTags: true }).popup(0), true).match(/<p class="pbig">(.*?)<\/p>/)[1];
  assert.strictEqual(top(["in", "homine"]), "“in”");
  assert.strictEqual(top(["in", "mundum"]), "“into”");
  assert.strictEqual(top(["in", "hominis", "corpore"]), "“in”"); // the genitive between is passed over
  assert.match(top(["in", "homine"], [true, false]), /or/); // a comma between: nothing says which
});

test("tags: Ad quintum, Ad sextum are the fifth and the sixth, not the names", () => {
  const bad = [];
  let n = 0;
  for (const b of T.load("summa").books) {
    const tags = JSON.parse(fs.readFileSync(path.join(T.ROOT, "summa", "tags", b.id + ".json"), "utf8"));
    for (const p of b.paras) T.words(p.t).forEach((w, i) => { if (/^(quintum|sextum)$/.test(w)) { n++; const t = (tags[p.k] || {})[i] || ""; if (/^[A-Z]/.test(t)) bad.push(`${b.id} ${p.k} word ${i}: ${t}`); } });
  }
  assert.ok(n > 500, String(n));
  assert.deepStrictEqual(bad.slice(0, 10), []);
});

test("careful tags: cases need little, another word or a rare one needs a sure tagger", () => {
  const { careful } = require(path.join(T.ROOT, "tools", "tags", "careful.js"));
  const pick = (w, want, margin) => { const res = en.analyze(w), r = res.find((x) => Tags.sig(en, x).startsWith(want)); assert.ok(r, `${w}: no reading ${want}`); return careful(en, res, { sig: Tags.sig(en, r), margin }); };
  assert.match(pick("rebus", "res, rei|N|ABL P", 3), /ABL P/);
  assert.strictEqual(pick("rebus", "res, rei|N|ABL P", 0.5), null);
  assert.strictEqual(pick("avi", "avis, avis|N|DAT S", 3), null);
  assert.match(pick("avi", "avis, avis|N|DAT S", 30), /!$/);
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

test("tags: the Summa's set phrases read right (Ad primum ergo dicendum quod, Respondeo dicendum quod)", () => {
  const seen = { ad: 0, respondeo: 0 }, bad = [];
  for (const b of T.load("summa").books) {
    const tags = JSON.parse(fs.readFileSync(path.join(T.ROOT, "summa", "tags", b.id + ".json"), "utf8"));
    for (const p of b.paras) {
      const ws = T.words(p.t);
      ws.forEach((w, i) => {
        if (w !== "dicendum" || !i || ws[i + 1] !== "quod") return;
        const tag = (tags[p.k] || {})[i] || "";
        const after = ws[i - 1] === "Respondeo" ? "respondeo" : /^(ergo|primum|secundum|tertium)$/.test(ws[i - 1]) ? "ad" : null;
        if (!after) return;
        seen[after]++;
        if (after === "ad" && !/\|NOM S N/.test(tag)) bad.push(`${b.id} ${p.k} word ${i}: ${tag || "no tag"}`);
      });
    }
  }
  assert.ok(seen.ad > 5000 && seen.respondeo > 2000, JSON.stringify(seen));
  assert.deepStrictEqual(bad.slice(0, 10), []);
});
