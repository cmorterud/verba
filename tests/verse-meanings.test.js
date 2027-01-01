// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// verse-meanings.json: each place still holds the word it names, and the popup shows the meaning there
// and nowhere else.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const T = require("./lib/texts.js");

const ROOT = T.ROOT;
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const P = require(path.join(ROOT, "popup.js"));
const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);
P.setEngine(en);
const B = require(path.join(ROOT, "breakdown.js"));
const S = require(path.join(ROOT, "sentence.js"));
const { places } = require(path.join(ROOT, "verse-meanings.json"));
const big = (html) => /<p class="pbig">(.*?)<\/p>/.exec(html)[1];

test("each place holds the word it names, and its popup shows the note", () => {
  for (const [file, verses] of Object.entries(places)) {
    const [name, id] = file.split("/"), book = T.load(name).books.find((b) => b.id === id);
    // the prayers' tags say which reading each word has (prayers/tags/, talks/tags/); the popup needs them to find the word's meaning
    const tags = name === "prayers" || name === "talks" ? require(path.join(ROOT, name, "tags", id + ".json")) : {};
    for (const [k, words] of Object.entries(verses)) {
      const text = book.paras.find((p) => p.k === k).t;
      for (const [i, m] of Object.entries(words)) {
        assert.equal(T.words(text)[i], m.word, `${file} ${k} word ${i}`);
        const html = P.popHTML(m.word, { tag: (tags[k] || {})[i], place: m }, true);
        assert.ok(m.mean || m.note, `${file} ${k} ${m.word}: nothing to show`);
        if (m.mean) assert.ok(html.includes(`“${m.mean}” fits better`), `${file} ${k} ${m.word}`);
        if (m.note) assert.ok(html.includes(B.noteHTML(m.note)), `${file} ${k} ${m.word}`);
      }
    }
  }
});

test("abiit: walked in Psalm 1:1, went elsewhere", () => {
  assert.match(big(P.popHTML("abiit", { place: places["bible/ps"]["1:1"][4] }, true)), /walked/);
  assert.match(big(P.popHTML("abiit", null, true)), /he\/she\/it went/);
});

test("quæ in Matthew 28:1: the popup and the breakdown don't say it stands for Vespere", () => {
  const words = T.words(require(path.join(ROOT, "bible/mt.json")).ch[27][0][1]);
  const pieces = require(path.join(ROOT, "bible/parse/mt.json"))["28:1"], verse = places["bible/mt"]["28:1"];
  const here = S.read(en, { words, punct: words.map((w, i) => (i === words.length - 1 ? "." : "")), pieces }).popup(3);
  assert.match(P.popHTML("quæ", here, true), /stands for <b lang="la">Vespere/); // what the parse says
  const html = P.popHTML("quæ", { ...here, place: verse[3] }, true);
  assert.doesNotMatch(html, /Vespere/);
  assert.match(html, /stands for “day”/);
  assert.match(html, /nominative.* singular/);
  const parts = B.addNotes(B.fromParse(pieces[0], words), verse);
  const bd = B.order(parts).map((x, k) => B.html(parts, words, k + 1)).find((h) => /<mark>[^<]*quæ/.test(h));
  assert.doesNotMatch(bd, /(More about|goes with) <i lang="la">Vespere/);
  assert.match(bd, /stands for “day”/);
});

test("in quo in Romans 5:12: the popup and the breakdown give all three readings and pick none", () => {
  const words = T.words(require(path.join(ROOT, "bible/rom.json")).ch[4].find((x) => x[0] === 12)[1]);
  const pieces = require(path.join(ROOT, "bible/parse/rom.json"))["5:12"], verse = places["bible/rom"]["5:12"];
  const here = S.read(en, { words, punct: words.map((w, i) => (i === words.length - 1 ? "." : "")), pieces }).popup(22);
  const html = P.popHTML("quo", { ...here, place: verse[22] }, true);
  const parts = B.addNotes(B.fromParse(pieces[0], words), verse);
  const steps = B.order(parts).map((x, k) => B.html(parts, words, k + 1));
  const bd = steps.find((h) => /<mark>[^<]*quo/.test(h));
  for (const h of [html, bd]) {
    for (const r of [/“in whom” \(Adam\)/, /“in which” \(sin\)/, /“because”/]) assert.match(h, r);
    assert.equal((h.match(/<p>“(In whom|In which|Because)”:/g) || []).length, 3, "a paragraph for each reading");
    assert.match(h, /<a href="https:\/\/www\.vatican\.va\/[^"]+_lt\.html" target="_blank" rel="noopener">Nova Vulgata<\/a>/);
  }
  assert.doesNotMatch(bd, /(More about|goes with) <i lang="la">pertransiit/);
  assert.match(steps.find((h) => /<mark>[^<]*sicut/.test(h)), /<div class="bdtip"><p><i>Sicut<\/i> \(just as\) starts a comparison/);
});
