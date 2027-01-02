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
test("job: who does it and what is said of them, in verses corrected after they were read again", () => {
  const acts = jobs("act 7:33");   // locus enim in quo stas terra sancta est
  assert.equal(acts.locus, "the subject of est");
  assert.equal(acts.terra, "says what locus is");
  const john = jobs("jo 1:1");     // et Deus erat Verbum
  assert.equal(john.Deus, "says what Verbum is");
  const ps = jobs("ps 63:8");      // Sagittæ parvulorum factæ sunt plagæ eorum
  assert.equal(ps["plagæ"], "the subject of factæ sunt");
  const ask = jobs("act 9:5");     // Quis es Domine
  assert.ok(!/subject/.test(ask.Quis || ""));
});
test("job: the corrections in sources/parse/ are in the parses", () => {
  const X = require("../tools/breakdown/parse_fixes.js"), all = X.fixes(), byBook = {};
  for (const k in all) { const [b, cv] = k.split(" "); (byBook[b] = byBook[b] || {})[cv] = JSON.parse(JSON.stringify(P[k])); }
  const words = (k) => (L.verseWords(k) || {}).words;
  // a verse whose text was corrected since is left out: tools/carry.js moved its parse along
  for (const b in byBook) assert.deepEqual(X.apply(b, byBook[b], words, all).set, [], "run node tools/breakdown/parse_fixes.js");
  // and they are what puts a verse right again after the parses are made anew
  const bad = { "7:33": JSON.parse(JSON.stringify(P["act 7:33"])) };
  bad["7:33"][0].t[13] = [15, "nsubj", "NOUN"];
  assert.deepEqual(X.apply("act", bad, words, { "act 7:33": all["act 7:33"] }).set, ["act 7:33"]);
  assert.deepEqual(bad["7:33"], P["act 7:33"]);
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
