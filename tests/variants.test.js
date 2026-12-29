// "another edition" in the Confessions (variants.js, variants.json).
"use strict";
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const V = require("../variants.js"), S = require("../site.js");

const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
const { places } = read("variants.json");
const section = (at) => {
  const [book, chapter, n] = at.split(".");
  const cap = read(`confessions/${book}.json`).caps.find((c) => String(c.n) === chapter);
  const sec = cap && cap.secs.find(([k]) => String(k) === n);
  return sec && V.wordsOf(sec[1]);
};

test("every place is found once in its section, and quotes our text as it is", () => {
  assert.ok(places.length >= 40);
  for (const v of places) {
    const words = section(v.at);
    assert.ok(words, `there is no section ${v.at}`);
    assert.strictEqual(V.find(words, V.wordsOf(v.words)).length, 1, `${v.at}: "${v.words}" isn't there exactly once`);
    const low = (list) => list.map((w) => w.toLowerCase());
    assert.ok(V.find(low(words), low(V.wordsOf(v.ours[0]))).length, `${v.at}: our text doesn't have "${v.ours[0]}"`);
  }
});

test("every place has both wordings, their English, what the old copies have, and a page", () => {
  for (const v of places) {
    for (const x of [...v.ours, ...v.his, v.who]) assert.ok(typeof x === "string" && x.trim(), v.at);
    assert.notStrictEqual(v.ours[0], v.his[0], v.at);
    assert.notStrictEqual(v.ours[1], v.his[1], v.at);
    assert.match(v.who, /\.$/, v.at);
    assert.ok(Number.isInteger(v.page) && v.page > 0 && v.page < 389, v.at);
  }
});

test("the box marks the words that differ, and holds no tappable words", () => {
  const html = V.panelHTML(S, places.find((v) => v.at === "8.12.29"));
  assert.match(html, /de <mark>vicina<\/mark> domo/);
  assert.match(html, /de <mark>divina<\/mark> domo/);
  assert.match(html, /the house of God/);
  assert.match(html, /unse\$234\/full/); // his page 194
  assert.doesNotMatch(html, /class="w\b/);
});
