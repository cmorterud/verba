// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The site's six texts as the readers draw them: every paragraph (verse, section, article part,
// paragraph) with the key the reader gives it (data-k) and the number of tappable words in it,
// counted by site.js itself, so the tests and the scan maps count words the way the page does.
"use strict";
const fs = require("fs"), path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
const S = require(path.join(ROOT, "site.js"));
const norm = require(path.join(ROOT, "engine.js")).norm;

// the tappable words of a paragraph, as the reader draws them (<span class="w">)
function words(t) {
  const html = S.verseHTML(norm, t, false)[0];
  return [...html.matchAll(/<span class="w">([^<]*)<\/span>/g)].map((m) => m[1]);
}

// Each text: { name, books: [{ id, paras: [{ k, t }], ... }] }. `book` is the name the scan maps
// use for the file (bible/scan/<source>/<book>.json): a Bible book, a Confessions book, a prayer, a Summa
// question (<part>-<q>), a Contra Gentiles chapter (<book>-<ch>), a part of a talk (<talk>-<n>).
function bible(readJSON) {
  const index = readJSON("bible/books.json");
  const books = index.map((b) => {
    const d = readJSON(`bible/${b.id}.json`);
    const paras = [];
    d.ch.forEach((verses, i) => verses.forEach(([v, t]) => paras.push({ k: `${i + 1}:${v}`, t, ch: i + 1, v })));
    return { id: b.id, entry: b, data: d, paras };
  });
  return { name: "bible", index, books };
}
function confessions(readJSON) {
  const index = readJSON("confessions/books.json");
  const books = index.map((b) => {
    const d = readJSON(`confessions/${b.id}.json`);
    const paras = [];
    if (d.summary) paras.push({ k: "sum", t: d.summary });
    for (const cap of d.caps) {
      if (cap.title) paras.push({ k: "t" + cap.n, t: cap.title, title: true });
      for (const [s, t] of cap.secs) paras.push({ k: String(s), t, cap: cap.n });
    }
    return { id: b.id, entry: b, data: d, paras };
  });
  return { name: "confessions", index, books };
}
function prayers(readJSON) {
  const index = readJSON("prayers/index.json");
  const books = index.map((entry) => {
    const d = readJSON(`prayers/${entry.id}.json`);
    return { id: entry.id, entry, data: d, paras: d.lines.map(([n, t]) => ({ k: String(n), t })) };
  });
  return { name: "prayers", index, books };
}
function summa(readJSON) {
  const index = readJSON("summa/index.json");
  const books = [];
  for (const part of index.parts) {
    for (const entry of part.qs) {
      const q = entry[0];
      const d = readJSON(`summa/${part.id}/${q}.json`);
      const paras = [];
      if (d.intro) paras.push({ k: "i", t: d.intro });
      for (const a of d.arts) for (const [key, t] of a.secs) paras.push({ k: `a${a.n}.${key}`, t, art: a.n });
      books.push({ id: `${part.id}-${q}`, part, entry, data: d, paras });
    }
  }
  return { name: "summa", index, books };
}
function scg(readJSON) {
  const index = readJSON("scg/index.json");
  const books = [];
  for (const book of index.books) {
    for (const entry of book.chs) {
      const d = readJSON(`scg/${book.n}/${entry[0]}.json`);
      books.push({ id: `${book.n}-${entry[0]}`, book, entry, data: d, paras: d.paras.map((t, i) => ({ k: "p" + (i + 1), t })) });
    }
  }
  return { name: "scg", index, books };
}

// Aquinas's talks; the words over a part are tappable too ("t"), where it has any
function talks(readJSON) {
  const index = readJSON("talks/index.json");
  const books = [];
  for (const talk of index.talks) {
    for (const entry of talk.chs) {
      const d = readJSON(`talks/${talk.id}/${entry[0]}.json`);
      books.push({ id: `${talk.id}-${entry[0]}`, talk, entry, data: d, paras: [...(d.title ? [{ k: "t", t: d.title, title: true }] : []), ...d.paras.map((t, i) => ({ k: "p" + (i + 1), t }))] });
    }
  }
  return { name: "talks", index, books };
}

const LOADERS = { bible, confessions, prayers, talks, summa, scg };
const cache = new Map();
function load(name) {
  if (!cache.has(name)) cache.set(name, LOADERS[name](readJSON));
  return cache.get(name);
}
// the same, with the files read by `read(rel)`: another version of the text (tools/carry.js)
const loadWith = (name, read) => LOADERS[name](read);

module.exports = { ROOT, readJSON, S, norm, words, load, loadWith, NAMES: Object.keys(LOADERS) };
