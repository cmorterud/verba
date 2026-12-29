// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The `walk` and `walkcheck` jobs: written sentence walk-throughs for Bible verses (bible/breakdown/, the format
// at the top of breakdown.js). `walk` writes them (Sonnet); `walkcheck` has a second model (Opus) read each one and
// send back a corrected copy where it is wrong. Items come from tools/batch/items/walk.js, which fixes the
// sentences, so the model only takes each one apart. The checks are the ones tests/breakdown.test.js makes.
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../../../breakdown.js");

const KINDS = ["main", "relative", "ut", "quod", "cum", "acc-inf", "abl-abs", "question", "if", "other"];
const ROLES = ["S", "V", "O", "C", "L"];
const INTS = { type: "array", items: { type: "integer" } };
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const SENTENCE = obj({
  en: { type: "string" },
  clauses: { type: "array", items: obj({
    id: { type: "string" }, kind: { type: "string", enum: KINDS }, parent: { type: "string" }, to: { type: "integer" },
    words: INTS, en: { type: "string" }, S: INTS, V: INTS, O: INTS, C: INTS, L: INTS, notes: { type: "array", items: { type: "string" } },
  }) },
});

const RULES = [
  "A verse is given with its words numbered from 0 and its sentences already marked. Return one entry per sentence, in order.",
  "For each sentence: en is the whole sentence in plain, natural English. clauses take it apart, the main clause first, then each clause after the one it hangs on.",
  "Each clause: id is a, b, c... within its sentence. kind is one of " + KINDS.join(", ") + " (main: stands on its own, also one joined by et or sed; quod covers quia and quoniam; if covers si and nisi). parent is the id of the clause it hangs on, or \"\" for none; to is the number of the word in the parent that it describes or completes, or -1 for none. words are the numbers of the clause's own words. Every word of the sentence is in exactly one clause.",
  "Clause en: that clause's own words in English, close to the Latin but readable. Where a clause that hangs on it belongs, write that clause's id in braces, such as {b}. Every child must appear this way in its parent's en. The first clause has no parent.",
  "S, V, O, C, L: word numbers in this clause that are the subject, the verb (every part of it), the direct object, the complement (what the subject is or is called) and linking words (et, sed, enim, qui, ut, quod, cum, si). Leave a list empty when there is none. Head words only: in 'filius Dei' the subject is filius.",
  "notes: 0 to 3 short notes. Write for someone who knows almost no Latin and has ADHD. The first note is the one that helps most. Main point first, everyday words, short sentences, one idea each, an example over a definition. Do not repeat what the page already shows: each word's meaning and which word is subject, verb or object. Good notes: a word order that misleads, a word left out, an ending that changes the meaning, an idiom. No note is better than an empty one. No doctrine or commentary.",
  "In notes, put Latin words in *asterisks*. Write a grammar word as [[term]] or [[term|shown text]] the first time you use it, where term is one of: " + Object.keys(B.TERMS).filter((k) => !["parts", "cases", "article", "checked", "job"].includes(k)).join(", ") + ". Use no grammar word outside that list without saying what it means.",
  "Read the Latin itself. The Douay-Rheims English and the machine analysis, where given, are help and can be wrong.",
].join("\n");

const EXAMPLE = 'Example, for "In principio erat Verbum, et Verbum erat apud Deum." one of the clauses is {"id":"b","kind":"main","parent":"","to":-1,"words":[4,5,6,7,8],"en":"and the Word was with God,","S":[5],"V":[6],"O":[],"C":[],"L":[4],"notes":["*apud* means “with” here. The word after it is always [[accusative]]: *Deum*, not *Deus*."]}';

// A note that marks a word the page has no explanation for keeps the word, unmarked: not worth losing a verse over.
const known = (note) => String(note).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, term, shown) => (Object.hasOwn(B.TERMS, term) ? m : shown || term));
function clean(sentences) {
  if (Array.isArray(sentences)) for (const s of sentences) for (const c of (s && s.clauses) || []) {
    c.notes = (c.notes || []).map(known);
    // a clause that names no word of its parent hangs on the parent's verb
    const p = c.parent && s.clauses.find((x) => x.id === c.parent);
    if (p && p !== c && p.words.length && !p.words.concat(c.words).includes(c.to)) c.to = (p.V || []).find((i) => p.words.includes(i)) ?? p.words[0];
  }
  return sentences;
}

// what is wrong with the sentences of one verse, or null
function check(sentences, it) {
  if (!Array.isArray(sentences) || sentences.length !== it.sentences.length) return `needs ${it.sentences.length} sentences`;
  for (let n = 0; n < sentences.length; n++) {
    const s = sentences[n], [lo, hi] = it.sentences[n];
    if (!s || !s.en || !Array.isArray(s.clauses) || !s.clauses.length || s.clauses[0].parent) return "needs an English, and a clause with no parent first";
    const byId = new Map(s.clauses.map((c) => [c.id, c])), seen = new Set();
    if (byId.size !== s.clauses.length) return "clause ids repeat";
    for (const c of s.clauses) {
      if (!/^\w+$/.test(c.id) || !KINDS.includes(c.kind)) return "bad id or kind";
      const p = c.parent ? byId.get(c.parent) : null;
      if (c.parent && (!p || p === c || !p.words.concat(c.words).includes(c.to))) return `clause ${c.id} hangs on nothing`;
      if (p && !p.en.includes(`{${c.id}}`)) return `clause ${c.id} is not in its parent's English`;
      for (const i of c.words) { if (i < lo || i > hi || seen.has(i)) return `word ${i} is out of place`; seen.add(i); }
      for (const r of ROLES) for (const i of c[r] || []) if (!c.words.includes(i)) return `role ${r} on a word outside clause ${c.id}`;
      for (const m of c.en.matchAll(/\{(\w+)\}/g)) if (!byId.get(m[1]) || byId.get(m[1]).parent !== c.id) return `{${m[1]}} is not a clause of ${c.id}`;
      // a chain of parents must end
      for (let x = c, k = 0; x.parent; x = byId.get(x.parent)) if (++k > s.clauses.length || !byId.get(x.parent)) return "clauses hang in a circle";
    }
    if (seen.size !== hi - lo + 1) return "a word is in no clause";
  }
  return null;
}

// the model's shape -> the page's
function toPage(sentences, it) {
  return sentences.map((s, n) => ({
    w: it.sentences[n], en: s.en,
    clauses: s.clauses.map((c) => {
      const roles = {};
      for (const r of ROLES) for (const i of c[r] || []) roles[i] = r;
      return { id: c.id, kind: c.kind, ...(c.parent ? { parent: c.parent, to: c.to } : {}), w: c.words.slice().sort((a, b) => a - b), en: c.en, roles, notes: c.notes || [] };
    }),
  }));
}

const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
function writeOut(final, { out }, pick) {
  const cur = readJson(out, { format: "verba-walk-1", items: {} });
  for (const f of final) cur.items[f.item.id] = { book: f.item.book, k: f.item.k, sentences: pick(f) };
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(cur) + "\n");
  return Object.keys(cur.items).length;
}

const describe = (it) => [
  `${it.ref}: ${it.text}`,
  it.english ? `Douay-Rheims: ${it.english}` : "",
  "words:", ...it.words.map((w, i) => `${i} ${w}`),
  "sentences (first and last word): " + it.sentences.map(([a, b]) => `${a}-${b}`).join(", "),
  it.analysis ? "machine analysis (may be wrong):\n" + it.analysis : "",
].filter(Boolean).join("\n");

const wordsOf = (request) => Math.max(1, (String(request.params.messages[0].content).match(/\n\d+ \S/g) || []).length);
const common = {
  maxTokens: 16000,
  load: (file) => JSON.parse(fs.readFileSync(file, "utf8")),
  nOptions: () => 0,
  differs: () => false,
  none: () => false,
  same: () => true,
  stratum: (it) => it.book,
};
const mockSentences = (it) => it.sentences.map(([lo, hi]) => ({ en: "Mock.", clauses: [{ id: "a", kind: "main", parent: "", to: -1, words: Array.from({ length: hi - lo + 1 }, (_, j) => lo + j), en: "Mock.", S: [], V: [], O: [], C: [], L: [], notes: [] }] }));

const walk = {
  ...common,
  system: ["You write sentence walk-throughs of the Latin Vulgate for a learning site. A walk-through takes one sentence apart into its clauses and gives each its English and a short note.", RULES, EXAMPLE].join("\n"),
  schema: obj({ sentences: { type: "array", items: SENTENCE } }),
  outFor: (r) => 300 + 55 * wordsOf(r),
  prompt: describe,
  validate(a, it) {
    const bad = check(clean(a && a.sentences), it);
    return bad || { sentences: a.sentences, sure: true };
  },
  mock: (it) => ({ sentences: mockSentences(it) }),
  write: (final, opts) => writeOut(final, opts, (f) => f.ans.sentences),
};

const walkcheck = {
  ...common,
  system: ["You check sentence walk-throughs of the Latin Vulgate before a learning site shows them. Another AI wrote the draft. A beginner will trust it, so look for real errors: a wrong translation, a wrong subject, verb, object or complement, a word in the wrong clause, a clause hung on the wrong word, a false or confusing statement in a note.",
    "If the draft is right, set ok to true and return an empty sentences list. Matters of taste are not errors. If anything is wrong, set ok to false, say what in why, and return every sentence of the verse again, corrected. The rules the draft had to follow:", RULES].join("\n"),
  schema: obj({ ok: { type: "boolean" }, why: { type: "string" }, sentences: { type: "array", items: SENTENCE } }),
  outFor: (r) => 250 + 25 * wordsOf(r),
  prompt: (it) => describe(it) + "\ndraft:\n" + JSON.stringify(it.draft),
  validate(a, it) {
    if (!a || typeof a.ok !== "boolean") return "no ok";
    if (a.ok) return { ok: true, sentences: it.draft, sure: true };
    const bad = check(clean(a.sentences), it);
    return bad || { ok: false, why: String(a.why || "").slice(0, 600), sentences: a.sentences, sure: true };
  },
  mock: () => ({ ok: true, why: "", sentences: [] }),
  write: (final, opts) => writeOut(final, opts, (f) => toPage(f.ans.sentences, f.item)),
};

module.exports = { walk, walkcheck, check, clean, toPage };
