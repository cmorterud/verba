// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Universal Dependencies (CoNLL-U) tagging read against the dictionary's own readings: which of
// the readings engine.js gives for a word (Engine.prototype.analyze) is the one a tagged corpus
// or a parser chose for it in its sentence. Shared by the tools that make the context tags
// (tools/tags/*.js) and by the measurement (tools/tags/measure.js).
"use strict";
const fs = require("fs");

const norm = require("../../engine.js").norm;

// ---------- CoNLL-U ----------
// Sentences: { id, ref, text, toks: [{ form, parts: [ud] }] }. A multi-word token (essetque =
// esset + que) is one token whose parts are its words; punctuation is dropped, as the readers
// don't make it tappable.
function readConllu(file) {
  const out = [];
  let s = null, range = null;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line) { if (s) out.push(s); s = null; continue; }
    if (!s) s = { id: "", ref: "", text: "", toks: [] };
    if (line[0] === "#") {
      const m = line.match(/^# (sent_id|reference|text) = (.*)$/);
      if (m) s[m[1] === "sent_id" ? "id" : m[1] === "reference" ? "ref" : "text"] = m[2];
      continue;
    }
    const c = line.split("\t");
    if (c[0].includes(".")) continue;
    if (c[0].includes("-")) { const [a, b] = c[0].split("-").map(Number); range = { a, b, tok: { form: c[1], parts: [] } }; s.toks.push(range.tok); continue; }
    const w = { form: c[1], lemma: c[2], upos: c[3], feats: feats(c[5]), id: Number(c[0]), head: Number(c[6]), deprel: c[7] };
    const n = Number(c[0]);
    if (range && n >= range.a && n <= range.b) { range.tok.parts.push(w); continue; }
    range = null;
    if (w.upos === "PUNCT" || !norm(w.form)) {
      // what follows a word, as the site's texts have it (tools/breakdown/harness.js): "." a stop, "," a comma
      const last = s.toks[s.toks.length - 1];
      if (last && last.p !== ".") last.p = /[.;:?!]/.test(w.form) ? "." : /,/.test(w.form) ? "," : last.p;
      continue;
    }
    s.toks.push({ form: w.form, parts: [w] });
  }
  if (s) out.push(s);
  return out;
}
function feats(f) {
  const o = {};
  if (f && f !== "_") for (const kv of f.split("|")) { const [k, v] = kv.split("="); o[k] = v; }
  return o;
}

// ---------- One reading against one UD word ----------
const CASE = { Nom: "NOM", Gen: "GEN", Dat: "DAT", Acc: "ACC", Abl: "ABL", Voc: "VOC", Loc: "LOC" };
const NUM = { Sing: "S", Plur: "P" };
const GEN = { Masc: "M", Fem: "F", Neut: "N" };
const MOOD = { Ind: "IND", Sub: "SUB", Imp: "IMP" };
const KIND = { Rel: "REL", Int: "INTERR", Ind: "INDEF", Prs: "PERS", Dem: "DEMONS", Rcp: "PERS" };
function udTense(f) {
  const t = f.Tense, a = f.Aspect;
  if (t === "Pres") return "PRES";
  if (t === "Past") return a === "Imp" ? "IMPF" : "PERF";
  if (t === "Pqp") return "PLUP";
  if (t === "Fut") return a === "Perf" ? "FUTP" : "FUT";
  return null;
}

// The reading as the popup tells it apart: part of speech and grammar
function readingPOS(r) {
  if (r.u) return r.u.pos;
  if (r.x) return r.x.pos;
  return r.e.pos;
}
// How well the part of speech fits: 2 the same, 1 a near relative (a noun the dictionary only
// has as an adjective or participle, a determiner it calls an adjective), 0 not at all.
const POS_FIT = {
  NOUN: { N: 2, ADJ: 1, VPAR: 1, PRON: 1, NUM: 1, SUPINE: 1, V: 1 }, // V: esse "being", an infinitive as a noun
  PROPN: { N: 2, ADJ: 1 },
  ADJ: { ADJ: 2, VPAR: 1, N: 1, NUM: 1, PRON: 1, PACK: 1 },
  DET: { PRON: 2, PACK: 2, ADJ: 2, NUM: 1 },
  PRON: { PRON: 2, PACK: 2, ADJ: 1 },
  NUM: { NUM: 2, ADJ: 1 },
  ADV: { ADV: 2, CONJ: 1, PREP: 1, ADJ: 0 },
  PART: { ADV: 2, CONJ: 1 },
  ADP: { PREP: 2, ADV: 1 },
  CCONJ: { CONJ: 2, ADV: 1 },
  SCONJ: { CONJ: 2, ADV: 1 },
  INTJ: { INTERJ: 2, ADV: 1 },
};
function posFit(ud, r) {
  const p = readingPOS(r), f = ud.feats;
  if (ud.upos === "VERB" || ud.upos === "AUX") {
    if (f.VerbForm === "Part" || f.VerbForm === "Gdv") return p === "VPAR" ? 2 : p === "ADJ" ? 1 : 0;
    if (f.VerbForm === "Sup") return p === "SUPINE" ? 2 : 0;
    if (f.VerbForm === "Ger") return p === "VPAR" || p === "N" ? 1 : 0;
    return p === "V" ? 2 : 0;
  }
  return (POS_FIT[ud.upos] || {})[p] || 0;
}
// The dictionary words this reading belongs to, spelled as a lemma would be
function lemmas(en, r) {
  const out = new Set();
  if (r.u) { out.add(norm(r.u.orig)); return out; }
  const e = r.e;
  // every part of the dictionary form: a treebank may name a verb by its infinitive (esse)
  for (const w of en.dictionaryForm(e).text.split(/[ ,]+/)) if (w) out.add(norm(w));
  for (const s of e.ns || []) if (s) out.add(s); // a stem can be the lemma itself (non, ad, in)
  if (e.family) for (const m of e.family.members || []) out.add(norm(en.dictionaryForm(m).text.split(/[ ,]+/)[0]));
  return out;
}
// Grammar that disagrees, feature by feature (0 = all agree)
function clashes(ud, r) {
  const a = r.x ? r.x.a : r.u ? r.u.a : {};
  const f = ud.feats;
  let n = 0;
  const cmp = (have, want) => { if (!want || !have || have === "X") return; if (have !== want) n++; };
  cmp(a.case, CASE[f.Case]);
  cmp(a.num, NUM[f.Number]);
  if (a.gender && f.Gender) {
    const g = f.Gender.split(",").map((x) => GEN[x]);
    if (a.gender === "C") { if (!g.includes("M") && !g.includes("F")) n++; }
    else if (a.gender !== "X" && !g.includes(a.gender)) n++;
  }
  if (f.VerbForm === "Inf") cmp(a.mood, "INF");
  else cmp(a.mood, MOOD[f.Mood]);
  if (f.Person) cmp(a.person, f.Person);
  cmp(a.tense, udTense(f));
  if (f.Voice) cmp(a.voice, f.Voice === "Pass" ? "PASSIVE" : "ACTIVE");
  if (f.VerbForm === "Gdv") cmp(a.tense, "FUT");
  // which pronoun: a determiner (aliqua res) is the adjectival one, "some"; a pronoun standing
  // alone (aliquid) the indefinite "something", a relative the relative
  if (r.e && r.e.pos === "PRON" && f.PronType && r.e.a.kind && KIND[f.PronType] && !(ud.upos === "DET" && r.e.a.kind === "ADJECT") && r.e.a.kind !== KIND[f.PronType]) n += 3; // "anyone" for "which" is worse than a wrong case
  return n;
}

// The readings that fit a UD word best, or [] if none fits its part of speech. A reading's fit:
// part of speech first, then the lemma, then how few grammar features clash.
function bestFits(en, res, ud) {
  const lem = norm(ud.lemma);
  let best = null, out = [];
  for (const r of res) {
    // -que, -ne, -ve are words of their own in a treebank (a multi-word token); -dem, -met, -pte are not
    if (r.enclitic && ["que", "ne", "ue", "ve"].includes(r.enclitic.text) && !ud._enclitic) continue;
    const pf = posFit(ud, r);
    if (!pf) continue;
    const key = [lemmas(en, r).has(lem) ? 1 : 0, pf, -clashes(ud, r)];
    const c = best ? cmpKey(key, best) : 1;
    if (c > 0) { best = key; out = [r]; } else if (c === 0) out.push(r);
  }
  return { best, fits: out };
}
function cmpKey(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

// The word as one UD word: an enclitic token (essetque) is its first part, marked so the
// readings with the enclitic are the ones that fit.
function mainPart(tok) {
  if (tok.parts.length === 1) return tok.parts[0];
  const p = Object.assign({}, tok.parts[0], { _enclitic: true });
  return p;
}

module.exports = { readConllu, bestFits, mainPart, posFit, clashes, lemmas, readingPOS, norm };
