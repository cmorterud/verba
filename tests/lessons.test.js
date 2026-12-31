// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The grammar lessons (tools/lessons/data.js): every Latin piece is in the verse it names, and every
// question's answer fits what the site knows of the word: the dictionary's readings, and the verse's
// machine parse where there is one.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const T = require("./lib/texts.js");
const H = require("../tools/breakdown/harness.js");
const B = require("../breakdown.js"), E = require("../english.js");
const LESSONS = require("../tools/lessons/data.js");
const { verseText } = require("../tools/site/collections/lessons.js");

const books = new Map(T.load("bible").books.map((b) => [b.id, b]));
const verse = (ref) => {
  const [b, c, v] = ref.split("-"), p = books.get(b).paras.find((x) => x.k === `${c}:${v}`);
  assert.ok(p, `no verse ${ref}`);
  return p;
};
const inVerse = (ref, la) => assert.ok(verseText(verse(ref).t).includes(verseText(la)), `${ref} doesn't read “${la}”: ${verseText(verse(ref).t)}`);
const all = LESSONS.flatMap((l) => l.ask.map((q) => ({ l, q })));

test("lessons: ids are fit for addresses and used once", () => {
  const ids = LESSONS.map((l) => l.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z-]+$/);
});

test("lessons: every Latin piece is in its verse", () => {
  for (const l of LESSONS) for (const [ref, la] of l.eg) inVerse(ref, la);
  for (const { q } of all) inVerse(q.ref, q.la);
});

test("lessons: every question has one right answer among different ones", () => {
  for (const { l, q } of all) {
    assert.ok(q.options.length >= 2, `${l.id} ${q.ref}: one answer only`);
    assert.strictEqual(new Set(q.options).size, q.options.length, `${l.id} ${q.ref}: an answer twice`);
  }
});

test("lessons: every word a reader may not know is explained", () => {
  const bad = [], wordsOf = (t) => H.paraWords(verseText(t)).words.map((w) => w.toLowerCase());
  for (const { l, q } of all) {
    const la = wordsOf(q.la), help = q.words.flatMap(([w]) => wordsOf(w));
    const quoted = [...q.q.matchAll(/<i>(.*?)<\/i>/g)].flatMap((m) => wordsOf(m[1]));
    for (const w of la) if (w !== q.word.toLowerCase() && !help.includes(w) && !quoted.includes(w)) bad.push(`${l.id} ${q.ref}: ${w} isn't explained`);
    for (const w of help) if (!la.includes(w)) bad.push(`${l.id} ${q.ref}: ${w} isn't in the Latin`);
    if (help.includes(q.word.toLowerCase())) bad.push(`${l.id} ${q.ref}: the help gives away ${q.word}`);
  }
  assert.ok(!bad.length, bad.join("\n"));
});

test("lessons: the dictionary allows each answer", () => {
  const bad = [];
  for (const { l, q } of all) {
    const { rel, ...want } = q.check;
    if (!Object.keys(want).length) continue;
    const s = H.paraWords(verseText(q.la)), i = s.words.indexOf(q.word);
    assert.ok(i >= 0, `${l.id} ${q.ref}: no word ${q.word}`);
    const readings = B.readings(H.en, E, H.en.analyze(q.word));
    if (!readings.some((r) => Object.entries(want).every(([k, v]) => String(r[k]) === v))) bad.push(`${l.id} ${q.ref} ${q.word}: wants ${JSON.stringify(want)}, has ${JSON.stringify(readings.map(({ en, head, kind, ...r }) => r))}`);
  }
  assert.ok(!bad.length, bad.join("\n"));
});

test("lessons: the verse's parse gives each word the same job", () => {
  const parses = new Map(), bad = [];
  let checked = 0;
  for (const { l, q } of all) {
    if (!q.check.rel) continue;
    const [b, c, v] = q.ref.split("-"), f = path.join(T.ROOT, "bible", "parse", b + ".json");
    if (!parses.has(f)) parses.set(f, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);
    const pieces = parses.get(f) && parses.get(f)[`${c}:${v}`];
    if (!pieces) continue;
    const i = H.paraWords(verse(q.ref).t).words.indexOf(q.word), piece = pieces.find((x) => i >= x.w[0] && i <= x.w[1]);
    checked++;
    const got = piece && piece.t[i - piece.w[0]][1];
    if (!got || got.split(":")[0] !== q.check.rel) bad.push(`${l.id} ${q.ref} ${q.word}: the lesson says ${q.check.rel}, the parse ${got}`);
  }
  assert.ok(!bad.length, bad.join("\n"));
  assert.ok(checked >= 5, `only ${checked} questions checked against a parse`);
});
