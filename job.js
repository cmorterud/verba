// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What a word is doing in its sentence, in a few plain words for the popup: "the object of existimate",
// "goes with gaudium", "after in". It reads the sentence's parse (bible/parse/<book>.json, made by an AI model)
// and says nothing where the word's own forms cannot do the job the parse gives it.
//
//   job(tokens, words, readings, i) -> null or { parts: ["the object of ", { w: 2 }], kind: "object" }
//     tokens:   [[head, rel, pos], ...] (head -1 = root); words and readings as in casectx.js
//     parts:    text, and the words it names by their index in the sentence
//     kind:     subject, object, dative, prep (a word after a preposition), of, with (agrees with a word), speak,
//               link (a preposition, conjunction or "est"), verb, says (what is said of the subject), also, other
// No model, no network: the parse file and the dictionary.
(function (root) {
"use strict";

const PC = root.VerbaParseCheck || require("./parsecheck.js");
const nominal = (p) => /^(NOUN|PROPN|PRON|DET|ADJ|NUM)$/.test(p);
const RELATIVE = /^(qui|qu[aæ]e?|quod|cu[ij]us|cui|quem|quam|quo|qua|quorum|quarum|quibus|quos|quas)$/i;

function job(tokens, words, readings, i) {
  const n = tokens.length;
  const at = (k) => (k >= 0 && k < n ? tokens[k] : null);
  const kids = (k, re) => tokens.map((t, j) => j).filter((j) => tokens[j][0] === k && re.test(tokens[j][1]));
  const R = (k) => readings[k] || [];
  const W = (k) => ({ w: k });
  const can = (k, ...cs) => { const s = PC.cases(R(k), words[k]); return !s || cs.some((c) => s.has(c)); };
  const agrees = (a, b) => { const x = PC.forms(R(a), words[a]), y = PC.forms(R(b), words[b]); return !x || !y || PC.agree(x, y); };
  const out = (kind, ...parts) => ({ kind, parts });
  // the words to name for a verb: its "est" where the clause is "X est Y"; both words of "consolata sunt"
  const V = (h) => {
    const c = kids(h, /^cop$/)[0];
    if (c != null) return [W(c)];
    const a = kids(h, /^aux/)[0];
    return a == null ? [W(h)] : a < h ? [W(a), " ", W(h)] : [W(h), " ", W(a)];
  };
  const prep = (k) => kids(k, /^case$/).filter((j) => R(j).some((r) => r.pos === "PREP"))[0];

  function of(i, depth) {
    const t = at(i);
    if (!t) return null;
    const [h, rel, pos] = t, b = rel.split(":")[0];
    const head = at(h);

    // a relative pronoun: the word it stands for, and its own job in its clause
    const clause = head && /^acl:relcl$/.test(head[1]) ? h : head && at(head[0]) && /^(acl:relcl)$/.test(at(head[0])[1]) && !/^(advcl|ccomp|conj)/.test(head[1]) ? head[0] : -1;
    if (pos === "PRON" && RELATIVE.test(words[i]) && clause >= 0 && tokens[clause][0] >= 0 && depth === 0 && tokens[clause][0] < i) {
      const own = of(i, 1);
      const ref = tokens[clause][0];
      return own ? { kind: own.kind, parts: ["stands for ", W(ref), "; ", ...own.parts] } : out("other", "stands for ", W(ref));
    }
    if (rel === "cop") {
      const s = kids(h, /^nsubj/)[0];
      return s == null ? out("link", "goes with ", W(h)) : out("link", "links ", W(s), " and ", W(h));
    }
    if (b === "aux") return out("link", "makes one verb with ", W(h));
    if (rel === "case") return R(i).some((r) => r.pos === "PREP") && prepFits(i, h) ? out("link", "goes with ", W(h)) : null;
    if (rel === "mark" && head) return pos === "SCONJ" ? out("link", "starts the clause of ", ...V(h)) : null;
    if (rel === "cc" && head) return head[1] === "conj" && head[0] >= 0 && head[0] < i && i < h ? out("link", "joins ", W(head[0]), " and ", W(h)) : null;

    // a verb: its own subject and object
    const mine = [];
    if (/^(VERB|AUX)$/.test(pos)) {
      const s = kids(i, /^nsubj/).filter((k) => nominal(tokens[k][2]) && can(k, "NOM", "ACC", "ABL"))[0];
      const o = kids(i, /^obj$/).filter((k) => nominal(tokens[k][2]) && can(k, "ACC", "GEN"))[0];
      if (s != null) mine.push("its subject is ", W(s));
      if (o != null) mine.push(s != null ? ", its object " : "its object is ", W(o));
    }
    if (mine.length) return out("verb", ...mine);
    if (pos === "VERB" || pos === "AUX") {
      if (b === "xcomp" && head && R(i).some((r) => r.mood === "INF")) return out("verb", "completes ", W(h));
      if (rel === "acl" && nominal(head[2]) && agrees(i, h)) return out("with", "describes ", W(h));
      if (!/^(nsubj|obj|amod)/.test(rel)) return null;
    } else if (!nominal(pos) && pos !== "ADV" && pos !== "PART") return null;

    if (rel === "vocative") return can(i, "VOC", "NOM") ? out("speak", "the one being spoken to") : null;
    if (/^nsubj/.test(rel) && head) {
      if (rel !== "nsubj:pass" && head[1] === "advcl:abs" || head[1] === "advcl:abs") return can(i, "ABL") ? out("other", "makes a phrase of its own with ", W(h), " (ablative absolute)") : null;
      return can(i, "NOM", "ACC") ? out("subject", "the subject of ", ...V(h)) : null;
    }
    if (rel === "obj") return can(i, "ACC", "GEN") ? out("object", "the object of ", ...V(h)) : null;
    if (rel === "iobj") return can(i, "DAT") ? out("dative", "goes with ", ...V(h), ": to or for whom") : null;
    if (rel === "obl:agent") { const p = prep(i); return !can(i, "ABL") ? null : p != null ? out("prep", "after ", W(p), "; by whom or what: goes with ", ...V(h)) : out("other", "goes with ", ...V(h), ": by whom or what"); }
    if (/^(obl|nmod)/.test(rel)) {
      const p = prep(i);
      if (p != null) return prepFits(p, i) ? out("prep", "after ", W(p), "; the phrase goes with ", ...V(h)) : null;
      if (b === "nmod") return can(i, "GEN") ? out("of", "goes with ", W(h)) : agrees(i, h) ? out("with", "goes with ", W(h)) : null;
      return can(i, "DAT", "ABL", "ACC", "GEN") ? out("other", "goes with ", ...V(h)) : null;
    }
    if (/^(amod|det|nummod)$/.test(rel)) {
      if (agrees(i, h)) return out("with", "goes with ", W(h));
      return can(i, "GEN") && PC.cases(R(i), words[i]) ? out("of", "goes with ", W(h)) : null;   // eius, cuius
    }
    if (rel === "appos" && nominal(head[2])) return out("with", "another name for ", W(h));
    if (rel === "flat") return out("with", "one name with ", W(h));
    if (rel === "advmod") return out("other", "goes with ", ...V(h));
    // "X est Y": Y says what X is
    if (kids(i, /^cop$/).length) {
      const s = kids(i, /^nsubj/)[0];
      if (s != null) return out("says", "says what ", W(s), " is");
    }
    // the second of a pair does the first one's job
    if (rel === "conj" && nominal(pos) && head && nominal(head[2]) && depth < 3) {
      const first = of(h, depth + 1);
      if (!first || /^(verb|link|says)$/.test(first.kind) || first.parts[0].startsWith("stands for")) return out("also", "joined to ", W(h));
      return { kind: first.kind, parts: ["joined to ", W(h), "; also ", ...first.parts] };
    }
    return null;
  }
  // the preposition takes a case its word can have
  function prepFits(p, k) {
    const cs = R(p).filter((r) => r.pos === "PREP" && r.case).map((r) => r.case);
    return !cs.length || can(k, ...cs);
  }
  return of(i, 0);
}

// the popup's line as HTML: the words it names in bold
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const html = (j, words) => j.parts.map((p) => (typeof p === "string" ? esc(p) : `<b lang="la">${esc(words[p.w])}</b>`)).join("");
const text = (j, words) => j.parts.map((p) => (typeof p === "string" ? p : words[p.w])).join("");

// the cases a word must show to be doing the job (the popup leaves the line out where its reading has another)
const CASES = { subject: ["NOM", "ACC", "ABL"], object: ["ACC", "GEN"], dative: ["DAT"], speak: ["VOC", "NOM"] };
const fits = (j, c) => !c || c === "X" || !CASES[j.kind] || CASES[j.kind].includes(c);

const api = { job, html, text, fits };
if (typeof module !== "undefined" && module.exports) module.exports = api;
else root.VerbaJob = api;
})(typeof window !== "undefined" ? window : this);
