// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Which case a word has in its sentence. A form like "illi" can be dative singular or nominative plural;
// the sentence usually settles it, the way a reader does: find the verb (its person and number), the subject
// is a nominative that agrees with it, the object is an accusative, a preposition fixes its noun's case, and
// an adjective takes its noun's case. The case marks (marks.js) use this to drop the cases a word cannot have
// here and keep the striped mark only where the sentence leaves it open.
//
//   resolveParse(tokens, words, readings) -> per word null (nothing to say) or { c: ["DAT"], n: ["S"] | null }
//     tokens: a parse of the sentence as in bible/parse/<book>.json, [[head, rel, pos], ...], head -1 = root
//     words, readings: the sentence's words and ALL their dictionary readings (breakdown.js readings())
//   resolveAuto(sentence, words, readings, lo) -> the same, from the rule-based breakdown (breakdown.js auto()),
//     where no parse exists: subjects and objects the rules found
//
// Only narrows: a word keeps the cases it could have if the sentence's answer does not fit any reading of it.
// No model, no network: the dictionary and the rules below.
(function (root) {
"use strict";

const PC = root.VerbaParseCheck || require("./parsecheck.js");
const base = (rel) => rel.split(":")[0];

const gOk = (a, b) => a === b || a === "X" || b === "X" || (a === "C" && b !== "N") || (b === "C" && a !== "N");
const nOk = (a, b) => a === b || a === "X" || b === "X";
const cOk = (a, b) => a === b || (a === "NOM" && b === "VOC") || (a === "VOC" && b === "NOM");
const finiteR = (r) => r.pos === "V" && /^(IND|SUB|IMP)$/.test(r.mood || "");
const anyInf = (rs) => rs.some((r) => r.pos === "V" && r.mood === "INF");
const partic = (rs) => rs.some((r) => r.pos === "VPAR");

// what a state (a list of {c, n, g} the word can still be) shows to the marks
function summary(orig, now) {
  if (!now || (now.length === orig.length && now.every((x, k) => x === orig[k] || x.c === orig[k].c))) return null;
  const c = [...new Set(now.map((x) => x.c))];
  const ns = new Set(now.map((x) => x.n));
  return { c, n: ns.has("X") ? null : [...ns] };
}

function resolveParse(tokens, words, readings) {
  const n = tokens.length;
  const R = (i) => readings[i] || [];
  const rel = (i) => tokens[i][1], pos = (i) => tokens[i][2], head = (i) => tokens[i][0];
  const kids = tokens.map(() => []);
  tokens.forEach(([h], i) => { if (h >= 0 && h < n) kids[h].push(i); });
  const st = words.map((w, i) => PC.forms(R(i), w));
  const orig = st.map((s) => s);
  const keep = (i, f) => { if (!st[i]) return; const a = st[i].filter(f); if (a.length) st[i] = a; };
  const inCases = (set) => (x) => set.includes(x.c);
  const isNom = (i) => /^(NOUN|PROPN|PRON|DET|ADJ|NUM)$/.test(pos(i)) || R(i).some((r) => r.pos === "VPAR");

  // the finite verb of a subject: the head itself, or its cop/aux child
  const verbOf = (h) => {
    if (h < 0 || h >= n) return null;
    const a = kids[h].find((k) => /^(cop|aux)/.test(rel(k)) && R(k).some(finiteR));
    if (a != null) return a;
    if (R(h).some(finiteR) && /^(VERB|AUX)$/.test(pos(h)) && !anyInf(R(h)) && !partic(R(h))) return h;
    return null;
  };
  // the cases a preposition kid of word i allows (one case for ad, two for in), or null if there is none
  const prepCases = (i) => {
    const k = kids[i].find((x) => rel(x) === "case" && R(x).some((r) => r.pos === "PREP"));
    if (k == null) return null;
    const cs = R(k).filter((r) => r.pos === "PREP" && r.case).map((r) => r.case);
    return cs.length ? cs : null;
  };

  // from the root down: a word's head has its answer before the word asks
  const order = [], seen = new Set();
  const queue = tokens.map((t, i) => i).filter((i) => head(i) < 0);
  while (queue.length) {
    const i = queue.shift();
    if (seen.has(i)) continue;
    seen.add(i); order.push(i);
    queue.push(...kids[i]);
  }
  for (const i of order) {
    if (!st[i]) continue;
    const r = rel(i), b = base(r), h = head(i), p = pos(i);
    if (!isNom(i) || /^(ADP|SCONJ|CCONJ)$/.test(p)) continue;
    const pc = prepCases(i);
    // a corrected parse can name the case of a word whose job does not show it: [head, rel, pos, case] (sources/parse/)
    if (tokens[i][3]) { keep(i, inCases([tokens[i][3]])); continue; }
    const hasConj = kids[i].some((k) => rel(k) === "conj");
    if (/^nsubj/.test(r) || r === "csubj") {
      const hr = h >= 0 ? R(h) : [];
      const fin = verbOf(h) != null, inf = anyInf(hr) || kids[h]?.some((k) => /^(cop|aux)/.test(rel(k)) && anyInf(R(k)));
      let ok;
      if (h >= 0 && rel(h) === "advcl:abs") ok = ["ABL"];
      else if (fin && !inf) ok = ["NOM"];
      else if (inf && !fin && !hr.some(finiteR)) ok = ["ACC"];
      else if (inf) ok = ["NOM", "ACC"];
      else if (hr.length && partic(hr) && !hr.some(finiteR)) ok = ["NOM", "ACC", "ABL"];
      // no verb at all: what a nominative says something about is nominative too ("Ignitum eloquium tuum")
      else if (!inf && st[h] && st[h].every((x) => /^(NOM|VOC)$/.test(x.c))) ok = ["NOM"];
      else ok = ["NOM", "ACC"];
      keep(i, inCases(ok));
      // a subject and its verb agree in number (two subjects joined by et make a plural)
      const v = verbOf(h);
      if (v != null && !hasConj && st[i].some((x) => x.c === "NOM") && !(rel(h) === "advcl:abs")) {
        const nums = new Set(R(v).filter(finiteR).map((x) => x.num).filter(Boolean));
        // (not when no nominative is left: "turba ... convenirent", agreement by sense)
        if (nums.size === 1) { const nn = [...nums][0]; if (st[i].some((x) => x.c === "NOM" && nOk(x.n, nn))) keep(i, (x) => x.c !== "NOM" || nOk(x.n, nn)); }
      }
    } else if (r === "obj") {
      keep(i, inCases(["ACC"]));
    } else if (r === "iobj") {
      keep(i, inCases(["DAT"]));
    } else if (r === "vocative") {
      // the vocative is the nominative's form for most nouns (Magister, Domine is its own): say so outright
      st[i] = st[i].filter((x) => x.c === "NOM" || x.c === "VOC").map((x) => ({ ...x, c: "VOC" }));
      if (!st[i].length) st[i] = orig[i];
    } else if (r === "obl:agent") {
      keep(i, inCases(["ABL"]));
    } else if (r === "obl" || r === "obl:arg" || r === "obl:tmod" || r === "advmod") {
      keep(i, inCases(pc || ["GEN", "DAT", "ACC", "ABL"]));
    } else if (r === "nmod") {
      // a pronoun the parse calls a modifier ("quis vestrum", "any of you") is the genitive of vos, not an adjective agreeing with its head
      if (p === "PRON" && !pc && h >= 0 && st[i].some((x) => x.c === "GEN") && R(i).some((x) => x.pos === "PRON" && x.case === "GEN")) keep(i, inCases(["GEN"]));
      else if (pc) keep(i, inCases(pc));
      else if (h >= 0 && st[h]) keep(i, inCases(["GEN", ...st[h].map((x) => x.c)]));
      else keep(i, inCases(["GEN"]));
    } else if (b === "amod" || b === "det" || b === "nummod" || b === "acl" || b === "appos" || b === "conj" || b === "flat") {
      // describes or repeats the word it hangs on: its case (and, for an adjective, number and gender)
      const hs = h >= 0 ? st[h] : null;
      if (hs && !(b === "acl" && r === "acl:relcl") && isNom(h)) {
        const adj = b === "amod" || b === "det" || b === "nummod" || b === "acl";
        const genitiveOwn = st[i].some((x) => x.c === "GEN") && (b === "det" || b === "amod") && !st[i].some((x) => hs.some((y) => cOk(x.c, y.c) && nOk(x.n, y.n) && gOk(x.g, y.g)));
        if (!genitiveOwn) {
          const f = (x) => hs.some((y) => cOk(x.c, y.c) && (!adj || (nOk(x.n, y.n) && gOk(x.g, y.g))));
          // conj: "Petrus et Maria" differ in number and gender, but the word that follows et stands in the same case
          keep(i, f);
          // "fratres mei": the head is vocative, so the word that goes with it is too (mei has the nominative's form)
          if (hs.every((y) => y.c === "VOC") && st[i].some((x) => x.c === "NOM")) st[i] = st[i].filter((x) => x.c === "NOM" || x.c === "VOC").map((x) => ({ ...x, c: "VOC" }));
        }
      }
    }
    if (!pc && /^(NOUN|PROPN|PRON|ADJ|DET|NUM)$/.test(p)) {
      const be = kids[i].filter((k) => /^(cop|aux)/.test(rel(k)));
      // what has a finite "is" of its own is nominative, whatever the clause hangs on ("cum gentes essetis")
      // (left alone in "quæ legis sunt", "what belongs to the law": a genitive can stand there too)
      if (/^(advcl|ccomp|csubj|conj|parataxis|dep)$/.test(b) && be.some((k) => rel(k) === "cop" && R(k).some(finiteR) && !anyInf(R(k)))) keep(i, inCases(["NOM", "VOC"]));
      // a sentence with no verb: "Fons turbatus pede"
      if (b === "root" && !be.length) keep(i, inCases(["NOM", "VOC"]));
      // what someone is called, made or born stands in the subject's case: "filii Dei vocabuntur", "cæcus natus est"
      const passive = (x) => (x.pos === "VPAR" || finiteR(x)) && (/^(fio|nascor|morior)$/.test(x.head) || (x.voice === "PASSIVE" && x.kind !== "DEP"));
      if (b === "xcomp" && h >= 0 && R(h).length && R(h).every(passive) && verbOf(h) != null) keep(i, inCases(["NOM"]));
    }
    // a word with a copula ("est") and no case of its own to take: the predicate of a nominative subject
    if (kids[i].some((k) => rel(k) === "cop") && (b === "root" || b === "ccomp" || b === "conj" || b === "parataxis" || b === "advcl")) {
      const subj = kids[i].find((k) => /^nsubj/.test(rel(k)));
      const sc = subj != null ? PC.cases(R(subj), words[subj]) : null;
      if (!(sc && sc.size === 1 && sc.has("ACC")) && !/^(obj|iobj|obl|nmod|amod)$/.test(b)) keep(i, inCases(subj != null || b === "root" ? ["NOM", "VOC"] : ["NOM", "VOC", "ACC"]));
    }
  }
  return st.map((s, i) => (orig[i] ? summary(orig[i], s) : null));
}

// from the rules' own breakdown: the subjects (nominative, agreeing with the clause's verb) and objects
// (accusative) it found. lo: the index of the sentence's first word; words/readings by paragraph index.
const NUM = { S: "S", P: "P" };
function resolveAuto(sentence, words, readings, out) {
  const res = out || [];
  for (const c of sentence.clauses || []) {
    const vs = Object.entries(c.roles || {}).filter(([, r]) => r === "V").map(([i]) => +i);
    const nums = new Set(vs.flatMap((v) => (readings[v] || []).filter(finiteR).map((x) => x.num).filter(Boolean)));
    for (const [i0, r] of Object.entries(c.roles || {})) {
      const i = +i0;
      if (r !== "S" && r !== "O") continue;
      const fm = PC.forms(readings[i] || [], words[i]);
      if (!fm) continue;
      // a form that is nominative and accusative alike (verbum, hoc, omnia, servos...) is left to the parse:
      // the rules find subjects and objects from the word order, which cannot tell these two apart
      if (fm.some((x) => x.c === "NOM") && fm.some((x) => x.c === "ACC")) continue;
      let now = fm.filter((x) => (r === "S" ? x.c === "NOM" : x.c === "ACC"));
      // a subject agrees with its verb in number; one that does not (a name, a noun by sense) is not settled
      if (r === "S" && nums.size === 1) { const nn = NUM[[...nums][0]]; now = now.filter((x) => nOk(x.n, nn)); }
      if (!now.length) continue;
      res[i] = summary(fm, now);
    }
  }
  return res;
}

// The dictionary ranks a word's readings by how common they are; the parse says what the word is here. Its part
// of speech and its case (from resolveParse) count against the readings they rule out: "vero" with Deo is "true",
// not "but"; "reges eos" is "you will rule them", not "the kings". A word of a near class (a noun the dictionary
// has only as an adjective) loses less than one of a wrong class. Scores only go down, so a reading the sentence
// leaves open stays beside the best one and the popup still offers both.
const FITS = {
  NOUN: ["N", "ADJ VPAR PRON PACK NUM"], PROPN: ["N", "ADJ"], VERB: ["V VPAR SUPINE", ""], AUX: ["V VPAR", ""],
  ADJ: ["ADJ NUM", "VPAR N PRON PACK"], DET: ["PRON PACK ADJ NUM", ""], PRON: ["PRON PACK", "ADJ NUM"], NUM: ["NUM", "ADJ"],
  ADV: ["ADV", "CONJ"], PART: ["ADV", "CONJ"], ADP: ["PREP", "ADV"], CCONJ: ["CONJ", "ADV"], SCONJ: ["CONJ", "ADV PRON"], INTJ: ["INTERJ", "ADV"],
};
for (const k in FITS) FITS[k] = FITS[k].map((x) => new Set(x.split(" ")));
// "in" with the ablative is "in", with the accusative "into": the cases the word it goes with can have here
function prepWant(tokens, words, readings, wants, i) {
  const [h, rel, pos] = tokens[i];
  if (pos !== "ADP" || base(rel) !== "case" || h < 0 || h >= tokens.length) return null;
  const cs = wants[h] ? wants[h].c : [...(PC.cases(readings[h] || [], words[h]) || [])];
  return cs.length ? { c: cs, n: null } : null;
}
const NEAR = 25, WRONG = 60, CASE = 40, NUMBER = 20;
//   res: Engine.prototype.analyze's readings; upos: the parse's part of speech; want: resolveParse's answer (for a
//   preposition, prepWant's) or null
//   -> the readings with their new scores, best first (res itself when the parse has nothing to say)
function rescore(res, upos, want) {
  const fit = FITS[upos];
  if (!fit || res.length < 2) return res;
  const out = res.map((r) => {
    const pos = (r.u || r.x || r.e).pos, a = r.x ? r.x.a : r.u ? r.u.a : pos === "PREP" ? r.e.a : r.direct || {};
    let off = fit[0].has(pos) ? 0 : fit[1].has(pos) ? NEAR : WRONG;
    if (want) {
      if (a.case && a.case !== "X" && !want.c.some((c) => cOk(c, a.case))) off += CASE;
      if (want.n && a.num && !want.n.some((n) => nOk(n, a.num))) off += NUMBER;
    }
    return Object.assign({}, r, { score: r.score - off });
  });
  // nothing fits (a name, a word the dictionary has as something else): the dictionary's own order stands
  if (Math.max(...out.map((r) => r.score)) <= Math.max(...res.map((r) => r.score)) - WRONG) return res;
  return out.sort((x, y) => y.score - x.score);
}

// The popup's first reading takes a case the marks show for the word here (sentence.js): "a me" is the ablative though
// the accusative is commoner. If the best reading has none of these cases, the best one that has is put first.
// Where the marks show a verb ("laudate", praise!), it is a verb here too, not a participle in the vocative.
//   res: the readings, scored; cases: ["ABL"], or "verb" (sentence.js, from marks.js describe) -> the readings, best first (res itself if it agrees)
function settle(res, cases) {
  if (!cases || !cases.length || !res.length) return res;
  const caseOf = (r) => (r.x ? r.x.a : r.u ? r.u.a : r.direct || {}).case;
  const fits = cases === "verb" ? (r) => !!r.x && r.x.pos === "V" : (r) => { const c = caseOf(r); return !!c && (cases.includes(c) || (c === "NOM" && cases.includes("VOC"))); };
  const top = res.reduce((a, b) => (b.score > a.score ? b : a));
  if (fits(top) || !caseOf(top) || caseOf(top) === "X") return res;
  const hits = res.filter(fits);
  if (!hits.length) return res;
  const lift = top.score + 1 - Math.max(...hits.map((r) => r.score));
  return res.map((r) => (hits.includes(r) ? Object.assign({}, r, { score: r.score + lift }) : r)).sort((x, y) => y.score - x.score);
}

const api = { resolveParse, resolveAuto, prepWant, rescore, settle };
if (typeof module !== "undefined" && module.exports) module.exports = api;
else root.VerbaCaseCtx = api;
})(typeof window !== "undefined" ? window : this);
