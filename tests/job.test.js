// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// job.js: what the popup says a word is doing in its sentence, on real verses, and that every line reads as English.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const L = require("../tools/parsecheck/lib.js");
const J = require("../job.js");
const P = L.loadParses();

function jobs(key) {
  const words = L.verseWords(key).words, out = [];
  for (const p of P[key]) {
    const ws = words.slice(p.w[0], p.w[1] + 1), rs = ws.map(L.allReadings);
    ws.forEach((w, i) => { const j = J.job(p.t, ws, rs, i); out[p.w[0] + i] = j ? J.text(j, ws) : ""; });
  }
  return Object.fromEntries(words.map((w, i) => [w, out[i] || ""]).reverse());   // the first of two alike
}

test("job: James 1:2, Omne gaudium existimate fratres mei, cum in tentationes varias incideritis", () => {
  const j = jobs("jac 1:2");
  assert.equal(j.Omne, "goes with gaudium");
  assert.equal(j.gaudium, "the object of existimate");
  assert.equal(j.fratres, "the one being spoken to");
  assert.equal(j.cum, "starts the clause of incideritis");
  assert.equal(j.in, "goes with tentationes");
  assert.equal(j.tentationes, "after in; the phrase goes with incideritis");
});
test("job: a verb names its subject and object; a relative pronoun the word it stands for", () => {
  assert.equal(jobs("ps 22:1").regit, "its subject is Dominus, its object me");
  assert.equal(jobs("jac 1:5").qui, "stands for Deo; the subject of dat");
  assert.equal(jobs("jac 1:5").omnibus, "goes with dat: to or for whom");
});
test("job: the second of a pair, and a verb of two words", () => {
  assert.equal(jobs("ps 22:4").baculus, "joined to Virga; also the subject of consolata sunt");
  assert.equal(jobs("lc 15:13").omnibus, "makes a phrase of its own with congregatis (ablative absolute)");
});
test("job: John 1:14, Et verbum caro factum est: the Word is the subject, not the flesh (corrected by hand)", () => {
  const j = jobs("jo 1:14");
  assert.equal(j.verbum, "the subject of factum est");
  assert.equal(j.factum, "its subject is verbum");
  assert.equal(j.caro, "");
  assert.equal(j.plenum, "goes with verbum");
  assert.notEqual(P["jo 1:14"][0].s, 0);   // no "probably"
});
test("job: silent where the word's ending cannot do the job", () => {
  const words = ["filius", "amo"], rs = words.map(L.allReadings);
  assert.equal(J.job([[1, "obj", "NOUN"], [-1, "root", "VERB"]], words, rs, 0), null);
  assert.equal(J.fits({ kind: "object" }, "NOM"), false);
  assert.equal(J.fits({ kind: "object" }, "ACC"), true);
});
test("job: every line in the books with a parse names other words of its own sentence and has no gaps", () => {
  let n = 0;
  for (const key in P) {
    const v = L.verseWords(key);
    if (!v) continue;
    for (const p of P[key]) {
      const ws = v.words.slice(p.w[0], p.w[1] + 1), rs = ws.map(L.allReadings);
      if (ws.length !== p.t.length) continue;
      ws.forEach((w, i) => {
        const j = J.job(p.t, ws, rs, i);
        if (!j) return;
        n++;
        const t = J.text(j, ws);
        assert.ok(!/\bundefined\b|\bnull(?!\p{L})|\s\s|^\s|\s$/u.test(t), `${key} ${w}: ${t}`);
        for (const x of j.parts) if (typeof x !== "string") assert.ok(x.w !== i && ws[x.w], `${key} ${w} names itself: ${t}`);
      });
    }
  }
  assert.ok(n > 170000, `${n} lines`);
});
