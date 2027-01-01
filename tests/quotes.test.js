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

test("Aquinas's own everyday phrases are not quotes, though a verse has the same words", () => {
  const opts = Q.optsFor("summa");
  assert.deepStrictEqual(places("actus voluntatis recipit bonitatem non solum ex obiecto, sed etiam ex fine.", opts), []);
  assert.deepStrictEqual(places("puta ignem aut aerem aut aliquid huiusmodi.", opts), []);
  assert.deepStrictEqual(places("Nulli autem dubium est quin pro aeterno peccato aeterna poena debeatur.", opts), []);
  assert.deepStrictEqual(places("ita ille qui cadit: Sacrificium Deo spiritus contribulatus.", opts), ["ps 50:19"]);
});

test("Psalmi is a name, not Psalm 1", () => {
  assert.deepStrictEqual(Q.citations("secundum illud Psalmi: Omnia quaecumque voluit Dominus, fecit."), []);
  assert.strictEqual(Q.citations("ut dicitur Rom.v, et Marci XIV").length, 2);
});

test("two verses with the same words: the Psalm", () => {
  assert.deepStrictEqual(places("habent et equus et mulus, quibus non est intellectus, quia est eadem vis"), ["ps 31:9"]);
});

test("labels read and found wrong are corrected (tools/quotes/checked.json)", () => {
  const checked = require("../tools/quotes/checked.json"), paras = new Map();
  for (const t of Q.TEXTS) for (const ch of Q.chapters(t)) for (const [k, x] of ch.paras) paras.set(`${t}/${ch.file}:${k}`, [t, x]);
  const opts = Object.fromEntries(Q.TEXTS.map((t) => [t, Q.optsFor(t)]));
  for (const e of checked) {
    const [t, text] = paras.get(e.at) || [];
    const span = text && Q.placeOf(Q.words(text), e.says);
    assert.ok(span, `${e.at} no longer says "${e.says}": copy its words again, or remove the entry if the label is right now`);
    const here = Q.paragraph(bible, text, { ...opts[t], at: e.at }).filter((f) => f.from <= span[1] && f.to >= span[0]);
    const range = (f) => f.chapter + ":" + f.vs[0] + (f.vs.length > 1 ? "-" + f.vs[f.vs.length - 1] : "");
    assert.deepStrictEqual(here.map(range), e.verse ? [e.verse] : [], e.at);
  }
});

test("where the text has quotation marks, the label stands at the closing one", () => {
  const end = (t) => Q.paragraph(bible, t, Q.optsFor("talks")).map((f) => Q.words(t)[f.to].w);
  assert.deepStrictEqual(end("quasi matrimonium cum Deo: Oseae 2, 20: “Sponsabo te mihi in fide.” Et inde est quod homo confitetur fidem."), ["fide"]);
  assert.deepStrictEqual(end("unde dicit Dominus, Joan. 17, 3: “Haec est vita aeterna, ut cognoscant te solum verum Deum.” Haec autem cognitio Dei"), ["Deum"]);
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
