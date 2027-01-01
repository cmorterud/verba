// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What each word of a paragraph is in its sentence: the one place where that is decided. The case colors
// (marks.js), the popup's reading (popup.js) and its "In this sentence" line (job.js) all take their answer
// from here, so they cannot tell a reader different things about the same word.
//
//   VerbaSentence.read(en, { words, punct, gap, after, pieces, tags, markTags, own, talks }) -> para
//     words, punct  the paragraph's words, and what follows each: "." (a stop), "," or ""
//     gap           what else stands between a word and the next (true: they are not neighbors); punct if left out
//     after         the text itself between a word and the next, for the shortened book titles; punct if left out
//     pieces        the paragraph's parses, bible/parse/<book>.json: [{ w: [first, last], t: [[head, rel, pos], ...] }]
//     tags          its context tags { "<word index>": signature } (tags.js)
//     markTags      the case marks always go by the tags (the Summas and the prayers, whose tags were reviewed). Elsewhere the marks
//                   alone are right more often (tools/parsecheck/cases.js --tags), and a tag counts only where
//                   nothing else in the sentence speaks
//     own           whose own meanings the popup uses: "aquinas" in the two Summas and the talks (aquinas.js), else left out
//     talks         true in his talks, whose print shortens titles in its own way (references.js)
//   para.mark(i)    what the marks show: describe()'s answer (marks.js)
//   para.popup(i)   what popHTML (popup.js) needs: { tag, nb, own, pick, job, ref }; ref: the book a shortened title names (references.js)
//   para.job(i)     what the word is doing (job.js), with the words it names: { j, at: [indices], sure } or null
//
// The evidence, strongest first: the parse, where the verse has one; the subjects and objects the rules find
// (casectx.js resolveAuto); a preposition just before the word; the dictionary's own order. No page is needed:
// the page (app.js) and the tools and tests give it words.
(function (root) {
"use strict";
const need = (name, file) => root[name] || require(file);
const L = need("LatinEnglish", "./english.js");
const Marks = need("VerbaMarks", "./marks.js");
const Breakdown = need("VerbaBreakdown", "./breakdown.js");
const Ctx = need("VerbaCaseCtx", "./casectx.js");
const Job = need("VerbaJob", "./job.js");
const Tags = need("VerbaTags", "./tags.js");
const Lookup = need("VerbaLookup", "./lookup.js");
const References = need("VerbaReferences", "./references.js");

// After "cum" meaning "when" or "since", Latin puts the verb in the subjunctive and English does not: cum
// audisset is "when he had heard", not "he would have heard". A verb is after such a cum where the parse says
// so, or where "cum" stands before it in the same clause and is not the preposition "with".
const plain = (w) => (w || "").toLowerCase().replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/j/g, "i");
// a word that starts a clause of its own: a verb after it belongs to that clause, not to the cum before it
const OPENS = /^(ut|uti|ne|si|nisi|quod|quia|quoniam|qui|quae|quos|quas|quem|cuius|cui|quibus|quorum|quarum|quo|qua|quomodo|quid|quis|dum|donec|quasi|antequam|priusquam|postquam|sicut|utinam|ubi|unde|quam|an|utrum|licet|quamvis)$/;
// words that can follow "cum" and look like an ablative, but are not one there ("with me" is one word, mecum)
const PARTICLE = /^(autem|vero|ergo|enim|igitur|adhuc|iam|hoc|haec|me|te|se|mane|sero)$/;
function afterCum(words, punct, readings, i) {
  const abl = (j) => (readings[j] || []).some((r) => r.case === "ABL" && r.pos !== "V");
  const gen = (j) => (readings[j] || []).length && readings[j].every((r) => r.case === "GEN");
  // a verb that can only be a statement or a command: its clause is not the one we are in
  const stated = (j) => (readings[j] || []).length && readings[j].every((r) => r.pos === "V") && /^(IND|IMP)$/.test(readings[j][0].mood || "");
  for (let j = i - 1; j >= 0 && i - j <= 10; j--) {
    const w = plain(words[j]), next = plain(words[j + 1]);
    if (/\./.test(punct[j] || "") || (/,/.test(punct[j] || "") && !/^(et|ac|atque)$|que$/.test(next))) return false;
    // "with": an ablative follows, also after a genitive (cum gratiarum actione)
    if (/^(cum|quum|cumque)$/.test(w)) {
      if (j + 1 === i) return true;
      // cum hoc mundo is "with this world"; cum hoc audisset is "when he had heard this"
      if (PARTICLE.test(next)) return !(/^(hoc|haec)$/.test(next) && j + 2 !== i && abl(j + 2));
      return !(abl(j + 1) || (gen(j + 1) && abl(j + 2)));
    }
    if (OPENS.test(w) || (w !== "est" && stated(j))) return false;
  }
  return false;
}
// the same from a parse: "cum" marks the verb, or the word its "esse" or its "et" hangs on
function parsedCum(piece, words, i) {
  const t = piece.t, lo = piece.w[0];
  for (let k = i - lo, n = 0; k >= 0 && n < 3; n++) {
    if (t.some(([h, rel], c) => h === k && /^(mark|advmod)/.test(rel) && /^(cum|quum|cumque)$/.test(plain(words[lo + c])))) return true;
    if (!/^(aux|cop|conj)/.test(t[k][1])) break;
    k = t[k][0];
  }
  return false;
}

// The books Aquinas names in short ("in VI Ethic."), by the place of each word of the title
function titles(en, words, punct, after, talks) {
  const out = [], starts = [];
  let text = "";
  words.forEach((w, i) => { starts.push(text.length); text += w + (after ? after[i] || " " : (punct[i] || "") + " "); });
  const known = (w) => { try { return en.analyze(w).length > 0; } catch (e) { return false; } };
  for (const r of References.find(text, known, talks)) { const i = starts.indexOf(r.at); if (i >= 0) out[i] = r; }
  return out;
}

function read(en, { words, punct, gap = punct, after, pieces, tags, markTags, own, talks }) {
  const given = tags || {};
  // for everything but the popup, a tag that is sure only of the word ("~", tags.js) is a tag like any other
  tags = {};
  for (const i in given) { const t = Tags.isSure(given[i]) ? given[i] : Tags.named(given[i]); if (t) tags[i] = t; }
  const n = words.length;
  // every reading the dictionary gives each word, no tag applied
  // (a shortened title is a name for a book, not a word of the sentence: "Cor." is no heart)
  const refs = own === "aquinas" ? titles(en, words, punct, after, talks) : [];
  const readings = words.map((w, i) => { if (refs[i]) return []; try { return Breakdown.readings(en, L, en.analyze(w)); } catch (e) { return []; } });
  const want = new Array(n).fill(null), pos = new Array(n).fill(null), prep = new Array(n).fill(null), piece = new Array(n).fill(null);
  try {
    for (const p of pieces || []) {
      const [lo, hi] = p.w;
      if (p.t.length !== hi - lo + 1 || hi >= n) continue;
      const ws = words.slice(lo, hi + 1), rs = readings.slice(lo, hi + 1), wants = Ctx.resolveParse(p.t, ws, rs);
      wants.forEach((x, k) => { want[lo + k] = x; pos[lo + k] = p.t[k][2]; prep[lo + k] = Ctx.prepWant(p.t, ws, rs, wants, k); piece[lo + k] = p; });
    }
    // sentences the parse leaves out: the rules (not on the verses of a parse, where they would second-guess it)
    for (let i = 0; i < n;) {
      const [lo, hi] = Breakdown.sentenceSpan(punct, i);
      if (!piece.slice(lo, hi + 1).some(Boolean)) Ctx.resolveAuto(Breakdown.auto(words, readings, punct, lo, hi), words, readings, want);
      i = hi + 1;
    }
  } catch (e) { want.fill(null); pos.fill(null); prep.fill(null); }
  // where every word has a sure tag (the prayers), the tag is the case, better than a rule; a preposition goes with the next word it can govern
  if (markTags) {
    const gram = words.map((_, i) => (Tags.isSure(tags[i]) ? Tags.named(tags[i]).split("|") : null));
    const cn = (i) => { const m = gram[i] && /^(NOM|GEN|DAT|ACC|ABL|VOC) ([SPX])/.exec(gram[i][2]); return m && { c: [m[1]], n: m[2] === "X" ? null : [m[2]] }; };
    for (let i = 0; i < n; i++) {
      if (cn(i)) want[i] = cn(i);
      if (gram[i] && gram[i][1] === "PREP") for (let j = i + 1; j < n && j < i + 4; j++) if (cn(j) && /ACC|ABL/.test(cn(j).c)) { prep[i] = { c: cn(j).c, n: null }; pos[i] = "ADP"; break; }
    }
  }

  // the form of esse the parse hangs on word i from further off, or "" (marks.js and popup.js then see
  // if the two make a verb: a perfect participle, in the nominative, of the same number). Only "aux": the
  // parse's "cop" is a noun or adjective with its own "is" (primum mandatum est, "it is the first commandment")
  function splitEsse(i) {
    const p = piece[i];
    if (!p) return "";
    const lo = p.w[0], me = i - lo, esse = (k) => Lookup.isEsse(words[lo + k]);
    const mine = p.t.map((x, k) => k).filter((k) => p.t[k][0] === me && /^aux/.test(p.t[k][1]) && esse(k));
    // (one beside it is the usual pair, found without the parse)
    return mine.length === 1 && Math.abs(mine[0] - me) > 1 ? words[lo + mine[0]] : "";
  }
  // the words just after and before, with nothing between them; .before: the one before that
  // ("facta sunt" is one verb; in "facta sunt intellecta" sunt goes with facta)
  function neighbors(i) {
    // a sure tag that isn't a participle: the word stands by itself (sim beatus: "may I be blessed", not "I may have been blessed")
    if (Tags.isSure(tags[i]) && Tags.named(tags[i]).split("|")[1] !== "VPAR") return null;
    const nb = [i + 1 < n && !gap[i] ? words[i + 1] : "", i > 0 && !gap[i - 1] ? words[i - 1] : ""];
    nb.before = nb[1] && i > 1 && !gap[i - 2] ? words[i - 2] : "";
    // "fundata enim erat": one verb with a word in between. The parse says which form of esse belongs to the participle
    const far = splitEsse(i);
    if (far) nb[0] = far;
    return nb;
  }
  const marks = new Array(n);
  function mark(i) {
    if (refs[i]) return null;
    if (marks[i] === undefined) {
      const ctx = { nb: neighbors(i), tag: (markTags && tags[i]) || null, want: want[i], parsed: !!piece[i], pos: pos[i] };
      try {
        let m = Marks.describe(words[i], en, ctx);
        // no parse, rule or preposition says anything here: a tag that differs from the dictionary's first word
        // knows more than it does ("dii" is "the gods", not "of the day")
        if (tags[i] && !ctx.tag && m && !want[i] && !Marks.prepCase(words[i], ctx, en) && !Marks.twoCase(words[i], ctx, en)) {
          const t = Marks.describe(words[i], en, { ...ctx, tag: tags[i] });
          if (t && !m.compound && (!!t.verb !== !!m.verb || (t.cases.length && !t.cases.some((c) => m.cases.includes(c))))) m = t;
        }
        marks[i] = m;
      } catch (e) { marks[i] = null; }
    }
    return marks[i];
  }
  function job(i) {
    const p = piece[i];
    if (!p) return null;
    const lo = p.w[0], j = Job.job(p.t, words.slice(lo, p.w[1] + 1), readings.slice(lo, p.w[1] + 1), i - lo);
    return j && { j, at: j.parts.filter((x) => typeof x !== "string").map((x) => lo + x.w), html: Job.html(j, words.slice(lo, p.w[1] + 1)), sure: p.s !== 0 };
  }
  function cum(i) {
    const p = piece[i] || (pieces || []).find((x) => i >= x.w[0] && i <= x.w[1]);
    return afterCum(words, punct, readings, i) || (!!p && parsedCum(p, words, i));
  }
  // "in" is "into" before an accusative and "in" before an ablative (sub, super too). Where only tags speak: the case
  // the marks show for the first word after it that can be either. Genitives between are passed over ("in eius mente")
  function twoWant(i) {
    if (!markTags || given[i] || prep[i] || !/^(in|sub|super|subter)$/.test(plain(words[i]))) return null;
    for (let j = i + 1; j < n && j < i + 5 && !gap[j - 1]; j++) {
      const m = mark(j), cs = ((m && m.cases) || []).filter((c) => c === "ACC" || c === "ABL");
      if (cs.length) return cs.length === 1 ? { c: cs, n: null } : null;
    }
    return null;
  }
  function popup(i) {
    const m = mark(i), two = twoWant(i);
    // cases: what the marks say the word can be here, or "verb"; the popup's first reading is one of them (settle)
    return { tag: given[i] || null, nb: neighbors(i), cum: cum(i), own, pick: { pos: two ? "ADP" : pos[i], want: two || prep[i] || want[i], cases: m && (m.verb && !m.compound ? "verb" : m.cases) }, job: job(i), ref: refs[i] || null };
  }
  return { words, readings, mark, popup, job };
}

const api = { read };
root.VerbaSentence = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
