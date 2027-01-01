// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What a reader trips over: the OCR's slips that tests/lib/checks.js can't see from the letters
// alone, found with the dictionary the popup uses. A word broken at the end of a printed line and
// left in two pieces (sum- mitate, pec catum), a word printed twice (est est), and a word the
// popup can't look up at all ("Not in the dictionary"), usually a misread letter (guartum, cst).
// Each check returns { check: { "<text>/<book>": ["what, where", ...] } } like checks.js; the
// counts the texts already had are kept in tests/known-issues.json ("reading"), so a change fails
// only where it adds to them (tests/reading.test.js).
"use strict";
const path = require("path");
const T = require("./texts.js");
const Engine = require(path.join(T.ROOT, "engine.js"));

const CHECKS = {
  "hyphen-left": "a word broken at the end of a printed line, with its hyphen still in the text (sum- mitate)",
  "split-word": "a word in two pieces that together are one word the dictionary knows (pec catum, in tellectus)",
  "doubled-word": "the same word twice in a row with nothing between (est est): often a line read twice",
  "unknown-word": "a lower-case word of four letters or more that the popup can't look up (guartum, sscundum)",
};

// Roman numerals (cap. xiv, art. iv) and the abbreviations of the references (Ethic., dist.) are
// not words to look up.
const ROMAN = /^(?=[mdclxvi]+$)m{0,4}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i;
// two abbreviations Aquinas's talks use in a reference: vers. 48 (verse), Luc. 18 (Luke)
const ABBR = /^(vers|luc)$/i;

let engine = null;
const known = new Map();
function isWord(w) {
  if (!known.has(w)) {
    engine = engine || new Engine(require(path.join(T.ROOT, "data.json")));
    known.set(w, engine.analyze(w).length > 0);
  }
  return known.get(w);
}

function readingIssues(names = T.NAMES) {
  const out = {};
  const add = (check, bucket, detail) => {
    const c = (out[check] = out[check] || {});
    (c[bucket] = c[bucket] || []).push(detail);
  };
  for (const name of names) {
    for (const b of T.load(name).books) {
      const at = `${name}/${b.id}`;
      for (const p of b.paras) {
        const plain = p.t.replace(/<[^<>]*>/g, " ");
        for (const m of plain.matchAll(/(\p{L}+)-\s+(\p{Ll}+)/gu)) add("hyphen-left", at, `${p.k} ${m[0]}`);
        for (const m of plain.matchAll(/(?<!\p{L})(\p{L}{2,})\s+(\p{L}+)(?!\p{L})/gu)) {
          if (m[1].toLowerCase() === m[2].toLowerCase()) add("doubled-word", at, `${p.k} ${m[0]}`);
        }
        const w = T.words(p.t);
        for (let i = 0; i < w.length; i++) {
          const a = w[i], z = w[i + 1];
          if (ABBR.test(a) && p.t.includes(a + ".")) continue;
          if (/^\p{Ll}{4,}$/u.test(a) && !ROMAN.test(a) && !isWord(a)) add("unknown-word", at, `${p.k} ${a}`);
          // the second piece starts in lower case and is not a numeral; one piece at least isn't a
          // word by itself (or is a lower-case scrap of three letters or less), and joined they are one
          if (!z || !/^\p{Ll}{2,}$/u.test(z) || ROMAN.test(z) || ROMAN.test(a)) continue;
          const aBad = !isWord(a) && (/^\p{Ll}/u.test(a) || a.length <= 3);
          if ((aBad || !isWord(z)) && isWord(a + z)) add("split-word", at, `${p.k} ${a} ${z}`);
        }
      }
    }
  }
  return out;
}

module.exports = { CHECKS, readingIssues, isWord };
