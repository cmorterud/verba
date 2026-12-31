// Aquinas's own meanings (aquinas.js, aquinas.json): used in the two Summas, and nowhere else.
"use strict";
const test = require("node:test"), assert = require("node:assert");
const Engine = require("../engine.js"), Lookup = require("../lookup.js"), Popup = require("../popup.js"), Aquinas = require("../aquinas.js");
const DATA = require("../aquinas.json");

const en = new Engine(require("../data.json"));
Lookup.setEngine(en);
Popup.setEngine(en);
Aquinas.setData(DATA);

const text = (h) => h.replace(/<[^>]+>/g, "").replace(/&#39;/g, "'");
const popup = (word, own, tag) => Popup.popHTML(word, { own, tag: tag || null }, false);
const first = (word, own, tag) => text((/<p class="pbig">(.*?)<\/p>/.exec(popup(word, own, tag)) || ["", ""])[1]);

test("every word named in aquinas.json is in the dictionary", () => {
  const have = new Set(en.entries.map((e) => en.dictionaryForm(e).text + "|" + e.pos));
  // a few are words the dictionary works out from their parts ("contingentia"), so look those up instead
  const known = (key) => {
    if (have.has(key)) return true;
    return key.split("|")[0].split(", ").some((form) => en.analyze(form).some((r) => Aquinas.keyOf(en, r) === key));
  };
  const named = [...Object.keys(DATA.meanings), ...DATA.never, ...Object.values(DATA.forms)];
  assert.deepStrictEqual(named.filter((k) => !known(k)), []);
});

test("a form that is always one word is a form of that word", () => {
  for (const [form, key] of Object.entries(DATA.forms)) {
    assert.ok(en.analyze(form).some((r) => Aquinas.keyOf(en, r) === key), `${form} is not a form of ${key}`);
  }
});

test("a popup opens on Aquinas's meaning in his texts, and on the usual one elsewhere", () => {
  assert.match(first("intellectus", "aquinas"), /the intellect /);
  assert.match(first("intellectus"), /the comprehension /);
  for (const [word, his] of [["patet", /is clear/], ["finis", /the end /], ["accidens", /the accident /], ["voluit", /^“he\/she\/it willed \/ wished[^”]*”$/],
    ["malus", /^“bad”$/], ["Sap", /^“Wisdom”$/], ["praelatio", /the authority /], ["generum", /^“of the genera/]]) assert.match(first(word, "aquinas"), his, word);
  assert.doesNotMatch(first("Sap"), /Wisdom/);
});

test("a passive that is another word in English", () => {
  assert.strictEqual(first("videtur", "aquinas"), "“he/she/it seems”");
  assert.strictEqual(first("tenetur", "aquinas"), "“he/she/it is bound”");
  assert.match(first("videtur"), /is \(being\) seen/);
});

test("the case the sentence gives a word still counts", () => {
  assert.match(first("perceptione", "aquinas", "perception|N|ABL S C"), /^“by\/with\/from the perception/);
  assert.match(first("perceptione", "aquinas"), /^“by\/with\/from the perception/);
});

test("the popup says when the first meaning is Aquinas's", () => {
  const said = /The first of these is what the word usually means in Aquinas/;
  assert.match(popup("patet", "aquinas"), said);
  assert.doesNotMatch(popup("patet"), said);
  // the dictionary's other meanings are still there, under More
  assert.match(popup("patet", "aquinas"), /stand open/);
});

test("a word whose meaning is already the most isn't given another most", () => {
  assert.strictEqual(first("proximum", "aquinas"), "“nearest”");
  assert.doesNotMatch(first("proximum"), /most nearest/);
  assert.doesNotMatch(first("potior"), /more better/);
});
