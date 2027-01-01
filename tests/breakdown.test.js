// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The sentence breakdowns (breakdown.js, scg/breakdown/): each sentence still covers one whole
// sentence of its paragraph, every word of it sits in exactly one clause, the clauses hang
// together, and every grammar term a note links to exists. A rebuilt text that shifts the words
// fails here, and the breakdowns of that chapter are made again.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const T = require("./lib/texts.js");
const B = require(path.join(T.ROOT, "breakdown.js"));

const ROLES = new Set(["S", "V", "O", "C", "L"]);
const KINDS = new Set(["main", "relative", "ut", "quod", "cum", "acc-inf", "abl-abs", "question", "if", "other"]);

for (const name of ["scg", "bible", "prayers"]) {
  const dir = path.join(T.ROOT, name, "breakdown");
  if (!fs.existsSync(dir)) continue;
  test(`breakdowns: every ${name} breakdown fits its sentence`, () => {
    const books = new Map(T.load(name).books.map((b) => [b.id, b]));
    const bad = [];
    const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json");
    assert.deepStrictEqual(files.map((f) => f.slice(0, -5)).sort(), index.slice().sort(), "index.json lists every breakdowns file");
    for (const f of files) {
      const id = f.slice(0, -5), book = books.get(id);
      if (!book) { bad.push(`${f}: no such chapter`); continue; }
      const file = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const [k, list] of Object.entries(file)) {
        const p = book.paras.find((x) => x.k === k);
        if (!p) { bad.push(`${id} ${k}: no such paragraph`); continue; }
        // where each word ends in the paragraph, to see what follows a sentence's last word
        // (labels like <Aleph> in the Bible are not words)
        const plain = p.t.replace(/<[^>]*>/g, (m) => " ".repeat(m.length));
        const ends = [...plain.matchAll(/\p{L}+/gu)].map((m) => m.index + m[0].length);
        if (ends.length !== T.words(p.t).length) { bad.push(`${id} ${k}: words miscounted`); continue; }
        list.forEach((s, n) => {
          const at = `${id} ${k} sentence ${n + 1}`;
          const [lo, hi] = s.w;
          if (!(lo <= hi && hi < ends.length)) return bad.push(`${at}: words ${lo}-${hi} not in the paragraph`);
          if (n && list[n - 1].w[1] >= lo) bad.push(`${at}: overlaps the sentence before`);
          // a sentence ends at a stop, or (a Bible verse) at the end of the paragraph
          if (!/^\s*[.;:?!]/.test(plain.slice(ends[hi])) && hi !== ends.length - 1) bad.push(`${at}: does not end at a stop after word ${hi}`);
          const ids = new Set(s.clauses.map((c) => c.id)), seen = new Map();
          if (!s.en || !s.clauses.length || s.clauses[0].parent) bad.push(`${at}: needs an English, and a clause with no parent first`);
          for (const c of s.clauses) {
            if (!KINDS.has(c.kind)) bad.push(`${at} ${c.id}: kind ${c.kind}`);
            if (c.parent && (!ids.has(c.parent) || !s.clauses.find((x) => x.id === c.parent).w.concat(c.w).includes(c.to))) bad.push(`${at} ${c.id}: hangs on nothing`);
            for (const i of c.w) { if (i < lo || i > hi || seen.has(i)) bad.push(`${at} ${c.id}: word ${i}`); seen.set(i, c.id); }
            for (const [i, r] of Object.entries(c.roles || {})) if (!ROLES.has(r) || !c.w.includes(+i)) bad.push(`${at} ${c.id}: role ${r} on word ${i}`);
            if (c.units && (Object.keys(c.units).map(Number).sort((a, b) => a - b).join() !== c.w.slice().sort((a, b) => a - b).join() || !Object.values(c.units).every((i) => c.w.includes(i)))) bad.push(`${at} ${c.id}: units on other words`);
            for (const m of c.en.matchAll(/\{(\w+)\}/g)) if (!s.clauses.some((x) => x.id === m[1] && x.parent === c.id)) bad.push(`${at} ${c.id}: {${m[1]}} is not a clause of it`);
            for (const x of c.notes || []) for (const m of x.matchAll(/\[\[([\w-]+)/g)) if (!B.TERMS[m[1]]) bad.push(`${at} ${c.id}: no term ${m[1]}`);
          }
          for (let i = lo; i <= hi; i++) if (!seen.has(i)) bad.push(`${at}: word ${i} is in no clause`);
          // every clause but the main one is stitched into the one it hangs on
          for (const c of s.clauses) if (c.parent && !s.clauses.find((x) => x.id === c.parent).en.includes(`{${c.id}}`)) bad.push(`${at} ${c.id}: not in its parent's English`);
        });
      }
    }
    assert.deepStrictEqual(bad, []);
  });
}

// The breakdowns Verba works out itself: on whole chapters, every word of a sentence lands in
// exactly one clause, and nothing throws.
test("breakdowns: worked-out breakdowns cover every word once", () => {
  const Engine = require(path.join(T.ROOT, "engine.js"));
  const E = require(path.join(T.ROOT, "english.js"));
  const Lk = require(path.join(T.ROOT, "lookup.js"));
  const S = require(path.join(T.ROOT, "site.js"));
  const en = new Engine(require(path.join(T.ROOT, "data.json")));
  Lk.setEngine(en);
  const bad = [];
  const paras = [...T.load("scg").books.find((b) => b.id === "1-1").paras, ...T.load("bible").books.find((b) => b.id === "jo").paras.filter((p) => p.ch === 1)];
  for (const p of paras) {
    const html = S.verseHTML(Engine.norm, p.t, false)[0];
    const parts = html.split(/<span class="w[^"]*">([^<]*)<\/span>/);
    const words = [], punct = [];
    for (let k = 1; k < parts.length; k += 2) {
      words.push(parts[k]);
      const after = parts[k + 1].replace(/<[^>]+>/g, "");
      punct.push(/[.;:?!]/.test(after) ? "." : /,/.test(after) ? "," : "");
    }
    punct[punct.length - 1] = ".";
    const rs = words.map((w) => B.readings(en, E, en.analyze(w)));
    for (let i = 0; i < words.length;) {
      const [lo, hi] = B.sentenceSpan(punct, i);
      const s = B.auto(words, rs, punct, lo, hi);
      const all = s.clauses.flatMap((c) => c.w).sort((a, b) => a - b);
      if (all.join() !== Array.from({ length: hi - lo + 1 }, (_, j) => lo + j).join()) bad.push(`${p.k} ${lo}-${hi}`);
      B.html(s, words, 0); B.html(s, words, 1);
      i = hi + 1;
    }
  }
  assert.deepStrictEqual(bad, []);
});

// Simple sentences the rules must get right, one from each reader's text: Genesis 1:1 has its
// verb, its subject and both objects joined by et (caelum et terram).
test("breakdowns: worked out right on simple sentences", () => {
  const Engine = require(path.join(T.ROOT, "engine.js"));
  const E = require(path.join(T.ROOT, "english.js"));
  const Lk = require(path.join(T.ROOT, "lookup.js"));
  const S = require(path.join(T.ROOT, "site.js"));
  const en = new Engine(require(path.join(T.ROOT, "data.json")));
  Lk.setEngine(en);
  // the roles of the sentence holding word `i` of a paragraph: { word: role }
  const roles = (text, book, k, i = 0) => {
    const p = T.load(text).books.find((b) => b.id === book).paras.find((x) => x.k === k);
    const parts = S.verseHTML(Engine.norm, p.t, false)[0].split(/<span class="w[^"]*">([^<]*)<\/span>/);
    const words = [], punct = [];
    for (let j = 1; j < parts.length; j += 2) {
      words.push(parts[j]);
      const after = parts[j + 1].replace(/<[^>]+>/g, "");
      punct.push(/[.;:?!]/.test(after) ? "." : /,/.test(after) ? "," : "");
    }
    punct[punct.length - 1] = ".";
    const rs = words.map((w) => B.readings(en, E, en.analyze(w)));
    const [lo, hi] = B.sentenceSpan(punct, i);
    const s = B.auto(words, rs, punct, lo, hi);
    const out = {};
    for (const c of s.clauses) for (const [j, r] of Object.entries(c.roles)) out[words[j]] = r;
    return out;
  };
  assert.deepStrictEqual(roles("bible", "gn", "1:1"), { creavit: "V", Deus: "S", "cælum": "O", terram: "O" });
  assert.deepStrictEqual(roles("bible", "jo", "1:17", 6), { quia: "L", lex: "S", data: "V", est: "V", gratia: "S", veritas: "S", facta: "V" });
  // the other readers: a breakdown with a verb comes out of their first sentence
  for (const [text, n] of [["confessions", 0], ["summa", 0], ["scg", 0]]) {
    const b = T.load(text).books[n];
    const r = roles(text, b.id, b.paras[0].k);
    assert.ok(Object.values(r).includes("V"), `${text} ${b.id} ${b.paras[0].k}: no verb found`);
  }
});

// The rules on a made-up sentence: an accusative + infinitive is a clause of its own, and a
// noun beside omnia or a describing word is not taken for the subject or object.
test("breakdowns: worked out right on an accusative + infinitive", () => {
  const Engine = require(path.join(T.ROOT, "engine.js"));
  const E = require(path.join(T.ROOT, "english.js"));
  const Lk = require(path.join(T.ROOT, "lookup.js"));
  const H = require(path.join(T.ROOT, "tools", "breakdown", "harness.js"));
  const en = new Engine(require(path.join(T.ROOT, "data.json")));
  Lk.setEngine(en);
  const run = (t) => {
    const { words, out } = H.sentences("scg", "none", "x", t, { tags: false });
    const s = out[0].s, r = H.roles(s);
    return { kinds: s.clauses.map((c) => c.kind), roles: Object.fromEntries(Object.entries(r).map(([i, x]) => [words[i], x])) };
  };
  const a = run("Philosophus dicit Deum esse bonum.");
  assert.deepStrictEqual(a.kinds, ["main", "acc-inf"]);
  assert.deepStrictEqual(a.roles, { Philosophus: "S", dicit: "V", Deum: "S", esse: "V", bonum: "C" });
  // volo takes a bare infinitive: the accusative is the infinitive's object, not a second clause
  assert.deepStrictEqual(run("Ego volo librum legere.").kinds, ["main"]);
});

// How right the rules are on John 1:1-18 (tools/breakdown/measure.js john): a floor, so a change
// that makes them worse fails. Raise it when the rules get better.
test("breakdowns: the rules stay as accurate as the hand-written John 1", () => {
  const { john } = require(path.join(T.ROOT, "tools", "breakdown", "measure.js"));
  const log = console.log; console.log = () => {};
  let sc; try { sc = john(); } finally { console.log = log; }
  const f1 = (r) => { const tp = sc.tp[r] || 0, p = tp / (tp + (sc.fp[r] || 0)), c = tp / (tp + (sc.fn[r] || 0)); return 2 * p * c / (p + c); };
  assert.ok(f1("V") >= 0.95, "verbs " + f1("V"));
  // (0.76, not 0.77: a second reading corrected John 1:1, where Verbum is the subject and the rules pick Deus)
  assert.ok(f1("S") >= 0.76, "subjects " + f1("S"));
  assert.ok(f1("O") >= 0.85, "objects " + f1("O"));
  assert.ok(sc.cc[0] / sc.cc[1] >= 0.9, "clause count");
});

// Aquinas's fixed patterns (Summa articles) and his word esse "being".
test("breakdowns: Summa article formulas, esse as a noun, reflexives, X est Y", () => {
  const Engine = require(path.join(T.ROOT, "engine.js"));
  const Lk = require(path.join(T.ROOT, "lookup.js"));
  const H = require(path.join(T.ROOT, "tools", "breakdown", "harness.js"));
  Lk.setEngine(H.en);
  const run = (t) => {
    const { words, out } = H.sentences("scg", "none", "x", t, { tags: false });
    const s = out[0].s, r = H.roles(s);
    return { s, kinds: s.clauses.map((c) => c.kind), roles: Object.fromEntries(Object.entries(r).map(([i, x]) => [words[i], x])), notes: s.clauses.flatMap((c) => c.notes).join(" ") };
  };
  // Respondeo dicendum quod…: dicendum is the verb (est understood) and the quod clause hangs on it
  let a = run("Respondeo dicendum quod duplex est demonstratio.");
  assert.deepStrictEqual(a.kinds, ["main", "quod"]);
  assert.strictEqual(a.roles.dicendum, "V");
  assert.strictEqual(a.s.clauses[1].to, 1);
  assert.match(a.notes, /opens Aquinas's own answer/);
  a = run("Ad primum ergo dicendum quod Deus est bonus.");
  assert.strictEqual(a.roles.dicendum, "V");
  assert.match(a.notes, /opens the reply to one objection/);
  // Videtur quod…, Sed contra est quod…, Utrum…, Ad primum sic proceditur
  a = run("Videtur quod Deus non sit.");
  assert.deepStrictEqual(a.kinds, ["main", "quod"]);
  assert.match(a.notes, /opens an objection/);
  a = run("Sed contra est quod Apostolus dicit.");
  assert.deepStrictEqual(a.kinds, ["main", "quod"]);
  assert.match(a.notes, /Sed contra/);
  a = run("Utrum Deus sit.");
  assert.deepStrictEqual(a.kinds, ["question"]);
  assert.deepStrictEqual(a.roles, { Utrum: "L", Deus: "S", sit: "V" });
  a = run("Ad primum sic proceditur.");
  assert.strictEqual(a.roles.proceditur, "V");
  assert.match(a.notes, /Every article opens with this line/);
  // every term the notes link to exists
  for (const x of ["article", "gerundive"]) assert.ok(B.TERMS[x], x);
  // esse as a noun: the subject of a sentence that starts with it, the object after a preposition
  a = run("Esse autem est actus entis.");
  assert.strictEqual(a.roles.Esse, "S");
  // an accusative before esse is its subject, and so is one after it (oportet esse actum)
  a = run("Ostenditur Deum esse bonum.");
  assert.deepStrictEqual(a.kinds, ["main", "acc-inf"]);
  assert.strictEqual(a.roles.Deum, "S");
  a = run("Oportet esse actum.");
  assert.deepStrictEqual(a.kinds, ["main", "acc-inf"]);
  assert.strictEqual(a.roles.actum, "S");
  // seipsum is a reflexive object, whatever gender it is read as
  a = run("Deus seipsum intelligit.");
  assert.deepStrictEqual(a.roles, { Deus: "S", seipsum: "O", intelligit: "V" });
  // haec est veritas: the pronoun before the verb is the subject
  assert.strictEqual(run("Haec est veritas.").roles.Haec, "S");
  // a noun that is first a noun is no participle with est (actus est …)
  assert.strictEqual(run("Actus est perfectio potentiae.").roles.Actus, "S");
});

// The panel (html()): one part at a time, each word over its meaning, for a reader who knows no grammar names.
test("breakdowns: the panel says who, the verb and what, with meanings, and folds the grammar away", () => {
  const words = ["Spiritus", "Dei", "non", "vidit", "omnem", "hominem"];
  const s = B.fromParse({ w: [0, 5], t: [[3, "nsubj", "NOUN"], [0, "nmod", "NOUN"], [3, "advmod", "PART"], [-1, "root", "VERB"], [5, "det", "DET"], [3, "obj", "NOUN"]] }, words);
  const means = ["the spirit", "of God", "not", "he/she/it saw (or: he/she/it has seen)", "every", "the man"];
  const h = B.html(s, words, 1, { meaning: (i) => ({ en: means[i] }) });
  const rows = [...h.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()]);
  assert.deepStrictEqual(rows, [["Who or what", "Spiritus the spirit Dei of God"], ["Verb", "non not vidit saw"], ["Acts on", "omnem every hominem the man"]]);
  assert.doesNotMatch(h.replace(/<details.*?<\/details>/g, ""), /clause|nominative|accusative|Next/); // one part: nothing to step through
  // two words that are one verb share a meaning; with no subject word, the tip says where "he" is
  const two = B.fromParse({ w: [0, 1], t: [[-1, "root", "VERB"], [0, "aux:pass", "AUX"]] }, ["factus", "est"]);
  const t = B.html(two, ["factus", "est"], 1, { meaning: (i) => (i ? { en: "is" } : { en: "he was made", aux: "est" }) });
  assert.match(t, />factus est<\/span><span class="bg">he was made</);
  assert.match(t, /No word for “he” here/);
});

test("a note that leans on endings shows them: each word, its ending and what it tells", () => {
  const words = ["voce", "magna", "clamavit", "Iesus"], c = { w: [0, 1, 2, 3] };
  const F = { voce: { DAT: 0, ABL: 1 }, magna: { ABL: 1 } };
  const form = (i, want) => {
    const f = F[words[i]];
    if (!f) return { end: "it", says: "he, she or it", cases: [], gender: "", verb: true, aux: "" };
    const cases = want && want in f ? [want] : Object.keys(f);
    return { end: words[i].slice(-1), says: cases.join(" or "), cases, gender: "F", noun: i === 0, aux: "" };
  };
  // magna can only be ablative, so voce, which it goes with, is too
  assert.deepStrictEqual(B.noteForms("*magna* goes with *voce*.", c, words, form), [{ w: "magna", end: "a", says: "ABL" }, { w: "voce", end: "e", says: "ABL" }]);
  // a case the note names wins
  assert.strictEqual(B.noteForms("*voce* is [[dative]] here.", c, words, form)[0].says, "DAT");
  // a note about the meaning alone shows none, and a word is shown once in a part
  assert.deepStrictEqual(B.noteForms("*voce* means “voice”.", c, words, form), []);
  const seen = new Set();
  B.noteForms("The ending of *voce*.", c, words, form, seen);
  assert.deepStrictEqual(B.noteForms("The ending of *voce*.", c, words, form, seen), []);
  assert.match(B.formsHTML([{ w: "voce", end: "e", says: "x" }]), /voc<span class="end">e<\/span>/);
});

// A note and the endings table under it must say the same. Each of these once named a case its table did not show:
// [book, verse, the word, the case the note names]
const CASES = [
  ["lc", "3:8", "Abrahæ", "dative"], ["lc", "12:19", "Anima", "vocative"], ["lc", "14:6", "illi", "dative"], ["lc", "17:13", "Iesu", "vocative"], ["lc", "23:54", "parasceves", "genitive"],
  ["mc", "3:27", "fortis", "genitive"], ["mc", "10:24", "Filioli", "vocative"], ["mc", "10:25", "acus", "genitive"],
  ["mt", "1:20", "fili", "vocative"], ["mt", "7:5", "Hypocrita", "vocative"], ["mt", "11:16", "pueris", "dative"], ["mt", "20:8", "vineæ", "genitive"], ["mt", "22:19", "census", "genitive"], ["mt", "26:42", "Pater", "vocative"], ["mt", "26:42", "mi", "vocative"],
];
test("a Gospel note that names a case has it in its endings table", () => {
  const H = require("../tools/breakdown/harness.js"), P = require("../popup.js"), S = require("../sentence.js"), M = require("../marks.js");
  M.setEngine(H.en); P.setEngine(H.en);
  const json = (f) => JSON.parse(fs.readFileSync(path.join(T.ROOT, f), "utf8"));
  const rowsOf = (book, k) => {
    const [c, v] = k.split(":"), { words, punct } = H.paraWords(json(`bible/${book}.json`).ch[c - 1].find((x) => String(x[0]) === v)[1]);
    const s = S.read(H.en, { words, punct, pieces: json(`bible/parse/${book}.json`)[k], tags: H.tagsFor("bible", book)[k] });
    const form = (i, want, gender) => P.form(words[i], s.popup(i), want, gender);
    return json(`bible/breakdown/${book}.json`)[k].flatMap((x) => x.clauses).flatMap((c) => { const seen = new Set(); return (c.notes || []).flatMap((t) => B.noteForms(t, c, words, form, seen)); });
  };
  const bad = [];
  for (const [book, k, w, name] of CASES) {
    const rows = rowsOf(book, k).filter((r) => r.w === w);
    if (!rows.some((r) => r.says.includes(`(${name})`))) bad.push(`${book} ${k} ${w}: the note says ${name}, the table ${rows.map((r) => r.says).join(" | ") || "nothing"}`);
  }
  // "of the household": the dictionary has no such form of familia, so the table leaves the word out
  if (rowsOf("mt", "10:25").some((r) => r.w === "familias")) bad.push("mt 10:25 familias: a row that says another case than the note");
  assert.ok(!bad.length, bad.join("\n"));
});
