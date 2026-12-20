// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The `parse` job: a dependency parse of one sentence of Aquinas (Summa contra Gentiles, Summa Theologiae),
// to learn from: a small parser, and checks on the sentence-breakdown rules (breakdown.js).
//
// Unlike the pick jobs, the answer is a whole parse, so this job brings its own schema, validation, test for
// "the first read disagrees with the baseline" (the rules' subjects, verbs and objects, breakdown.js auto())
// and test for "two reads agree" (labelled attachment score).
//
// items file (tools/batch/items/parse.js): [{ id, src, book, k, w:[lo,hi], words:[..], punct:[..], text,
//   baseline: { "<word index in the sentence>": "S"|"V"|"O"|"C"|"L" } }]
// answer: { tokens: [{ i, head, rel, pos }], sure, why }; head is the word index it hangs on, -1 for the root
// stored: sources/parse/aquinas.json  { "<id>": { src, book, k, w, words, punct, tokens: [[head, rel, pos], ...], by } }
//
// The labels are Universal Dependencies' names (CC BY-SA documentation, names only), reduced to what Latin
// prose needs. Nothing here reads or copies any treebank.
"use strict";
const fs = require("fs");

const REL = ["root", "nsubj", "nsubj:pass", "csubj", "obj", "iobj", "obl", "obl:agent", "advmod", "amod", "nmod", "appos", "det", "case", "mark", "cc", "conj",
  "aux", "aux:pass", "cop", "acl", "acl:relcl", "advcl", "advcl:abs", "ccomp", "xcomp", "vocative", "expl", "nummod", "parataxis", "discourse", "flat", "fixed", "dep"];
const POS = ["NOUN", "PROPN", "VERB", "AUX", "ADJ", "ADV", "PRON", "DET", "NUM", "ADP", "CCONJ", "SCONJ", "PART", "INTJ", "X"];
// Version of the instructions below. 1: the first run (Dec 2026, 6,000 sentences). 2: states the "X est Y" and
// autem/enim/igitur/ergo rules outright, with an example, because the two models read them differently (see README).
// `plan` writes it into run.json, so a run says which prompt made it.
// 3: an item may carry `readings` (each word's case, number, gender, tense... from the site's tagger, see
// readings.js), which the prompt gives as input so the model decides structure only. Items without readings get
// exactly the version 2 prompt, so `plan` records 3 only when the items have readings and 2 otherwise.
const PROMPT_VERSION = 3;
const hasReadings = (it) => Array.isArray(it.readings) && it.readings.length === it.words.length;
const READINGS_NOTE = "Each word below comes with its reading in this sentence (part of speech, case, number, gender, tense...), worked out by a tagger that is right about 9 times in 10. Take the readings as given: you decide only the structure (heads and relations) and use the readings to do it, for example a nominative noun is the subject, an accusative the object or the subject of an infinitive, a genitive hangs on a noun. Depart from a reading only when the sentence makes it impossible, and then set sure to false and say which word in why. Part of speech (pos) is yours to give.";
const SAME_LAS = 0.9;      // two reads "agree" when this share of words have the same head and label

const SCHEMA = {
  type: "object",
  properties: {
    tokens: { type: "array", items: { type: "object", properties: { i: { type: "integer" }, head: { type: "integer" }, rel: { type: "string", enum: REL }, pos: { type: "string", enum: POS } }, required: ["i", "head", "rel", "pos"], additionalProperties: false } },
    sure: { type: "boolean" },
    why: { type: "string" },
  },
  required: ["tokens", "sure", "why"],
  additionalProperties: false,
};

const system = [
  "You parse one sentence of medieval scholastic Latin (Thomas Aquinas: Summa contra Gentiles or Summa Theologiae) into a dependency tree, as a Latin teacher would.",
  "You get the sentence and its words numbered from 0 (punctuation is not numbered). Give every word exactly once, in order: its number i, the number of the word it depends on (head; -1 for the one root), its relation (rel) and its part of speech (pos).",
  "The tree has exactly one root, with head -1 and rel root: normally the main verb; in a fragment, the head of the fragment. Every other word has the number of another word as head. No word is its own head and there are no cycles.",
  "Relations (Universal Dependencies names): nsubj, nsubj:pass (subject of a passive verb), csubj (a clause as subject), obj (direct object), iobj, obl (oblique noun phrase: ablative or prepositional adjunct), obl:agent (a/ab + ablative agent), advmod, amod, nmod (genitive or noun attached to a noun), appos, det (demonstrative, quantifier, possessive determiners such as hic, omnis, suus), case (a preposition hangs on its noun), mark (ut, quod, cum, si, ne, quia, quoniam and other subordinators hang on their clause's verb), cc (et, sed, vel, autem, enim, ergo...), conj (the second and later members of a coordination hang on the first), aux (a form of sum helping a verb), aux:pass (sum with a perfect passive participle), cop (est linking a subject to a predicate noun or adjective: the predicate is the head), acl (participle or clause modifying a noun), acl:relcl (relative clause, hanging on the noun it describes; its verb is the head), advcl (adverbial clause: cum, si, quia, ut of purpose or result), advcl:abs (ablative absolute: the participle or predicate, whose subject is nsubj), ccomp (a clause that completes a verb: ut or quod clause, indirect question, accusative + infinitive: the infinitive is the head, its accusative subject is nsubj), xcomp (infinitive or predicate without its own subject), vocative, expl, nummod, parataxis, discourse, flat (parts of a name), fixed (parts of a fixed expression), dep (only if nothing else fits).",
  "Parts of speech: NOUN, PROPN, VERB, AUX, ADJ, ADV, PRON, DET, NUM, ADP, CCONJ, SCONJ, PART, INTJ, X.",
  "Linking verb: in 'X est Y', where Y is a noun or adjective that says what X is (Creatio non est motus; Dei cognitio non est ratiocinativa), the predicate Y is the root (head -1, rel root), X is its nsubj (csubj if X is an infinitive or a clause), and est, sunt, sit, esse is its cop, hanging on Y. Never make est the root when it links a subject to a predicate. est is the root only when it stands alone as the whole predicate (existence, 'there is': Deus est), and with a participle or perfect passive it is aux or aux:pass on the participle.",
  "Little connecting words: autem, enim, igitur, ergo, vero, quidem, namque, quoniam enim and the like are always cc, hanging on the verb or predicate of their clause. Never use discourse or advmod for them. Use discourse only for interjections.",
  "Latin points: a relative pronoun is the subject, object or adjunct inside its own clause (rel from that clause's verb) and the clause hangs on the noun it describes. Take the case of each word from its ending and the sentence, not from its position. In an accusative + infinitive the accusative is nsubj of the infinitive. With a gerundive, esse and a dative of agent, take the sentence as a whole. Fixed Summa formulas (Respondeo dicendum quod, Sed contra est quod, Ad primum ergo dicendum quod, Videtur quod) are parsed like any other sentence: dicendum is the root there, est or esse its cop or aux.",
  "Set sure to false if two readings are both plausible, a word's reading is unclear, or the sentence is damaged or too fragmentary to parse. Give a reason in one short sentence.",
].join("\n");

// ---- the answer ----
function validate(a, item) {
  const n = item.words.length;
  if (!a || !Array.isArray(a.tokens) || a.tokens.length !== n) return `needs ${n} tokens`;
  if (typeof a.sure !== "boolean") return "no sure";
  const toks = a.tokens.slice().sort((x, y) => x.i - y.i);
  let roots = 0;
  for (let j = 0; j < n; j++) {
    const t = toks[j];
    if (t.i !== j) return "word numbers are not 0..n-1 once each";
    if (!Number.isInteger(t.head) || t.head < -1 || t.head >= n || t.head === j) return "head out of range";
    if (!REL.includes(t.rel) || !POS.includes(t.pos)) return "label out of range";
    if ((t.head === -1) !== (t.rel === "root")) return "root must have head -1 and rel root";
    if (t.head === -1) roots++;
  }
  if (roots !== 1) return "needs exactly one root";
  for (let j = 0; j < n; j++) { let k = j, s = 0; while (toks[k].head !== -1) { k = toks[k].head; if (++s > n) return "cycle"; } }
  return { tokens: toks.map((t) => [t.head, t.rel, t.pos]), sure: a.sure, why: String(a.why || "").slice(0, 400) };
}

// A check, not a rule: true when the root of the parse is a form of sum. Haiku (prompt 1) did this 50 times in 291
// sentences where Sonnet made the predicate the root; some are right (Deus est), so it only flags.
const SUM = new Set(["est", "sunt", "sit", "sint", "esse", "erat", "erant", "erit", "erunt", "fuit", "fuerunt", "fuerit", "essent", "esset", "sum", "es", "sumus", "estis", "eram", "fuisse", "futurum"]);
const rootIsSum = (tokens, words) => tokens.some((t, j) => t[0] === -1 && SUM.has(String(words[j]).toLowerCase()));

// ---- subjects, verbs and objects of a parse, as breakdown.js names them (to compare with its rules) ----
// A subject or object passes along conjunctions (caelum et terram), as tools/breakdown/gold.js does.
const NOT_V = new Set(["amod", "acl", "xcomp", "nmod", "obl", "advmod", "appos", "det", "flat", "fixed"]);
function derive(tokens) {
  const roles = {};
  const via = (j, seen = 0) => {
    const [head, rel] = tokens[j];
    if (/^nsubj/.test(rel)) return "S";
    if (rel === "obj") return "O";
    if (rel === "conj" && head >= 0 && seen < 8) return via(head, seen + 1);
    return null;
  };
  tokens.forEach(([head, rel, pos], j) => {
    const r = via(j);
    if (r) roles[j] = r;
    else if ((pos === "VERB" || pos === "AUX") && !NOT_V.has(rel)) roles[j] = "V";
  });
  return roles;
}
// how far the parse's S/V/O words are from the rules': the share of words marked by either that differ
function roleDistance(tokens, baseline) {
  const mine = derive(tokens), is = (r) => r === "S" || r === "V" || r === "O";
  const idx = new Set([...Object.keys(mine), ...Object.keys(baseline).filter((k) => is(baseline[k]))]);
  if (!idx.size) return 0;
  let d = 0;
  for (const k of idx) if ((is(baseline[k]) ? baseline[k] : null) !== (mine[k] || null)) d++;
  return d / idx.size;
}
// labelled attachment score between two parses of the same sentence
function las(a, b) {
  let ok = 0;
  a.forEach((t, j) => { if (t[0] === b[j][0] && t[1] === b[j][1]) ok++; });
  return a.length ? ok / a.length : 1;
}

module.exports = {
  system, schema: SCHEMA, maxTokens: 16000, expectOut: { 1: 1100, 2: 2200 },
  REL, POS, PROMPT_VERSION, promptVersion: PROMPT_VERSION, rootIsSum, derive, roleDistance, las, validate,
  load(file) { return JSON.parse(fs.readFileSync(file, "utf8")).map((x) => ({ baseline: {}, ...x })); },
  promptVersionFor: (items) => (items.some(hasReadings) ? 3 : 2),
  prompt: (it) => hasReadings(it)
    ? `${it.text}\n\n${READINGS_NOTE}\n\nwords and their readings:\n` + it.words.map((w, i) => `${i} ${w}: ${it.readings[i]}`).join("\n")
    : `${it.text}\n\nwords:\n` + it.words.map((w, i) => `${i} ${w}`).join("\n"),
  // the first read goes to the second when it disagrees with the rules about more than this share of the S/V/O words
  differs: (a, it, { disagree = 0.5 } = {}) => roleDistance(a.tokens, it.baseline || {}) > disagree,
  // the cap on unsure items is shared out by source and sentence length (unsure is 61% of short, 93% of 20-29-word, 98% of 30+ sentences)
  stratum: (it) => it.src + " " + (it.words.length < 10 ? "short" : it.words.length < 20 ? "mid" : "long"),
  same: (a, b) => las(a.tokens, b.tokens) >= SAME_LAS,
  none: () => false,
  // the mock's answer: a valid but crude tree (a chain), unsure on every 5th item in pass 1
  mock: (it, pass, i) => ({ tokens: it.words.map((_, j) => ({ i: j, head: j - 1, rel: j ? "dep" : "root", pos: "X" })), sure: pass === 2 || i % 5 !== 3, why: "mock answer" }),
  write(final, { out, by = {} }) {
    let cur = {};
    if (fs.existsSync(out)) cur = JSON.parse(fs.readFileSync(out, "utf8"));
    for (const f of final) {
      const it = f.item;
      cur[it.id] = { src: it.src, book: it.book, k: it.k, w: it.w, words: it.words, punct: it.punct, tokens: f.ans.tokens, by: by[f.by] || f.by };
    }
    fs.mkdirSync(require("path").dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(cur) + "\n");
    return Object.keys(cur).length;
  },
};
