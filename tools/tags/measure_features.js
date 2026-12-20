// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Where the context tagger is weak, feature by feature: for each word the Index Thomisticus Treebank
// tags by hand, is the popup's first reading (with the context tags applied) right about the part of
// speech, the dictionary word, the case, number, gender, mood, tense, voice and person?
// Measuring only: the treebank is CC BY-NC-SA 3.0 and nothing here trains on it or keeps a copy.
//
//   node tools/tags/ittb_scg.js /tmp/ittb /tmp/ittb-scg.jsonl           (once)
//   node tools/tags/measure_features.js /tmp/ittb-scg.jsonl [--tags scg/tags] [--books 1-1,1-2] [--show 12]
//
// A feature is judged only where the treebank states it for the word (a noun has case, number, gender; a
// finite verb has mood, tense, voice, person, number). Words the dictionary does not know, and words
// whose gold part of speech no reading fits, are counted apart. Numbers are shares of judged words.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const Tags = require(path.join(ROOT, "tags.js"));
const U = require("./ud.js");
const { firstShown } = require("./measure.js");

const CASE = { Nom: "NOM", Gen: "GEN", Dat: "DAT", Acc: "ACC", Abl: "ABL", Voc: "VOC", Loc: "LOC" };
const NUM = { Sing: "S", Plur: "P" };
const GEN = { Masc: "M", Fem: "F", Neut: "N" };
const MOOD = { Ind: "IND", Sub: "SUB", Imp: "IMP" };
const TENSE = (f) => { const t = f.Tense, a = f.Aspect; return t === "Pres" ? "PRES" : t === "Past" ? (a === "Imp" ? "IMPF" : "PERF") : t === "Pqp" ? "PLUP" : t === "Fut" ? (a === "Perf" ? "FUTP" : "FUT") : null; };
// the gold word's kind, in words a reader knows
function kindOf(g) {
  const f = g.feats || {};
  if (g.upos === "VERB" || g.upos === "AUX") return f.VerbForm === "Part" ? "participle" : f.VerbForm === "Gdv" ? "gerundive" : f.VerbForm === "Inf" ? "infinitive" : f.VerbForm === "Fin" ? "finite verb" : "other verb form";
  return { NOUN: "noun", PROPN: "name", ADJ: "adjective", DET: "determiner", PRON: "pronoun", NUM: "number", ADV: "adverb", ADP: "preposition", CCONJ: "conjunction", SCONJ: "conjunction", PART: "particle", INTJ: "interjection" }[g.upos] || g.upos;
}
// a reading's value for a feature, from the same fields breakdown.js readings() uses
function mine(en, r, feat) {
  const a = r.x ? r.x.a : r.u ? r.u.a : {};
  const e = r.e;
  if (feat === "gender") {
    const own = (r.x ? r.x.pos : e && e.pos) === "N" && e && e.a && e.a.gender ? e.a.gender : a.gender;
    return own;
  }
  return a[feat];
}
function judge(g, feat, have) {
  const f = g.feats || {};
  if (feat === "case") { if (!f.Case) return null; return have && have !== "X" ? (have === CASE[f.Case]) : undefined; }
  if (feat === "num") { if (!f.Number) return null; return have && have !== "X" ? (have === NUM[f.Number]) : undefined; }
  if (feat === "gender") {
    if (!f.Gender) return null;
    if (!have || have === "X") return undefined;
    const want = f.Gender.split(",").map((x) => GEN[x]);
    return have === "C" ? want.includes("M") || want.includes("F") : want.includes(have);
  }
  if (feat === "mood") { if (f.VerbForm === "Inf") return have === "INF"; if (f.VerbForm !== "Fin") return null; return have === MOOD[f.Mood]; }
  if (feat === "tense") { const t = TENSE(f); if (!t || f.VerbForm === "Gdv") return null; return have === t; }
  if (feat === "voice") { if (!f.Voice) return null; return have === (f.Voice === "Pass" ? "PASSIVE" : "ACTIVE"); }
  if (feat === "person") { if (!f.Person || f.VerbForm !== "Fin") return null; return String(have) === f.Person; }
  return null;
}
const FEATS = ["case", "num", "gender", "mood", "tense", "voice", "person"];

function measure(gold, en, tagsDir) {
  const tot = { words: 0, unknown: 0, noPos: 0, judged: 0, pos: 0, lemma: 0 };
  const byFeat = {}, byKind = {}, conf = {}, tagCache = new Map();
  const bump = (o, k, ok) => { const x = o[k] || (o[k] = [0, 0]); x[1]++; if (ok) x[0]++; };
  for (const g of gold) {
    tot.words++;
    let res = en.analyze(g.w);
    if (!res.length) { tot.unknown++; continue; }
    if (tagsDir) {
      if (!tagCache.has(g.book)) { const f = path.join(tagsDir, g.book + ".json"); tagCache.set(g.book, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}); }
      const t = (tagCache.get(g.book)[g.k] || {})[g.i];
      if (t) res = Tags.apply(en, res, t);
    }
    const first = firstShown(res);
    if (!first) { tot.unknown++; continue; }
    const kind = kindOf(g), gu = { ...g, norm: U.norm(g.w) };
    tot.judged++;
    const posOk = U.posFit(gu, first) === 2 || (U.posFit(gu, first) > 0 && U.posFit(gu, first) === Math.max(...res.map((r) => U.posFit(gu, r))));
    bump(byKind, kind, posOk); if (posOk) tot.pos++;
    const lemOk = posOk && U.lemmas(en, first).has(U.norm(g.lemma));
    if (lemOk) tot.lemma++;
    if (!posOk) { const k = `${kind} → ${U.readingPOS(first)}`; conf["part of speech: " + k] = (conf["part of speech: " + k] || 0) + 1; continue; }
    for (const feat of FEATS) {
      const have = mine(en, first, feat), ok = judge(g, feat, have);
      if (ok === null || ok === undefined) continue;
      bump(byFeat, feat, ok);
      const key = `${kind}|${feat}`; bump(byFeat, key, ok);
      if (!ok) { const k = `${feat} (${kind}): gold ${feat === "case" ? CASE[g.feats.Case] : feat === "num" ? NUM[g.feats.Number] : feat === "gender" ? g.feats.Gender : g.feats[{ mood: "Mood", tense: "Tense", voice: "Voice", person: "Person" }[feat]]} → ours ${have}`; conf[k] = (conf[k] || 0) + 1; }
    }
  }
  return { tot, byFeat, byKind, conf };
}

if (require.main === module) {
  const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  let gold = fs.readFileSync(args[0], "utf8").trim().split("\n").map(JSON.parse);
  if (opt("--books")) { const set = new Set(opt("--books").split(",")); gold = gold.filter((g) => set.has(g.book)); }
  const en = new Engine(require(path.join(ROOT, "data.json")));
  L.setEngine(en);
  const { tot, byFeat, byKind, conf } = measure(gold, en, opt("--tags"));
  const pct = (a) => (100 * a[0] / a[1]).toFixed(1).padStart(5) + "%  of " + String(a[1]).padStart(6);
  console.log(`treebank words ${tot.words}; not in dictionary ${tot.unknown}; judged ${tot.judged}`);
  console.log("\nPart of speech right, by what the treebank says the word is:");
  for (const [k, v] of Object.entries(byKind).sort((a, b) => b[1][1] - a[1][1])) console.log("  " + k.padEnd(18) + pct(v));
  console.log("\nGrammar right (only where the part of speech was right and the treebank states the feature):");
  for (const k of FEATS) if (byFeat[k]) console.log("  " + k.padEnd(18) + pct(byFeat[k]));
  console.log("\n  per kind of word:");
  for (const [k, v] of Object.entries(byFeat).filter(([k]) => k.includes("|")).sort((a, b) => a[0].localeCompare(b[0]))) console.log("  " + k.replace("|", ": ").padEnd(30) + pct(v));
  console.log(`\ndictionary word right: ${(100 * tot.lemma / tot.judged).toFixed(1)}% of judged`);
  console.log("\nCommonest wrong calls:");
  for (const [k, n] of Object.entries(conf).sort((a, b) => b[1] - a[1]).slice(0, Number(opt("--show", 15)))) console.log(String(n).padStart(6), k);
}
module.exports = { measure, kindOf };
