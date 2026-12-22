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
    article: { name: "Summa article", text: "Every article of the <i>Summa Theologiae</i> runs the same way. It asks a question (<i>Utrum Deus sit</i>, “whether God exists”), gives the objections (<i>Videtur quod…</i>, “it seems that…”, then <i>Praeterea</i>, “besides”), sets one authority against them (<i>Sed contra est quod…</i>, “but on the contrary…”), answers (<i>Respondeo dicendum quod…</i>, “I answer that it must be said that…”), and ends by replying to each objection in turn (<i>Ad primum ergo dicendum quod…</i>, “to the first, then, it must be said that…”)." },
    checked: { name: "how the grammar is checked", text: "Most Bible breakdowns are read by an AI model (Claude), not by a person. To check its reading without relying on AI, Verba works out each sentence a second time with its own rules, which use only the dictionary and the grammar of Latin endings. A ✓ marks a subject or object that the rules found too. A warning appears when the AI's reading breaks a rule of grammar: for example, a subject that can't be nominative, or an adjective that can't agree with its noun. We measured both against scholars' hand-made analyses of the Vulgate New Testament (the PROIEL treebank). Words with a ✓ were right 97% of the time, and words without one 89%. Eight warnings in ten pointed at a real mistake. A reading without a warning can still be wrong, because grammar often allows more than one reading. The code and the numbers are open, in the <a href=\"https://github.com/cmorterud/verba/blob/main/tools/parsecheck/README.md\">Verba repository</a>." },
    job: { name: "in this sentence", text: "What the word is doing here: which verb it is the subject or object of, or which word it goes with. The words named are underlined in the text. An AI model (Claude) read the Bible's sentences for this, and no person has checked it, so it can be wrong. “Probably” marks sentences the AI was unsure of. Verba leaves the line out where the word's ending rules it out." },
    quod: { name: "quod clause", text: "<i>quod</i> + a verb can mean “that” (the fact that, what is said) or “because”. In <i>ponitur quod sapientis est ordinare</i> it is “that”: what is laid down." },
  };
  const KIND = {
    main: "Main clause", relative: "Relative clause", ut: "ut clause", quod: "quod clause", cum: "cum clause",
    "acc-inf": "Accusative + infinitive", "abl-abs": "Ablative absolute", question: "Question", if: "if clause", other: "Clause",
  };
  const KIND_TERM = { relative: "relative", ut: "ut-clause", quod: "quod", "acc-inf": "acc-inf", "abl-abs": "abl-abs" };
  const ROLE = { S: "subject", V: "verb", O: "object", C: "complement", L: "linking word" };

  const termButton = (key, label) => TERMS[key] ? `<button type="button" class="term" data-term="${esc(key)}" aria-expanded="false">${esc(label || TERMS[key].name)}</button>` : esc(label || key);
  // a note's markup: *latin* in italics, [[term]] or [[term|label]] as a term button
  const noteHTML = (s) => esc(s).replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g, (m, k, l) => termButton(k, l)).replace(/\*([^*]+)\*/g, "<i>$1</i>");

  // The sentence that word i of a paragraph's breakdowns is in
  const sentenceAt = (list, i) => (list || []).find((s) => i >= s.w[0] && i <= s.w[1]) || null;

  // what the no-AI checks say about an AI parse (see verify)
  function verifyHTML(vf, words) {
    if (!vf) return "";
    let h = vf.so.length ? `<p class="bdver">✓ ${vf.ok.length} of ${vf.so.length} subjects and objects also found by Verba's grammar rules (no AI). ${termButton("checked", "How we check")}</p>` : "";
    if (vf.bad.length) h += `<p class="bdwarn"><b>⚠ Probably wrong here:</b> ${vf.bad.map((f) => esc(f.msg)).join("; ")}.${vf.so.length ? "" : " " + termButton("checked", "How we check")}</p>`;
    return h;
  }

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
    const vf = s.verify, okSet = new Set(vf ? vf.ok : []), badSet = new Set(vf ? vf.bad.map((f) => f.i) : []);
    const rw = (i) => {
      const r = roleOf.get(i), c = clauseOf.get(i);
      const on = !step || shown.has(c);
      return `<span class="bw${r && on ? " r" + r : ""}${on && okSet.has(i) ? " vok" : ""}${on && badSet.has(i) ? " vbad" : ""}${step && c === cur ? " bcur" : ""}${on ? "" : " boff"}"${r && on ? ` title="${ROLE[r]}"` : ""}>${esc(words[i] || "")}</span>`;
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
      const eng = esc(c.en || "").replace(/\{(\w+)\}/g, (m, id) => letter.has(id) ? ` <span class="bdref">[${letter.get(id)}]</span>` : "").replace(/^[ ,]+|[ ,.]+$/g, "");
      return `<li class="bdc d${d % 4}${c.id === cur ? " bcur" : ""}" style="margin-left:${d * 18}px">` +
        `<p class="bdk"><span class="bdl">${letter.get(c.id)}</span> ${kt ? termButton(kt, KIND[c.kind]) : `<b>${esc(KIND[c.kind] || c.kind)}</b>`}${hang}</p>` +
        `<p class="bdla" lang="la">${lat}</p>${c.en ? `<p class="bden">“${eng}”</p>` : ""}` +
        // stepping through, only the newest clause keeps its notes, so the page stays short
        (c.notes && c.notes.length && (!step || c.id === cur) ? `<ul class="bdn">${c.notes.map((x) => `<li>${noteHTML(x)}</li>`).join("")}</ul>` : "") + `</li>`;
    }).join("");
    // several main clauses (joined by et, sed) are read one after the other
    const built = !s.en ? "" : seq.filter((x) => !x.c.parent).map((x) => shown.has(x.c.id) ? (x.c.id === cur ? `<mark>${stitch(s, x.c, shown, cur, letter)}</mark>` : stitch(s, x.c, shown, cur, letter)) : `<span class="bdgap">[${letter.get(x.c.id)}]</span>`).join(" ");
    const nav = `<div class="bdnav">` +
      (step ? `<button type="button" data-bdstep="${n - 1}"${n <= 1 ? " disabled" : ""}>‹ Back</button>` +
        `<span class="bdcount">Step ${n} of ${seq.length}</span>` +
        (n < seq.length ? `<button type="button" class="bdnext" data-bdstep="${n + 1}">Next ›</button><button type="button" class="bdall" data-bdstep="0">Show all</button>` : `<button type="button" class="bdall" data-bdstep="0">Show it all</button>`)
        : `<button type="button" data-bdstep="1">Build it up step by step</button>`) + `</div>`;
    return `<div class="bdh"><b>Sentence breakdown</b><button type="button" class="px" data-bdclose aria-label="Close">×</button></div>` +
      `<p class="bds" lang="la">${sent}</p>` +
      `<p class="bdkey"><span class="bw rS">subject</span> <span class="bw rV">verb</span> <span class="bw rO">object</span> <span class="bw rC">complement</span> <span class="bw rL">linking word</span> <span class="bk d1">[ ]</span> a clause inside the sentence${vf ? ` <span class="bw vok"></span> confirmed by grammar rules` : ""}</p>` +
      nav + `<ol class="bdt">${items}</ol>` +
      (!s.en ? "" : step && n < seq.length ? `<p class="bdsofar"><b>So far:</b> “${built}”</p>` : `<p class="bdsoft"><b>Word for word:</b> “${built}”</p><p class="bdsoft"><b>In plain English:</b> “${esc(s.en)}”</p>`) +
      (step && n < seq.length ? nav : "") +
      (s.parsed ? `<p class="bdsrc">Read by an AI model (Claude) and not checked by a person${s.sure ? "" : "; the model itself marked this one as unsure"}: it can be wrong, and it gives no translation.</p>` + verifyHTML(vf, words) : s.auto ? `<p class="bdsrc">Worked out by Verba from its dictionary and the sentence's commas, by rules, not by a person: it can be wrong, and it gives no translation.</p>`
        : `<p class="bdsrc">Written with an AI model (Claude) and checked; it may still have mistakes.</p>`);
  }

  // ---------- Breakdowns worked out from the dictionary (no model) ----------
  // Where no one has written a sentence's breakdown, Verba works one out from what it knows of
  // each word (its readings, best first, with the context tag's reading put first) and the
  // sentence's commas. Rules, not understanding: it finds the finite verbs, opens a clause at a
  // relative pronoun or a word like ut, cum, si, quia, closes it at a comma once it has its verb,
  // splits main clauses at et/sed when another verb follows, and marks nominative subjects and
  // accusative objects outside prepositional phrases. It writes no translation, and says so.

  // a word's readings, best first: { pos, case, num, gender, mood, person, tense, voice, kind, head, en }
  function readings(en, E, res) {
    return res.map((r) => {
      const a = (r.x ? r.x.a : r.u ? r.u.a : r.direct) || {};
      const e = r.e;
      let en1 = "";
      try { en1 = E.describe(r, en).english; } catch (x) {}
      return {
        pos: r.x ? r.x.pos : r.u ? r.u.pos : e.pos, case: a.case || (e && e.pos === "PREP" && e.a ? e.a.case : undefined), num: a.num, mood: a.mood,
        // a noun's own gender (its forms say only "common")
        gender: (r.x ? r.x.pos : e && e.pos) === "N" && e && e.a && e.a.gender ? e.a.gender : a.gender,
        person: a.person, tense: a.tense, voice: a.voice, kind: e && e.a ? e.a.kind : "",
        head: r.u ? r.u.orig.split(/[ ,]/)[0] : e ? en.dictionaryForm(e).text.split(/[ ,]/)[0] : "", en: en1,
      };
    }).map((r) => /^seipse$/.test(r.head) ? { ...r, kind: "REFLEX", gender: "X" } : r); // seipsum "himself, itself": any gender, a reflexive
  }
  const low = (w) => String(w || "").toLowerCase().replace(/æ/g, "ae").replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const CONJ_OPEN = { ut: "ut", uti: "ut", ne: "ut", si: "if", nisi: "if", quia: "quod", quoniam: "quod", cum: "cum", dum: "other", donec: "other",
    postquam: "other", antequam: "other", priusquam: "other", quamvis: "other", quando: "other", sicut: "other", etsi: "if", quatenus: "other", quod: "quod",
    utrum: "question", num: "question" };
  // the gerundives Aquinas uses with no verb of their own to say what must be said, shown, noticed
  // (Respondeo dicendum quod…, Ad primum dicendum quod…, Sciendum quod…): "est" is understood
  const IMPERS_GERUND = /^(dicendum|sciendum|considerandum|notandum|intelligendum|respondendum|ostendendum|advertendum|attendendum|videndum|concedendum|praemittendum|supponendum|dubitandum|probandum|observandum|tenendum|dandum|distinguendum|cavendum|animadvertendum)$/;
  const COORD = new Set(["et", "ac", "atque", "sed", "nec", "neque", "vel", "aut", "autem", "enim", "vero", "igitur", "ergo", "tamen"]);
  const finite = (r) => r && r.pos === "V" && /^(IND|SUB|IMP)$/.test(r.mood || "");
  // a passive form that is meant as passive (a deponent's -r forms are active in meaning)
  const passive = (r) => r && r.voice === "PASSIVE" && r.kind !== "DEP";
  const isSum = (r) => r && (r.kind === "TO_BE" || r.head === "sum");

  // words: the paragraph's words; rs: each word's readings; punct: after each word, "." for a
  // stop, "," for a comma, "" for none; lo, hi: the sentence's words
  function auto(words, rs, punct, lo, hi) {
    const n = hi - lo + 1, at = (i) => i - lo;
    // the reading each word has here: a preposition's case wins over the word's best reading
    const pick = new Array(n), govern = new Array(n).fill(false);
    let prepCase = null; // the cases the last preposition takes, until a word fits none of them
    for (let i = lo; i <= hi; i++) {
      const list = rs[i] || [];
      let r = list[0];
      // a relative pronoun or a word like ut starts a clause, so it ends the phrase
      if (prepCase && (list.some((x) => x.pos === "PRON" && x.kind === "REL") || CONJ_OPEN[low(words[i])])) prepCase = null;
      if (prepCase) {
        const m = list.find((x) => (prepCase.includes(x.case) || (x.case === "X" && x.pos === "N" && r.pos === "N")) && /^(N|PRON|ADJ|VPAR|NUM)$/.test(x.pos));
        if (m && i > lo && !/[,.]/.test(punct[i - 1] || "")) { r = m; govern[at(i)] = true; prepCase = [m.case]; } else prepCase = null;
      }
      if (r && r.pos === "PREP") prepCase = list.filter((x) => x.pos === "PREP").map((x) => x.case);
      // cum before an ablative is "with"
      if (low(words[i]) === "cum" && list.some((x) => x.pos === "PREP") && (rs[i + 1] || []).some((x) => x.case === "ABL" && /^(N|PRON|ADJ)$/.test(x.pos))) {
        r = list.find((x) => x.pos === "PREP"); prepCase = ["ABL"];
      }
      // a Roman numeral in a reference (I Caeli, III Metaphysicae) is no verb or noun
      if (/^[IVXLCDM]+$/.test(words[i]) && !(rs[i] || []).some((x) => x.pos === "N")) r = { pos: "X", en: "" };
      // a capitalised word the dictionary lacks, inside the sentence: a name (Aristoteles, Boetius)
      if (!r && i > lo && /^[A-ZÆŒ][a-zæœ]{3,}$/.test(words[i])) r = { pos: "N", case: "X", num: "X", gender: "X", en: "" };
      pick[at(i)] = r || { pos: "", en: "" };
    }
    const P = (i) => pick[at(i)];
    // esse as a noun, "being" (esse divinum, ipsum esse, in esse): Aquinas's word for existing. At the
    // start of a sentence or clause, after a preposition, or after a neuter word that describes it,
    // not after a verb that takes an infinitive (potest esse).
    for (let i = lo; i <= hi; i++) {
      if (low(words[i]) !== "esse" || P(i).pos !== "V") continue;
      const prev = i > lo ? P(i - 1) : null, pw = i > lo ? low(words[i - 1]) : "";
      const stop = i > lo && /[.,]/.test(punct[i - 1] || "");
      const startsClause = i === lo || stop || /^(et|sed|nam|autem|enim|igitur|ergo|nec|neque|si|ut|quia|quoniam|cum|quod|sicut|vel|aut|etiam|solum|tamen|quoque|quare|unde|sic|ita|tunc|itaque|quando|dum)$/.test(pw);
      const afterPrep = prev && (prev.pos === "PREP" || govern[at(i - 1)]) && !stop;
      if (!(startsClause || afterPrep)) continue;
      // a later finite verb (for a subject) is needed unless it follows a preposition
      if (startsClause && !afterPrep && !words.slice(i + 1, hi + 1).some((w, k) => finite(P(i + 1 + k)))) continue;
      if (afterPrep) govern[at(i)] = true;
      pick[at(i)] = { pos: "N", case: afterPrep ? (prev.case && prev.case !== "X" ? prev.case : "ABL") : "NOM", num: "S", gender: "N", kind: "T", head: "esse", en: "being, existence" };
    }
    // an adjective or a word like suus, hic, ille next to a noun takes the noun's case if it can
    // (Filium suum: both accusative)
    for (let i = lo; i <= hi; i++) {
      const r = P(i);
      if (r.kind === "REL" || r.kind === "PERS" || !(rs[i] || []).some((x) => /^(ADJ|PRON|VPAR|NUM)$/.test(x.pos))) continue;
      for (const j of [i - 1, i + 1]) {
        if (j < lo || j > hi || P(j).pos !== "N" || !P(j).case || P(j).case === "X" || P(j).case === r.case) continue;
        if (/[.,]/.test(punct[Math.min(i, j)] || "")) continue;
        const m = (rs[i] || []).find((x) => /^(ADJ|PRON|VPAR|NUM)$/.test(x.pos) && x.kind !== "REL" && x.case === P(j).case && (!x.num || x.num === P(j).num || P(j).num === "X") &&
          (!x.gender || /^[XC]$/.test(x.gender) || /^[XC]$/.test(P(j).gender || "X") || x.gender === P(j).gender));
        if (m) { pick[at(i)] = m; govern[at(i)] = govern[at(j)]; break; }
      }
    }
    // a word that describes the noun beside it (aliqua res, se ipsum, omnia haec): not a subject or
    // object itself. It has the noun's case and number, and no comma stands between them.
    const mod = new Array(n).fill(false);
    const modPos = (x) => /^(ADJ|VPAR|NUM)$/.test(x.pos) || (x.pos === "PRON" && !/^(REL|PERS|REFLEX|INTERR)$/.test(x.kind || ""));
    for (let i = lo; i <= hi; i++) {
      const r = P(i);
      if (!modPos(r) || !r.case || r.case === "X") continue;
      // a neuter word before an infinitive is its article-like helper: ipsum esse, illud intelligere
      if (r.gender === "N" && /^(NOM|ACC)$/.test(r.case) && i < hi && !/[.,]/.test(punct[i] || "") && P(i + 1).pos === "V" && P(i + 1).mood === "INF") { mod[at(i)] = true; continue; }
      // the noun may lie one word off, past a little word like autem or enim (unaquaeque autem natura)
      const PART = /^(autem|enim|vero|quoque|etiam|igitur|tamen|ergo|non|sicut|solum|tantum)$/;
      const near = [i - 1, i + 1];
      if (i + 2 <= hi && PART.test(low(words[i + 1]))) near.push(i + 2);
      if (i - 2 >= lo && PART.test(low(words[i - 1]))) near.push(i - 2);
      for (const j of near) {
        if (j < lo || j > hi || /[.,]/.test(punct[Math.min(i, j)] || "") || (Math.abs(i - j) > 1 && /[.,]/.test(punct[Math.min(i, j) + 1] || ""))) continue;
        const q = P(j);
        const head = q.pos === "N" || (q.pos === "PRON" && /^(PERS|REFLEX)$/.test(q.kind || ""));
        if (head && q.case === r.case && (!r.num || r.num === "X" || q.num === "X" || r.num === q.num) && govern[at(i)] === govern[at(j)]) { mod[at(i)] = true; break; }
      }
    }
    // "dicendum quod…" with no est: the gerundive stands for "it must be said"
    for (let i = lo; i <= hi; i++) {
      if (!IMPERS_GERUND.test(low(words[i])) || finite(P(i))) continue;
      let j = i + 1;
      while (j <= hi && /^(ergo|autem|etiam|igitur|enim|vero|tamen|adhuc)$/.test(low(words[j]))) j++;
      const nxt = j <= hi ? low(words[j]) : "";
      if (/^(quod|ut|utrum|ne|si|quia)$/.test(nxt) || j > hi || /[.]/.test(punct[i] || "") || (/[,:;]/.test(punct[i] || "") && nxt)) {
        const rd = (rs[i] || []).find((x) => x.pos === "VPAR") || P(i);
        pick[at(i)] = { ...rd, pos: "V", mood: "IND", person: "3", num: "S", tense: "PRES", voice: "PASSIVE", kind: "IMPERS", impersGerund: true };
      }
    }
    // an accusative, counting a neuter that looks nominative (aliquid, alia, hoc: the same form)
    const accable = (i) => P(i).case === "ACC" || (P(i).gender === "N" && P(i).case === "NOM" && (rs[i] || []).some((x) => x.case === "ACC" && x.gender === "N" && x.head === P(i).head));
    const opener = (i) => {
      const w = low(words[i]), r = P(i);
      if (r.pos === "PREP") return null;
      if (r.pos === "PRON" && (rs[i] || []).some((x) => x.pos === "PRON" && x.kind === "REL") && !/^(quis|quid)$/.test(w)) return "relative";
      if (w === "quotquot") return "relative";
      return CONJ_OPEN[w] || null;
    };
    const nextVerb = (from) => { for (let j = from; j <= hi; j++) { if (opener(j)) return -1; if (finite(P(j))) return j; if (/[.]/.test(punct[j] || "")) return -1; } return -1; };
    const clauses = [];
    const mk = (kind, parent, first) => { const c = { id: String.fromCharCode(97 + clauses.length), kind, w: [], roles: {}, verbs: [], first }; if (parent) c.parent = parent.id; clauses.push(c); return c; };
    let stack = [mk("main", null, lo)];
    const top = () => stack[stack.length - 1];
    for (let i = lo; i <= hi; i++) {
      const r = P(i), w = low(words[i]), op = opener(i);
      if (op) {
        // a relative "quod" with nothing before it to stand for is the conjunction "that, because"
        const c = mk(op, top(), i);
        c.word = words[i];
        // a preposition just before a relative goes with it: ad quam, in quo
        const t = top();
        if (op === "relative" && t.w[t.w.length - 1] === i - 1 && P(i - 1).pos === "PREP") c.w.push(t.w.pop());
        stack.push(c);
      } else if (COORD.has(w) && top().kind === "main" && top().verbs.length && i > lo && nextVerb(i + 1) > 0) {
        stack = [mk("main", null, i)];
      } else if (finite(r) && top().verbs.length && stack.length > 1 && !isSum(r) &&
        !words.slice(top().verbs[top().verbs.length - 1] + 1, i).some((x) => COORD.has(low(x)))) {
        // a second verb with nothing joining it: the clause before has ended
        while (stack.length > 1 && top().verbs.length) stack.pop();
      }
      const c = top();
      c.w.push(i);
      if (finite(r)) c.verbs.push(i);
      if (/[.,]/.test(punct[i] || "")) while (stack.length > 1 && top().verbs.length) stack.pop();
    }
    // a sentence that starts with quia, cum…: no main clause of its own here
    if (!clauses[0].w.length) { clauses.shift(); clauses.forEach((c) => { if (c.parent === "a") delete c.parent; }); }
    // what each clause hangs on: a relative on the nearest word before it of its gender and
    // number (else it is a quod / headless relative), anything else on its parent's verb
    for (const c of clauses) {
      if (!c.parent) continue;
      const par = clauses.find((x) => x.id === c.parent);
      if (c.kind === "relative") {
        const me = P(c.first);
        const prev = clauses.filter((x) => x !== c).flatMap((x) => x.w).filter((i) => i < c.first).sort((a, b) => b - a);
        // any of the relative's readings (quae: feminine singular or neuter plural…) may agree
        const mine = (rs[c.first] || []).filter((x) => x.pos === me.pos);
        const agree = (x, y) => (!x.num || x.num === "X" || y.num === "X" || x.num === y.num) && (!x.gender || /^[XC]$/.test(x.gender) || /^[XC]$/.test(y.gender || "X") || x.gender === y.gender);
        const fits = (i, pos) => pos.test(P(i).pos) && P(i).kind !== "REL" && c.first - i <= 12 && mine.some((x) => agree(x, P(i)));
        const ante = prev.find((i) => fits(i, /^(N|PRON|ADJ)$/));
        // an adjective right after its noun (lux vera, quae…): the noun is what the clause describes
        if (ante !== undefined && P(ante).pos === "ADJ" && prev.includes(ante - 1) && fits(ante - 1, /^N$/)) c.to = ante - 1;
        else if (ante !== undefined) c.to = ante;
        else if (low(c.word) === "quod") c.kind = "quod";
        else c.headless = true;
      }
      // a clause that completes a verb (…dicendum quod, dicit quod) hangs on the verb just before it
      const before = par.verbs.filter((v) => v < c.first);
      if (c.to === undefined) c.to = before.length && c.kind !== "relative" ? before[before.length - 1] : par.verbs[0] !== undefined ? par.verbs[0] : par.w[0];
    }
    // accusative + infinitive: an accusative word before an infinitive, in a clause that has a verb of its
    // own, is the infinitive's subject (dicit Deum esse bonum). It becomes a clause of its own hanging
    // on that verb. Verbs that take a bare infinitive (volo, possum, debeo) make no such clause.
    const WITH_ACCINF = /^(dico|aio|puto|credo|censeo|existimo|arbitror|opinor|reor|video|audio|sentio|scio|nescio|intelligo|cognosco|cogito|considero|ostendo|demonstro|probo|concludo|confiteor|fateor|nego|affirmo|testor|narro|nuntio|spero|promitto|iubeo|cogo|sino|patior|permitto|prohibeo|facio|invenio|reperio|oportet|decet|constat|apparet|patet|sequitur|accidit|praedico|doceo|ostendit|invenio|dignor|confirmo|defendo|assero|suppono|pono|statuo|necesse|manifestum|contingit|contingo|convenit|convenio|evenit|expedit|opto|fio|ponitur|dicitur|demonstro|appareo|rego|constituo|aestimo|reputo|iudico|judico|autumo|colligo|infero|concedo|admitto|negatur|inquit)$/;
    // a form of sum that takes one because of what it is joined to: necesse est, impossibile est
    const NECESSE = /^(necesse|impossibile|possibile|manifestum|verum|falsum|certum|clarum|evidens|convenit|conveniens|oportet|inconveniens|incredibile|mirabile|absurdum|necessarium|opus|fas|nefas|constat|planum|notum|probabile)$/;
    for (const c of clauses.slice()) {
      if (!c.verbs.length) continue;
      const rest = c.w.slice();
      let moved = null;
      for (const inf of rest) {
        const r = P(inf);
        if (r.pos !== "V" || r.mood !== "INF" || (moved && moved.includes(inf))) continue;
        // the accusative before it: the nearest unclaimed one, in this clause, with no stop or finite verb between
        const before = rest.filter((i) => i < inf && i >= inf - 8);
        let sub;
        for (let k = before.length - 1; k >= 0; k--) {
          const i = before[k];
          if (finite(P(i)) || /[.,]/.test(punct[i] || "") && i !== before[before.length - 1]) break;
          if (i === c.first && c.kind === "relative") continue;
          if (govern[at(i)] || mod[at(i)] || !/^(N|PRON|ADJ|NUM)$/.test(P(i).pos) || P(i).kind === "REL") continue;
          if (accable(i) || (P(i).case === "X" && P(i).pos === "N")) { sub = i; break; }
          if (!/^(PREP|ADV|CONJ)$/.test(P(i).pos) && P(i).pos !== "ADJ") break;
        }
        // esse right after oportet, ostendit, patet…: its subject comes after it (oportet esse actum et potentiam)
        let after = false;
        if (sub === undefined && isSum(r) && c.verbs.some((v) => v < inf && inf - v <= 2 && (WITH_ACCINF.test(low(P(v).head)) || /^(oportet|opus|licet)$/.test(low(words[v]))))) {
          for (let j = inf + 1; j <= Math.min(hi, inf + 3) && rest.includes(j); j++) {
            if (finite(P(j)) || /[.,]/.test(punct[j - 1] || "") || opener(j) || COORD.has(low(words[j]))) break;
            if (govern[at(j)] || mod[at(j)] || !/^(N|PRON|NUM)$/.test(P(j).pos) || P(j).kind === "REL") continue;
            if (accable(j)) { sub = j; after = true; break; }
          }
        }
        if (sub === undefined) continue;
        // the verb it hangs on: the nearest finite verb of the clause
        const gv = c.verbs.slice().sort((a, b) => Math.abs(a - sub) - Math.abs(b - sub))[0];
        const needs = isSum(P(gv)) && c.w.some((i) => NECESSE.test(low(words[i])) || (rs[i] || []).some((x) => NECESSE.test(low(x.head))));
        // an accusative right before esse is nearly always its subject, whatever verb the sentence has
        const beforeEsse = isSum(r) && sub >= inf - 3 && /^(N|PRON)$/.test(P(sub).pos) && P(sub).kind !== "REFLEX";
        if (!WITH_ACCINF.test(low(P(gv).head)) && !needs && !beforeEsse) continue;
        // its words: from the subject to the infinitive, and what follows it up to a stop, a joining
        // word, a new clause or a finite verb
        const own = rest.filter((i) => i >= Math.min(sub, inf) && i <= Math.max(sub, inf));
        for (let j = Math.max(sub, inf) + 1; j <= hi && rest.includes(j) && !/[.,]/.test(punct[j - 1] || "") && !opener(j) && !COORD.has(low(words[j])) && !finite(P(j)); j++) own.push(j);
        const k = mk("acc-inf", c, Math.min(sub, inf));
        k.w = own; k.to = gv; k.verbs = [inf]; k.inf = inf; k.sub = sub; k.parent = c.id;
        c.w = c.w.filter((i) => !own.includes(i));
        // clauses that hung on a moved word now hang on the new one
        for (const x of clauses) if (x !== k && x.parent === c.id && own.includes(x.to) && x.id !== k.id) x.parent = k.id;
        moved = (moved || []).concat(own);
        rest.splice(0, rest.length, ...rest.filter((i) => !own.includes(i)));
      }
    }
    // "X est Y": which of two nominatives is the subject and which says what it is. Word order (the
    // subject usually comes first), a pronoun (hoc est causa: hoc is the subject), and a word that
    // asks for a genitive after it (causa medii, principium rerum: it says what the other is) decide.
    const RELATIONAL = /^(causa|principium|finis|effectus|forma|pars|species|signum|ratio|species|genus|differentia|proprietas|materia|actus|potentia|motor|origo|exemplar|medium|terminus|obiectum|subiectum|perfectio|imago|similitudo|definitio|nomen)$/;
    function subjectOfSum(c, v, cands, first) {
      if (!cands.length) return first;
      const vi = c.verbs[0];
      const score = (i) => {
        let sc = 0;
        const r = P(i);
        // a pronoun before the verb is the subject (hoc est veritas); after it, it says what the subject is (beatitudo est id)
        if (r.pos === "PRON" && /^(DEMONS|INDEF|PERS)$/.test(r.kind || "")) sc += i < vi ? 3 : -2;
        if (r.pos === "ADJ") sc -= 1;
        if (i < vi) sc += 2;
        // a noun that is followed by a genitive says what the other thing is (causa medii)
        if (r.pos === "N" && i + 1 <= hi && P(i + 1).case === "GEN" && !/[.,]/.test(punct[i] || "") && RELATIONAL.test(low(r.head))) sc -= 2;
        if (r.pos === "N" && RELATIONAL.test(low(r.head)) && i > vi) sc -= 1;
        return sc - i * 0.001;
      };
      let best = cands[0];
      for (const i of cands) if (score(i) > score(best)) best = i;
      // a single nominative after the verb with no other: what the (understood) subject is, if it is
      // one of the words that say what something is
      if (cands.length === 1 && best > vi && RELATIONAL.test(low(P(best).head)) && P(best).pos === "N" && !c.roles[c.first]) return undefined;
      return best;
    }
    // roles: verbs (with a participle that goes with a form of sum), subjects, objects, links
    for (const c of clauses) {
      if (c.kind === "acc-inf") {
        c.roles[c.inf] = "V"; c.roles[c.sub] = "S";
        // what follows the infinitive: what the subject is (esse bonum) or the infinitive's object
        const after = c.w.filter((i) => i > c.inf && i !== c.sub && !govern[at(i)] && !mod[at(i)] && /^(N|PRON|ADJ|NUM)$/.test(P(i).pos) && P(i).kind !== "REL");
        const link = P(c.inf).kind === "TO_BE" || P(c.inf).head === "sum";
        const t = after.find((i) => P(i).case === "ACC" || P(i).case === "X" || (rs[i] || []).some((x) => x.case === "ACC" && x.head === P(i).head));
        if (t !== undefined) c.roles[t] = link ? "C" : "O";
        continue;
      }
      for (const v of c.verbs) {
        c.roles[v] = "V";
        // a participle beside a form of sum makes one verb with it (facta est, venturus est), even
        // where a prepositional phrase seemed to run on into it (per Iesum Christum facta est)
        if (isSum(P(v))) for (const j of [v - 1, v + 1]) {
          // a word that is first a noun (actus est, intellectus est, motor est) is that noun, not a participle
          const m = c.w.includes(j) && !(P(j).pos === "N" && P(j).case === "NOM") && (rs[j] || []).find((x) => x.pos === "VPAR" && /^(PERF|FUT)$/.test(x.tense || "") && x.case === "NOM");
          if (m) { pick[at(j)] = m; govern[at(j)] = false; c.roles[j] = "V"; c.compound = j; break; }
        }
      }
      if (c.kind !== "main" && c.kind !== "acc-inf") c.roles[c.first] = "L";
      const v = c.verbs[0] !== undefined ? P(c.verbs[0]) : null;
      const free = c.w.filter((i) => !govern[at(i)] && !mod[at(i)] && !c.roles[i] && /^(N|PRON|ADJ|NUM)$/.test(P(i).pos));
      const rel = P(c.first);
      if (v && v.person !== "1" && v.person !== "2") {
        // a relative that could be nominative or accusative (quae, quod) is the object when
        // another word can be the subject
        const can = (i, k) => (rs[i] || []).some((x) => x.case === k && x.head === P(i).head);
        const other = free.find((i) => i !== c.first && can(i, "NOM") && P(i).pos !== "ADJ" && (P(i).num === v.num || P(i).num === "X"));
        if (c.kind === "relative" && rel.case === "NOM" && other !== undefined && can(c.first, "ACC") && !passive(v) && !isSum(v)) {
          c.roles[other] = "S"; c.roles[c.first] = "O";
        } else if (c.kind === "relative" && rel.case === "NOM") c.roles[c.first] = "S";
        else {
          // with sum, a describing adjective is what the subject is (bonus est), not the subject; a
          // word like omnia, alia, multa, ipse still can be one
          const SUBJ_ADJ = /^(omnis|alius|multus|plures|plurimus|nullus|ullus|totus|ceterus|quidam|quisque|unusquisque|uterque|aliquis|aliqui|quilibet|quivis|ipse|idem|unus|solus)$/;
          const sumV = isSum(v) && c.compound === undefined;
          const okAdj = (i) => !sumV || P(i).pos !== "ADJ" || SUBJ_ADJ.test(low(P(i).head));
          const nomOK = (i) => (P(i).case === "NOM" || (P(i).case === "X" && P(i).pos === "N")) && (P(i).num === v.num || P(i).num === "X");
          let s = free.find((i) => nomOK(i) && P(i).pos !== "ADJ") ?? free.find((i) => nomOK(i) && P(i).case === "NOM" && okAdj(i));
          if (sumV) s = subjectOfSum(c, v, free.filter((i) => nomOK(i) && (P(i).pos !== "ADJ" || okAdj(i))), s);
          if (s !== undefined) c.roles[s] = "S";
        }
        // a form of sum that links (not the helper of a perfect passive, facta est)
        if ((isSum(v) && c.compound === undefined) || /^(dico|voco|nomino|appello|fio|videor|efficio)$/.test(v.head)) {
          const cmp = free.find((i) => P(i).case === "NOM" && !c.roles[i]);
          if (cmp !== undefined) c.roles[cmp] = "C";
        }
      }
      if (v && !passive(v) && !isSum(v)) {
        if (c.kind === "relative" && rel.case === "ACC") c.roles[c.first] = "L";
        const can = (i, k) => (rs[i] || []).some((x) => x.case === k && x.head === P(i).head);
        // a true accusative noun first, then a word like omnia, alia, aliquid, infinita that stands for
        // things, then a form that could be nominative or accusative (not nos/vos beside a verb in the
        // 1st or 2nd person: those are its subject)
        const free1 = (i) => !c.roles[i] && P(i).kind !== "REL";
        const asNom = (i) => P(i).case === "NOM" && can(i, "ACC") && !(P(i).kind === "PERS" && /^[12]$/.test(v.person));
        const o = free.find((i) => free1(i) && P(i).case === "ACC" && P(i).pos !== "ADJ") ?? free.find((i) => free1(i) && P(i).case === "ACC") ??
          free.find((i) => free1(i) && asNom(i) && P(i).pos !== "ADJ") ?? free.find((i) => free1(i) && asNom(i));
        if (o !== undefined) c.roles[o] = "O";
      }
    }
    // the object of an infinitive or a present participle that is not an accusative + infinitive
    // (veritatem meditari, simul utrumque considerans): an accusative of the clause the verb has not used
    for (const c of clauses) {
      if (c.kind === "acc-inf") continue;
      for (const w of c.w) {
        const r = P(w);
        if (!((r.pos === "V" && r.mood === "INF" && !isSum(r)) || (r.pos === "VPAR" && r.voice === "ACTIVE" && r.tense === "PRES"))) continue;
        const ok = (i) => c.w.includes(i) && !c.roles[i] && !govern[at(i)] && !mod[at(i)] && P(i).kind !== "REL" && /^(N|PRON|ADJ|NUM)$/.test(P(i).pos) && accable(i);
        const near = [];
        for (let d = 1; d <= 3; d++) { near.push(w - d); }
        for (let d = 1; d <= 3; d++) { near.push(w + d); }
        const gap = (i) => { const [a, b] = i < w ? [i, w] : [w, i]; for (let j = a; j < b; j++) if (/[.,]/.test(punct[j] || "") || finite(P(j)) || opener(j)) return true; return false; };
        const t = near.find((i) => i >= lo && i <= hi && ok(i) && !gap(i));
        if (t !== undefined) c.roles[t] = "O";
      }
    }
    // words joined by et/ac/atque to a subject or object share its job: caelum et terram
    const AND = new Set(["et", "ac", "atque", "vel", "aut"]);
    for (const c of clauses) {
      for (const [x, role] of Object.entries(c.roles).map(([k, r]) => [+k, r])) {
        if (role !== "S" && role !== "O") continue;
        const want = role === "S" ? "NOM" : "ACC";
        for (const [j, link] of [[x - 2, x - 1], [x + 2, x + 1]]) {
          if (!c.w.includes(j) || !AND.has(low(words[link])) || c.roles[j] || govern[at(j)]) continue;
          if (/^(N|PRON)$/.test(P(j).pos) && (rs[j] || []).some((r) => r.case === want && r.head === P(j).head)) c.roles[j] = role;
        }
      }
    }
    // the fixed openings of a Summa article, by the sentence's first words
    const lead = words.slice(lo, Math.min(hi, lo + 6) + 1).map(low).join(" ");
    const ORD = "primum|secundum|tertium|quartum|quintum|sextum|septimum|octavum|nonum|decimum|undecimum|duodecimum";
    function formulaNote() {
      const m = (re) => re.test(lead);
      if (m(new RegExp(`^ad (${ORD}) sic proceditur`))) return "*Ad … sic proceditur* (“it proceeds thus to the …”) is the fixed phrase that opens each article of the Summa; the objections follow. See the [[article|Summa article]].";
      if (m(/^videtur( ergo| autem)? quod/)) return "*Videtur quod* (“it seems that …”) opens an objection: the *quod* clause is the claim being argued. See the [[article|Summa article]].";
      if (m(/^praeterea/)) return "*Praeterea* (“besides”) adds the next objection or argument.";
      if (m(/^sed contra/)) return "*Sed contra* (“but on the contrary”) opens the one authority set against the objections; *est quod* then means “it is (the case) that …”. See the [[article|Summa article]].";
      if (m(/^respondeo( autem)? dicendum/)) return "*Respondeo dicendum quod* (“I answer that it must be said that …”) opens Aquinas's own answer. *dicendum* is a [[gerundive]] with *est* left out. See the [[article|Summa article]].";
      if (m(new RegExp(`^ad (${ORD})( ergo| autem| vero)? dicendum`)) || m(/^ad (primum|secundum|tertium) /) && /dicendum/.test(lead)) return "*Ad … dicendum quod* (“to the …, it must be said that …”) opens the reply to one objection, in the order they were given. *dicendum* is a [[gerundive]] with *est* left out. See the [[article|Summa article]].";
      if (m(/^utrum/)) return "*Utrum* (“whether”) asks the question an article is about; its verb is [[subjunctive]]. See the [[article|Summa article]].";
      return null;
    }
    // notes, from the readings: what the verb, subject and object are, and the constructions seen
    const W = (i) => `*${words[i]}*`, G = (i) => P(i).en ? ` “${P(i).en.replace(/\s*\(.*?\)\s*/g, " ").trim()}”` : "";
    for (const c of clauses) {
      const notes = [];
      const vs = c.verbs;
      if (c.kind === "relative") notes.push(c.headless ? `${W(c.first)} starts a [[relative]] with no noun before it to describe: read it as “he who, that which”.` : `${W(c.first)}${G(c.first)} starts a [[relative]]. It stands for ${W(c.to)}; its case comes from its job in this clause.`);
      else if (c.kind === "ut") notes.push(`${W(c.first)} starts an [[ut-clause]]${vs.some((v) => P(v).mood === "SUB") ? "; its verb is [[subjunctive]]" : vs.length ? ". Its verb is not subjunctive, so here it means “as, when”" : ""}.`);
      else if (c.kind === "quod") notes.push(`${W(c.first)} here means “that” or “because” (a [[quod]])${c.to === undefined ? ", tying this to the sentence before" : ""}.`);
      else if (c.kind === "acc-inf") notes.push(`${W(c.sub)}${G(c.sub)} is the subject of the infinitive ${W(c.inf)}${G(c.inf)}: an [[acc-inf]], “that …”. It hangs on ${W(c.to)}.`);
      else if (c.kind !== "main") notes.push(`${W(c.first)}${G(c.first)} starts a clause that hangs on ${c.to !== undefined ? W(c.to) : "the sentence before"}.`);
      if (vs.length) {
        const vv = vs.map((v) => c.compound !== undefined && Math.abs(c.compound - v) === 1 ? `*${words[Math.min(v, c.compound)]} ${words[Math.max(v, c.compound)]}*` : W(v) + G(v));
        notes.push(`${c.kind === "main" && c === clauses[0] ? "Start here: the" : "The"} verb ${vs.length > 1 ? "words are" : "is"} ${vv.join(" and ")}.` +
          (vs.some((v) => passive(P(v))) ? " It is [[passive]]." : ""));
      } else notes.push(c.kind === "main" ? "No verb of its own was found here; it may be left out (often a form of *esse*), or be in the next part of the sentence." : "No verb found in this clause; it may be understood from the rest of the sentence.");
      const ss = Object.keys(c.roles).filter((i) => c.roles[i] === "S"), os = Object.keys(c.roles).filter((i) => c.roles[i] === "O");
      const s = ss[0], o = os[0];
      const list = (xs) => xs.map((i) => W(+i) + G(+i)).join(" and ");
      if (s !== undefined && +s !== c.first) notes.push(`Its ${ss.length > 1 ? "subjects" : "subject"} (nominative): ${list(ss)}.`);
      else if (s === undefined && vs.length && clauses.some((k) => k.parent === c.id && /^(quod|ut|acc-inf)$/.test(k.kind) && vs.includes(k.to))) notes.push(`No subject word: the subject may be the whole clause that hangs on the verb (“that …”).`);
      else if (s === undefined && vs.length) notes.push(`No subject word: it is in the verb's ending (“${{ 1: "I/we", 2: "you" }[P(vs[0]).person] || "he, she, it, they"}”), or carried over from before.`);
      if (o !== undefined && +o !== c.first) notes.push(`Its ${os.length > 1 ? "objects" : "object"} (accusative): ${list(os)}.`);
      for (const i of c.w) {
        const r = P(i);
        if (r.pos === "V" && r.mood === "INF") notes.push(`${W(i)}${G(i)} is an [[infinitive]]. If an accusative goes with it after a verb of saying or thinking, or after *necesse est*, it is an [[acc-inf]].`);
        if (r.pos === "VPAR" && r.tense === "FUT" && r.voice === "PASSIVE") notes.push(`${W(i)} is a [[gerundive]]${G(i)}.`);
        if (r.pos === "VPAR" && r.case === "ABL" && !govern[at(i)] && c.w.some((j) => j !== i && Math.abs(j - i) <= 3 && /^(N|PRON)$/.test(P(j).pos) && P(j).case === "ABL" && !govern[at(j)])) notes.push(`${W(i)} is an ablative [[participle]] beside an ablative noun: maybe an [[abl-abs]].`);
      }
      // the fixed opening of an article of the Summa (see FORMULAS): said first, and once
      if (c === clauses[0] && c.kind !== "relative") { const f = formulaNote(); if (f) notes.unshift(f); }
      c.notes = notes.slice(0, 4);
      delete c.inf; delete c.sub; delete c.verbs; delete c.first; delete c.word; delete c.compound; delete c.headless;
    }
    return { w: [lo, hi], auto: true, clauses };
  }
  // the sentence word i is in, from the punctuation after each word
  function sentenceSpan(punct, i) {
    let lo = i, hi = i;
    while (lo > 0 && !/\./.test(punct[lo - 1] || "")) lo--;
    while (hi < punct.length - 1 && !/\./.test(punct[hi] || "")) hi++;
    return [lo, hi];
  }


  // A sentence breakdown made from a model's dependency parse (bible/parse/<book>.json, made by
  // tools/breakdown/export_parse.js). piece: { w: [first, last], t: [[head, rel, pos], ...], s }
  // with one token per word, head -1 for the root; words: the paragraph's words. A clause is the
  // root, or a word that starts one (relative, adverbial, completing and subject clauses, verbs
  // joined to another verb); every other word belongs to the clause of its nearest such ancestor.
  // There is no translation. Returns null if the parse does not fit the words.
  function fromParse(piece, words) {
    const t = piece.t, n = t.length, off = piece.w[0];
    if (!n || piece.w[1] - off + 1 !== n || off + n > words.length) return null;
    const w = (i) => String(words[off + i] || "").toLowerCase();
    const kids = t.map(() => []);
    t.forEach((x, i) => { if (x[0] >= 0) kids[x[0]].push(i); });
    const root = t.findIndex((x) => x[0] < 0);
    if (root < 0) return null;
    const verbal = (i) => t[i][2] === "VERB" || t[i][2] === "AUX" || kids[i].some((k) => t[k][1] === "cop" || t[k][1].startsWith("nsubj"));
    const head = new Set([root]);
    t.forEach((x, i) => {
      if (["acl:relcl", "advcl", "advcl:abs", "ccomp", "csubj"].includes(x[1])) head.add(i);
      else if ((x[1] === "conj" || x[1] === "parataxis") && verbal(i)) head.add(i);
    });
    const up = (i) => { while (i >= 0 && !head.has(i)) i = t[i][0]; return i; };
    const owner = t.map((x, i) => up(i));
    const heads = [...head].sort((a, b) => a - b);
    const id = new Map(heads.map((h, k) => [h, String.fromCharCode(97 + k)]));
    const markOf = (h) => { const m = kids[h].find((k) => t[k][1] === "mark"); return m == null ? "" : w(m); };
    const info = new Map();
    const build = (h) => {
      if (info.has(h)) return info.get(h);
      const r = t[h][1], p = h === root ? -1 : up(t[h][0]);
      let o = { kind: "main", parent: null, to: null };
      if (r === "conj" && p >= 0 && t[h][0] === p) { const q = build(p); o = { kind: q.kind, parent: q.parent, to: q.to }; }
      else if (r === "conj" && p >= 0) o = { kind: "other", parent: p, to: t[h][0] };
      else if (r !== "root" && r !== "parataxis" && p >= 0) {
        const m = markOf(h);
        let kind = "other";
        if (r === "acl:relcl") kind = "relative";
        else if (r === "advcl:abs") kind = "abl-abs";
        else if (/^(ut|uti|ne|utinam)$/.test(m)) kind = "ut";
        else if (m === "cum") kind = "cum";
        else if (/^(si|nisi|etsi|sin)$/.test(m)) kind = "if";
        else if (/^(quod|quia|quoniam)$/.test(m)) kind = "quod";
        else if (r === "ccomp" && !m && (/(re|ri|isse)$/.test(w(h)) || kids[h].some((k) => t[k][1] === "nsubj"))) kind = "acc-inf";
        o = { kind, parent: p, to: t[h][0] };
      }
      info.set(h, o);
      return o;
    };
    const clauses = heads.map((h) => {
      const o = build(h), own = t.map((x, i) => i).filter((i) => owner[i] === h);
      const roles = {};
      for (const i of own) {
        const [hd, rel, pos] = t[i];
        if (i === h ? verbal(h) && pos !== "NOUN" && pos !== "PROPN" && pos !== "ADJ" && pos !== "PRON" : (rel === "cop" || rel === "aux" || rel === "aux:pass") && hd === h) roles[off + i] = "V";
        else if (hd === h && rel.startsWith("nsubj") && pos !== "SCONJ") roles[off + i] = "S";
        else if (hd === h && rel === "obj") roles[off + i] = "O";
        else if (hd === h && (rel === "mark" || rel === "cc")) roles[off + i] = "L";
        else if (o.kind === "relative" && /^(qu|cui)/.test(w(i)) && (pos === "PRON" || pos === "DET")) roles[off + i] = "L";
      }
      // a verb "to be" with a predicate: the predicate is the complement
      if (kidsCop(h)) roles[off + h] = "C";
      return { id: id.get(h), kind: o.kind, ...(o.parent != null ? { parent: id.get(o.parent), to: off + o.to } : {}), w: own.map((i) => off + i), roles };
    });
    function kidsCop(h) { return kids[h].some((k) => t[k][1] === "cop") && !t[h][1].startsWith("x"); }
    clauses.sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0)); // the main clause first
    return { w: piece.w.slice(), parsed: true, sure: piece.s !== 0, clauses };
  }
  // How far an AI parse's breakdown is backed by checks that use no AI (tools/parsecheck/README.md):
  // autos: the rule-based breakdowns (auto()) of the same words; flags: grammar breaks found by
  // parsecheck.js, [{ i: word index in the paragraph, msg }]. Each subject or object the rules also
  // found is "confirmed". Adds s.verify = { so: [word indices of S/O], ok: [confirmed], bad: flags }.
  function verify(s, autos, flags) {
    const rule = new Map();
    for (const a of autos || []) for (const c of a.clauses) for (const [i, r] of Object.entries(c.roles || {})) rule.set(+i, r);
    const so = [], ok = [];
    for (const c of s.clauses) for (const [i, r] of Object.entries(c.roles || {})) {
      if (r !== "S" && r !== "O") continue;
      so.push(+i);
      if (rule.get(+i) === r) ok.push(+i);
    }
    s.verify = { so: so.sort((a, b) => a - b), ok: ok.sort((a, b) => a - b), bad: (flags || []).filter((f) => f.i >= s.w[0] && f.i <= s.w[1]) };
    return s;
  }
  const api = { fromParse, verify, TERMS, termButton, noteHTML, sentenceAt, order, html, readings, auto, sentenceSpan };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.VerbaBreakdown = api;
})(typeof window !== "undefined" ? window : this);
