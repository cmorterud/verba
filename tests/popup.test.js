// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The word popup and the case marks for every word of the four texts (about 105,000 forms): what
// popup.js popHTML and marks.js draw from the lookup must never be empty or broken (a translation
// that reads “”, a headword "undefined", a case hint with a stray label). tests/lookup.test.js
// checks that the right meaning comes first for common words; this checks that every word a reader
// can tap gets a popup that reads as English at all. About a minute.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const T = require("./lib/texts.js");

const ROOT = T.ROOT;
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const EN = require(path.join(ROOT, "english.js"));
const M = require(path.join(ROOT, "marks.js"));
const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);
M.setEngine(en);
const P = require(path.join(ROOT, "popup.js"));
P.setEngine(en);

// text a program left in by mistake, or spacing that shows on the page
const BROKEN = /\bundefined\b|\bNaN\b|\bnull\b|\[object|\s\s|^\s|\s$/;
const CASES = new Set(["NOM", "GEN", "DAT", "ACC", "ABL", "VOC", "LOC"]);
// a case hint: "gen/dat sg, nom pl · f · 1st", "abl sg · m/n · 2nd, ptc", "verb · 3sg perf", "indecl"
const CASE_PART = "(?:nom|gen|dat|acc|abl|voc|loc)(?:/(?:nom|gen|dat|acc|abl|voc|loc))*(?: (?:sg|pl))?(?: [mfn](?:/[mfn])*)?";
const HINT = new RegExp(`^(?:verb(?:\u00a0· [\\w ,]+)?|indecl|${CASE_PART}(?:, ${CASE_PART})*(?:\u00a0· [mfn](?:/[mfn])*)?(?:\u00a0· [\\w/ ,]+)?)$`);

const forms = new Set();
for (const name of T.NAMES) for (const b of T.load(name).books) for (const p of b.paras) for (const w of T.words(p.t)) forms.add(w);

// problems: { kind: ["form: what", ...] }
const problems = {};
const add = (kind, msg) => (problems[kind] = problems[kind] || []).push(msg);
let looked = 0;
for (const w of forms) {
  const res = en.analyze(w);
  if (!res.length) continue;
  looked++;
  let groups;
  try { groups = L.groupResults(res); } catch (e) { add("throws", `${w}: groupResults ${e.message}`); continue; }
  for (const g of L.shownGroups(groups).slice(0, 3)) {
    const r = g.items[0];
    const hw = g.fam ? en.dictionaryForm(g.fam) : L.headword(r);
    if (!hw || !hw.text || BROKEN.test(hw.text)) add("headword", `${w}: ${JSON.stringify(hw && hw.text)}`);
    const mean = g.fam ? g.fam.senses.map((x) => x.mean).join("; ") : L.cleanMean(r.u ? r.u.mean : r.e.mean);
    if (!mean || !mean.trim()) add("meaning", `${w}: no meaning under ${hw && hw.text}`);
    for (const it of g.items.slice(0, 3)) {
      const d = EN.describe(it, en);
      if (!d.english || BROKEN.test(d.english)) add("english", `${w} = ${JSON.stringify(d.english)} (${hw && hw.text})`);
      for (const t of d.tags) if (!t || !t.label || BROKEN.test(t.label)) add("labels", `${w}: grammar label ${JSON.stringify(t && t.label)}`);
      for (const n of d.notes) if (!n || BROKEN.test(n)) add("notes", `${w}: note ${JSON.stringify(n)}`);
    }
  }
  let m;
  try { m = M.describe(w); } catch (e) { add("throws", `${w}: marks ${e.message}`); continue; }
  if (!m) continue;
  if (!m.cases.every((c) => CASES.has(c))) add("marks", `${w}: cases ${m.cases}`);
  if (m.cases.length && !m.hint) add("marks", `${w}: colored but no hint`);
  if (m.hint && !HINT.test(m.hint)) add("marks", `${w}: hint ${JSON.stringify(m.hint)}`);
  // the Gender switch: a badge of one or two genders, and for an adjective the noun it needs
  if (m.g !== undefined && !/^[mfn](?:\/[mfn])?$/.test(m.g)) add("marks", `${w}: gender ${JSON.stringify(m.g)}`);
  if (m.need && !m.need.every((x) => /^[mfn]$/.test(x[0]) && /^(?:sg|pl)$/.test(x[1]))) add("marks", `${w}: agrees with ${JSON.stringify(m.need)}`);
}

const show = (kind) => {
  const list = problems[kind] || [];
  return `${list.length} forms: ${list.slice(0, 12).join("; ")}${list.length > 12 ? "; ..." : ""}`;
};
test("popup sweep: most words of the texts are in the dictionary", () => {
  assert.ok(looked > 90000, `only ${looked} of ${forms.size} forms looked up`);
});
test("popup sweep: no word's lookup throws", () => assert.ok(!problems.throws, show("throws")));
test("popup sweep: every headword is a real dictionary form", () => assert.ok(!problems.headword, show("headword")));
test("popup sweep: every headword has a meaning", () => assert.ok(!problems.meaning, show("meaning")));
test("popup sweep: every reading has an English translation (no “”)", () => assert.ok(!problems.english, show("english")));
test("popup sweep: grammar labels and notes are whole", () => {
  assert.ok(!problems.labels, show("labels"));
  assert.ok(!problems.notes, show("notes"));
});
test("popup sweep: case and gender marks name only real cases and genders, in a well-formed hint", () => assert.ok(!problems.marks, show("marks")));

test("popup: every word's popup draws whole (popup.js popHTML)", () => {
  const bad = [];
  // the words the dictionary lacks search it for look-alikes, which is slow: every fiftieth of those
  let missing = 0;
  for (const w of forms) {
    if (!en.analyze(w).length && missing++ % 50) continue;
    let h;
    try { h = P.popHTML(w, null, true); } catch (e) { bad.push(`${w}: throws ${e.message}`); continue; }
    const t = h.replace(/<[^>]*>/g, "");
    if (/\bundefined\b|\bNaN\b|\[object|“”/.test(t)) bad.push(`${w}: ${t.slice(0, 120)}`);
    for (const tag of ["p", "div", "details", "button", "a", "b", "span"]) {
      if (h.split(new RegExp(`<${tag}[ >]`)).length !== h.split(`</${tag}>`).length) bad.push(`${w}: <${tag}> not closed`);
    }
  }
  assert.deepStrictEqual(bad.slice(0, 20), []);
});

// The forms a dictionary lists a word by: each says what it means, so they don't read as three strange words
const said = (w) => { const e = L.groupResults(en.analyze(w))[0]; const E = e.fam || e.items[0].e; return EN.headForms(en.dictionaryForm(E), E, en).map((f) => `${f.text}: ${f.english || f.use}`).join("; "); };
for (const [w, want] of [
  ["meditabitur", "meditor: I meditate; meditari: to meditate; meditatus sum: I meditated"],
  ["amavit", "amo: I love; amare: to love; amavi: I loved; amatus: loved"],
  ["regem", "rex: the king; regis: of the king"],
  ["bonam", "bonus: masculine; bona: feminine; bonum: neuter"],
  ["fortibus", "fortis: masculine or feminine; forte: neuter"],
  ["ingentem", "ingens: any gender; ingentis: the “of” form"],
  ["huic", "hic: masculine; haec: feminine; hoc: neuter"],
  ["oportet", "oportet: it is right; oportere: to be right; oportuit: it was right"],
  ["nescierunt", "nescio: I do not know; nescire: to not know; nescivi: I did not know; nescitus: not known"],
  ["me", ""], // one form: nothing to explain
]) test(`dictionary forms in English: ${w}`, () => assert.strictEqual(said(w), want));
test("dictionary forms: the popup and the full entry both show them, with a button that explains them", () => {
  for (const h of [P.popHTML("meditabitur", null, true), L.wordHTML("meditabitur")]) {
    assert.match(h, /<b lang="la">meditari<\/b> “to meditate”/);
    assert.match(h, /data-term="forms-verb"[^>]*>Why 3 forms\?/);
  }
});
test("dictionary forms: every headword's forms have an English meaning or a gender", () => {
  const bad = [];
  for (const e of en.entries) for (const f of EN.headForms(en.dictionaryForm(e), e, en)) if (!f.use && (!f.english || BROKEN.test(f.english) || /\bited\b|\bnotted\b/.test(f.english))) bad.push(`${f.text}: ${f.english}`);
  assert.deepStrictEqual(bad.slice(0, 20), []);
});
// A noun the dictionary builds from another word ("ordination-em") still has a genitive, and the two-meaning
// popups show each word's forms without opening "More"
for (const [w, nom, gen] of [["ordinationem", "ordinatio", "ordinationis"], ["perversitate", "perversitas", "perversitatis"], ["motoris", "motor", "motoris"]]) {
  test(`dictionary forms of a built noun: ${w}`, () => assert.match(said(w), new RegExp(`^${nom}: the .*; ${gen}: of the `)));
}
test("dictionary forms: a popup with two meanings shows the noun's genitive up top", () => {
  for (const [w, gen] of [["causa", "causae"], ["bonum", "boni"], ["natura", "naturae"]]) {
    const top = P.popHTML(w, null, true).split("<details")[0];
    assert.match(top, new RegExp(`<b lang="la">${gen}</b> “of `), w);
  }
});

test("popup: a perfect subjunctive is a plain past in English, never \"may have\"", () => {
  const big = (w) => /<p class="pbig">“(.*?)”<\/p>/.exec(P.popHTML(w))[1].replace(/\s+/g, " ");
  assert.equal(big("prædicaverim"), "I preached (or: I have preached)"); // 1 Cor 15:2
  assert.equal(big("nesciverim"), "I did not know (or: I have not known)");
});
