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

test("lessons: the endings shown are the word's own, and fit what the question says of it", () => {
  const F = require("../tools/lessons/forms.js"), bad = [];
  const CASE = { NOM: "nominative", GEN: "genitive", DAT: "dative", ACC: "accusative", ABL: "ablative", VOC: "vocative" };
  for (const l of LESSONS) for (const [rows, at] of [...l.eg.map((e) => [F.example(e), e[0]]), ...l.ask.map((q) => [F.answer(l, q), q.ref, q])].map(([r, a, q]) => [r, { ref: a, q }])) {
    for (const r of rows) {
      if (r.end && !r.w.endsWith(r.end)) bad.push(`${l.id} ${at.ref}: ${r.w} doesn't end in -${r.end}`);
      if (/tive\) or /.test(r.says)) bad.push(`${l.id} ${at.ref}: ${r.w} is left open (${r.says}); say which in data.js (is)`);
      if (at.q && r.w === at.q.word && at.q.check && at.q.check.case && /tive\)/.test(r.says) && !r.says.includes(`(${CASE[at.q.check.case]})`)) bad.push(`${l.id} ${at.ref}: ${r.w} is ${at.q.check.case} in the question, but its row says ${r.says}`);
    }
  }
  assert.ok(!bad.length, bad.join("\n"));
  const voce = F.answer(LESSONS.find((l) => l.id === "matching"), LESSONS.find((l) => l.id === "matching").ask[1]);
  assert.deepStrictEqual(voce.map((r) => [r.w, r.end]), [["voce", "e"], ["magna", "a"]]);
  assert.deepStrictEqual(voce.map((r) => r.family.says), ["3rd declension", "describing word: with a “she” word, it uses 1st declension endings"]);
  assert.match(B.endsWhy(voce), /look different because they come from different declensions/);
  assert.ok(voce.every((r) => r.says.includes("ablative") && r.says.includes("“she”")));
});

test("lessons: an endings table says why words that match look the same or not", () => {
  const F = require("../tools/lessons/forms.js"), l = LESSONS.find((x) => x.id === "matching");
  const why = (rows) => B.endsWhy(rows);
  assert.match(why(F.example(l.eg[0])), /look different/, "pastor bonus: 3rd and 2nd");
  assert.match(why(F.example(l.eg[1])), /look the same/, "Mandatum novum: both 2nd");
  assert.match(why(F.answer(l, l.ask[4])), /^The 2nd and 4th declensions are different families, but they have the same ending here: -\u2060um\.$/, "fructum multum: 4th and 2nd");
  assert.match(why(F.example(l.eg[2])), /more than one ending/, "Omnis homo: both 3rd");
  assert.match(why(F.example(l.eg[3])), /more than one ending/, "omni carne: both 3rd");
  assert.match(why(F.rows("lc-2-20", "pastores glorificantes, et laudantes Deum", ["pastores", "laudantes"])), /^Both end in -\u2060es, because both use 3rd declension endings\.$/, "the table cuts laud-antes before its -ant-");
  assert.strictEqual(why(F.rows("gn-1-5", "lucem Diem")), "", "two nouns in one form need not go together");
  assert.strictEqual(why(F.rows("lc-1-42", "fructus ventris tui", ["fructus", "ventris"], { ventris: "GEN" })), "", "two cases don't match");
});

test("lessons: a describing word's row says why it uses the endings it does", () => {
  const F = require("../tools/lessons/forms.js"), rows = F.rows("jo-8-56", "diem meum");
  assert.ok(rows.every((r) => /a “he” word \(masculine\)$/.test(r.says)), "diem and meum settle each other: " + rows.map((r) => r.says).join(" | "));
  assert.deepStrictEqual(rows.map((r) => r.family.says), ["5th declension", "describing word: with a “he” word, it uses 2nd declension endings"]);
  for (const l of LESSONS) for (const e of l.eg) for (const r of F.example(e)) if (r.family) assert.doesNotMatch(r.family.says, /takes/);
});

test("lessons: a verb's row names its conjugation, where the ending depends on it", () => {
  const F = require("../tools/lessons/forms.js"), fam = (ref, la) => F.rows(ref, la).map((r) => (r.family ? r.family.says : ""));
  assert.deepStrictEqual(fam("ps-36-28", "amat"), ["1st conjugation"]);
  assert.deepStrictEqual(fam("mt-6-6", "videt"), ["2nd conjugation"]);
  assert.deepStrictEqual(fam("mt-21-26", "dicet"), ["3rd conjugation"]);
  assert.deepStrictEqual(fam("ps-54-18", "exaudiet"), ["4th conjugation"]);
  assert.deepStrictEqual(fam("gn-1-1", "creavit"), [""], "the finished past ends the same in all four");
  assert.deepStrictEqual(fam("jo-1-1", "erat"), [""], "esse follows none");
  const html = B.formsHTML(F.rows("ps-36-28", "Dominus amat iudicium"));
  assert.match(html, /data-term="conjugation"/);
  assert.match(html, /data-term="declension"/);
});
