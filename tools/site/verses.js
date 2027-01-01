// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Real verses for the word pages (collections/words.js): the Latin of the Vulgate with the Douay-Rheims
// English under it, each showing the page's word in use. A verse counts only where the popup, reading the
// word in that verse (sentence.js), takes it for the dictionary word the page is about, so the page for
// "I love" doesn't show a verse where the same letters are another word.
"use strict";
const fs = require("fs"), path = require("path");
const H = require("../breakdown/harness.js");
const M = require("../../marks.js"), P = require("../../popup.js"), S = require("../../sentence.js");
const Lk = require("../../lookup.js"), L = require("../../english.js");
const { norm } = require("../../engine.js");
M.setEngine(H.en); P.setEngine(H.en);

const MIN = 25, MAX = 130; // letters in a verse: long enough to be a sentence, short enough to read at a glance
const TRIES = 40; // verses read for a word before giving up
const json = (f) => JSON.parse(fs.readFileSync(path.join(H.ROOT, f), "utf8"));
const clean = (t) => t.replace(/<[^>]*>/g, " ").replace(/[\/\\\[\]]/g, " ").replace(/\s+/g, " ").trim();
const wordsOf = (t) => t.match(/\p{L}+/gu) || [];

let index = null; // a word's letters (norm) -> its verses, the easiest to read first
function load() {
  const all = [];
  for (const b of json("bible/books.json")) {
    const en = json(`bible/en/${b.id}.json`);
    json(`bible/${b.id}.json`).ch.forEach((vs, i) => vs.forEach(([v, raw]) => {
      const la = clean(raw), k = `${i + 1}:${v}`;
      // a whole sentence, with its English
      if (la.length < MIN || la.length > MAX || !en[k] || !/^\p{Lu}/u.test(la) || !/[.?!]$/.test(la) || /<[^>]*>/.test(raw)) return;
      all.push({ b, c: i + 1, v, k, raw, la, en: en[k] });
    }));
  }
  // the New Testament first, then the verses nearest to a comfortable length
  const rank = (x) => (x.b.testament === "NT" ? 0 : 25) + Math.abs(x.la.length - 60);
  all.sort((x, y) => rank(x) - rank(y));
  index = new Map();
  for (const x of all) for (const n of new Set(wordsOf(x.la).map(norm))) {
    if (!index.has(n)) index.set(n, []);
    index.get(n).push(x);
  }
}

// The popup can take a word for "you hear" where it is "heard" (his auditis, "having heard these things"). The
// translation shows it: a verb about me, you or us has that word in its English.
const WHO = { "1S": /\bI\b/, "2S": /\b(thou|thee|thy|you|ye)\b/i, "1P": /\b(we|us|our)\b/i, "2P": /\b(you|ye|your)\b/i };
const fits = (r, en) => {
  const a = (r.x && r.x.pos === "V" && r.x.a) || {}, who = /^(IND|SUB)$/.test(a.mood) && WHO[a.person + a.num];
  return !who || who.test(en);
};

const books = new Map();
const book = (id) => { if (!books.has(id)) books.set(id, { parse: json(`bible/parse/${id}.json`), tags: H.tagsFor("bible", id) }); return books.get(id); };
// what the popup says of each word of the verse that has these letters, where the translation agrees: [{ head, english }]
function readings(x, n) {
  if (!x.s) {
    const p = H.paraWords(x.raw);
    x.words = p.words;
    x.s = S.read(H.en, { ...p, pieces: book(x.b.id).parse[x.k], tags: (book(x.b.id).tags || {})[x.k] });
  }
  const out = [];
  x.words.forEach((w, at) => {
    if (norm(w) !== n) return;
    const res = P.readAs(H.en.analyze(w), x.s.popup(at));
    if (!res.length) return;
    const g = Lk.groupResults(res)[0], r = g.items.slice().sort((a, b) => b.score - a.score)[0];
    if (fits(r, x.en)) out.push({ head: (g.fam ? H.en.dictionaryForm(g.fam) : Lk.headword(r)).text, english: L.describe(r, H.en).english });
  });
  return out;
}

// Up to `max` verses for a word. forms: the spellings to look for, best first (the page's own, then, for a
// dictionary word, its other forms). head: the dictionary word it must be there. english: what the page says
// the form means; verses where it means just that come first.
// Returns [{ b, c, v, la, en, n }]: n, the letters of the word to point out.
function find(forms, head, english, max = 2) {
  if (!index) load();
  const good = [], fair = [], seen = new Set();
  const full = () => good.length >= max;
  for (const n of new Set(forms.map(norm))) {
    let tries = 0;
    for (const x of index.get(n) || []) {
      if (full() || tries >= TRIES) break;
      if (seen.has(x)) continue;
      tries++;
      const r = readings(x, n).find((y) => y.head === head);
      if (!r) continue;
      seen.add(x);
      // one verse to a book, so that the two differ
      if (good.some((y) => y.b === x.b)) continue;
      (!english || r.english === english ? good : fair).push({ b: x.b, c: x.c, v: x.v, la: x.la, en: x.en, n });
    }
    if (full() || (good.length + fair.length >= max)) break; // another form only where this one has too few
  }
  for (const y of fair) if (good.length < max && !good.some((g) => g.b === y.b)) good.push(y);
  return good.slice(0, max);
}

module.exports = { find, wordsOf };
