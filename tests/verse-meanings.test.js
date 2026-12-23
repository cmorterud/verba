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
const { places } = require(path.join(ROOT, "verse-meanings.json"));
const big = (html) => /<p class="pbig">(.*?)<\/p>/.exec(html)[1];

test("each place holds the word it names, and its popup shows the note", () => {
  for (const [file, verses] of Object.entries(places)) {
    const book = require(path.join(ROOT, file + ".json"));
    for (const [k, words] of Object.entries(verses)) {
      const [ch, v] = k.split(":").map(Number), text = book.ch[ch - 1].find((x) => x[0] === v)[1];
      for (const [i, m] of Object.entries(words)) {
        assert.equal(T.words(text)[i], m.word, `${file} ${k} word ${i}`);
        const html = P.popHTML(m.word, { place: m }, true);
        assert.ok(html.includes(`“${m.mean}” fits better`), `${file} ${k} ${m.word}`);
      }
    }
  }
});

test("abiit: walked in Psalm 1:1, went elsewhere", () => {
  assert.match(big(P.popHTML("abiit", { place: places["bible/ps"]["1:1"][4] }, true)), /walked/);
  assert.match(big(P.popHTML("abiit", null, true)), /he\/she\/it went/);
});
