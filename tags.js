// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Context tags: which of a word's dictionary readings it has in its own sentence ("in rebus" is
// the ablative, not the dative). The dictionary alone ranks a word's readings by how common they
// are; a text's tags file (scg/tags/<book>-<ch>.json, made by tools/tags/) names, for a word in a
// paragraph, the reading to put first. Shared by the page (app.js) and the tools.
//
// A tag is a reading's signature: its dictionary word, part of speech and grammar, e.g.
// "res, rei|N|ABL P C". Tags files hold only the words whose first reading the tag changes:
// { "<paragraph key>": { "<word index>": "<signature>" } }.
// In the Confessions and the Bible (tools/tags/careful.js) a signature may end in "!": the sentence
// leaves no doubt, so the popup does not offer the other words beside it ("X or Y").
// In the Summas (tools/tags/alone.js) it may end in "~" instead: the word is sure but its case may not be. The popup
// drops its "X or Y" all the same; the case marks take the tag as any other. "~" on its own: the dictionary's first word is the one.
(function (root) {
  "use strict";
  const GRAM = ["case", "num", "gender", "tense", "voice", "mood", "person", "comp"];

  function sig(en, r) {
    if (r.u) return [r.u.orig, r.u.pos, GRAM.map((k) => r.u.a[k]).filter(Boolean).join(" ")].join("|");
    const hw = en.dictionaryForm(r.e);
    const head = (hw.sig || hw.text) + (r.e.family ? " " + r.e.a.kind : "");
    const pos = r.x ? r.x.pos : r.e.pos;
    const a = r.x ? r.x.a : r.direct || {};
    let g = GRAM.map((k) => a[k]).filter(Boolean).join(" ");
    if (a.gerund) g += " GER";
    if (r.enclitic) g += " +" + r.enclitic.text;
    return [head, pos, g].join("|");
  }

  // The readings (from Engine.prototype.analyze, best first) with the tagged one moved to the
  // front, as the best of all. Readings the tag doesn't name keep their order behind it. A tag
  // that names no reading (the dictionary changed since it was made) changes nothing.
  const SURE_LEAD = 23; // more than the lead under which popup.js offers a second word
  const isSure = (tag) => !!tag && tag.endsWith("!");
  const isAlone = (tag) => isSure(tag) || (!!tag && tag.endsWith("~")); // the popup offers no other word beside it
  const named = (tag) => (isAlone(tag) ? tag.slice(0, -1) : tag); // the signature without its "!" or "~" ("" if that is all)
  function apply(en, res, tag) {
    if (!tag || !res.length) return res;
    const want = named(tag);
    // the dictionary's own first word, ahead of the others by more: its readings keep their order
    if (!want) return res.map((r) => (r.e === res[0].e && r.u === res[0].u ? Object.assign({}, r, { score: r.score + SURE_LEAD }) : r)).sort((a, b) => b.score - a.score);
    const hit = res.filter((r) => sig(en, r) === want);
    if (!hit.length) return res;
    const top = Math.max(...res.map((r) => r.score));
    // two words can share a signature (saeculum "age" and the rare saeculum "worldliness"): a sure tag keeps the commoner ahead
    const best = Math.max(...hit.map((r) => r.score));
    for (const r of hit) r.score = isAlone(tag) ? top + SURE_LEAD - (best - r.score) : top + 1;
    return hit.concat(res.filter((r) => !hit.includes(r)));
  }

  const api = { sig, apply, named, isSure, isAlone };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.VerbaTags = api;
})(typeof window !== "undefined" ? window : this);
