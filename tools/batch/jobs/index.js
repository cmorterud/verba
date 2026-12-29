// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The review jobs. Each reads the items file its existing workflow already makes, asks the same
// question (a number, 0 = none, plus sure/unsure), and writes into the review file that workflow
// already uses. A job is { system, load(file) -> items, prompt(item), nOptions(item), write(final, opts) }.
// Every item has: id, baseline (the answer to be checked, or null), and the job's own fields.
"use strict";
const fs = require("fs");

const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
const writeJson = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + "\n");
const answer = (a) => (a ? { c: a.pick, sure: a.sure, why: a.why } : null);

// ---------- tags: which reading a word has in its sentence (tools/tags/review_items.js) ----------
// items file: one items-NNN.json, or several, from review_items.js: [{id, w, ctx, opts:[{n,sig,gloss}], tagger}]
// output: sources/tags/<text>-review.json  { "<book> <k> <i>": {w, sig, by} } (sig null = none of them)
const tags = {
  system: [
    "You check the grammatical reading of one word in a medieval Latin sentence (Thomas Aquinas, Summa contra Gentiles or Summa Theologiae).",
    "The target word is in [[double brackets]]. Numbered readings follow; each gives dictionary headword, part of speech, case/number/gender or tense/mood/voice, and a gloss.",
    "Choose the number of the reading the word has in this sentence, judged from the sentence's grammar and sense. Answer 0 if none of the readings is right.",
    "Set sure to false if two readings are both plausible or the sentence is too short or damaged to tell. Give a reason in one short sentence.",
  ].join("\n"),
  load(file) {
    return [].concat(...file.split(",").map((f) => readJson(f, []))).map((x) => ({ ...x, baseline: x.tagger || null }));
  },
  prompt: (it) => `word: ${it.w}\n${it.ctx}\n` + it.opts.map((o) => `  ${o.n}) ${o.sig.split("|").slice(1).join(" ")} — ${o.sig.split("|")[0]}: ${o.gloss}`).join("\n"),
  nOptions: (it) => it.opts.length,
  write(final, { out, by = {} }) {
    const cur = readJson(out, {});
    for (const f of final) {
      const o = f.pick === 0 ? null : f.item.opts[f.pick - 1];
      cur[f.item.id] = { w: f.item.w, sig: o ? o.sig : null, by: by[f.by] || f.by };
    }
    writeJson(out, cur);
    return Object.keys(cur).length;
  },
};

// ---------- examples: the verse that best shows a card's first meaning (tools/examples.js candidates) ----------
// items file: the output of `node tools/examples.js candidates out.json`: { "<headword>": {g, p, c:[{ref,t,w}]} }
// output: tools/examples-review.json  { "<headword>": {haiku:{c,sure,why}, sonnet:{..}|null, final} }
const examples = {
  system: [
    "You choose an example verse for a Latin vocabulary card for a learner of Ecclesiastical (Vulgate) Latin.",
    "You get the headword, its part of speech and the English meaning the card teaches, and numbered candidate Vulgate verses with the form of the word in each.",
    "Choose the candidate where the word clearly has the meaning the card teaches (not another sense, not a name, not a fixed phrase) and which reads as a short, clear sentence a beginner can follow.",
    "Answer 0 if no candidate shows that meaning. Set sure to false if the choice is a close call. Give a reason in one short sentence.",
  ].join("\n"),
  load(file) {
    const d = readJson(file, {});
    return Object.entries(d).filter(([, v]) => v.c && v.c.length).map(([h, v]) => ({ id: h, h, g: v.g, p: v.p, c: v.c, baseline: null }));
  },
  prompt: (it) => `headword: ${it.h} (${it.p || "?"})\nthe card teaches: ${it.g}\n` + it.c.map((c, j) => `  ${j + 1}) ${c.ref}: ${c.t}   [form: ${c.w}]`).join("\n"),
  nOptions: (it) => it.c.length,
  write(final, { out }) {
    const cur = readJson(out, {});
    for (const f of final) {
      const e = cur[f.item.id] || {};
      e.haiku = answer(f.a1) || e.haiku || null;
      e.sonnet = answer(f.a2) || e.sonnet || null;
      e.final = f.pick;
      cur[f.item.id] = e;
    }
    writeJson(out, cur);
    return Object.keys(cur).length;
  },
};

// ---------- senses: is the first meaning the one the Vulgate uses? (Douay-Rheims check, tools/douay) ----------
// items file: [{id, h, pos, senses:[...the dictionary's meanings in order...], verses:[{ref, la, en}], baseline: 1, match?: {stem, pos}}]
//   (verses: Vulgate verses where the entry's word is read, with the Douay-Rheims English of each)
// pick = the number of the sense the Vulgate uses (1 = the current first sense is right)
// output: tools/douay/review.json { "<id>": {h, haiku, sonnet, final, first, reorder:[...]} } - a proposal only;
//   tools/corrections.json is changed by a person after reading it, as in tools/douay/REPORT.md
const senses = {
  system: [
    "You check the order of meanings in a Latin dictionary entry against the Douay-Rheims English of the Vulgate.",
    "You get the entry's meanings in their current order, and several Vulgate verses where the word occurs, each with the Douay-Rheims English (a translation of the Vulgate, so its wording shows how the word was understood).",
    "Choose the number of the meaning that the Vulgate verses most often use. Answer 1 if the current first meaning is right. Answer 0 if none of the meanings fits.",
    "The word is in [[double brackets]] in the Latin when the verse marks it.",
    "Judge from how the English renders the Latin word in the verses, not from your general idea of the word. Set sure to false if the verses split between meanings or the English does not show the word. Give a reason in one short sentence.",
  ].join("\n"),
  load: (file) => readJson(file, []).map((x) => ({ baseline: 1, ...x })),
  prompt: (it) => `entry: ${it.h} (${it.pos})\nmeanings:\n` + it.senses.map((s, j) => `  ${j + 1}) ${s}`).join("\n") + "\nverses:\n" + it.verses.map((v) => `  ${v.ref}: ${v.la}\n      Douay-Rheims: ${v.en}`).join("\n"),
  nOptions: (it) => it.senses.length,
  write(final, { out }) {
    const cur = readJson(out, {});
    for (const f of final) {
      const it = f.item;
      cur[it.id] = { h: it.h, haiku: answer(f.a1), sonnet: answer(f.a2), final: f.pick, first: it.senses[0],
        reorder: f.pick > 1 ? [it.senses[f.pick - 1]].concat(it.senses.filter((_, j) => j !== f.pick - 1)) : null, match: it.match || null };
    }
    writeJson(out, cur);
    return Object.keys(cur).length;
  },
};

const parse = require("./parse.js");
const vulgate = require("./vulgate.js");
const confessions = require("./confessions.js");
const greek = require("./greek.js");
const { walk, walkcheck } = require("./walk.js");
const { pages, judge } = require("./pages.js");

module.exports = { tags, examples, senses, parse, vulgate, confessions, walk, walkcheck, greek, pages, judge, defaultOut: { tags: "sources/tags/review.json", examples: "tools/examples-review.json", senses: "tools/douay/review.json", parse: "sources/parse/aquinas.json", vulgate: "sources/parse/vulgate.json", confessions: "sources/parse/confessions.json", greek: "tools/greek-review.json", walk: "sources/walk/drafts.json", walkcheck: "sources/walk/checked.json", pages: "tools/pages-reads.json", judge: "tools/pages-verdicts.json" } };
