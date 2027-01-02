// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The checks behind tests/texts.test.js and tests/scan-maps.test.js. Each check returns what it
// finds as { check: { "<text>/<book>": ["what, where", ...] } }; the tests compare that with
// tests/known-issues.json, which counts what was already there when the check was added, so a
// change fails only when it makes something worse (see tests/known-issues.js).
"use strict";
const fs = require("fs"), path = require("path");
const T = require("./texts.js");

function collector() {
  const out = {};
  const add = (check, bucket, detail) => {
    const c = (out[check] = out[check] || {});
    (c[bucket] = c[bucket] || []).push(detail);
  };
  return { out, add };
}
const LETTERS = /\p{L}/u;

// ---------- the texts ----------
// What the readers show must be whole: every chapter and article the indexes promise, numbered
// in order, no empty or broken-off paragraphs, and none of the OCR's leftovers glued into the words.
const CHECKS = {
  "count": "a book, question or chapter has a different number of chapters, articles or paragraphs than its index says",
  "numbering": "verses, sections or articles are not numbered 1, 2, 3... in order",
  "duplicate-key": "two paragraphs of one page have the same key (the scan maps and links can't tell them apart)",
  "orphan-file": "a text file that no index lists (the site never shows it)",
  "empty-paragraph": "a verse, section or paragraph with no words",
  "empty-article": "an article of the Summa with no sections",
  "fragment": "a paragraph of one or two words in a prose text: a piece broken off its neighbor",
  "glued-note-letter": "a capital inside a word (eEt, hQui): a footnote letter or a misread letter glued to the word",
  "digit-in-word": "digits touching a word (4Abel, volu24): a note or verse number glued to the word",
  "stray-symbol": "a character the printed texts don't use (^, ~, digits in the Bible)",
  "markup": "unbalanced reader markup: a <label> or a [poetry] bracket that isn't closed",
  "title": "an empty title, or one with letters run together around a full stop (De.deiperefectione)",
};
// characters any text may use besides letters and spaces; the reader's markup is < > / \ [ ]
const ALLOWED = ".,;:?!'\"()-–—«»“”‘’*&†<>/\\[]";
const PROSE = new Set(["confessions", "talks", "summa", "scg"]);

function textIssues(names = T.NAMES) {
  const { out, add } = collector();
  for (const name of names) {
    const text = T.load(name);
    for (const b of text.books) {
      const at = `${name}/${b.id}`;
      // keys
      const seen = new Set();
      for (const p of b.paras) {
        if (seen.has(p.k)) add("duplicate-key", at, p.k);
        seen.add(p.k);
      }
      // paragraphs
      for (const p of b.paras) {
        const where = `${p.k}`;
        const w = T.words(p.t);
        if (!w.length) { add("empty-paragraph", at, `${where} ${JSON.stringify(p.t)}`); continue; }
        if (PROSE.has(name) && !p.title && w.length < 3) add("fragment", at, `${where} ${JSON.stringify(p.t)}`);
        for (const x of w) if (/\p{Ll}\p{Lu}/u.test(x)) add("glued-note-letter", at, `${where} ${x}`);
        for (const m of p.t.matchAll(/\p{L}+\d+\p{L}*|\d+\p{L}+/gu)) add("digit-in-word", at, `${where} ${m[0]}`);
        // (digits touching a word are counted once, above)
        for (const c of p.t.replace(/\p{L}+\d+\p{L}*|\d+\p{L}+/gu, " ")) {
          if (LETTERS.test(c) || /\s/.test(c) || ALLOWED.includes(c)) continue;
          if (/\d/.test(c) && name !== "bible") continue;
          add("stray-symbol", at, `${where} ${JSON.stringify(c)}`);
        }
        const bare = p.t.replace(/<[^<>]*>/g, "");
        if (/[<>]/.test(bare)) add("markup", at, `${where} unclosed <label>`);
      }
      if (name === "bible") bibleBook(b, at, add);
      if (name === "confessions") confBook(b, at, add);
      if (name === "prayers") prayer(b, at, add);
      if (name === "talks") talkPart(b, at, add);
      if (name === "summa") summaQuestion(b, at, add);
      if (name === "scg") scgChapter(b, at, add);
    }
    orphans(text, add);
  }
  return out;
}

function bibleBook(b, at, add) {
  const chs = b.data.ch;
  if (chs.length !== b.entry.chapters) add("count", at, `${chs.length} chapters, books.json says ${b.entry.chapters}`);
  chs.forEach((verses, i) => {
    if (!verses.length) add("count", at, `chapter ${i + 1} has no verses`);
    verses.forEach(([v], j) => { if (v !== j + 1) add("numbering", at, `${i + 1}:${v} is verse ${j + 1} of the chapter`); });
    // [ ... ] marks poetry; it may span verses but not chapters, and doesn't nest
    let depth = 0, bad = false;
    for (const [, t] of verses) for (const c of t.replace(/<[^<>]*>/g, "")) {
      if (c === "[") depth++;
      if (c === "]") depth--;
      if (depth < 0 || depth > 1) bad = true;
    }
    if (bad || depth) add("markup", at, `chapter ${i + 1}: [poetry] brackets don't pair up`);
  });
}
function confBook(b, at, add) {
  const caps = b.data.caps;
  if (b.entry.chapters != null && caps.length !== b.entry.chapters) add("count", at, `${caps.length} chapters, books.json says ${b.entry.chapters}`);
  const secs = caps.flatMap((c) => c.secs);
  if (b.entry.sections != null && secs.length !== b.entry.sections) add("count", at, `${secs.length} sections, books.json says ${b.entry.sections}`);
  caps.forEach((c, i) => {
    if (c.n !== i + 1) add("numbering", at, `chapter ${c.n} is chapter ${i + 1} of the book`);
    if (!c.secs.length) add("count", at, `chapter ${c.n} has no sections`);
    if (c.title != null && !LETTERS.test(c.title)) add("title", at, `chapter ${c.n} ${JSON.stringify(c.title)}`);
  });
  secs.forEach(([s], j) => { if (j && s !== secs[j - 1][0] + 1) add("numbering", at, `section ${s} follows ${secs[j - 1][0]}`); });
}
function prayer(b, at, add) {
  const d = b.data;
  if (d.lines.length !== b.entry.lines) add("count", at, `${d.lines.length} lines, prayers/index.json says ${b.entry.lines}`);
  if (d.id !== b.id) add("count", at, `the file says it is ${d.id}`);
  d.lines.forEach(([n], i) => { if (n !== i + 1) add("numbering", at, `line ${n} is line ${i + 1} of the prayer`); });
  for (const t of [b.entry.la, b.entry.en, d.about]) if (!t || !LETTERS.test(t)) add("title", at, JSON.stringify(t));
}
function talkPart(b, at, add) {
  const [n, label, title, nParas] = b.entry, d = b.data;
  if (d.paras.length !== nParas) add("count", at, `${d.paras.length} paragraphs, talks/index.json says ${nParas}`);
  if (d.talk !== b.talk.id || d.n !== n || d.label !== label || d.title !== title) add("count", at, `the file says it is ${d.talk} ${d.n}, ${d.label} ${d.title}`);
  if (!LETTERS.test(title) && !(title === "" && (label || n === 1))) add("title", at, JSON.stringify(title)); // (a heading alone, and an opening, have none)
}
function badTitle(t) {
  return !t || !LETTERS.test(t) || /\p{L}[.,;:]\p{L}/u.test(t) || /\d/.test(t);
}
function summaQuestion(b, at, add) {
  const [q, title, nArts] = b.entry, d = b.data;
  if (d.arts.length !== nArts) add("count", at, `${d.arts.length} articles, summa/index.json says ${nArts}`);
  if (d.q !== q || d.part !== b.part.id) add("count", at, `the file says it is ${d.part} q. ${d.q}`);
  if (q && badTitle(title)) add("title", at, `question ${JSON.stringify(title)}`);
  d.arts.forEach((a, i) => {
    if (a.n !== i + 1) add("numbering", at, `article ${a.n} is article ${i + 1} of the question`);
    if (!a.secs.length) add("empty-article", at, `article ${a.n}`);
    if (a.title != null && a.title !== "" && badTitle(a.title)) add("title", at, `article ${a.n} ${JSON.stringify(a.title)}`);
  });
}
function scgChapter(b, at, add) {
  const [ch, title, nParas] = b.entry, d = b.data;
  if (d.paras.length !== nParas) add("count", at, `${d.paras.length} paragraphs, scg/index.json says ${nParas}`);
  if (d.book !== b.book.n || d.ch !== ch) add("count", at, `the file says it is book ${d.book} chapter ${d.ch}`);
  if (badTitle(title)) add("title", at, `chapter ${JSON.stringify(title)}`);
}
// files in the text's folders that no index lists
function orphans(text, add) {
  const listed = new Set();
  let dirs = [];
  if (text.name === "bible") { dirs = ["bible"]; text.books.forEach((b) => listed.add(`bible/${b.id}.json`)); listed.add("bible/books.json"); }
  if (text.name === "confessions") { dirs = ["confessions"]; text.books.forEach((b) => listed.add(`confessions/${b.id}.json`)); listed.add("confessions/books.json"); }
  if (text.name === "prayers") { dirs = ["prayers"]; text.books.forEach((b) => listed.add(`prayers/${b.id}.json`)); listed.add("prayers/index.json"); }
  if (text.name === "talks") { dirs = ["talks", ...text.index.talks.map((x) => `talks/${x.id}`)]; text.books.forEach((b) => listed.add(`talks/${b.talk.id}/${b.entry[0]}.json`)); listed.add("talks/index.json"); }
  if (text.name === "summa") { dirs = text.index.parts.map((p) => `summa/${p.id}`); text.books.forEach((b) => listed.add(`summa/${b.part.id}/${b.entry[0]}.json`)); }
  if (text.name === "scg") { dirs = text.index.books.map((x) => `scg/${x.n}`); text.books.forEach((b) => listed.add(`scg/${b.book.n}/${b.entry[0]}.json`)); }
  for (const dir of dirs) {
    for (const f of fs.readdirSync(path.join(T.ROOT, dir))) {
      const rel = `${dir}/${f}`;
      if (f.endsWith(".json") && !listed.has(rel)) add("orphan-file", text.name, rel);
    }
  }
}

// ---------- the scan maps ----------
// <text>/scan/index.json lists the scans of the printed edition; <text>/scan/<scan>/<book>.json
// places each word of a paragraph on a page: words[key][i] = [leaf, x0, y0, x1, y1, reading?, fix?]
// for the i-th word, or null where it couldn't be placed. The popup crops the page image around it.
const SCAN_CHECKS = {
  "scan-index": "a scan in <text>/scan/index.json is missing something the popup needs, or has no maps",
  "map-file": "a map for a book, question or chapter the text doesn't have, or one that names another",
  "map-key": "a map places words of a paragraph the text doesn't have",
  "map-count": "a map places more words than the paragraph has, or (for an exact map of the primary scan) a different number",
  "map-coverage": "a paragraph of the text that the primary scan's map doesn't place at all",
  "map-page": "a word placed on a page the scan doesn't list (the popup can't crop it)",
  "map-box": "a word's box is empty or lies outside its page",
  "map-volume": "a word placed in a volume (tome) the scan doesn't list",
};
function scanIssues(names = T.NAMES) {
  const { out, add } = collector();
  for (const name of names) {
    const text = T.load(name);
    const byId = new Map(text.books.map((b) => [b.id, b]));
    const counts = new Map(text.books.map((b) => [b.id, new Map(b.paras.map((p) => [p.k, T.words(p.t).length]))]));
    const idx = T.readJSON(`${name}/scan/index.json`);
    if (idx.text !== name) add("scan-index", name, `index.json says text ${JSON.stringify(idx.text)}`);
    if (!idx.scans || !idx.scans.length) add("scan-index", name, "no scans");
    const listed = new Set((idx.scans || []).map((x) => x.id));
    for (const f of fs.readdirSync(path.join(T.ROOT, name, "scan"), { withFileTypes: true }))
      if (f.isDirectory() && !listed.has(f.name)) add("scan-index", name, `${f.name} has maps but isn't listed, so the popup never shows it`);
    (idx.scans || []).forEach((scan, n) => {
      const sat = `${name}/${scan.id}`;
      for (const k of ["id", "cite", "page_url", "image", "pages"]) if (!scan[k]) add("scan-index", sat, `no ${k}`);
      if (n === 0 && scan.role !== "primary") add("scan-index", sat, "the first scan isn't the primary one");
      if (scan.volumes && !scan.leaf_base) add("scan-index", sat, "volumes but no leaf_base");
      const dir = path.join(T.ROOT, name, "scan", scan.id);
      if (!fs.existsSync(dir)) { add("scan-index", sat, "no folder of maps"); return; }
      const pages = scan.pages || {};
      const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
      if (!files.length) add("scan-index", sat, "no maps");
      if (scan.books && scan.books.slice().sort().join() !== files.map((f) => f.slice(0, -5)).sort().join()) add("scan-index", sat, "books doesn't name the maps it has");
      const mapped = new Set();
      for (const f of files) {
        const bookId = f.slice(0, -5), at = `${sat}/${bookId}`;
        const m = T.readJSON(`${name}/scan/${scan.id}/${f}`);
        const book = byId.get(bookId);
        if (!book) { add("map-file", sat, `${f}: no such ${name === "bible" ? "book" : name === "summa" ? "question" : name === "scg" ? "chapter" : name === "prayers" ? "prayer" : name === "talks" ? "part" : "book"}`); continue; }
        if (m.book !== bookId || m.source !== scan.id) add("map-file", at, `the file says ${m.source}/${m.book}`);
        mapped.add(bookId);
        const cnt = counts.get(bookId);
        for (const [k, boxes] of Object.entries(m.words || {})) {
          if (!cnt.has(k)) { add("map-key", at, k); continue; }
          const nw = cnt.get(k);
          if (boxes.length > nw || (n === 0 && m.exact && boxes.length !== nw)) add("map-count", at, `${k}: ${boxes.length} boxes for ${nw} words`);
          boxes.forEach((e, i) => {
            if (!e) return;
            const pg = pages[e[0]];
            if (!pg) { add("map-page", at, `${k} word ${i + 1}: page image ${e[0]}`); return; }
            const [pw, ph] = pg;
            if (!(e[1] < e[3] && e[2] < e[4]) || e[1] < 0 || e[2] < 0 || e[3] > pw || e[4] > ph) add("map-box", at, `${k} word ${i + 1}: [${e.slice(0, 5)}] on a ${pw}x${ph} page`);
            if (scan.volumes && !scan.volumes[Math.floor(e[0] / scan.leaf_base)]) add("map-volume", at, `${k} word ${i + 1}: page image ${e[0]}`);
          });
        }
        if (n === 0) {
          for (const p of book.paras) if (!(p.k in (m.words || {})) && cnt.get(p.k) > 0) add("map-coverage", at, p.k);
        }
      }
      if (n === 0) for (const b of text.books) if (!mapped.has(b.id)) add("map-coverage", sat, `${b.id}: no map`);
    });
  }
  return out;
}

module.exports = { CHECKS, SCAN_CHECKS, textIssues, scanIssues };
