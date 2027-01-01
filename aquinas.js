// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What words mean in Aquinas. The dictionary puts the Bible's sense of a word first, and Aquinas often means
// something else: his intellectus is "the intellect", not "the comprehension", and his passio is a feeling before
// it is suffering. aquinas.json holds his meanings, and the popup and the sentence breakdown use them in the
// Summa Theologiae and the Summa contra Gentiles only (sentence.js `own`). Nothing else on the site changes.
//
//   aquinas.json
//     meanings  { "<dictionary form>|<part of speech>": { mean, also, passive, superl, note } }
//               also: a second common sense shown beside the first ("reason / idea"); passive: what the passive
//               means where that is another word in English (videtur: "it seems"); superl: the same for the superlative
//     never     dictionary words Aquinas doesn't use, left out where another word has the same form ("malus" is
//               "bad", never "a mast")
//     forms     { "<form>": "<dictionary form>|<part of speech>" }: a form that is always this word in Aquinas
//     short     { "<form>": meaning }: the other short forms in his references ("dist.", "ult."). Shortened
//               titles of books are references.js's; those here are for where the scan spoiled what stands around one
(function (root) {
  "use strict";
  const norm = (root.LatinEngine || require("./engine.js")).norm;
  let data = null, never = new Set(), forms = new Map(), cache = new WeakMap();

  function setData(d) {
    data = d;
    never = new Set(d ? d.never : []);
    forms = new Map(Object.entries(d ? d.forms : {}).map(([w, key]) => [norm(w), key]));
    cache = new WeakMap();
  }
  const keyOf = (en, r) => (r.u ? r.u.orig + "|" + r.u.pos : en.dictionaryForm(r.e).text + "|" + r.e.pos);
  const words = (t) => t.toLowerCase().replace(/\([^)]*\)/g, "").split(/[^a-z-]+/).filter(Boolean);

  // the dictionary's entry with Aquinas's meaning first and the dictionary's own meanings after it
  function entry(en, e) {
    if (e.family) return e;
    if (!cache.has(e)) {
      const m = data.meanings[en.dictionaryForm(e).text + "|" + e.pos];
      let own = e;
      if (m) {
        const first = m.mean.replace(/;\s*$/, ""), have = new Set(words(first));
        // a word the dictionary only worked out from its parts ("-ive, -ed; having the passive tendency") has no meanings to add
        const rest = e.derived ? [] : e.mean.split(";").map((x) => x.trim()).filter((x) => words(x).some((w) => !have.has(w)));
        own = Object.assign(Object.create(Object.getPrototypeOf(e)), e, {
          mean: [first, ...rest].join("; ") + ";", also: m.also || "", passive: m.passive || "", superl: m.superl || "",
          own: first.split(";").length, // how many of the meanings are Aquinas's
        });
      }
      cache.set(e, own);
    }
    return cache.get(e);
  }

  // a word's readings (Engine.prototype.analyze), as they are in Aquinas
  function readings(en, word, res) {
    if (!data) return res;
    const short = Object.prototype.hasOwnProperty.call(data.short, word) && data.short[word];
    if (short) return [{ score: 200, u: { orig: word, pos: "N", a: { case: "X", num: "X", gender: "X" }, f: { age: "X", freq: "X" }, mean: short } }];
    const only = forms.get(norm(word));
    let keep = only ? res.filter((r) => keyOf(en, r) === only) : [];
    if (!keep.length) keep = res.filter((r) => !never.has(keyOf(en, r)));
    if (!keep.length) keep = res;
    // "at" a place is no case for his words ("at perception"), though a word built from its parts is offered it
    const own = keep.filter((r) => !(r.x && r.x.a.case === "LOC" && r.e && data.meanings[keyOf(en, r)]));
    return (own.length ? own : keep).map((r) => { const e = r.e && entry(en, r.e); return e && e !== r.e ? Object.assign({}, r, { e }) : r; });
  }

  const api = { setData, readings, keyOf };
  root.VerbaAquinas = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
