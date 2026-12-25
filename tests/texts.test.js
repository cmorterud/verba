// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The texts the readers show (bible/, confessions/, prayers/, summa/, scg/, made by tools/ocr/bible_text.py,
// tools/ocr/site_text.py, tools/prayers/build.py, tools/aquinas/summa.py and scg.py): whole, in order, and free of new OCR
// leftovers. Problems already there are counted in tests/known-issues.json; see tests/known-issues.js.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const C = require("./lib/checks.js");
const K = require("./known-issues.js");
const T = require("./lib/texts.js");

const found = C.textIssues();
const { worse, better } = K.compare("texts", found, C.CHECKS);

for (const check of Object.keys(C.CHECKS)) {
  test(`texts: no new "${check}" problems`, () => {
    const w = worse.filter((x) => x.startsWith(check + ", "));
    assert.ok(!w.length, K.report(C.CHECKS, check, w));
  });
}
test("texts: fixed problems are taken off tests/known-issues.json", (t) => {
  // not a failure: a reminder to lower the counts so they stay a ratchet
  if (better.length) t.diagnostic(`fewer problems than tests/known-issues.json counts; run node tests/known-issues.js --update:\n  ${better.join("\n  ")}`);
});

// ---------- the sizes of the works ----------
// Fixed by the printed editions; a builder that drops or doubles a book shows up here at once.
test("texts: the Vulgate has 73 books and 1,334 chapters", () => {
  const b = T.load("bible");
  assert.strictEqual(b.books.length, 73);
  assert.strictEqual(b.books.reduce((n, x) => n + x.data.ch.length, 0), 1334);
  assert.strictEqual(b.books.find((x) => x.id === "ps").data.ch.length, 150);
});
test("texts: the Vulgate has at least 35,000 verses", () => {
  const n = T.load("bible").books.reduce((a, x) => a + x.paras.length, 0);
  assert.ok(n >= 35000, `${n} verses`);
});
test("texts: the Confessions have 13 books", () => {
  assert.strictEqual(T.load("confessions").books.length, 13);
});
test("texts: there are 13 prayers, and the short ones read as printed", () => {
  const p = T.load("prayers").books, line = (id, n) => p.find((b) => b.id === id).data.lines[n - 1][1];
  assert.strictEqual(p.length, 13);
  assert.strictEqual(T.words(line("ave-maria", 1)).join(" "), "Ave Maria gratia plena Dominus tecum");
  assert.strictEqual(T.words(line("pater-noster", 4)).join(" "), "Panem nostrum quotidianum da nobis hodie");
});
test("texts: the Summa Theologiae has its five parts and their questions", () => {
  const s = T.load("summa");
  const qs = Object.fromEntries(s.index.parts.map((p) => [p.id, p.qs.filter((q) => q[0] > 0).length]));
  // Ia 119, Ia-IIae 114, IIa-IIae 189, IIIa 90 (Thomas stopped in q. 90), the Supplement 99
  assert.deepStrictEqual(qs, { ia: 119, iaiiae: 114, iiaiiae: 189, iiia: 90, suppl: 99 });
});
test("texts: the Summa contra Gentiles has four books of 102, 101, 163 and 97 chapters, none missing", () => {
  const g = T.load("scg");
  assert.deepStrictEqual(g.index.books.map((b) => b.n), [1, 2, 3, 4]);
  // the Leonine prints a few pairs as one chapter (I 51-52...): [n, title, paragraphs, n2]
  const covered = g.index.books.map((b) => b.chs.flatMap((c) => Array.from({ length: (c[3] || c[0]) - c[0] + 1 }, (_, i) => c[0] + i)));
  covered.forEach((nums, i) => {
    const last = [102, 101, 163, 97][i];
    assert.deepStrictEqual(nums, Array.from({ length: last }, (_, j) => j + 1), `book ${i + 1}`);
  });
});

// ---------- bugs that happened once ----------
test("texts: Daniel 3:79-90 and Habakkuk 3:1 are there (they went missing once)", () => {
  const b = T.load("bible");
  const verse = (book, c, v) => (b.books.find((x) => x.id === book).data.ch[c - 1].find((x) => x[0] === v) || [])[1];
  for (let v = 79; v <= 90; v++) assert.ok(T.words(verse("dn", 3, v) || "").length >= 3, `Dn 3:${v}`);
  assert.ok(T.words(verse("hab", 3, 1) || "").length >= 3, "Hab 3:1");
});
test("texts: well-known verses read as printed", () => {
  const b = T.load("bible");
  const verse = (book, c, v) => b.books.find((x) => x.id === book).data.ch[c - 1].find((x) => x[0] === v)[1];
  const plain = (t) => T.words(t).join(" ");
  assert.strictEqual(plain(verse("jo", 1, 1)), "In principio erat verbum et verbum erat apud Deum et Deus erat Verbum");
  assert.strictEqual(plain(verse("gn", 1, 1)), "In principio creavit Deus cælum et terram");
  // words the OCR had cut at a line end, or run together, or taken from the margin
  assert.match(plain(verse("mt", 16, 21)), / ire Ierosolymam et /);
  assert.match(plain(verse("act", 19, 24)), /^Demetrius enim quidam /);
  assert.match(plain(verse("jo", 4, 45)), / vidissent quæ fecerat /);
  assert.match(plain(verse("jr", 24, 8)), / reliquos de Ierusalem /);
});

// An automatic OCR fix once cut names the dictionary lacks into two Latin words ("Sichem" -> "Sic hem"): 188 places.
// The list of fixes is kept in sources/vulgate/auto-fixes.json, so writing it again could bring them back.
test("texts: Bible names are not cut in two", () => {
  const cut = /\b(Sic hem|Sic himorum|Eli ab|Ac his|Id umæam|Id umaeam|Is mael\p{L}*|Is maelis|Salpha ad|Bana iam|Saph at|Iam uel|Iam in|Nam uel|Si donis?|Sub uel|En ac|Salo me|Quae sumus)\b/u;
  const found = T.load("bible").books.flatMap((b) => b.paras).filter((p) => cut.test(p.t)).map((p) => p.t.slice(0, 80));
  assert.deepStrictEqual(found, []);
});
