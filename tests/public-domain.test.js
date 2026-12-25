// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The public domain page (tools/site/collections/public-domain.js) must name the same books, years
// and pages as the records the texts were built from.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const { BOOKS, photo } = require("../tools/site/collections/public-domain.js");
const ROOT = path.join(__dirname, "..");
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const roman = (s) => [...s].map((c) => ({ M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 })[c]).reduce((n, v, i, a) => n + (v < (a[i + 1] || 0) ? -v : v), 0);

test("public domain: every book is older than 1931, and its Roman numerals say the same year", () => {
  for (const b of Object.values(BOOKS).flat()) {
    assert.ok(b[1] < 1931, `${b[2]}: ${b[1]}`);
    if (b[4]) assert.strictEqual(roman(b[4]), b[1], b[2]);
  }
});
test("public domain: the Latin books are the scans the texts were read from, at their title pages", () => {
  const SOURCES = { bible: "vulgate/scan-manifest", confessions: "confessions-1837/manifest", prayers: "prayers/manifest", prayersBreviary: "prayers-breviary/manifest", prayersMissal: "prayers-missal/manifest", prayersRaccolta: "prayers-raccolta/manifest", summa: "aquinas-st/scan-manifest", scg: "aquinas-scg/scan-manifest" };
  for (const [key, file] of Object.entries(SOURCES)) {
    const m = JSON.parse(src(`sources/${file}.json`));
    const items = m.scan.volumes || [m.scan.identifier];
    const titles = m.pages.filter((p) => p.role === "title").map((p) => [items[p.volume || 0], p.leaf % 10000]);
    assert.deepStrictEqual(BOOKS[key].map((b) => [b[2], b[3]]), titles, key);
    const years = m.edition.volumes ? m.edition.volumes.map((v) => v.year_expected) : [m.edition.year];
    assert.deepStrictEqual(BOOKS[key].map((b) => b[1]), years, key);
  }
});
test("public domain: the English books are the ones tools/english/README.md compares the text with", () => {
  const readme = src("tools/english/README.md");
  for (const b of [...BOOKS.confessionsEn, ...BOOKS.summaEn]) assert.ok(readme.includes(photo(b)), photo(b));
  for (const b of BOOKS.bibleEn) assert.ok(readme.includes(`https://archive.org/details/${b[2]})`), b[2]);
});
