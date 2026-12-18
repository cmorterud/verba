// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The sentence breakdowns (breakdown.js, scg/breakdown/): each sentence still covers one whole
// sentence of its paragraph, every word of it sits in exactly one clause, the clauses hang
// together, and every grammar term a note links to exists. A rebuilt text that shifts the words
// fails here, and the breakdowns of that chapter are made again.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const T = require("./lib/texts.js");
const B = require(path.join(T.ROOT, "breakdown.js"));

const ROLES = new Set(["S", "V", "O", "C", "L"]);
const KINDS = new Set(["main", "relative", "ut", "quod", "cum", "acc-inf", "abl-abs", "question", "if", "other"]);

for (const name of ["scg"]) {
  const dir = path.join(T.ROOT, name, "breakdown");
  if (!fs.existsSync(dir)) continue;
  test(`breakdowns: every ${name} breakdown fits its sentence`, () => {
    const books = new Map(T.load(name).books.map((b) => [b.id, b]));
    const bad = [];
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const id = f.slice(0, -5), book = books.get(id);
      if (!book) { bad.push(`${f}: no such chapter`); continue; }
      const file = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const [k, list] of Object.entries(file)) {
        const p = book.paras.find((x) => x.k === k);
        if (!p) { bad.push(`${id} ${k}: no such paragraph`); continue; }
        // where each word ends in the paragraph, to see what follows a sentence's last word
        const ends = [...p.t.matchAll(/\p{L}+/gu)].map((m) => m.index + m[0].length);
        list.forEach((s, n) => {
          const at = `${id} ${k} sentence ${n + 1}`;
          const [lo, hi] = s.w;
          if (!(lo <= hi && hi < ends.length)) return bad.push(`${at}: words ${lo}-${hi} not in the paragraph`);
          if (n && list[n - 1].w[1] >= lo) bad.push(`${at}: overlaps the sentence before`);
          if (!/^\s*[.;:?!]/.test(p.t.slice(ends[hi]))) bad.push(`${at}: does not end at a stop after word ${hi}`);
          const ids = new Set(s.clauses.map((c) => c.id)), seen = new Map();
          if (!s.en || s.clauses.filter((c) => !c.parent).length !== 1) bad.push(`${at}: needs an English and one main clause`);
          for (const c of s.clauses) {
            if (!KINDS.has(c.kind)) bad.push(`${at} ${c.id}: kind ${c.kind}`);
            if (c.parent && (!ids.has(c.parent) || !s.clauses.find((x) => x.id === c.parent).w.concat(c.w).includes(c.to))) bad.push(`${at} ${c.id}: hangs on nothing`);
            for (const i of c.w) { if (i < lo || i > hi || seen.has(i)) bad.push(`${at} ${c.id}: word ${i}`); seen.set(i, c.id); }
            for (const [i, r] of Object.entries(c.roles || {})) if (!ROLES.has(r) || !c.w.includes(+i)) bad.push(`${at} ${c.id}: role ${r} on word ${i}`);
            for (const m of c.en.matchAll(/\{(\w+)\}/g)) if (!s.clauses.some((x) => x.id === m[1] && x.parent === c.id)) bad.push(`${at} ${c.id}: {${m[1]}} is not a clause of it`);
            for (const x of c.notes || []) for (const m of x.matchAll(/\[\[([\w-]+)/g)) if (!B.TERMS[m[1]]) bad.push(`${at} ${c.id}: no term ${m[1]}`);
          }
          for (let i = lo; i <= hi; i++) if (!seen.has(i)) bad.push(`${at}: word ${i} is in no clause`);
          // every clause but the main one is stitched into the one it hangs on
          for (const c of s.clauses) if (c.parent && !s.clauses.find((x) => x.id === c.parent).en.includes(`{${c.id}}`)) bad.push(`${at} ${c.id}: not in its parent's English`);
        });
      }
    }
    assert.deepStrictEqual(bad, []);
  });
}
