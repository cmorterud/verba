// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Deterministic checks on a dependency parse of one Latin sentence (a model's parse of a Vulgate verse, see
// tools/batch), shared by the page (app.js, the breakdown panel's grammar check) and tools/parsecheck: rules from Latin grammar that a right parse can (almost) never break, tested against every
// reading Verba's dictionary allows for each word. A flag means "no reading of this word fits what the parse says
// it does", not "the tagger's first reading disagrees", so a flag stands whichever reading the context needs.
// No model, no network, no training data: only the dictionary (data.json via engine.js) and the rules below.
//
//   check(tokens, words, readings) -> [{ rule, i, msg }]
//   tokens:   [[head, rel, pos], ...] as in bible/parse/<book>.json (head = index in the piece, -1 = root)
//   words:    the piece's words
//   readings: for each word, ALL its dictionary readings (breakdown.js readings() of engine.analyze(), no tags),
//             [] for a word the dictionary doesn't know (such words are never flagged)
//
// Each rule's false-alarm rate was measured by running it over hand-made parses (the PROIEL treebank of the
// Vulgate New Testament, measuring only, see README.md): a rule that fires often on right parses is in SOFT and
// does not count towards a verse's flag.
(function (root) {
"use strict";

const NOMINAL = new Set(["N", "PRON", "ADJ", "VPAR", "NUM", "SUPINE"]);
const base = (rel) => rel.split(":")[0];
// case rules skip names (PROPN): the dictionary often has a Hebrew or Greek name as some unrelated Latin word
const isNominalPos = (p) => /^(NOUN|PRON|DET|ADJ|NUM)$/.test(p);
// words the Vulgate uses undeclined that the dictionary declines (pascha "Passover", Israel, manna), and the
// "modi" of "eius modi" written apart
const INDECL = /^(pascha|phase|israh?el|manna|sabaoth|amen|alleluia|osanna|hosanna|modi|cor[bv]an|racha|rabbi|rabboni|abba|ephphetha)$/i;

// the cases a word can be in, as a Set, or null when the dictionary gives it no case at all (unknown, or only
// verb/adverb/conjunction readings). "X" (indeclinable) means any case, so the word is not checked.
function cases(rs, w) {
  if (w && INDECL.test(w)) return null;
  const s = new Set();
  for (const r of rs) if (NOMINAL.has(r.pos) && r.case) s.add(r.case);
  if (!s.size || s.has("X")) return null;
  if (s.has("NOM")) s.add("VOC"); else if (s.has("VOC")) s.add("NOM");
  return s;
}
// (case, number, gender) triples of the word's nominal readings, for agreement; null if any is indeclinable
function forms(rs, w) {
  if (w && INDECL.test(w)) return null;
  const out = [];
  for (const r of rs) {
    if (!NOMINAL.has(r.pos) || !r.case) continue;
    if (r.case === "X") return null;
    out.push({ c: r.case, n: r.num || "X", g: r.gender || "X" });
  }
  return out.length ? out : null;
}
const gOk = (a, b) => a === b || a === "X" || b === "X" || (a === "C" && b !== "N") || (b === "C" && a !== "N");
const nOk = (a, b) => a === b || a === "X" || b === "X";
const cOk = (a, b) => a === b || (a === "NOM" && b === "VOC") || (a === "VOC" && b === "NOM");   // "Domine sanctus"
const agree = (fa, fb) => fa.some((a) => fb.some((b) => cOk(a.c, b.c) && nOk(a.n, b.n) && gOk(a.g, b.g)));

const finiteR = (r) => r.pos === "V" && /^(IND|SUB|IMP)$/.test(r.mood || "");
const isSum = (rs) => rs.some((r) => r.head === "sum" || r.kind === "TO_BE");
const isFio = (rs) => rs.some((r) => /^(fio|facio)$/.test(r.head) && r.voice === "PASSIVE") || rs.some((r) => r.head === "fio");

const POSNAME = { NOUN: "a noun", VERB: "a verb", AUX: "a verb", ADJ: "an adjective", PRON: "a pronoun", DET: "a pronoun", ADP: "a preposition", CCONJ: "a conjunction", SCONJ: "a conjunction" };
// which dictionary parts of speech can stand behind a model's (Universal Dependencies) part of speech
const POS_OK = {
  NOUN: (r) => NOMINAL.has(r.pos) || (r.pos === "V" && r.mood === "INF"),
  VERB: (r) => r.pos === "V" || r.pos === "VPAR" || r.pos === "SUPINE",
  AUX: (r) => r.pos === "V" || r.pos === "VPAR",   // futurum (est)
  ADJ: (r) => NOMINAL.has(r.pos),
  PRON: (r) => /^(PRON|ADJ|NUM|N)$/.test(r.pos),   // nemo, nihil are nouns in the dictionary
  DET: (r) => /^(PRON|ADJ|NUM|N)$/.test(r.pos),
  ADP: (r) => r.pos === "PREP" || r.pos === "ADV",   // obviam, palam, procul
  CCONJ: (r) => r.pos === "CONJ" || r.pos === "ADV",
  SCONJ: (r) => r.pos === "CONJ" || r.pos === "ADV" || r.pos === "PRON",
};
// the person a subject pronoun demands (ego/nos 1st, tu/vos 2nd); null for any other word, since a noun or
// ipse/omnes/multi can stand with a 1st or 2nd person verb ("omnes nos baptizati sumus", "servus vocatus es")
function personOf(w) {
  const l = String(w).toLowerCase();
  if (/^(ego|nos|nosmet|egomet)$/.test(l)) return "1";
  if (/^(tu|vos|tute|vosmet|tumet)$/.test(l)) return "2";
  return null;
}

// The rules. Names are stable (reports and the README use them).
//   pos           the model's part of speech fits none of the word's readings
//   subj-case     a nominal subject that can't be nominative (or accusative, as subject of an infinitive)
//   obj-case      a nominal object that can't be accusative (or genitive: memini, obliviscor...)
//   iobj-case     an indirect object that can't be dative (or accusative)
//   prep-case     a preposition whose noun can't be in any case the preposition takes
//   agree-mod     an adjective/determiner that can't agree with its noun in case, number and gender
//   agree-verb    a subject whose number (or person) can't match its finite verb's
//   cop           "cop" on a word that is no form of sum
//   aux-pass      "aux:pass" on a word that is no form of sum (or fio)
//   abl-abs       an ablative absolute (advcl:abs) whose participle or its subject can't be ablative
//   two-subj      a word with two subjects that are not joined by et/conj
//   two-obj       a word with two direct objects (double accusative is rare: soft)
//   nom-only      a word that can only be nominative used as iobj or obl (obj: see obj-case)
//   prep-order    a preposition after its noun (cum excepted)
//   aux-head      aux:pass on a word that is no participle
//   agree-pred    subject and predicate adjective/participle differ in number or gender (soft: Latin agrees by
//                 sense, "turba ... maledicti sunt", "unusquisque reversi sunt")
//   root          not exactly one root, or a head outside the piece, or a cycle
const SOFT = new Set(["two-obj", "iobj-case", "agree-pred"]);

function check(tokens, words, readings) {
  const n = tokens.length, flags = [];
  const add = (rule, i, msg) => flags.push({ rule, i, msg, soft: SOFT.has(rule) });
  const kids = tokens.map(() => []);
  let roots = 0;
  tokens.forEach(([h], i) => { if (h < 0) roots++; else if (h >= n) add("root", i, "head outside the piece"); else kids[h].push(i); });
  if (roots !== 1) add("root", tokens.findIndex(([h]) => h < 0), roots + " roots");
  for (let i = 0; i < n; i++) {   // cycles
    let j = i, steps = 0;
    while (j >= 0 && j < n && steps <= n) { j = tokens[j][0]; steps++; }
    if (steps > n) { add("root", i, "cycle"); break; }
  }
  const R = (i) => readings[i] || [];
  const known = (i) => R(i).length > 0;
  const rel = (i) => tokens[i][1], pos = (i) => tokens[i][2], head = (i) => tokens[i][0];
  const kidsBy = (i, f) => kids[i].filter((k) => f(rel(k)));

  // the finite verb that a word's subject goes with: the word itself, or its cop/aux child
  const verbOf = (h) => {
    if (h < 0 || h >= n) return null;
    const a = kids[h].find((k) => /^(cop|aux)/.test(rel(k)) && R(k).some(finiteR));
    if (a != null) return a;
    // a head that may be an infinitive or a participle is not checked (-re, -ta are also finite forms of other verbs)
    if (R(h).some(finiteR) && /^(VERB|AUX)$/.test(pos(h)) && !anyInf(R(h)) && !partic(R(h))) return h;
    return null;
  };
  // a head that is an infinitive (or has an infinitive copula/auxiliary): its subject may be accusative
  // (any infinitive reading counts: -re is also a passive imperative), or a participle (future infinitive with esse
  // left out: "sperans se accepturum"); a participle's subject may also be ablative (ablative absolute)
  const anyInf = (rs) => rs.some((r) => r.pos === "V" && r.mood === "INF");
  const partic = (rs) => rs.some((r) => r.pos === "VPAR");
  const infHead = (h) => h >= 0 && h < n && (anyInf(R(h)) || partic(R(h)) || kids[h].some((k) => /^(cop|aux)/.test(rel(k)) && anyInf(R(k))));
  const absHead = (h) => h >= 0 && h < n && (partic(R(h)) || rel(h) === "advcl:abs");

  for (let i = 0; i < n; i++) {
    if (!known(i)) continue;
    const rs = R(i), r = rel(i), p = pos(i), h = head(i);
    // part of speech
    const ok = POS_OK[p];
    if (ok && words[i].length > 1 && !rs.some(ok)) add("pos", i, `${words[i]} is read as ${POSNAME[p] || p}, which it can't be`);
    const cs = cases(rs, words[i]);
    // subject case
    if (/^nsubj/.test(r) && isNominalPos(p) && p !== "PROPN" && cs && !cs.has("NOM") && !cs.has("VOC")) {
      if (!(cs.has("ACC") && infHead(h)) && !(cs.has("ABL") && absHead(h))) add("subj-case", i, `${words[i]} can't be nominative${cs.has("ACC") ? " (and its verb is not an infinitive)" : ""}`);
    }
    // an object with its own preposition is partitive ("date nobis de oleo"): no case check
    if (r === "obj" && isNominalPos(p) && cs && !cs.has("ACC") && !cs.has("GEN") && !kids[i].some((k) => rel(k) === "case")) add("obj-case", i, `${words[i]} can't be accusative`);
    if (r === "iobj" && isNominalPos(p) && cs && !cs.has("DAT") && !cs.has("ACC")) add("iobj-case", i, `${words[i]} can't be dative`);
    // preposition and its noun
    if (r === "case" && h >= 0 && h < n && known(h)) {
      const pc = new Set(rs.filter((x) => x.pos === "PREP" && x.case).map((x) => x.case));
      const hc = cases(R(h), words[h]);
      if (pc.size && hc && isNominalPos(pos(h)) && ![...pc].some((c) => hc.has(c)))
        add("prep-case", i, `${words[i]} takes ${[...pc].join("/")}, ${words[h]} can't be that`);
    }
    // adjective / determiner agreement
    if ((r === "amod" || r === "det") && h >= 0 && h < n && known(h) && isNominalPos(pos(h))) {
      const fa = forms(rs, words[i]), fb = forms(R(h), words[h]);
      // a genitive modifier (eius, huius, omnium, huiusmodi) is a possessive, not an agreeing adjective: no check
      if (fa && fb && !fa.some((x) => x.c === "GEN") && !/modi$/i.test(words[i]) && !agree(fa, fb)) add("agree-mod", i, `${words[i]} can't agree with ${words[h]}`);
    }
    // subject and verb
    if (/^nsubj/.test(r) && isNominalPos(p) && cs) {
      const v = verbOf(h);
      if (v != null && known(v) && !anyInf(R(v))) {
        const vr = R(v).filter(finiteR);
        const joined = kids[i].some((k) => rel(k) === "conj");
        const subjNums = new Set(rs.filter((x) => NOMINAL.has(x.pos) && (x.case === "NOM" || x.case === "X" || x.case === "VOC" || x.case === "ACC")).map((x) => x.num || "X"));
        const per = rs.some((x) => x.case === "NOM") ? personOf(words[i]) : null;
        const numFits = joined || subjNums.has("X") || !subjNums.size || vr.some((x) => subjNums.has(x.num));
        const perFits = !per || vr.some((x) => x.person === per || !x.person || x.person === "0");
        if (!numFits) add("agree-verb", i, `${words[i]} (${[...subjNums].join("/")}) and ${words[v]} differ in number`);
        else if (!perFits) add("agree-verb", i, `${words[i]} (person ${per}) and ${words[v]} differ in person`);
      }
    }
    if (r === "cop" && !isSum(rs)) add("cop", i, `${words[i]} is used as “is”, but it is no form of sum`);
    if (r === "aux:pass" && !isSum(rs) && !isFio(rs)) add("aux-pass", i, `${words[i]} is used as a helping verb (“is”, “was”), but it is no form of sum`);
    if (r === "advcl:abs" && cs && !cs.has("ABL")) add("abl-abs", i, `${words[i]} can't be ablative`);
    if (h >= 0 && h < n && rel(h) === "advcl:abs" && /^nsubj/.test(r) && cs && !cs.has("ABL")) add("abl-abs", i, `${words[i]} (subject of an ablative absolute) can't be ablative`);
  }
  for (let i = 0; i < n; i++) {
    if (!known(i)) continue;
    const rs = R(i), r = rel(i), p = pos(i), h = head(i), cs = cases(rs, words[i]);
    // a word that can only be nominative/vocative used as an object, oblique or genitive-like modifier
    if (/^(iobj|obl)$/.test(r) && isNominalPos(p) && cs && [...cs].every((c) => c === "NOM" || c === "VOC") && !kids[i].some((k) => rel(k) === "case"))
      add("nom-only", i, `${words[i]} can only be nominative, yet it is not the subject`);
    // a preposition after its noun (only cum is put after: mecum, quibuscum)
    if (r === "case" && h >= 0 && h < n && h < i && !/^cum$/i.test(words[i]) && rs.some((x) => x.pos === "PREP") && isNominalPos(pos(h)))
      add("prep-order", i, `${words[i]} comes after ${words[h]}`);
    // aux:pass belongs on a participle
    if (r === "aux:pass" && h >= 0 && h < n && known(h) && !partic(R(h)) && !R(h).some((x) => x.pos === "ADJ"))
      add("aux-head", i, `${words[h]} is treated as a participle (like “made” in “was made”), but it can't be one`);
    // a subject and its predicate adjective or participle (with sum): same number and gender
    if (/^nsubj/.test(r) && isNominalPos(p) && h >= 0 && h < n && known(h) && /^(ADJ|VERB)$/.test(pos(h)) && kids[h].some((k) => /^(cop|aux)/.test(rel(k)))
        && !kids[i].some((k) => rel(k) === "conj") && !kids[h].some((k) => rel(k) === "case")) {
      const fs = forms(rs, words[i]), fh = forms(R(h).filter((x) => x.pos === "ADJ" || x.pos === "VPAR"), words[h]);
      if (fs && fh) {
        const subjF = fs.filter((x) => x.c === "NOM" || x.c === "ACC");
        if (subjF.length && !subjF.some((a) => fh.some((b) => b.c === a.c && nOk(a.n, b.n) && gOk(a.g, b.g))))
          add("agree-pred", i, `${words[i]} can't agree with ${words[h]}`);
      }
    }
  }
  // two subjects / two objects of one word
  for (let h = 0; h < n; h++) {
    // a relative pronoun beside another subject is the cleft "hic est qui...", which treebanks hang on one verb
    const relPron = (k) => R(k).some((x) => x.pos === "PRON" && x.kind === "REL") && /^qu/i.test(words[k]);
    const s = kidsBy(h, (x) => /^nsubj/.test(x)).filter((k) => !relPron(k)), o = kidsBy(h, (x) => x === "obj");
    if (s.length > 1) add("two-subj", s[1], `${words[h]} has ${s.length} subjects: ${s.map((k) => words[k]).join(", ")}`);
    if (o.length > 1) add("two-obj", o[1], `${words[h]} has ${o.length} objects: ${o.map((k) => words[k]).join(", ")}`);
  }
  return flags;
}

const api = { check, cases, forms, agree, SOFT, base };
if (typeof module !== "undefined" && module.exports) module.exports = api;
else root.VerbaParseCheck = api;
})(typeof window !== "undefined" ? window : this);
