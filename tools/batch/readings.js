// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Each word's reading in its sentence (case, number, gender, tense...), written as one short plain line, to be
// given to the parse job as input. The readings are the ones the site's popup shows first after the context
// tags (tools/tags, breakdown.js readings()); they are about 90% right on the Summa contra Gentiles, so the
// prompt says they are a strong hint and not a fact.
//   describe(reading) -> "noun, ablative singular neuter (os)"
"use strict";
const POS = { N: "noun", ADJ: "adjective", PRON: "pronoun", NUM: "number", V: "verb", VPAR: "participle", SUPINE: "supine", ADV: "adverb", PREP: "preposition", CONJ: "conjunction", INTERJ: "interjection" };
const CASE = { NOM: "nominative", GEN: "genitive", DAT: "dative", ACC: "accusative", ABL: "ablative", VOC: "vocative", LOC: "locative" };
const NUM = { S: "singular", P: "plural" };
const GEN = { M: "masculine", F: "feminine", N: "neuter", C: "masculine or feminine" };
const MOOD = { IND: "indicative", SUB: "subjunctive", IMP: "imperative", INF: "infinitive" };
const TENSE = { PRES: "present", IMPF: "imperfect", PERF: "perfect", PLUP: "pluperfect", FUT: "future", FUTP: "future perfect" };
const VOICE = { ACTIVE: "active", PASSIVE: "passive" };
const KIND = { REL: "relative", INTERR: "interrogative", INDEF: "indefinite", PERS: "personal", DEMONS: "demonstrative", REFLEX: "reflexive" };

function describe(r) {
  if (!r) return "unknown";
  const out = [];
  const pos = POS[r.pos] || "word";
  out.push(r.pos === "PRON" && KIND[r.kind] ? KIND[r.kind] + " " + pos : pos);
  const g = [];
  if (r.pos === "V") {
    if (r.mood === "INF") g.push("infinitive");
    else {
      if (r.person && r.person !== "0" && r.num && NUM[r.num]) g.push(r.person + " " + NUM[r.num]);
      if (MOOD[r.mood]) g.push(MOOD[r.mood]);
    }
    if (TENSE[r.tense]) g.push(TENSE[r.tense]);
    if (VOICE[r.voice]) g.push(VOICE[r.voice]);
  } else {
    if (CASE[r.case]) g.push(CASE[r.case]);
    if (NUM[r.num]) g.push(NUM[r.num]);
    if (GEN[r.gender]) g.push(GEN[r.gender]);
    if (r.pos === "VPAR") { if (TENSE[r.tense]) g.push(TENSE[r.tense]); if (VOICE[r.voice]) g.push(VOICE[r.voice]); }
  }
  let s = out[0] + (g.length ? ", " + g.join(" ") : "");
  if (r.head && r.pos !== "PREP" && r.pos !== "CONJ") s += ` (from ${r.head})`;
  return s;
}
module.exports = { describe };
