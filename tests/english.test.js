// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// bible/en/ and confessions/en/: the English beside each Latin verse and section (tools/english/).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const books = read("bible/books.json"), index = read("bible/en/index.json");

test("english: every verse has its English", () => {
  let have = 0, latin = 0;
  for (const b of books) {
    const la = read(`bible/${b.id}.json`).ch, en = read(`bible/en/${b.id}.json`);
    const keys = new Set(la.flatMap((vs, c) => vs.map(([v]) => `${c + 1}:${v}`)));
    const missing = [...keys].filter((k) => !en[k]);
    assert.deepEqual(missing, index.missing[b.id] || [], b.id);
    for (const k in en) assert.ok(keys.has(k), `${b.id} ${k} is no verse of the Latin`);
    latin += keys.size; have += keys.size - missing.length;
  }
  assert.equal(have, index.verses);
  assert.equal(latin, index.latin);
  assert.equal(have, latin);
});
test("english: no notes, verse numbers or references left in it", () => {
  for (const b of books) {
    const en = read(`bible/en/${b.id}.json`);
    for (const k in en) assert.ok(!/\d|\.\.\.|[[\]<>]|\s\s|^\s|\s$|Gutenberg/.test(en[k]), `${b.id} ${k}: ${en[k]}`);
  }
});
test("english: verses beside the Latin they translate, also where the two number them differently", () => {
  const at = (b, k) => read(`bible/en/${b}.json`)[k];
  assert.match(at("gn", "1:1"), /^In the beginning God created heaven, and earth\.$/);
  assert.match(at("ps", "22:1"), /The Lord ruleth me: and I shall want nothing/);
  assert.match(at("jac", "1:2"), /count it all joy/);
  assert.match(at("jdt", "4:17"), /^And they all begged of God/);           // Et ex toto corde suo omnes orabant Deum
  assert.match(at("1thes", "4:18"), /comfort ye one another/);              // Itaque consolamini invicem
  assert.match(at("ps", "115:10"), /^In the courts of the house of the Lord/);
  assert.match(at("ps", "9:22"), /retired afar off/);                       // Ut quid Domine recessisti longe
  assert.match(at("ps", "113:9"), /^Not to us, O Lord/);                    // Non nobis Domine
  assert.match(at("job", "25:2"), /^Power and terror are with him/);         // from the 1914 printing
  assert.match(at("gn", "3:15"), /she shall crush thy head/);               // a typing slip put right
});

const confEn = Array.from({ length: 13 }, (_, i) => read(`confessions/en/${i + 1}.json`));
test("english: every section of the Confessions has its English, and nothing else is there", () => {
  let n = 0;
  confEn.forEach((en, i) => {
    const latin = read(`confessions/${i + 1}.json`).caps.flatMap((cap) => cap.secs.map(([s]) => String(s)));
    assert.deepEqual(Object.keys(en), latin, `book ${i + 1}`);
    n += latin.length;
    for (const k in en) assert.ok(en[k].length > 100 && !/\d|\.\.\.|[[\]<>]|\s\s|^\s|\s$|Gutenberg/.test(en[k]), `${i + 1}.${k}: ${en[k]}`);
  });
  assert.equal(n, read("confessions/en/index.json").sections);
});
test("english: sections of the Confessions beside the Latin they translate", () => {
  const at = (b, s) => confEn[b - 1][s];
  assert.match(at(1, 1), /^Great art Thou, O Lord, and greatly to be praised/);
  assert.match(at(1, 27), /^Bear with me, my God/);                         // after the verse quoted in 26
  assert.match(at(2, 4), /^but I, poor wretch, foamed/);                    // Sed efferbui miser
  assert.match(at(7, 17), /^And I beheld the other things below Thee/);     // Et inspexi caetera infra te
  assert.match(at(8, 12), /^Thus with the baggage of this present world/);  // Ita sarcina saeculi
  assert.match(at(8, 29), /Take up and read/);                              // Tolle, lege
  assert.match(at(10, 38), /^Too late loved I Thee/);                       // Sero te amavi
  assert.match(at(10, 59), /^To wish, namely, to be feared and loved/);     // timeri et amari velle
  assert.match(at(13, 53), /so shall it be opened\. Amen\.$/);
  assert.match(at(3, 6), /malicious mirth/);                                // a typing slip put right
});
