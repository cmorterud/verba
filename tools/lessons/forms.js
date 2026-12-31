// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The endings a lesson leans on. A reader who knows no Latin can't see that "magna" and "voce" are the same form, so
// every example and answer can show each word, its ending and what that ending tells. The forms are the ones the
// popup gives the words in their verse (popup.js form()); where the verse alone leaves two open, the lesson says
// which (is: { "<word>": "ABL" }, in data.js).
"use strict";
const fs = require("fs"), path = require("path");
const H = require("../breakdown/harness.js");
const B = require("../../breakdown.js"), M = require("../../marks.js"), P = require("../../popup.js"), S = require("../../sentence.js");
M.setEngine(H.en); P.setEngine(H.en);

const cache = new Map();
const json = (f) => {
  if (!cache.has(f)) { const p = path.join(H.ROOT, f); cache.set(f, fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {}); }
  return cache.get(f);
};
const wordsOf = (t) => t.match(/\p{L}+/gu) || [];

// A verse as sentence.js reads it: { words, form(i, want, gender) }
function verse(ref) {
  const [b, c, v] = ref.split("-"), k = `${c}:${v}`, key = "verse " + ref;
  if (!cache.has(key)) {
    const { words, punct } = H.paraWords(json(`bible/${b}.json`).ch[c - 1].find((x) => String(x[0]) === v)[1]);
    const s = S.read(H.en, { words, punct, pieces: json(`bible/parse/${b}.json`)[k], tags: H.tagsFor("bible", b)[k] });
    cache.set(key, { words, form: (i, want, gender) => P.form(words[i], s.popup(i), want, gender) });
  }
  return cache.get(key);
}
// The rows for a piece of a verse (la): all its words, or those in only. is: the forms the lesson settles itself
function rows(ref, la, only, is = {}) {
  const v = verse(ref), q = wordsOf(la);
  const at = v.words.findIndex((_, i) => q.every((w, k) => v.words[i + k] === w));
  if (at < 0) throw new Error(`lessons: ${ref} doesn't have the words “${la}”`);
  const span = q.map((_, k) => at + k), show = only ? q.filter((w) => only.includes(w.toLowerCase())) : q;
  for (const w of Object.keys(is)) if (!q.includes(w)) throw new Error(`lessons: ${ref} has no “${w}” to give a form`);
  return B.noteForms(show.map((w) => `*${w}*`).join(" ") + " belong together", { w: span }, v.words, (i, want, gender) => v.form(i, want || is[v.words[i]], gender));
}
// an example: [ref, latin, english, is]
const example = ([ref, la, , is]) => rows(ref, la, null, is);
// a question's answer: the word asked about and the Latin words its reason names. Nothing where the word asked about
// has no form (et, quia), unless the lesson is about what follows such a word (forms)
function answer(l, q) {
  const named = [...(q.q + " " + q.why).matchAll(/<i>(.*?)<\/i>/g)].flatMap((m) => wordsOf(m[1].toLowerCase()));
  const own = rows(q.ref, q.la, [q.word.toLowerCase()], pick(q.is, [q.word]));
  return own.length || l.forms ? rows(q.ref, q.la, [q.word.toLowerCase(), ...named], q.is) : [];
}
const pick = (o, ks) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ks.includes(k)));

module.exports = { rows, example, answer };
