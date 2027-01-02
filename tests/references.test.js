// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The books Aquinas names in short (references.js): which book each one is, and what the popup says of it.
"use strict";
const test = require("node:test"), assert = require("node:assert");
const Engine = require("../engine.js"), Lookup = require("../lookup.js"), Popup = require("../popup.js"), Sentence = require("../sentence.js"), Aquinas = require("../aquinas.js");
const R = require("../references.js"), T = require("./lib/texts.js"), { citations } = require("../tools/quotes/find.js");

const en = new Engine(require("../data.json"));
Lookup.setEngine(en);
Popup.setEngine(en);
Aquinas.setData(require("../aquinas.json"));
const memo = new Map();
const known = (w) => { if (!memo.has(w)) memo.set(w, en.analyze(w).length > 0); return memo.get(w); };

// "book by writer, part": what find() says of the shortened word `w`
function said(text, w, talks) {
  const r = R.find(text, known, talks).find((x) => text.slice(x.at, x.end) === w);
  return r ? [r.title, r.by || (r.maybe && r.maybe.join("/")) || "-", (r.chapter && r.verse ? r.chapter + ":" + r.verse : r.chapter) || (r.part && r.part.join(" ")) || "-"].join(" | ") : null;
}
// the popup of a word as the reader of `text` ("summa", else a text without Aquinas's books) gets it
function popup(text, w, own = "aquinas", talks = false) {
  const m = [...text.matchAll(/(\p{L}+)([^\p{L}]*)/gu)], words = m.map((x) => x[1]), after = m.map((x) => x[2]);
  const punct = after.map((a) => (/[.;:?!]/.test(a) ? "." : /,/.test(a) ? "," : ""));
  const s = Sentence.read(en, { words, punct, after, markTags: true, own, talks }), i = words.indexOf(w);
  return { html: Popup.popHTML(w, s.popup(i), true), mark: s.mark(i), meaning: Popup.meaning(w, s.popup(i)), form: Popup.form(w, s.popup(i)) };
}
const plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ");

test("the book each shortened title is", () => {
  for (const [text, w, want] of [
    ["ut dicitur in VI Ethic. Ergo", "Ethic", "Ethics | aristotle | book 6"],
    ["patet per Philosophum in VI Metaphys. Non fuit", "Metaphys", "Metaphysics | aristotle | book 6"],
    ["in IV Physic dicitur quod", "Physic", "Physics | aristotle | book 4"],
    ["secundum illud Matth. xx: Ite", "Matth", "Matthew | - | 20"],
    ["dicit enim Apostolus, I ad Cor. XIII: Caritas", "Cor", "1 Corinthians | - | 13"],
    ["II ad Tim. iii: omnis scriptura", "Tim", "2 Timothy | - | 3"],
    ["Dicitur enim I Ioan. IV: Deus caritas est", "Ioan", "1 John | - | 4"],
    ["Dominus dicit, Ioan. xiv: Ego sum", "Ioan", "John | - | 14"],
    ["dicitur III Reg. iii: Dedisti", "Reg", "1 Kings | - | 3"],
    ["dicitur I Reg. xvi: Homo", "Reg", "1 Samuel | - | 16"],
    // two books whose short names differ by a letter
    ["secundum illud Eccli. III: altiora", "Eccli", "Sirach | - | 3"],
    ["dicitur Eccle. I: Cognovi", "Eccle", "Ecclesiastes | - | 1"],
    ["Dionysius dicit, V cap. Eccles. Hier., quod", "Eccles", "The Ecclesiastical Hierarchy | dionysius | chapter 5"],
    ["Augustinus dicit, in libro de Moribus Eccles. quod", "Eccles", "On the Way of Life of the Catholic Church | augustine | -"],
    ["Dionysius dicit, IV cap. de Div. Nom., quod", "Nom", "On the Divine Names | dionysius | chapter 4"],
    ["Augustinus dicit, XII super Gen. ad Litt., quod", "Gen", "The Literal Meaning of Genesis | augustine | book 12"],
    ["dicitur Gen. I: In principio", "Gen", "Genesis | - | 1"],
    ["dicit Philosophus in II de Generat. quod", "Generat", "On Coming-to-Be and Passing-Away | aristotle | book 2"],
    ["Philosophus dicit, in libro de Generat. Animal. quod", "Generat", "On the Generation of Animals | aristotle | -"],
    ["Extra, de Renunt., cap. Qui", "Renunt", "Decretals | - | -"],
  ]) assert.strictEqual(said(text, w), want, text);
});

test("a book that several people wrote one of: the sentence says who, or the popup doesn't", () => {
  assert.strictEqual(said("Augustinus dicit, in IV de Trin. quod", "Trin"), "On the Trinity | augustine | book 4");
  assert.strictEqual(said("ut Hilarius dicit, in IV de Trin. quod", "Trin"), "On the Trinity | hilary | book 4");
  assert.strictEqual(said("Boetius dicit, in libro de Trin. quod", "Trin"), "On the Trinity | boethius | -");
  assert.strictEqual(said("Tullius dicit, in I de Offic. quod", "Offic"), "On Duties | cicero | book 1");
  assert.strictEqual(said("Ambrosius dicit, in I de Offic. quod", "Offic"), "On Duties | ambrose | book 1");
  assert.strictEqual(said("dicitur enim in I de Offic. quod", "Offic"), "On Duties | ambrose/cicero | book 1");
  assert.match(plain(popup("dicitur enim in I de Offic. quod", "Offic").html), /A book by Ambrose or Cicero\. Each of them wrote one with this name, and the sentence doesn’t say which is meant/);
  // no one else's has fifteen books
  assert.strictEqual(said("dicitur enim in XV de Trin. quod", "Trin"), "On the Trinity | augustine | book 15");
});

test("no more is said than the text says", () => {
  // the letter's number is missing, or the chapter is one the book doesn't have
  assert.strictEqual(said("dicitur, ad Cor. XIII: Caritas", "Cor"), "Corinthians | - | -");
  assert.strictEqual(said("dicitur Matth. LXX: Ite", "Matth"), "Matthew | - | -");
  assert.strictEqual(said("ut dicitur in XL Ethic. Ergo", "Ethic"), "Ethics | aristotle | -");
  // words, not titles
  for (const [text, w] of [["Cor hominis", "Cor"], ["in Ecclesia. Unde", "Ecclesia"], ["in III de Anima. Ergo", "Anima"], ["tribus Dan", "Dan"], ["pertinet ad cor. Et", "cor"]]) assert.strictEqual(said(text, w), null, text);
});

test("the popup names the book in Aquinas, and only there", () => {
  const p = popup("dicit enim Apostolus, I ad Cor. XIII: Caritas", "Cor");
  assert.match(p.html, /<p class="pbig">“1 Corinthians, chapter 13”<\/p>/);
  assert.match(plain(p.html), /A letter of St\. Paul.*Cor\. is short for Corinthios , “the Corinthians”/);
  assert.match(p.html, /href="bible\/1cor\/13\/"[^>]*>Read 1 Corinthians 13</);
  // the colors and the breakdown don't take it for a word either
  assert.strictEqual(p.mark, null);
  assert.strictEqual(p.form, null);
  assert.deepStrictEqual(p.meaning, { en: "1 Corinthians, chapter 13" });
  assert.match(popup("dicit enim Apostolus, I ad Cor. XIII: Caritas", "Cor", null).html, /heart/);
  const e = plain(popup("ut dicitur in VI Ethic. Ergo", "Ethic").html);
  assert.match(e, /“Ethics, book 6” A book by Aristotle \..*Who was Aristotle\?/);
  assert.doesNotMatch(e, /Probably a name/);
  assert.match(plain(popup("Augustinus dicit, super Ioan. quod", "Ioan").html), /someone’s comments on that book/);
  assert.match(plain(popup("illud ad Heb. ult. Obedite", "Heb").html), /“Hebrews, the last chapter”.*here, chapter 13/);
});

test("the list of the Bible's books is the site's", () => {
  const books = new Map(require("../bible/books.json").map((b) => [b.id, b]));
  for (const [ids] of [...R.BIBLE, ...R.TALKS_BOOKS]) for (const [id, chapters] of Object.entries(ids)) assert.deepStrictEqual([R.NAMES[id], chapters], [books.get(id).en, books.get(id).chapters], id);
  for (const [, title, by] of R.WORKS) for (const k of [].concat(by ? (by.usual ? [by.usual, ...by.or] : by) : [])) assert.ok(R.PEOPLE[k], `${title}: ${k}`);
});

test("the two Summas: nearly every short title is known, and each agrees with what stands around it", () => {
  const SHORT = /(?<!\p{L})(Ethic|Metaphys|Physic|Polit|Matth|Ioan|Luc|Cor|Rom|Gen|Exod|Deut|Eccli|Ephes|Trin|Civ|Nom|Moral|Prov|Hier|Act|Sap|Tim|Reg|Offic|Confess)(?=\.)/gu;
  let n = 0, missed = 0, cited = 0;
  const odd = [], differ = [];
  for (const name of ["summa", "scg"]) for (const b of T.load(name).books) for (const p of b.paras) {
    const refs = R.find(p.t, known), at = new Map(refs.map((r) => [r.at, r]));
    n += refs.length;
    for (const m of p.t.matchAll(SHORT)) if (!at.has(m.index)) missed++;
    for (const r of refs) {
      assert.ok(r.title && r.word && r.en, `${b.id} ${p.k}: ${p.t.slice(r.at, r.end)}`);
      if (/undefined|NaN|null/.test(plain(Popup.popHTML(p.t.slice(r.at, r.end), { ref: r }, true)))) odd.push(`${b.id} ${p.k}`);
    }
    // the Bible quotes' own reading of the same names (tools/quotes/find.js), made apart from this one
    for (const c of citations(p.t, false)) {
      const r = refs.find((x) => x.book && x.chapter && x.at >= c.at && x.end <= c.end);
      if (!r) continue;
      cited++;
      if (!c.chapters.includes(`${r.book} ${r.chapter}`)) differ.push(`${b.id} ${p.k}: ${p.t.slice(c.at, c.end)} -> ${r.book} ${r.chapter}, not ${c.chapters}`);
    }
  }
  assert.deepStrictEqual(odd, []);
  assert.ok(n > 14000, `${n} found`);
  assert.ok(missed < 20, `${missed} missed`);
  assert.ok(cited > 6000, `${cited} compared`);
  assert.deepStrictEqual(differ, []);
});

test("the talks print J and ordinary numbers", () => {
  for (const [text, w, want] of [
    ["dicitur enim Jac. 1, 6: “Postulet autem in fide", "Jac", "James | - | 1:6"],
    ["ideo dicitur Jacob. 1, 2: “Omne gaudium", "Jacob", "James | - | 1:2"],
    ["Joan. 6, 55: “Qui manducat", "Joan", "John | - | 6:55"],
    ["assimilamur Deo. 1 Joan. 3, 2: “Cum apparuerit", "Joan", "1 John | - | 3:2"],
    ["dicit Apostolus 1 Corinth. 7, virgines", "Corinth", "1 Corinthians | - | 7"],
    ["sicut dicit Apostolus 1 ad Tim. 6, 4: “Superbus est", "Tim", "1 Timothy | - | 6:4"],
    ["Ps. 117, 26: “Benedictus", "Ps", "Psalms | - | 117:26"],
    ["Marc. ult., 16: “Qui crediderit", "Marc", "Mark | - | 16:16"],
    ["Primo honorem. Mal. 1, 6: “Si ego", "Mal", "Malachi | - | 1:6"],
    ["Apostolus Phil. 3, 19: “Quorum", "Phil", "Philippians | - | 3:19"],
    ["dixerunt Angeli Actor. 1, 11: “Hic Jesus", "Actor", "Acts | - | 1:11"],
    // names in full, which the dictionary alone would take for other words
    ["matrimonium cum Deo: Oseae 2, 20: “Sponsabo", "Oseae", "Hosea | - | 2:20"],
    ["Job 25, 3: “Numquid", "Job", "Job | - | 25:3"],
    ["Augustinus in 22 de Civit. Dei: “Videbimus", "Civit", "The City of God | augustine | book 22"],
  ]) assert.strictEqual(said(text, w, true), want, text);
  // a name with no number after it is a word like any other
  for (const [text, w] of [["tentavit Deus Abraham, et Job. Et ideo", "Job"], ["benedixit Jacob. Et", "Jacob"]]) assert.strictEqual(said(text, w, true), null, text);
  const p = plain(popup("dicitur enim Jac. 1, 6: “Postulet autem in fide", "Jac", "aquinas", true).html);
  assert.match(p, /“James, chapter 1, verse 6” A letter in the Bible\. Jac\. is short for Jacobi , “James”.*Read James 1 /);
  assert.doesNotMatch(p, /throw|printed page/);
  assert.match(plain(popup("Psalm. 103, 4: “Qui facit", "Psalm", "aquinas", true).html), /“Psalm 103, verse 4”.*Read Psalm 103 /);
  assert.match(plain(popup("de quo dicitur Joan. 1: “Advocatum habemus", "Joan", "aquinas", true).html), /“1 John, chapter 2, verse 1” .*The printed page says Joan\. 1 \. But these words are in 1 John 2:1\./);
  assert.match(plain(popup("Ideo 3 Paral. 29, 14: “Omnia tua sunt", "Paral", "aquinas", true).html), /The printed page says 3 Paral\. 29, 14 \. But these words are in 1 Chronicles 29:14\./);
});

test("the talks: every short title is known, and the words beside it are in the verse it names", () => {
  const SHORT = /(?<!\p{L})(\p{Lu}\p{L}{1,9})\.(?= (?:\d|ult\b))/gu;
  const stems = (t) => (t.toLowerCase().replace(/j/g, "i").replace(/[æ]/g, "ae").replace(/[œ]/g, "oe").match(/\p{L}{3,}/gu) || []).map((w) => w.slice(0, 4));
  const bible = new Map(), chapter = (id, c) => { if (!bible.has(id)) bible.set(id, require(`../bible/${id}.json`).ch); return new Map(bible.get(id)[c - 1]); };
  const missed = [], off = [], used = new Set();
  let n = 0, compared = 0;
  for (const b of T.load("talks").books) for (const p of b.paras) {
    const refs = R.find(p.t, known, true), at = new Set(refs.map((r) => r.at));
    n += refs.length;
    for (const m of p.t.matchAll(SHORT)) if (!at.has(m.index) && !["Deo", "Epist", "Christo"].includes(m[1])) missed.push(`${b.id} ${p.k}: ${m[0]}`);
    for (const r of refs) {
      const slip = R.SLIPS.find(([s]) => p.t.startsWith(s, r.at));
      if (slip) used.add(slip[0]);
      const q = /^[.,\d\sa-z)]*: “([^”]+)/u.exec(p.t.slice(r.end));
      if (!r.book || !r.verse || !q) continue;
      const ch = chapter(r.book, r.chapter), want = stems(q[1]).slice(0, 12), have = new Set(stems([0, 1, 2].map((k) => ch.get(r.verse + k) || "").join(" ")));
      compared++;
      if (want.filter((w) => have.has(w)).length < want.length * 0.34) off.push(`${b.id} ${p.k}: ${p.t.slice(r.at, r.end + 50)} -> ${r.book} ${r.chapter}:${r.verse}`);
    }
  }
  assert.deepStrictEqual(missed, []);
  assert.deepStrictEqual(R.SLIPS.filter(([s]) => !used.has(s)), []);
  assert.deepStrictEqual(off, []);
  assert.ok(n > 500, `${n} found`);
  assert.ok(compared > 380, `${compared} compared`);
});
