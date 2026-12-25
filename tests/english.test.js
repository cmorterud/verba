// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// bible/en/, confessions/en/, prayers/en/ and summa/en/: the English beside each Latin verse, section and paragraph (tools/english/).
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

test("english: every line of the prayers has its English, and nothing else is there", () => {
  for (const p of read("prayers/index.json")) {
    const en = read(`prayers/en/${p.id}.json`);
    assert.deepEqual(Object.keys(en), read(`prayers/${p.id}.json`).lines.map(([n]) => String(n)), p.id);
    for (const k in en) assert.ok(en[k] && !/\d|\.\.\.|[[\]<>]|  |^\s|\s$/.test(en[k]), `${p.id} ${k}: ${en[k]}`);
  }
  assert.match(read("prayers/en/ave-maria.json")[1], /^Hail, Mary, full of grace/);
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

const summaIndex = read("summa/en/index.json");
const summaParts = ["ia", "iaiiae", "iiaiiae", "iiia"];
test("english: the Summa's paragraphs have their English, but for those listed, and nothing else is there", () => {
  let have = 0, latin = 0;
  for (const part of read("summa/index.json").parts.filter((p) => summaParts.includes(p.id))) for (const [q] of part.qs) {
    const la = read(`summa/${part.id}/${q}.json`), en = read(`summa/en/${part.id}-${q}.json`);
    const keys = [...(la.intro ? ["i"] : []), ...la.arts.flatMap((a) => a.secs.map(([k]) => `a${a.n}.${k}`))];
    const listed = keys.filter((k) => { const [a, s] = k === "i" ? ["", "i"] : k.slice(1).split(/\.(.*)/); return (summaIndex.missing[`${part.id}-${q}${a && "-" + a}`] || []).includes(s); });
    assert.deepEqual(keys.filter((k) => !en[k]), listed, `${part.id} ${q}`);
    for (const k in en) {
      assert.ok(keys.includes(k), `${part.id} ${q} ${k} is no paragraph of the Latin`);
      assert.ok(!/[<>_*]|\[\*|  |^\s|\s$|Gutenberg/.test(en[k]), `${part.id} ${q} ${k}: ${en[k]}`);
    }
    have += keys.length - listed.length; latin += keys.length;
  }
  assert.equal(have, summaIndex.sections);
  assert.equal(latin, summaIndex.latin);
  assert.ok(latin - have < 40, "paragraphs without English");
});
test("english: a reply of the Summa answers the same objection in both languages", () => {
  // where one of the two misprints the number, or leaves out a reply: read by hand
  const misprints = ["iaiiae-81-3-ad2", "iiaiiae-41-1-ad2", "iiaiiae-79-3-ad1", "iiia-50-3-ad3", "iiia-79-4-ad2"];
  const nth = ["primum", "secundum", "tertium", "quartum", "quintum"];
  for (const part of summaParts) for (const [q] of read("summa/index.json").parts.find((p) => p.id === part).qs) {
    const en = read(`summa/en/${part}-${q}.json`);
    for (const a of read(`summa/${part}/${q}.json`).arts) for (const [k, t] of a.secs) {
      const la = /^Ad (\w+)(?: ergo)? dicendum/.exec(t), e = /^Reply Obj\. (\d)\b/.exec(en[`a${a.n}.${k}`] || "");
      if (la && e && nth.includes(la[1]) && !misprints.includes(`${part}-${q}-${a.n}-${k}`)) assert.equal(+e[1], nth.indexOf(la[1]) + 1, `${part} ${q}, ${a.n}, ${k}`);
    }
  }
});
test("english: paragraphs of the Summa beside the Latin they translate, in the old printings' words", () => {
  const at = (q, k) => read(`summa/en/${q}.json`)[k];
  assert.match(at("ia-0", "i"), /^Because the doctor of Catholic Truth/);     // Quia catholicae veritatis doctor
  assert.match(at("ia-2", "a3.r"), /^I answer that, The existence of God can be proved in five ways/);
  assert.match(at("ia-76", "a3.o2"), /the embryo is an animal before it is a man/);   // left out of the transcription
  assert.match(at("iaiiae-94", "a2.r"), /good is to be done and ensued/);
  assert.match(at("iiaiiae-0", "i"), /^After the general treatise of virtues and vices/);   // the same
  assert.match(at("iiaiiae-184", "a5.ad2"), /intention of reaching perfection\.$/);
  assert.ok(!at("iiaiiae-184", "a5.ad3"));                                    // added in 1934
  assert.match(at("iiaiiae-187", "a1.r"), /The opinion of these persons is confuted/);   // reworded in 1934
  assert.match(at("iiia-1", "a1.sc"), /^On the contrary, It would seem most fitting/);
});

test("the Summa's references: none is left without a place in a dated printing", () => {
  assert.deepEqual(read("tools/english/summa-references-left.json"), []);
  for (const [at, ref, [scan, leaf], how, printed, note] of read("tools/english/summa-references-read.json")) {
    assert.ok(scan && leaf > 0, `${at}: the scan and the leaf`);
    assert.ok(["printed", "footnote", "misprint"].includes(how), at);
    if (how !== "printed") assert.ok(printed, `${at} ${ref}: how it is printed`);
    if (how === "misprint") assert.ok(note, `${at} ${ref}: how the right number was checked`);
  }
});
