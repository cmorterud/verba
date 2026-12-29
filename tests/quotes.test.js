// The Bible quotes in the Confessions and the Summas (tools/quotes/find.js, quotes.js).
"use strict";
const test = require("node:test"), assert = require("node:assert");
const Q = require("../tools/quotes/find.js");
const V = require("../quotes.js"), S = require("../site.js");

const bible = Q.loadBible();
const places = (text, opts) => Q.paragraph(bible, text, opts).map((f) => `${f.chapter}:${f.vs.join(",")}`);

test("a quote the text names", () => {
  assert.deepStrictEqual(places("Sed contra est quod dicitur in Psalmo XCIII: Beatus homo quem tu erudieris, Domine."), ["ps 93:12"]);
  assert.deepStrictEqual(places("secundum illud Rom. VIII, Spe salvi facti sumus: vel propter aliquam participationem"), ["rom 8:24"]);
});

test("the Confessions' editor counts the Psalms as the Hebrew does", () => {
  assert.deepStrictEqual(places("Dic animae meae: salus tua ego sum. (Ps. 35, 3.) Sic dic, ut audiam.", { hebrewPsalms: true }), ["ps 34:3"]);
});

test("a long quote needs no name", () => {
  assert.deepStrictEqual(places("et dixi: veritatem Dei in mendacium, et coluerunt et servierunt creaturae potius, quam creatori."), ["rom 1:25"]);
});

test("a quote may leave out part of the verse", () => {
  const found = places("Dicitur enim Matth. V: Ego dico vobis, non iurare omnino: neque per caelum, neque per terram, neque per Ierosolymam.");
  assert.match(found.join(), /^mt 5:34/);
});

test("ordinary words are not a quote", () => {
  assert.deepStrictEqual(places("Respondeo dicendum quod necessarium fuit ad humanam salutem, esse doctrinam quandam secundum revelationem divinam."), []);
  assert.deepStrictEqual(places("Domine Deus meus, quid sum ego?"), []);
});

test("the words are counted as the reader counts them", () => {
  assert.deepStrictEqual(Q.words("<He> Dic (Ps. 35, 3.) sic").map((w) => w.w), ["Dic", "Ps", "sic"]);
});

test("the verse under a label: its quoted words marked, tappable words none", () => {
  const data = Q.chapterFile(bible, Q.english, [["1", "Spe salvi facti sumus, ait Rom. VIII."]], {});
  const html = V.panelHTML(S, data.v[0]);
  assert.match(html, /Romans 8:24/);
  assert.match(html, /<mark>Spe(?: enim)?/);
  assert.match(html, /href="bible\/rom\/8\/#v24"/);
  assert.doesNotMatch(html, /class="w\b/);
  assert.strictEqual(V.marked(S.esc, "[Fiat lux]", [1]), " Fiat <mark>lux</mark> ");
});
