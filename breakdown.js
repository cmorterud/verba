// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Sentence breakdowns and grammar terms. A long Latin sentence is hard to read because its parts
// are spread out: the main verb at the end, a relative clause in the middle, a subject far from
// its verb. A breakdown takes one sentence apart into its clauses, says how each one hangs on the
// rest, marks each clause's subject, verb and object, and builds the English up one clause at a
// time. Shared by the page (app.js) and the tools.
//
// A text's breakdowns file (scg/breakdown/<book>-<ch>.json) holds, per paragraph key, its
// sentences: { "<paragraph key>": [sentence, ...] }. A sentence:
//   w: [first, last]  word indices in the paragraph (as tags and scan maps count them)
//   en: a plain English translation of the whole sentence
//   clauses: [{ id, kind, parent, to, w, en, roles, notes }], the main clause first, then each
//     clause after the one it hangs on.
//     kind: main | relative | ut | quod | cum | acc-inf | abl-abs | question | if | other
//     parent/to: the clause it hangs on, and the word in it that it describes or completes
//     w: the clause's own words (word indices)
//     en: the clause's own English, word for word but readable; "{id}" marks where a clause that
//       hangs on it goes, so the whole sentence's English can be stitched together
//     roles: { "<word index>": S (subject) | V (verb) | O (object) | C (complement: what the
//       subject is or is called) | L (linking word: qui, ut, quod, cum, si) }
//     notes: short teaching notes; *latin* in italics, [[term]] links a grammar term (TERMS).
(function (root) {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Grammar terms, each with a plain explanation and an example from the texts. Shown when a
  // term is tapped in the word popup or in a breakdown.
  const TERMS = {
    gerundive: { name: "gerundive", text: "An adjective made from a verb, meaning “to be ___ed”. It agrees with a noun. Joined to a noun after a preposition, English turns it into “-ing”: <i>in rebus nominandis</i>, “in things to be named”, is “in naming things”. With <i>esse</i> it means “must be”: <i>sequendum est</i>, “it must be followed”." },
    gerund: { name: "gerund", text: "A noun made from a verb, like English “-ing”: <i>ars amandi</i>, “the art of loving”. It has no nominative; the infinitive does that job." },
    participle: { name: "participle", text: "An adjective made from a verb. Present (-ns, -ntis): “-ing”, <i>principantes</i> “ruling”. Perfect passive (-tus): “(having been) ___ed”, <i>ordinatus</i> “ordered”. Future (-turus): “about to ___”. Like any adjective it can stand for a noun: <i>ordinata</i> “things ordered”." },
    supine: { name: "supine", text: "A verb form in -um or -u. In -um after a verb of motion it means “to, in order to”: <i>venit videre</i>; in -u after an adjective it means “to ___”: <i>mirabile dictu</i>, “wonderful to say”." },
    infinitive: { name: "infinitive", text: "The “to ___” form: <i>ordinare</i> “to order”, <i>sumi</i> “to be taken”. It can be the subject of <i>est</i> (<i>sapientis est ordinare</i>, “to order is the wise man's part”) or report what someone says or thinks (see accusative + infinitive)." },
    subjunctive: { name: "subjunctive", text: "The mood for what is not stated as plain fact: wished, intended, possible, or reported. Words like <i>ut</i>, <i>cum</i> and <i>ne</i> often require it, and then English usually translates it as an ordinary verb: <i>ut sapientes dicantur</i>, “that they are called wise”." },
    imperative: { name: "imperative", text: "A command: <i>audi</i> “hear!”, <i>venite</i> “come!” (plural)." },
    passive: { name: "passive", text: "The subject has the action done to it: <i>dicuntur</i> “they are called”, <i>ponitur</i> “it is laid down”. Who does it is <i>a/ab</i> + ablative: <i>a Philosopho</i>, “by the Philosopher”." },
    deponent: { name: "deponent", text: "A verb with passive forms but an active meaning: <i>sequor</i> “I follow”, <i>principatur</i> “it rules over”. Its dictionary form ends in -or, and its third principal part is <i>secutus sum</i>." },
    "acc-inf": { name: "accusative + infinitive", text: "How Latin reports what someone says, thinks, knows or finds necessary. The reported sentence's subject goes in the accusative and its verb becomes an infinitive: <i>Philosophus censet usum sequendum esse</i>, “the Philosopher judges that usage should be followed”. Add “that” in English. <i>esse</i> is often left out." },
    "ut-clause": { name: "ut clause", text: "<i>ut</i> + subjunctive says a purpose (“in order that”), a result (“so that”), or the content of a verb like happen, prevail, ask (“that”): <i>obtinuit ut sapientes dicantur</i>, “it has prevailed that they are called wise”. <i>ut</i> + an ordinary verb means “as” or “when”." },
    relative: { name: "relative clause", text: "A clause starting with <i>qui, quae, quod</i> (“who, which”) that describes a noun in the rest of the sentence. The pronoun takes its gender and number from that noun, but its case from its own job inside the clause: in <i>usus, quem … sequendum censet</i>, <i>quem</i> is masculine singular like <i>usus</i> but accusative." },
    "abl-abs": { name: "ablative absolute", text: "A noun and a participle, both in the ablative, set beside the sentence: <i>his dictis</i>, “these things having been said”, so “after this was said”. Translate with “when”, “since”, “after” or “although”, whichever fits." },
    quod: { name: "quod clause", text: "<i>quod</i> + a verb can mean “that” (the fact that, what is said) or “because”. In <i>ponitur quod sapientis est ordinare</i> it is “that”: what is laid down." },
  };
  const KIND = {
    main: "Main clause", relative: "Relative clause", ut: "ut clause", quod: "quod clause", cum: "cum clause",
    "acc-inf": "Accusative + infinitive", "abl-abs": "Ablative absolute", question: "Question", if: "if clause", other: "Clause",
  };
  const KIND_TERM = { relative: "relative", ut: "ut-clause", quod: "quod", "acc-inf": "acc-inf", "abl-abs": "abl-abs" };
  const ROLE = { S: "subject", V: "verb", O: "object", C: "complement", L: "linking word" };

  const termButton = (key, label) => TERMS[key] ? `<button type="button" class="term" data-term="${esc(key)}">${esc(label || TERMS[key].name)}</button>` : esc(label || key);
  // a note's markup: *latin* in italics, [[term]] or [[term|label]] as a term button
  const noteHTML = (s) => esc(s).replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g, (m, k, l) => termButton(k, l)).replace(/\*([^*]+)\*/g, "<i>$1</i>");

  // The sentence that word i of a paragraph's breakdowns is in
  const sentenceAt = (list, i) => (list || []).find((s) => i >= s.w[0] && i <= s.w[1]) || null;

  // The clauses in reading order: each one right after the clause it hangs on (depth first)
  function order(s) {
    const out = [], kids = (id) => s.clauses.filter((c) => (c.parent || null) === id);
    const walk = (c, depth) => { out.push({ c, depth }); kids(c.id).forEach((k) => walk(k, depth + 1)); };
    kids(null).forEach((c) => walk(c, 0));
    return out;
  }
  // The English of clause c with the clauses shown so far stitched in; `cur` is marked
  function stitch(s, c, shown, cur, letter) {
    return esc(c.en).replace(/\{(\w+)\}/g, (m, id) => {
      const k = s.clauses.find((x) => x.id === id);
      if (!k || !shown.has(id)) return k ? ` <span class="bdgap">[${letter.get(id)}]</span>` : "";
      const t = stitch(s, k, shown, cur, letter);
      return id === cur ? `<mark>${t}</mark>` : t;
    });
  }

  // The breakdown panel for sentence s; words: the paragraph's words; step: how many clauses to
  // show (0 = all)
  function html(s, words, step) {
    const seq = order(s);
    const n = step ? Math.min(step, seq.length) : seq.length;
    const shown = new Set(seq.slice(0, n).map((x) => x.c.id));
    const cur = step ? seq[n - 1].c.id : null;
    const letter = new Map(seq.map((x, i) => [x.c.id, String.fromCharCode(65 + i)]));
    const depth = new Map(seq.map((x) => [x.c.id, x.depth]));
    const roleOf = new Map(), clauseOf = new Map();
    for (const c of s.clauses) {
      for (const i of c.w) clauseOf.set(i, c.id);
      for (const [i, r] of Object.entries(c.roles || {})) roleOf.set(+i, r);
    }
    const rw = (i) => {
      const r = roleOf.get(i), c = clauseOf.get(i);
      const on = !step || shown.has(c);
      return `<span class="bw${r && on ? " r" + r : ""}${step && c === cur ? " bcur" : ""}${on ? "" : " boff"}"${r && on ? ` title="${ROLE[r]}"` : ""}>${esc(words[i] || "")}</span>`;
    };
    // the whole sentence, with each clause other than the main one in brackets
    const open = new Map(), close = new Map();
    for (const c of s.clauses) {
      if (!c.parent) continue;
      const lo = Math.min(...c.w), hi = Math.max(...c.w);
      (open.get(lo) || open.set(lo, []).get(lo)).push(c);
      (close.get(hi) || close.set(hi, []).get(hi)).push(c);
    }
    let sent = "";
    for (let i = s.w[0]; i <= s.w[1]; i++) {
      const o = (open.get(i) || []).sort((a, b) => depth.get(a.id) - depth.get(b.id));
      for (const c of o) sent += `<span class="bk d${depth.get(c.id) % 4}${step && !shown.has(c.id) ? " boff" : ""}">[<sub>${letter.get(c.id)}</sub></span>`;
      sent += rw(i);
      const cl = (close.get(i) || []).sort((a, b) => depth.get(b.id) - depth.get(a.id));
      for (const c of cl) sent += `<span class="bk d${depth.get(c.id) % 4}${step && !shown.has(c.id) ? " boff" : ""}">]</span>`;
      if (i < s.w[1]) sent += " ";
    }
    // each clause: what kind it is and what it hangs on, its Latin, its English, notes
    const items = seq.slice(0, n).map(({ c, depth: d }) => {
      const par = c.parent && s.clauses.find((x) => x.id === c.parent);
      const hang = par ? ` <span class="bdon">→ hangs on <i>${esc(words[c.to] || "")}</i> in ${letter.get(par.id)}</span>` : "";
      const kt = KIND_TERM[c.kind];
      const lat = c.w.slice().sort((a, b) => a - b).map((i, k, a) => (k && i > a[k - 1] + 1 ? "… " : "") + rw(i)).join(" ");
      const eng = esc(c.en).replace(/\{(\w+)\}/g, (m, id) => letter.has(id) ? ` <span class="bdref">[${letter.get(id)}]</span>` : "").replace(/^[ ,]+|[ ,.]+$/g, "");
      return `<li class="bdc d${d % 4}${c.id === cur ? " bcur" : ""}" style="margin-left:${d * 18}px">` +
        `<p class="bdk"><span class="bdl">${letter.get(c.id)}</span> ${kt ? termButton(kt, KIND[c.kind]) : `<b>${esc(KIND[c.kind] || c.kind)}</b>`}${hang}</p>` +
        `<p class="bdla">${lat}</p><p class="bden">“${eng}”</p>` +
        // stepping through, only the newest clause keeps its notes, so the page stays short
        (c.notes && c.notes.length && (!step || c.id === cur) ? `<ul class="bdn">${c.notes.map((x) => `<li>${noteHTML(x)}</li>`).join("")}</ul>` : "") + `</li>`;
    }).join("");
    const main = seq[0].c;
    const built = stitch(s, main, shown, cur, letter);
    const nav = `<div class="bdnav">` +
      (step ? `<button type="button" data-bdstep="${n - 1}"${n <= 1 ? " disabled" : ""}>‹ Back</button>` +
        `<span class="bdcount">Step ${n} of ${seq.length}</span>` +
        (n < seq.length ? `<button type="button" class="bdnext" data-bdstep="${n + 1}">Next ›</button>` : `<button type="button" data-bdstep="0">Show it all</button>`)
        : `<button type="button" data-bdstep="1">Build it up step by step</button>`) + `</div>`;
    return `<div class="bdh"><b>Sentence breakdown</b><button type="button" class="px" data-bdclose aria-label="Close">×</button></div>` +
      `<p class="bds">${sent}</p>` +
      `<p class="bdkey"><span class="bw rS">subject</span> <span class="bw rV">verb</span> <span class="bw rO">object</span> <span class="bw rC">complement</span> <span class="bw rL">linking word</span> <span class="bk d1">[ ]</span> a clause inside the sentence</p>` +
      nav + `<ol class="bdt">${items}</ol>` +
      (step && n < seq.length ? `<p class="bdsofar"><b>So far:</b> “${built}”</p>` : `<p class="bdsoft"><b>Word for word:</b> “${built}”</p><p class="bdsoft"><b>In plain English:</b> “${esc(s.en)}”</p>`) +
      (step && n < seq.length ? nav : "") +
      `<p class="bdsrc">Breakdowns are written with an AI model (Claude) and may have mistakes.</p>`;
  }

  const api = { TERMS, termButton, noteHTML, sentenceAt, order, html };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.VerbaBreakdown = api;
})(typeof window !== "undefined" ? window : this);
