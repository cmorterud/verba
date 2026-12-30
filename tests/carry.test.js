// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Carrying tags, parses, breakdowns and scan places through a change to a text (tools/carry.js):
// when words are joined, cut, respelled, added or dropped, every entry stays with its own word.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const C = require(path.join(__dirname, "..", "tools", "carry.js"));

const W = (s) => s.split(" ");
const line = (a, b) => C.lineUp(W(a), W(b));

test("lining up: a joined word comes from both halves, and the words after it move", () => {
  assert.deepStrictEqual(line("ex ni hilo fecit", "ex nihilo fecit"), [[0], [1, 2], [3]]);
  assert.deepStrictEqual(line("et intellectus a gentis resultat", "et intellectus agentis resultat"), [[0], [1], [2, 3], [4]]);
});
test("lining up: a word cut in two, respelled, dropped, added", () => {
  assert.deepStrictEqual(line("verba quælocutus est", "verba quæ locutus est"), [[0], [1], [1], [2]]);
  assert.deepStrictEqual(line("pars guartum est", "pars quartum est"), [[0], [1], [2]]);
  assert.deepStrictEqual(line("verbum Domini mini super", "verbum Domini super"), [[0], [1], [3]]);
  assert.deepStrictEqual(line("in terra", "in illa terra"), [[0], [], [1]]);
});
test("lining up: a word restored from what was left of it", () => {
  assert.deepStrictEqual(line("trius enim quidam", "Demetrius enim quidam"), [[0], [1], [2]]);
});
test("lining up: words that only sit in the same place are not taken for each other", () => {
  assert.deepStrictEqual(line("et homo dixit", "et aqua dixit"), [[0], [], [2]]);
});
test("tags: kept on their own word; on a changed word only if it has the reading", () => {
  const old = W("ex ni hilo fecit"), now = W("ex nihilo fecit"), from = C.lineUp(old, now);
  assert.deepStrictEqual(C.carryTags({ 0: "A", 2: "B", 3: "C" }, from, old, now, () => false), { out: { 0: "A", 2: "C" }, lost: ["hilo"] });
  assert.deepStrictEqual(C.carryTags({ 2: "B" }, from, old, now, (w, sig) => w === "nihilo" && sig === "B").out, { 1: "B" });
});
test("parses: a joined word keeps the half the sentence hangs on, and every head still points at its word", () => {
  // Deus ex ni hilo fecit: hilo is the noun under fecit, ni hangs on hilo
  const piece = { w: [2, 6], s: 0, t: [[4, "nsubj", "NOUN"], [3, "case", "ADP"], [3, "dep", "X"], [4, "obl", "NOUN"], [-1, "root", "VERB"]] };
  const from = line("et tunc Deus ex ni hilo fecit", "et Deus ex nihilo fecit");
  assert.deepStrictEqual(C.carryPiece(piece, from, 7), { w: [1, 4], s: 0, t: [[3, "nsubj", "NOUN"], [2, "case", "ADP"], [3, "obl", "NOUN"], [-1, "root", "VERB"]] });
});
test("parses: a scrap that goes leaves its words to its head; a new word or a lost root drops the sentence", () => {
  const piece = { w: [0, 2], t: [[1, "det", "DET"], [2, "obj", "NOUN"], [-1, "root", "VERB"]] };
  assert.deepStrictEqual(C.carryPiece(piece, [[0], [2]], 3), { w: [0, 1], t: [[1, "det", "DET"], [-1, "root", "VERB"]] });
  assert.strictEqual(C.carryPiece(piece, [[0], [], [1], [2]], 3), null);
  assert.strictEqual(C.carryPiece(piece, [[0], [1]], 3), null);
});
test("breakdowns: clauses, roles and the word a clause hangs on move together", () => {
  const s = { w: [1, 3], en: "x", clauses: [{ id: "a", w: [1, 3], roles: { 3: "V" }, units: { 1: 3, 3: 3 } }, { id: "b", parent: "a", to: 1, w: [2], roles: { 2: "S" } }] };
  assert.deepStrictEqual(C.carrySentence(s, [[1], [2], [3]], 4), { w: [0, 2], en: "x", clauses: [{ id: "a", w: [0, 2], roles: { 2: "V" }, units: { 0: 2, 2: 2 } }, { id: "b", parent: "a", to: 0, w: [1], roles: { 1: "S" } }] });
  assert.strictEqual(C.carrySentence(s, [[0], [1], [3]], 4), null);
});
test("scan places: a joined word is shown at its first half; one not found stays not found", () => {
  assert.deepStrictEqual(C.carryPlaces([[1, 0, 0, 9, 9], [1, 10, 0, 19, 9, "hilo"], 0], [[0, 1], [2], []]), [[1, 0, 0, 9, 9], 0, 0]);
});
