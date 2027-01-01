// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Sentence breakdowns and grammar terms. A long Latin sentence is hard to read because its parts
// are spread out: the main verb at the end, a relative clause in the middle, a subject far from
// its verb. A breakdown takes one sentence apart into its clauses ("parts", to the reader) and shows
// them one at a time: who or what it is about, the verb, then the rest, each word with its meaning
// under it. Grammar names are folded away. Shared by the page (app.js) and the tools.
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
//       hangs on it goes (shown as "…")
//     roles: { "<word index>": S (subject) | V (verb) | O (object) | C (complement: what the
//       subject is or is called) | L (linking word: qui, ut, quod, cum, si) }
//     notes: the first is shown, so it says the one thing that helps most, for a reader who knows almost
//       no Latin. The rest are folded under "More about the grammar". Every word's meaning, the
//       subject, the verb and the object are on the page already, so no note repeats them.
//       *latin* in italics, [[term]] links a grammar term (TERMS).
//     key: the first note matters more than the panel's own tip (set by auto() and addNotes())
//     units, where: made by fromParse() only; see there.
(function (root) {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Grammar terms, shown when a term is tapped in the word popup or in a breakdown. They are written for
  // someone new to Latin who skims: the point first, in plain words (say), then examples (eg: Latin,
  // English), then a tip if one helps (tip). What only some readers want is folded away (more).
  const TERMS = {
    // the parts of a sentence
    parts: { name: "how to read this", say: "Read down the list. Each Latin word has its meaning under it.", eg: [["Who or what", "the one the sentence is about (the subject)"], ["Verb", "what they do, or “is”"], ["Acts on", "who or what it happens to (the object)"], ["What it is", "what the first one is, or is called"], ["Joining word", "ties this part to the rest, like “and”, “who” or “that”"]], english: true, tip: "The meanings come from the dictionary, one word at a time. Put them in an order that sounds right in English." },
    subject: { name: "subject", say: "Who or what the verb is about.", eg: [["<b>Dominus</b> regit me", "<b>the Lord</b> rules me"]], tip: "Latin often leaves it out. The verb’s ending already says “I”, “you” or “they”." },
    object: { name: "object", say: "Who or what the action happens to.", eg: [["Dominus regit <b>me</b>", "the Lord rules <b>me</b>"]] },
    clause: { name: "clause", say: "A part of a sentence built around its own verb.", tip: "Read the main clause first. Then add the others one at a time." },
    // the cases
    nominative: { name: "nominative", say: "The ending for the subject: who or what the verb is about.", eg: [["<b>Dominus</b> regit me", "<b>the Lord</b> rules me"]], tip: "After “is” or “was”, it can also say what the subject is." },
    genitive: { name: "genitive", say: "The “of” ending. It often says whose something is.", eg: [["filius <b>Dei</b>", "the son <b>of God</b>"]] },
    dative: { name: "dative", say: "The “to” or “for” ending: who gets something.", eg: [["dedit <b>eis</b>", "he gave <b>to them</b>"]] },
    accusative: { name: "accusative", say: "The ending for the object: who or what the action happens to.", eg: [["Dominus regit <b>me</b>", "the Lord rules <b>me</b>"]], tip: "It also comes after some small words, like <i>ad</i> (to) and <i>per</i> (through)." },
    ablative: { name: "ablative", say: "The “by, with, from, in” ending.", eg: [["in <b>principio</b>", "in <b>the beginning</b>"]], tip: "It often comes after a small word, like <i>in</i>, <i>cum</i> (with) or <i>de</i> (about, from)." },
    vocative: { name: "vocative", say: "The ending for someone you are talking to.", eg: [["<b>Domine</b>!", "<b>Lord</b>!"]], tip: "It usually looks the same as the nominative." },
    locative: { name: "locative", say: "The “at” ending, for a place. It is rare.", eg: [["<b>domi</b>", "<b>at home</b>"]] },
    declension: { name: "declension", say: "A family of words that share one set of endings. Latin has five.", eg: [["terr<b>am</b>, voc<b>em</b>", "land, voice"]], tip: "Both words are the object here. The endings differ because <i>terra</i> is in the 1st declension and <i>vox</i> is in the 3rd.", more: "To find a noun’s family, look at its “of” form in the dictionary: <i>-æ</i> is the 1st, <i>-i</i> the 2nd, <i>-is</i> the 3rd, <i>-us</i> the 4th, <i>-ei</i> the 5th. A noun stays in one family. Describing words come in two kinds. Ones like <i>bonus</i> (good) use 1st declension endings with a “she” word, and 2nd with a “he” or “it” word. Ones like <i>omnis</i> (every) always use the 3rd’s, whatever the noun." },
    conjugation: { name: "conjugation", say: "A family of verbs that share one set of endings. Latin has four.", eg: [["vid<b>et</b>", "he sees"], ["dic<b>et</b>", "he will say"]], tip: "The same letters can mean “now” in one family and “will” in another. <i>videre</i> (to see) is in the 2nd, and <i>dicere</i> (to say) is in the 3rd.", more: "The “to …” form shows the family: <i>-are</i> is the 1st, <i>-ere</i> with a long first e the 2nd, <i>-ere</i> with a short one the 3rd, <i>-ire</i> the 4th. A few common verbs, like <i>est</i> (is), follow none of them." },
    matching: { name: "matching words", say: "A describing word has the same form as the word it describes. That is how you see which words belong together.", eg: [["voce magna", "with a great voice"]], tip: "They match in three ways: the same job in the sentence, the same number (one or several) and the same gender. The letters can still differ. <i>voce</i> and <i>magna</i> are both in the “with” form, but they use the endings of different declensions (families of words).", more: "Latin treats every noun as a “he”, “she” or “it” word. That is its gender. <i>vox</i> (voice) is a “she” word, so “great” is <i>magna</i> here, not <i>magno</i>." },
    // when it happens
    future: { name: "future", say: "It has not happened yet. It will.", eg: [["dabit", "he will give"]] },
    perfect: { name: "perfect", say: "It happened, and it is finished.", eg: [["dedit", "he gave, he has given"]] },
    imperfect: { name: "imperfect", say: "It was going on in the past, or kept happening.", eg: [["dabat", "he was giving, he used to give"]] },
    pluperfect: { name: "pluperfect", say: "It had already happened before something else in the past.", eg: [["dederat", "he had given"]] },
    "future perfect": { name: "future perfect", say: "It will be finished by some later time.", eg: [["dederit", "he will have given"]] },
    // the verb's other labels
    indicative: { name: "indicative", say: "The normal form of a verb, for saying or asking plain facts.", eg: [["venit", "he comes"]] },
    subjunctive: { name: "subjunctive", say: "A verb form for things that are not plain facts: wishes, purposes, “might”.", eg: [["ut <b>crederent</b>", "so that <b>they might believe</b>"]], tip: "Words like <i>ut</i>, <i>cum</i> and <i>ne</i> often call for it. Then English may just use a normal verb." },
    imperative: { name: "imperative", say: "A command.", eg: [["audi", "hear! (to one person)"], ["venite", "come! (to several)"]] },
    infinitive: { name: "infinitive", say: "The “to ___” form of a verb.", eg: [["ordinare", "to order"], ["sumi", "to be taken"]], more: "It can be the subject of a sentence: <i>sapientis est ordinare</i>, “to order is the wise man’s job”. It can also report what someone says or thinks. That is called “accusative + infinitive”." },
    passive: { name: "passive", say: "The action is done <b>to</b> the subject.", eg: [["dicuntur", "they are called"]], tip: "To say who does it, Latin uses <i>a</i> or <i>ab</i>: <i>a Philosopho</i>, “by the Philosopher”." },
    deponent: { name: "deponent", say: "A verb that looks passive but isn’t. Translate it as a normal verb.", eg: [["sequor", "I follow (not “I am followed”)"]], tip: "Its dictionary form ends in <i>-or</i>." },
    // verbs used as other words
    participle: { name: "participle", say: "A verb used to describe someone or something, like “running” in “a running man”.", eg: [["principantes", "ruling"], ["ordinatus", "ordered, having been ordered"], ["venturus", "about to come"]], more: "It can also stand alone and mean the people or things described: <i>ordinata</i>, “things ordered”." },
    gerundive: { name: "gerundive", say: "A verb form that means “to be done” or “must be done”.", eg: [["sequendum est", "it must be followed"]], tip: "Look for <i>-nd-</i> near the end of the word.", more: "With a noun, English often says “-ing” instead: <i>in rebus nominandis</i> is “in things to be named”, so “in naming things”." },
    gerund: { name: "gerund", say: "A verb used as a thing, like “loving” in “the art of loving”.", eg: [["ars <b>amandi</b>", "the art <b>of loving</b>"]], tip: "Look for <i>-nd-</i> near the end of the word." },
    supine: { name: "supine", say: "A rare verb form that means “to ___”.", eg: [["mirabile <b>dictu</b>", "wonderful <b>to say</b>"], ["<b>spectatum</b> veniunt", "they come <b>to watch</b>"]] },
    // the forms a dictionary lists a word by
    "forms-verb": { name: "a verb’s dictionary forms", say: "They are all one verb. Dictionaries list a few of its forms, because the rest are built from them.", eg: [["amo", "I love"], ["amare", "to love"], ["amavi", "I loved"], ["amatus", "loved"]], tip: "To look a verb up, use the first one. You don’t need to learn the others yet.", more: "Grammar books call these the <b>principal parts</b>. Some verbs have only three, like <i>sequor, sequi, secutus sum</i> (I follow, to follow, I followed)." },
    "forms-noun": { name: "a noun’s dictionary forms", say: "They are one noun. The first form is for the subject. The second is the “of” form.", eg: [["rex", "the king"], ["regis", "of the king"]], tip: "To look a noun up, use the first one.", more: "The second form shows which set of endings the noun takes. Each set is called a declension." },
    "forms-gender": { name: "why the ending changes", say: "They are one word with one meaning. Its ending changes to match the word it goes with.", eg: [["<b>bonus</b> vir", "a good man (masculine)"], ["<b>bona</b> mulier", "a good woman (feminine)"], ["<b>bonum</b> opus", "a good work (neuter)"]], tip: "In Latin, things have a gender too, not just people.", more: "A few, like <i>ingens, ingentis</i> (huge), have one form for every gender. Then the second form listed is the “of” form." },
    // the kinds of clause
    "acc-inf": { name: "accusative + infinitive", say: "How Latin says “that …” after words like say, think and know. Add “that” in English.", eg: [["censet usum sequendum esse", "he judges <b>that</b> usage should be followed"]], more: "Latin has no word for “that” here. Instead, the person or thing the report is about goes in the accusative (<i>usum</i>), and its verb becomes an infinitive (<i>esse</i>). <i>esse</i> is often left out." },
    "ut-clause": { name: "ut clause", say: "<i>ut</i> usually means “so that” or “that”.", eg: [["<b>ut</b> crederent", "<b>so that</b> they might believe"]], tip: "If its verb is a normal one (not subjunctive), <i>ut</i> means “as” or “when”." },
    "cum-clause": { name: "cum clause", say: "<i>cum</i> with a verb means “when”, “since” or “although”. Pick the one that fits.", tip: "<i>cum</i> with a noun means “with”." },
    relative: { name: "relative clause", say: "A part that describes someone or something. It starts with “who”, “which” or “that”: <i>qui, quae, quod</i>.", eg: [["pater <b>qui</b> misit me", "the Father <b>who</b> sent me"]], more: "<i>qui</i> matches the word it describes in gender and number. Its case comes from its own job in the clause: <i>qui</i> is “who” (subject), <i>quem</i> is “whom” (object)." },
    "abl-abs": { name: "ablative absolute", say: "A short phrase that sets the scene: “with this done …”.", eg: [["his dictis", "with these things said, so “after he said this”"]], tip: "Start it with “when”, “after”, “since” or “although” in English, whichever fits.", more: "It is a noun and a participle, both in the ablative." },
    quod: { name: "quod clause", say: "Here <i>quod</i> means “that” or “because”.", eg: [["ponitur <b>quod</b> …", "it is laid down <b>that</b> …"]] },
    // about the site
    cases: { name: "what the colors mean", say: "A Latin word’s ending shows its job in the sentence. Each job is called a case, and each case has a color.", eg: [["nom", "the subject: who or what it is about"], ["gen", "“of”"], ["dat", "“to” or “for”"], ["acc", "the object: who or what the action happens to"], ["abl", "“by, with, from, in”"], ["voc", "someone being spoken to"]], english: true, tip: "New to this? Look for blue and green first: the subject and the object.", more: "A word on yellow is a verb. A yellow outline marks a participle: a verb used to describe someone, like <i>hominem sedentem</i>, “a man sitting”. It still has a case, so it keeps its color.<br>Gender marks each noun <b>m</b> (masculine), <b>f</b> (feminine) or <b>n</b> (neuter). A describing word matches its noun, so this helps you see which words go together." },
    article: { name: "Summa article", say: "Every article is a debate, always in the same order.", eg: [["Utrum …", "the question: “whether …”"], ["Videtur quod …", "<b>Obj.</b> Arguments for the other side (the objections)"], ["Sed contra …", "“but on the contrary”: a quote against the objections"], ["Respondeo …", "<b>Resp.</b> “I answer”: what Thomas himself thinks"], ["Ad primum …", "<b>Ad 1.</b> His reply to objection 1, then 2, and so on"]], tip: "In a hurry? Read the question, then <i>Respondeo</i>." },
    checked: { name: "how the grammar is checked", say: "An AI (Claude) worked out most of the breakdowns of the Bible and the Confessions. Verba then checks them with grammar rules that use no AI.", eg: [["The rules agree", "these were right 97% of the time."], ["Only the AI says so", "these were right 89% of the time."], ["⚠", "it breaks a grammar rule. About 8 in 10 of these were real mistakes."]], english: true, more: "No ⚠ doesn’t prove it is right, because grammar often allows more than one reading. We got the numbers on the Bible, by comparing with scholars’ own analysis of the Latin New Testament (the PROIEL treebank). The <a href=\"https://github.com/cmorterud/verba/blob/main/tools/parsecheck/README.md\">code and numbers</a> are open." },
    job: { name: "in this sentence", say: "What this word is doing here. The words it names are underlined in the text.", tip: "An AI model (Claude) worked this out and no person checked it, so it can be wrong. “Probably” means the AI was unsure." },
  };
  // A term's explanation as HTML
  function termHTML(key) {
    const t = TERMS[key];
    if (!t) return "";
    return `<b>${esc(t.name[0].toUpperCase() + t.name.slice(1))}.</b> ${t.say}` +
      (t.eg || []).map(([a, b]) => `<span class="teg">${t.english ? `<b>${a}</b>: ${b}` : `<i lang="la">${a}</i> = ${key === "article" ? b : `“${b}”`}`}</span>`).join("") +
      (t.tip ? `<span class="teg">${t.tip}</span>` : "") +
      (t.more ? `<details class="tmore"><summary>Tell me more</summary>${t.more}</details>` : "");
  }
  const KIND = {
    main: "main clause", relative: "relative clause", ut: "ut clause", quod: "quod clause", cum: "cum clause",
    "acc-inf": "accusative + infinitive", "abl-abs": "ablative absolute", question: "question", if: "if clause", other: "clause",
  };
  const KIND_TERM = { main: "clause", question: "clause", if: "clause", other: "clause", cum: "cum-clause", relative: "relative", ut: "ut-clause", quod: "quod", "acc-inf": "acc-inf", "abl-abs": "abl-abs" };
  // the rows a part is laid out in, in the order English reads them
  const ROWS = [["L", "Joining word"], ["S", "Who or what"], ["V", "Verb"], ["C", "What it is"], ["O", "Acts on"]];

  const termButton = (key, label) => TERMS[key] ? `<button type="button" class="term" data-term="${esc(key)}" aria-expanded="false">${esc(label || TERMS[key].name)}</button>` : esc(label || key);
  // Grammar words in a line of HTML become term buttons, except inside Latin, a link or a button.
  // seen (optional): a Set of the terms already linked, so a panel links each one once.
  const LINKED = "future perfect|pluperfect|imperfect|perfect|nominative|genitive|dative|accusative|ablative|vocative|locative|indicative|subjunctive|imperative|infinitive|passive|deponent|gerundive|gerund|participle|supine|subject|object";
  function linkTerms(h, seen) {
    return h.replace(new RegExp(`<(?:button\\b|a\\b|i\\b|b lang="la")[^>]*>.*?</\\w+>|<[^>]+>|\\b(${LINKED})\\b`, "g"), (m, t) => {
      if (!t || (seen && seen.has(t))) return m;
      if (seen) seen.add(t);
      return termButton(t, t);
    });
  }
  // a note's markup: *latin* in italics, [[term]] or [[term|label]] as a term button, [words](https://...) as a link
  const noteHTML = (s, seen) => linkTerms(noteMarkup(s), seen);
  const noteMarkup = (s) => esc(s).replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g, (m, k, l) => termButton(k, l))
    .replace(/\[([^\]]+)\]\((https:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*([^*]+)\*/g, "<i>$1</i>");

  // The sentence that word i of a paragraph's breakdowns is in
  const sentenceAt = (list, i) => (list || []).find((s) => i >= s.w[0] && i <= s.w[1]) || null;

  // The clauses in reading order: each one right after the clause it hangs on (depth first)
  function order(s) {
    const out = [], kids = (id) => s.clauses.filter((c) => (c.parent || null) === id);
    const walk = (c, depth) => { out.push({ c, depth }); kids(c.id).forEach((k) => walk(k, depth + 1)); };
    kids(null).forEach((c) => walk(c, 0));
    return out;
  }
  const low = (w) => String(w || "").toLowerCase().replace(/æ/g, "ae").replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const CASE_W = { NOM: "nominative", GEN: "genitive", DAT: "dative", ACC: "accusative", ABL: "ablative", VOC: "vocative", LOC: "locative" };
  const quote = (e) => `“${esc(e)}”`;

  // The words whose endings a note leans on, each with its form: [{ w, end, says }]. A reader who knows no Latin can't
  // see that "magna" and "voce" are the same form, so wherever a note talks of endings, cases or words that belong
  // together, the forms are shown under it. c: the note's clause; form(i, want, gender): popup.js form(); seen: words shown already.
  const LEANS = /\bending|\bmatch|\bagree|\bgo(?:es)? (?:together|with\b)|belongs?\b|\bdescrib|points? back|\bforms?\b|\bsingular|\bplural|masculine|feminine|neuter|\bcase\b|“-ing”|looks (?:like|passive)|\[\[(?:nominative|genitive|dative|accusative|ablative|vocative|locative|future|perfect|imperfect|pluperfect|future perfect|subjunctive|imperative|infinitive|passive|deponent|participle|gerundive|gerund|supine|subject|object|matching|acc-inf|abl-abs|forms-gender)\b/i;
  function noteForms(note, c, words, form, seen) {
    if (!form || !LEANS.test(note)) return [];
    const chunks = [...note.matchAll(/\*([^*]+)\*/g)].map((m) => ({ t: m[1], a: m.index, b: m.index + m[0].length, want: "" }));
    // a case the note names is about the Latin nearest to it that can be that case, in the same sentence if there is any: the note knows
    // the sentence better than the dictionary does ("with fire", not "to fire"). "*fortis* … is genitive and goes with *vasa*": vasa can't be, so fortis is
    const place = (w) => c.w.filter((k) => low(words[k]) === low(w)), can = (w, k, any) => place(w).some((i) => { const f = form(i, k); return f && (any || !f.other) && f.cases.includes(k); });
    const wordsIn = (x) => x.t.match(/\p{L}+/gu) || [], isEnd = (x) => x.t[0] === "-", wrong = new Set();
    for (const m of note.matchAll(/\b(nominative|genitive|dative|accusative|ablative|vocative|locative)\b/gi)) {
      const from = Math.max(...[...note.slice(0, m.index).matchAll(/[.;?!]\s/g)].map((x) => x.index), 0), here = note.slice(from, m.index), all = here + note.slice(m.index).split(/[.;?!]\s/)[0];
      // a case the word is not in: "not the usual accusative", "with the ablative it would mean"
      if (/\b(?:no|not|isn[’']t)\b(?: \w+){0,3} (?:\[\[)?$/.test(here) || /\b(?:would|could|might) /.test(all)) continue;
      const k = Object.keys(CASE_W).find((k) => CASE_W[k] === m[1].toLowerCase());
      const far = (x) => { const gap = x.b <= m.index ? note.slice(x.b, m.index) : note.slice(m.index, x.a); return gap.length + (/[.;?!]\s/.test(gap) ? 300 : 0); };
      // (an ending, *-es*, is the ending of the word before it, and only that word is meant)
      const owner = (x) => { const y = chunks.filter((y) => y.a < x.a && !isEnd(y) && wordsIn(y).some((w) => low(w).endsWith(low(x.t.slice(1))))).pop(); if (y && wordsIn(y).length > 1) y.only = low(x.t.slice(1)); return y || x; };
      const near = [...new Set(chunks.slice().sort((x, y) => far(x) - far(y)).map((x) => (isEnd(x) ? owner(x) : x)))].filter((x) => wordsIn(x).some((w) => place(w).some((i) => form(i) || form(i, k))));
      if (!near.length || near[0].want) continue;
      const x = near.find((y) => y.want || wordsIn(y).some((w) => can(w, k))) || near.find((y) => wordsIn(y).some((w) => can(w, k, true)));
      // (who is called, is called by every word of the name: "*Pater mi* … *mi* is the form of …")
      if (x && !x.want) { for (const y of chunks) if (!y.want && (y === x || (k === "VOC" && wordsIn(x).every((w) => wordsIn(y).includes(w))))) y.want = k; }
      // the dictionary doesn't know this form as that case (pater familias): better no row than one that says something else
      else if (!x && far(near[0]) < 300) for (const w of wordsIn(near[0])) wrong.add(low(w));
    }
    const rows = [], fixed = /\b(?:never|not|n[’']t) changes?\b/.test(note), at = new Set();
    for (const x of chunks) for (const w of x.t.match(/\p{L}+/gu) || []) {
      const i = c.w.find((k) => low(words[k]) === low(w) && !at.has(k)), old = rows.find((r) => low(r.w) === low(w));
      if (i === undefined) { if (old && x.want) Object.assign(old, form(old.i, x.want)); continue; }
      at.add(i);
      const f = form(i, x.only && !low(w).endsWith(x.only) ? "" : x.want);
      if (f && !(wrong.has(low(w)) && f.cases.length) && !(fixed && f.end === "")) rows.push({ i, w: words[i], from: x, ...f });
    }
    // words that belong together have the same case: where one of them leaves two open, the other settles it
    const cased = rows.filter((x) => x.cases.length);
    const together = /\bmatch|\bagree|\bdescrib|\bgo(?:es)? (?:with|together)|belong/i.test(note);
    for (const x of cased) {
      const one = together && x.cases.length > 1 && cased.find((y) => y.cases.length === 1 && x.cases.includes(y.cases[0]));
      if (one) Object.assign(x, form(x.i, one.cases[0]));
      // and "novum" beside "mandatum" is an "it" word, as mandatum is
      const noun = !x.noun && x.gender.length > 1 && cased.find((y) => (together || y.from === x.from) && y.noun && y.gender && x.gender.includes(y.gender) && y.cases[0] === x.cases[0]);
      if (noun) Object.assign(x, form(x.i, x.cases.length === 1 ? x.cases[0] : "", noun.gender));
      // "diem meum": a day can be "he" or "she", and meum can be "he" or "it", so both are "he"
      const day = !noun && !x.noun && x.gender && cased.find((y) => (together || y.from === x.from) && y.either && y.cases[0] === x.cases[0]);
      const g = day ? x.gender.replace(/N/g, "") : "";
      if (g.length === 1) for (const y of [x, day]) Object.assign(y, form(y.i, y.cases.length === 1 ? y.cases[0] : "", g));
    }
    if (/\bmatch/i.test(note) && cased.length > 1 && new Set(cased.map((x) => x.cases.join())).size > 1) {
      // the case the note names is the one they share; where it names none, the first one they all can have
      const said = [...new Set(cased.filter((x) => x.from.want && x.cases.join() === x.from.want).map((x) => x.from.want))];
      const both = said.length ? null : ["ABL", "ACC", "GEN", "NOM", "DAT", "VOC"].map((k) => cased.map((x) => form(x.i, k))).find((l) => l.every((f) => f && f.cases.length === 1 && f.cases[0] === l[0].cases[0]));
      if (both) cased.forEach((x, k) => Object.assign(x, both[k]));
      else if (said.length === 1) for (const x of cased) { const f = form(x.i, said[0]); if (!x.from.want && f && !(f.other && f.noun) && f.cases.join() === said[0]) Object.assign(x, f); }
    }
    // "missus est": the row of missus says that est belongs to it
    return rows.filter((x) => !rows.some((y) => y.aux && low(y.aux) === low(x.w)))
      .filter((x) => !(seen && seen.has(x.i)) && (!seen || seen.add(x.i))).map(({ w, end, says, family, cases, num, gender }) => ({ w, end, says, ...(family ? { family } : {}), ...(together && family && cases.length === 1 ? { slot: cases[0] + num, gender } : {}) }));
  }
  const endOf = (x) => x.end === null ? "learn it whole" : x.end ? "ends in -" + x.end : "no added ending";
  // Why the endings of words that match look the same, or don't: in plain words, or "" where there is nothing to say
  function endsWhy(rows) {
    const by = new Map();
    for (const r of rows) if (r.slot && r.end !== null && r.family.n) by.set(r.slot, [...(by.get(r.slot) || []), r]);
    const set = [...by.values()].sort((a, b) => b.length - a.length)[0];
    if (!set || set.length < 2) return "";
    // two nouns in the same form need not go together (nemo, Filius): one of the words must be a describing word
    if (!set.some((r) => r.family.fits)) return "";
    // a "he" word and an "it" word don't go together, whatever their case
    if (!"MFN".split("").some((g) => set.every((r) => !r.gender || r.gender.includes(g)))) return "";
    const ends = new Set(set.map((r) => low(r.end))).size, ns = [...new Set(set.map((r) => r.family.n))].sort(), fams = ns.length;
    const nth = (n) => ["", "1st", "2nd", "3rd", "4th", "5th"][n];
    if (ends === 1 && !set[0].end) return "";
    // pastor-es, laud-antes: the table cuts an "-ing" word before its -ant-, but both end in -es
    const tails = set.map((r) => low(r.end).replace(/^[aeu]nt(?=[aeiu])/, "")), short = tails.slice().sort((a, b) => a.length - b.length)[0];
    if (ends > 1 && fams === 1 && ns[0] === 3 && short && tails.every((t) => t.endsWith(short))) return `${set.length > 2 ? "All" : "Both"} end in -\u2060${esc(short)}, because ${set.length > 2 ? "all" : "both"} use 3rd declension endings.`;
    if (ends === 1) return fams === 1 ? "The endings look the same because the words use the same declension’s endings." : `The ${ns.slice(0, -1).map(nth).join(", ")} and ${nth(ns[fams - 1])} declensions are different families, but they have the same ending here: -\u2060${esc(low(set[0].end))}.`;
    if (fams > 1) return "The endings look different because they come from different declensions. The words still match.";
    // omnis homo, omni carne; puer bonus
    if (ns[0] === 3) return "Both use 3rd declension endings, but that family has more than one ending for this form. The words still match.".replace("Both", set.length > 2 ? "All" : "Both");
    return ns[0] === 2 && set.some((r) => !r.end) ? "The endings look different because some 2nd declension words have no added ending in this form. The words still match." : "";
  }
  // the forms as a small table: the word with its ending marked and named under it, and what it tells.
  // term(label, key): how the first "3rd declension" and the first "3rd conjugation" are made tappable
  function formsHTML(rows, term = (label, key) => termButton(key, label)) {
    if (!rows.length) return "";
    const why = endsWhy(rows);
    const told = new Set();
    const fam = (r) => { if (!r.family) return ""; const t = r.family.says, key = r.family.verb ? "conjugation" : "declension", m = (/(1st and 2nd|\d..) (declension|conjugation)/.exec(t) || [""])[0], s = !m || told.has(key) ? esc(t) : esc(t).replace(m, () => term(m, key)); if (m) told.add(key); return `<small>${s}</small>`; };
    return `<table class="wforms"><thead><tr><th scope="col">Word and ending</th><th scope="col">What it tells you</th></tr></thead><tbody>` + rows.map((x) => {
      const cut = x.end && x.w.endsWith(x.end) ? x.w.length - x.end.length : x.w.length;
      return `<tr><th scope="row" lang="la">${esc(x.w.slice(0, cut))}${cut < x.w.length ? `<span class="end">${esc(x.w.slice(cut))}</span>` : ""}<small lang="en">${esc(endOf(x))}</small></th><td>${esc(x.says)}${fam(x)}</td></tr>`;
    }).join("") + `</tbody></table>` + (why ? `<p class="wwhy">${why}</p>` : "");
  }

  // The breakdown panel for sentence s. words: the paragraph's words; step: which part to show (0 = a list of
  // them all). opts.meaning(i): what word i means here, { en, aux, prep } or null (popup.js meaning()), so the panel
  // and the popup say the same. opts.form(i, want, gender): its ending and what that tells (popup.js form()). opts.english: { text, from } a translation, where s has none of its own;
  // opts.askEnglish: the page has a translation the reader can open, too long to repeat here.
  function html(s, words, step, opts) {
    const { meaning = () => null, form, english, askEnglish } = opts || {};
    const seq = order(s), many = seq.length > 1;
    const n = step ? Math.min(step, seq.length) : 0;
    const bad = new Map(((s.verify || {}).bad || []).map((f) => [f.i, f]));
    const la = (i) => `<i lang="la">${esc(words[i] || "")}</i>`;
    // a second way to say the same tense ("or: he has created") waits in the popup
    const short = (e) => String(e || "").replace(/ \((or: [^)]*|speaking to)\)/g, "").replace(/\((having been|being)\) /g, "");
    const gloss = (i) => short((meaning(i) || {}).en);
    const roleWords = (c, r) => c.w.filter((i) => (c.roles || {})[i] === r).sort((a, b) => a - b);

    const about = (i) => `More about ${la(i)}${gloss(i) ? " " + quote(gloss(i)) : ""}`;
    // what a part adds to the sentence, in plain words
    function lead({ c }, k) {
      if (c.kind === "question") return "The question";
      if (!c.parent) return k === 0 ? "Start here: the main point" : "The next point";
      if (c.kind === "relative") return c.to === undefined ? "More detail" : about(c.to);
      if (c.kind === "acc-inf") return "What is said or thought: “that …”";
      if (c.kind === "abl-abs") return "This sets the scene";
      const link = roleWords(c, "L").map(gloss).find(Boolean);
      return link ? `Adds “${esc(link)} …”` : c.to === undefined ? "More detail" : about(c.to);
    }

    // Latin words with the meaning of each under it. With a subject word there, the verb's "he/she/it" goes.
    function tiles(list, cls, hasSubject) {
      let h = "", after = false; // after: a word like "ex" (out of) stands before, so "by/with/from" goes too
      for (let k = 0; k < list.length; k++) {
        const i = list[k], m = meaning(i);
        let en = m ? short(m.en) : /^\p{Lu}/u.test(words[i] || "") ? "probably a name" : "", la = words[i] || "", flag = bad.has(i);
        // "facta sunt": two words, one verb
        const pair = (a) => a !== undefined && m && m.aux && words[a] === m.aux;
        if (pair(list[k + 1]) && list[k + 1] === i + 1) { la += " " + words[i + 1]; flag = flag || bad.has(i + 1); k++; }
        else if (list[k + 1] === i + 1 && !(m && m.aux)) {
          const next = meaning(i + 1);
          if (next && next.aux && next.aux === words[i]) { la += " " + words[i + 1]; en = short(next.en); flag = flag || bad.has(i + 1); k++; }
        }
        if (hasSubject) en = en.replace(/^(he\/she\/it|he|she|it|they) (?=\S)/, "");
        if (after) en = en.replace(/^(by\/with\/from|to\/for) /, "");
        after = after || !!(m && m.prep);
        h += `<span class="bt"><span class="bw${cls ? " r" + cls : ""}${flag ? " vbad" : ""}" lang="la">${esc(la)}</span>${en ? `<span class="bg">${esc(en)}</span>` : ""}</span> `;
      }
      return h;
    }

    // one part, taken apart: who, verb, what, then the words left over, kept in the groups they belong to
    function rows(c) {
      const left = new Set(c.w), out = [], hasS = roleWords(c, "S").length > 0;
      const row = (label, body) => out.push(`<div class="br"><dt>${label}</dt><dd>${body}</dd></div>`);
      for (const [r, label] of ROWS) {
        let list = roleWords(c, r);
        if (!list.length) continue;
        if (c.units && r !== "L") list = c.w.filter((i) => list.includes(i) || (list.includes(c.units[i]) && !(c.roles || {})[i]));
        // "non" belongs to its verb
        if (r === "V") list = c.w.filter((i) => list.includes(i) || (/^(non|haud)$/.test(low(words[i])) && list.includes(i + 1)));
        list = list.filter((i) => left.has(i)).sort((a, b) => a - b);
        list.forEach((i) => left.delete(i));
        row(r === "C" && c.where ? "Where or how" : label, tiles(list, r, r === "V" && (hasS || c.kind === "relative")));
      }
      const groups = [];
      for (const i of [...left].sort((a, b) => a - b)) {
        const g = groups[groups.length - 1];
        if (g && (c.units ? c.units[g[0]] === c.units[i] : g[g.length - 1] === i - 1)) g.push(i); else groups.push([i]);
      }
      if (groups.length) row(out.length ? "Other words" : "Words", groups.map((g) => `<div>${tiles(g)}</div>`).join(""));
      return `<dl class="bdr">${out.join("")}</dl>`;
    }

    // what a missing word leaves the reader wondering about
    function missing(c) {
      const v = roleWords(c, "V"), has = roleWords(c, "S").length;
      if (!v.length) return !c.parent && has ? "There is no verb here. Latin often leaves out “is” or “was”." : "";
      // "nolite putare": not "be unwilling to think"
      const noli = v.find((i) => /^nolit?e?$/.test(low(words[i])));
      if (noli !== undefined) return `${la(noli)} with another verb means “do not”.`;
      const who = !has && c.kind !== "relative" && v.map((i) => gloss(i).match(/^(he\/she\/it|he|she|it|they|we|I|you)\b/)).find(Boolean);
      return who ? `No word for “${who[1]}” here. The verb’s ending already says it.` : "";
    }

    const eng = (c) => (c.en ? c.en.replace(/\{\w+\}/g, " … ").replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1").replace(/(… ?)+/g, "… ").replace(/… ?([,.;:])/g, "…").replace(/^[ ,]+|[ ,.:]+$/g, "") : "");
    const latin = (c) => c.w.slice().sort((a, b) => a - b).map((i, k, a) => (k && i > a[k - 1] + 1 ? "… " : "") + esc(words[i] || "")).join(" ");

    function part(x, k) {
      const { c } = x, notes = c.notes || [], seen = new Set();
      // one tip shows, the rest are folded: a written note, or one that matters most here (c.key), before the general one
      const shown = new Set(), all = notes.map((t) => [noteHTML(t, seen), formsHTML(noteForms(t, c, words, form, shown))]);
      let gap = missing(c);
      // "the verb's ending already says it": show that ending
      if (gap) gap = [gap, /ending/.test(gap) && form ? formsHTML(roleWords(c, "V").filter((i) => !shown.has(i)).map((i) => ({ w: words[i], ...form(i) })).filter((x) => x.verb && x.says)) : ""];
      if (gap) all.splice(all.length && (c.key || !(s.auto || s.parsed)) ? 1 : 0, 0, gap);
      const flags = c.w.filter((i) => bad.has(i)).map((i) => bad.get(i));
      const goes = c.parent && c.to !== undefined ? ` It goes with ${la(c.to)}.` : "";
      return `<div class="bdc">${many ? `<p class="bdk">${lead(x, k)}</p>` : ""}` +
        (c.en ? `<p class="bden">${quote(eng(c))}</p>` : "") + rows(c) +
        (all.length ? `<div class="bdtip"><p>${all[0][0]}</p>${all[0][1]}</div>` : "") +
        (flags.length ? `<p class="bdwarn"><b>⚠ This part may be wrong.</b> It seems to break a grammar rule.</p>` : "") +
        `<details class="bdmore"><summary>More about the grammar</summary><p>This part is called a ${termButton(KIND_TERM[c.kind] || "clause", KIND[c.kind] || "clause")}.${goes}</p>` +
        all.slice(1).map(([t, f]) => `<p>${t}</p>${f}`).join("") +
        (flags.length ? `<p>Why it may be wrong: ${flags.map((f) => linkTerms(esc(f.msg.replace(/\b(NOM|GEN|DAT|ACC|ABL|VOC|LOC)\b/g, (x) => CASE_W[x]).replace(/(\w+ive)\/(?=\w)/g, "$1 or ")))).join("; ")}.</p>` : "") + `<p>${termButton("parts", "What do the labels mean?")}</p></details></div>`;
    }

    // every part in one list; a tap opens it
    const list = () => `<ol class="bdt">${seq.map((x, k) => `<li><button type="button" data-bdstep="${k + 1}">Part ${k + 1}</button> <span class="bdk">${lead(x, k)}</span>` +
      `<p class="bdla" lang="la">${latin(x.c)}</p><p class="bden">${x.c.en ? quote(eng(x.c)) : ""}</p></li>`).join("")}</ol>`;

    // the whole sentence, with the part being read marked
    const cur = new Set(n && many ? seq[n - 1].c.w : []);
    let sent = "";
    for (let i = s.w[0]; i <= s.w[1]; i++) {
      const on = cur.has(i);
      if (on && !cur.has(i - 1)) sent += `<mark>`;
      sent += esc(words[i] || "");
      if (on && !cur.has(i + 1)) sent += `</mark>`;
      if (i < s.w[1]) sent += " ";
    }
    const nav = !many ? "" : `<div class="bdnav">` + (n
      ? `<button type="button" data-bdstep="${n - 1}"${n <= 1 ? " disabled" : ""}>‹ Back</button>` +
        `<button type="button" class="bdnext" data-bdstep="${n + 1}"${n >= seq.length ? " disabled" : ""}>Next ›</button>` +
        `<span class="bdcount">Part ${n} of ${seq.length}</span><button type="button" class="bdall" data-bdstep="0">All parts</button>`
      : `<button type="button" class="bdnext" data-bdstep="1">Go one part at a time</button>`) + `</div>`;
    // the translation: folded until the last part, so the Latin can be tried first
    const tr = s.en ? { text: s.en } : english, end = !n || n === seq.length;
    const whole = tr && tr.text ? `<details class="bdsoft"${end && many ? " open" : ""}><summary>${s.en ? "The whole sentence in English" : "This verse in English"}</summary><p>${quote(tr.text)}${tr.from ? ` <span class="bdfrom">${esc(tr.from)}</span>` : ""}</p></details>`
      : askEnglish && end ? `<p class="bdsoft">Want to check yourself? Tap <b>English</b> at the end of the Latin paragraph.</p>` : "";
    const vf = s.verify;
    const src = s.auto ? ["Worked out by a computer. It can be wrong.", "No person checked it, and no AI was used. Verba goes by its dictionary, some grammar rules and the commas."]
      : s.parsed ? [`Worked out by AI. It can be wrong${s.sure ? "" : ", and the AI was unsure here"}.`, `Claude, an AI model, found the parts. No person checked them.${vf && vf.so.length ? ` Rules that use no AI agree on ${vf.ok.length} of ${vf.so.length} subjects and objects.` : ""} ${termButton("checked", "How we check")}`]
        : ["Written by AI, then checked by AI. It may still have mistakes.", "Claude, an AI model, wrote this one. The word meanings come from Verba’s dictionary."];
    return `<div class="bdh"><b>Sentence breakdown</b><button type="button" class="px" data-bdclose aria-label="Close">×</button></div>` +
      `<p class="bds" lang="la">${sent}</p>` + nav + (n ? part(seq[n - 1], n - 1) : list()) + whole +
      `<details class="bdsrc"><summary>${src[0]}</summary><p>${src[1]}</p></details>`;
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
      if (m(new RegExp(`^ad (${ORD}) sic proceditur`))) return "Every article opens with this line. It only means “here is question number …”. The objections come next. [[article|How an article works]].";
      if (m(/^videtur( ergo| autem)? quod/)) return "*Videtur quod* (“it seems that …”) opens an objection. Thomas will argue against it later. [[article|How an article works]].";
      if (m(/^praeterea/)) return "*Praeterea* means “besides”. It adds the next argument.";
      if (m(/^sed contra/)) return "*Sed contra* means “but on the contrary”. It opens a quote against the objections. [[article|How an article works]].";
      if (m(/^respondeo( autem)? dicendum/)) return "*Respondeo dicendum quod* opens Aquinas's own answer. Read it as “I answer that …”. [[article|How an article works]].";
      if (m(new RegExp(`^ad (${ORD})( ergo| autem| vero)? dicendum`)) || m(/^ad (primum|secundum|tertium) /) && /dicendum/.test(lead)) return "This opens the reply to one objection. Read it as “To objection …, I say that …”. [[article|How an article works]].";
      if (m(/^utrum/)) return "*Utrum* means “whether”. This is the question the article will answer. [[article|How an article works]].";
      return null;
    }
    // notes: only what the rows of words don't show already
    const W = (i) => `*${words[i]}*`, G = (i) => P(i).en ? ` “${P(i).en.replace(/\s*\(.*?\)\s*/g, " ").trim()}”` : "";
    for (const c of clauses) {
      const notes = [], vs = c.verbs;
      if (c.kind === "relative" && c.headless) notes.push(`${W(c.first)} has no word before it to describe. Read it as “the one who” or “what”.`);
      if (c.kind === "ut" && vs.length && !vs.some((v) => P(v).mood === "SUB")) notes.push(`Here ${W(c.first)} probably means “as” or “when”, not “so that”. Its verb is not [[subjunctive]].`), c.key = true;
      if (c.kind === "acc-inf") notes.push(`Put “that” in front of this part in English. Latin has no word for it here.`);
      for (const i of c.w) {
        const r = P(i);
        if (r.pos === "VPAR" && r.tense === "FUT" && r.voice === "PASSIVE") notes.push(`${W(i)}${G(i)}: the *-nd-* in it often means “must be done” or “to be done”. It is a [[gerundive]].`);
        if (r.pos === "VPAR" && r.case === "ABL" && !govern[at(i)] && c.w.some((j) => j !== i && Math.abs(j - i) <= 3 && /^(N|PRON)$/.test(P(j).pos) && P(j).case === "ABL" && !govern[at(j)])) notes.push(`${W(i)} and the noun next to it may set the scene, like “with this done”. That is an [[abl-abs]].`);
      }
      // the fixed opening of an article of the Summa (see FORMULAS): said first, and once
      if (c === clauses[0] && c.kind !== "relative") { const f = formulaNote(); if (f) { notes.unshift(f); c.key = true; } }
      c.notes = notes.slice(0, 3);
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


  // A sentence breakdown made from a model's dependency parse (<text>/parse/<book>.json, made by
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
      // units: which words belong together, { word: the word they gather round }. "Spiritus Dei" is one
      // thing, and so is "super faciem abyssi". where: what follows "is" says where or how (apud Deum)
      const units = {}, core = (i) => /^[SOC]$/.test(roles[off + i] || "");
      const unit = (i) => {
        if (i === h || core(i) || roles[off + i]) return i;
        const p = t[i][0];
        if (p !== h) return unit(p);
        return !roles[off + h] || core(h) ? (/^(nmod|amod|det|nummod|flat|appos|acl|conj|case)/.test(t[i][1]) ? h : i) : i;
      };
      if (kidsCop(h)) roles[off + h] = "C"; // a verb "to be" with a predicate: the predicate is the complement
      for (const i of own) units[off + i] = off + unit(i);
      const where = roles[off + h] === "C" && kids[h].some((k) => t[k][1] === "case");
      return { id: id.get(h), kind: o.kind, units, ...(where ? { where } : {}), ...(o.parent != null ? { parent: id.get(o.parent), to: off + o.to } : {}), w: own.map((i) => off + i), roles };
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
  // A verse's own notes (verse-meanings.json: { "<word index>": { note, more } }) in the breakdown s: each goes to
  // its word's clause, first, where it shows. The clause of a relative word (qui, quo) no longer names the word before it, since the note says what it stands for.
  function addNotes(s, places) {
    for (const [i, p] of Object.entries(places || {})) {
      const c = p.note && s.clauses.find((x) => x.w.includes(+i));
      if (!c) continue;
      c.notes = [p.note, ...[].concat(p.more || []), ...(c.notes || [])];
      c.key = true;
      if (c.kind === "relative" || /^(qu|cui)/i.test(p.word)) delete c.to;
    }
    return s;
  }
  const api = { fromParse, addNotes, verify, TERMS, termHTML, termButton, linkTerms, noteHTML, sentenceAt, order, noteForms, endsWhy, formsHTML, html, readings, auto, sentenceSpan };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.VerbaBreakdown = api;
})(typeof window !== "undefined" ? window : this);
