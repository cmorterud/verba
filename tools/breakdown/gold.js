// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The roles a Universal Dependencies parse gives the words of one sentence, in the terms the
// breakdowns use: V (finite verb, a participle helped by a form of sum, an infinitive with a
// subject of its own), S (subject), O (object); subjects and objects pass along conjunctions
// (caelum et terram). `parts`: the sentence's UD words ({id, head, deprel, upos, lemma, feats}).
// Returns a Map: part -> { r: "V"|"S"|"O"|null, fin: it counts as a clause's verb }.
"use strict";
function goldRoles(parts) {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const fin = (p) => p.feats.VerbForm === "Fin" && /^(VERB|AUX)$/.test(p.upos);
  const accinf = (p) => p.feats.VerbForm === "Inf" && parts.some((q) => q.head === p.id && /^nsubj/.test(q.deprel));
  const rel = (p, seen = 0) => {
    if (/^nsubj/.test(p.deprel)) return "S";
    if (p.deprel === "obj") return "O";
    if (p.deprel === "conj" && seen < 8) { const h = byId.get(p.head); return h ? rel(h, seen + 1) : null; }
    return null;
  };
  // an infinitive copula whose predicate has a subject (Deum esse bonum: the treebank hangs "Deum" on
  // "bonum" and "esse" on it as the copula) is the accusative + infinitive's verb all the same
  const copInf = (p) => p.feats.VerbForm === "Inf" && /^(cop|aux)/.test(p.deprel) && p.lemma === "sum" && parts.some((q) => q.id === p.head && parts.some((s) => s.head === q.id && /^nsubj/.test(s.deprel)));
  const out = new Map();
  for (const p of parts) {
    let r = rel(p);
    if (!r && copInf(p)) { out.set(p, { r: "V", fin: true }); continue; }
    if (!r && (fin(p) || accinf(p) || parts.some((q) => q.head === p.id && /^aux/.test(q.deprel) && fin(q) && q.lemma === "sum" && p.feats.VerbForm === "Part"))) r = "V";
    out.set(p, { r, fin: fin(p) || accinf(p) });
  }
  return out;
}
module.exports = { goldRoles };
