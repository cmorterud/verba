// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The reader the texts share (reader.js), over the real books: Previous and Next walk every
// chapter in order and back, a chapter's name and address lead back to it, every chapter has its
// file, and an address that names no chapter opens one that exists.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const T = require("./lib/texts.js");
const R = require(path.join(T.ROOT, "reader.js"));
const S = require(path.join(T.ROOT, "site.js"));

const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(T.ROOT, f), "utf8"));
const COUNT = { bible: 1334, confessions: 13, prayers: 13, talks: 10, summa: 615, scg: 455 };
const text = (name) => { const t = R.TEXTS.find((x) => x.text === name); return { t, books: t.books(readJSON(t.index)) }; };

for (const name of Object.keys(COUNT)) {
  const { t, books } = text(name);
  const all = books.flatMap((b) => b.chs.map((c) => ({ b: b.id, c })));
  test(`${name}: Previous and Next walk every chapter and stop at the ends`, () => {
    assert.strictEqual(all.length, COUNT[name]);
    let at = all[0], n = 1;
    assert.strictEqual(R.step(books, at.b, at.c, -1), null);
    for (let to; (to = R.step(books, at.b, at.c, 1)); at = to, n++) assert.deepStrictEqual(R.step(books, to.b, to.c, -1), at);
    assert.strictEqual(n, all.length);
  });
  test(`${name}: a chapter's name and address lead back to it, and its file is there`, () => {
    for (const { b, c } of all) {
      const at = R.placeOf(t, S.parseRoute(...S.routeURL(R.nameOf(t, b, c)).split("#"), ""));
      assert.strictEqual(String(at.b), String(b));
      if (!t.flat) assert.strictEqual(at.c, c);
      assert.strictEqual(at.mark, undefined);
      const s = R.settle(t, books, at.b, t.flat ? 0 : at.c);
      assert.deepStrictEqual([s.book.id, s.c, s.moved], [b, c, false]);
      assert.ok(fs.existsSync(path.join(T.ROOT, t.file(b, c))), t.file(b, c));
      assert.ok(t.docTitle(s.book.entry, c).endsWith("| Verba"));
    }
  });
  test(`${name}: an address that names no chapter opens one that exists`, () => {
    for (const [b, c] of [["zz", 1], [books[0].id, 9999], [books[0].id, -1]]) {
      const s = R.settle(t, books, b, c);
      assert.ok(s.book.chs.includes(s.c), `${b} ${c}`);
    }
  });
}
test("places: a mark is read from the name, and other texts' names are not this one's", () => {
  const t = (n) => text(n).t;
  assert.deepStrictEqual(R.placeOf(t("bible"), "bible-lc-1-28"), { b: "lc", c: 1, mark: "28" });
  assert.deepStrictEqual(R.placeOf(t("confessions"), "conf-10-38"), { b: "10", c: undefined, mark: "38" });
  assert.deepStrictEqual(R.placeOf(t("confessions"), "confessions"), { b: undefined, c: undefined, mark: undefined });
  assert.strictEqual(R.placeOf(t("summa"), "scg-1-13"), null);
  assert.strictEqual(R.placeOf(t("bible"), "gratia"), null);
  assert.deepStrictEqual(R.placeOf(t("prayers"), "prayer-ave-maria-2"), { b: "ave-maria", c: undefined, mark: "2" });
  assert.strictEqual(R.placeOf(t("prayers"), "prayer-book"), null);
});
test("prayers: site.js knows every prayer in prayers/index.json, and no other", () => {
  assert.deepStrictEqual([...S.PRAYERS].sort(), readJSON("prayers/index.json").map((p) => p.id).sort());
});
test("Contra Gentiles: the second of two chapters printed as one opens the first (III 6 is III 5-6)", () => {
  const { t, books } = text("scg");
  const s = R.settle(t, books, 3, 6);
  assert.deepStrictEqual([s.book.id, s.c, s.moved], [3, 5, true]);
});
