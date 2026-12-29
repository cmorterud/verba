// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The `confessions` job: the `vulgate` job (same dependency parse, answer shape and checks) for one sentence of
// Augustine's Confessions, as the site shows it (tools/batch/items/confessions.js). Only the instructions differ.
"use strict";
const parse = require("./parse.js"), vulgate = require("./vulgate.js");

const FIRST_OLD = /^You parse one sentence of medieval scholastic Latin[^\n]*?as a Latin teacher would\./;
const LAST_RE = /Fixed Summa formulas \([^)]*\) are parsed like any other sentence: dicendum is the root there, est or esse its cop or aux\./;
const system = (() => {
  if (!FIRST_OLD.test(parse.system) || !LAST_RE.test(parse.system)) throw new Error("jobs/confessions.js: parse.js's instructions changed; update the sentences replaced here");
  return parse.system
    .replace(FIRST_OLD, "You parse one sentence, or one piece of a sentence, of Saint Augustine's Confessions (late Latin, about AD 400) into a dependency tree, as a Latin teacher would.")
    .replace(LAST_RE, "Augustine's Latin: he writes long chains of short balanced clauses, often with no joining word (the first is the root, the later ones conj or parataxis), many rhetorical questions, and addresses to God (Domine, Deus meus: vocative). He often leaves out est. He quotes the Latin Bible inside his own sentences: parse the quotation as part of the sentence. A source in brackets after a quotation (Rom, Ps, Matth, Ibid and the like, its numbers left out) is not part of the grammar: give such a word rel dep on the nearest verb, pos PROPN. The text may be cut from a longer sentence: parse the words you are given as they stand.");
})();

module.exports = { ...vulgate, system, stratum: (it) => it.src + " " + it.book };
