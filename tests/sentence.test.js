// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// sentence.js decides what a word is in its sentence, for the case colors and the popup alike. They used to work it
// out apart and disagree on about one word in 140 (Mark 6:11 illis: colored ablative, "dative" in the popup). Here
// a sample of every text is put through both, as the page does, and no word may get two answers.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const T = require("./lib/texts.js");
const H = require("../tools/breakdown/harness.js");
const M = require("../marks.js"), P = require("../popup.js"), S = require("../sentence.js");
M.setEngine(H.en); P.setEngine(H.en);

const NAMES = { nominative: "NOM", genitive: "GEN", dative: "DAT", accusative: "ACC", ablative: "ABL", vocative: "VOC", locative: "LOC" };
// the cases the popup's first lines name, without the "In this sentence" line
function popupCases(html) {
  const top = html.split("<details")[0].replace(/ data-[a-z]+="[^"]*"/g, "").replace(/<p class="pkind pjob">.*?<\/p>/g, "");
  return [...new Set([...top.matchAll(/\b(nominative|genitive|dative|accusative|ablative|vocative|locative)\b/g)].map((m) => NAMES[m[1]]))];
}
// a paragraph as app.js reads it: its parse if the book has one, else its tags
const parses = new Map();
function sentence(text, book, k, t) {
  const f = path.join(T.ROOT, text, "parse", book + ".json");
  if (!parses.has(f)) parses.set(f, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);
  const parse = parses.get(f), tags = text === "bible" && parse ? {} : H.tagsFor(text, book);
  return S.read(H.en, { ...H.paraWords(t), pieces: parse && parse[k], tags: tags[k], markTags: text === "summa" || text === "scg" || text === "prayers" || text === "talks" });
}
const para = (text, book, k) => sentence(text, book, k, T.load(text).books.find((b) => b.id === book).paras.find((p) => p.k === k).t);
const at = (s, w) => { const i = s.words.indexOf(w); assert.ok(i >= 0, w); return i; };

for (const [text, every] of [["bible", 60], ["confessions", 15], ["prayers", 1], ["talks", 1], ["summa", 90], ["scg", 40]]) {
  test(`sentence: the colors and the popup agree on every word (${text}, one paragraph in ${every})`, () => {
    const bad = [];
    let n = 0, c = 0;
    for (const b of T.load(text).books) for (const p of b.paras) {
      if (c++ % every) continue;
      const s = sentence(text, b.id, p.k, p.t);
      s.words.forEach((w, i) => {
        const m = s.mark(i);
        if (!m || !(m.cases.length || m.verb)) return;
        const html = P.popHTML(w, s.popup(i), true), cs = popupCases(html);
        if (!cs.length) return;
        n++;
        // the popup offers the verb beside a noun ("you may be" or "thirst"): it names the verb too
        if (m.verb && /” <span class="pg">or<\/span> “/.test(html)) return;
        // (an undeclined name, "Audi Israel": the vocative is the nominative's form)
        const same = (a, x) => a === x || (a === "NOM" && x === "VOC");
        if (m.verb ? !m.compound : !m.cases.some((a) => cs.some((x) => same(a, x)))) bad.push(`${text} ${b.id} ${p.k} ${w}: colors ${m.verb ? "a verb" : m.cases}, popup ${cs}`);
      });
    }
    assert.ok(n > (text === "prayers" ? 600 : 1500), `only ${n} words compared`);
    assert.ok(!bad.length, `${bad.length} of ${n} words:\n  ${bad.slice(0, 20).join("\n  ")}`);
  });
}

test("sentence: the words that used to get two answers", () => {
  for (const [text, book, k, w, want] of [
    ["bible", "mc", "6:11", "illis", "DAT"], ["bible", "gn", "17:16", "nationes", "ACC"], ["bible", "ex", "22:17", "dotis", "GEN"],
    ["bible", "act", "14:13", "clamantes", "NOM"], ["bible", "mc", "14:36", "me", "ABL"], ["bible", "act", "2:29", "fratres", "VOC"], ["bible", "jdc", "2:3", "dii", "NOM"],
  ]) {
    const s = para(text, book, k), i = at(s, w);
    // (where the sentence leaves the colors two cases, the popup's is one of them)
    assert.ok(s.mark(i).cases.includes(want), `${book} ${k} ${w}: colors ${s.mark(i).cases}`);
    // (and where it offers several meanings, "the gods" or "of the day", this one is first)
    assert.strictEqual(popupCases(P.popHTML(w, s.popup(i), true))[0], want, `${book} ${k} ${w}`);
  }
});
test("sentence: a word the parse calls a noun is not colored as a verb (Mark 7:1 Scribis, the scribes)", () => {
  const s = para("bible", "mc", "7:1"), m = s.mark(at(s, "Scribis"));
  assert.ok(!m.verb && m.cases.join() === "ABL", JSON.stringify(m));
});

test("sentence: a participle is flagged for its outline and keeps its case; other words are not", () => {
  const s = para("bible", "mt", "9:9");
  for (const [w, c] of [["sedentem", "ACC"], ["surgens", "NOM"]]) {
    const m = s.mark(at(s, w));
    assert.ok(m.ptc && !m.verb && m.cases.includes(c), `${w}: ${JSON.stringify(m)}`);
  }
  for (const w of ["hominem", "vidit", "secutus", "est", "eum"]) assert.ok(!s.mark(at(s, w)).ptc, w);
});
test("sentence: a participle and its esse are one verb with words in between, in the colors and the popup", () => {
  for (const [text, book, k, w, big] of [["bible", "mt", "7:25", "fundata", "had been established"], ["bible", "jo", "7:39", "datus", "had been given"], ["bible", "1cor", "6:20", "Empti", "were bought"]]) {
    const s = para(text, book, k), i = at(s, w), m = s.mark(i);
    assert.ok(m.verb && m.compound && !m.cases.length, `${w}: ${JSON.stringify(m)}`);
    assert.ok(P.popHTML(w, s.popup(i), true).includes(big), w);
  }
  // "the first commandment is": a noun with its own "is", not "it was commanded"
  const s = para("bible", "mc", "12:30");
  assert.ok(!s.mark(at(s, "mandatum")).compound);
});

test("after cum (when, since) a subjunctive is a plain verb; after cum (with) it is not", () => {
  const big = (text, word) => {
    const words = [], punct = [];
    for (const m of text.matchAll(/([A-Za-zÆŒæœëï]+)([^A-Za-zÆŒæœëï]*)/g)) { words.push(m[1]); punct.push(/[.;:?!]/.test(m[2]) ? "." : /,/.test(m[2]) ? "," : ""); }
    const h = S.read(H.en, { words, punct }).popup(words.indexOf(word));
    return /<p class="pbig">“(.*?)”<\/p>/.exec(P.popHTML(word, h))[1].replace(/\s+/g, " ");
  };
  assert.equal(big("Quod cum audisset David, misit Ioab.", "audisset"), "he/she/it had heard");
  assert.equal(big("Cum hoc audisset rex.", "audisset"), "he/she/it had heard");
  assert.equal(big("Cumque habitaret in illa regione.", "habitaret"), "he/she/it dwelt (or: he/she/it was dwelling)");
  // "with": the verb keeps the usual reading
  assert.equal(big("ut cum eo essent.", "essent"), "they would be");
  assert.equal(big("cum gratiarum actione petitiones innotescant.", "innotescant"), "they may become known");
});
