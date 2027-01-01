// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What the word popup says: popHTML(word, ...) draws a word's lookup as HTML, short lines first
// (what it means here, what it is doing) and the rest behind "More". No page is needed, so it also
// runs under Node (tests/popup.test.js). Opening the popup, placing it, and finding what the sentence
// and the scans say about the word are app.js's work.
(function (root) {
  const S = root.VerbaSite || require("./site.js");
  const L = root.LatinEnglish || require("./english.js");
  const G = root.LatinGrammar || require("./grammar.js");
  const VerbaLookup = root.VerbaLookup || require("./lookup.js");
  const VerbaTags = root.VerbaTags || require("./tags.js");
  const VerbaBreakdown = root.VerbaBreakdown || require("./breakdown.js");
  const VerbaCaseCtx = root.VerbaCaseCtx || require("./casectx.js");
  const VerbaJob = root.VerbaJob || require("./job.js");
  const VerbaAquinas = root.VerbaAquinas || require("./aquinas.js");
  const { PEOPLE } = root.VerbaReferences || require("./references.js");
  const VerbaCards = root.VerbaCards || require("./cards.js");
  const norm = (root.LatinEngine || require("./engine.js")).norm;
  const { esc, routeURL } = S;
  const { displayForm, headword, formsHTML, cleanMean, groupResults, shownGroups, wordHref } = VerbaLookup;
  let en = null, names = null; // the engine; the proper names the dictionary lacks (a Set)

  const TAGS_SOURCE = { url: "https://github.com/cmorterud/verba/blob/main/PROVENANCE.md#how-the-popup-picks-a-meaning" };
  // grammar words in the popup's top lines open an explanation
  const termLinks = VerbaBreakdown.linkTerms;
  // The popup's first lines: what the word means here and what it is doing, in one glance.
  // Everything else (other readings, all meanings, notes) sits behind "More".
  const shortGram = (d) => d.tags.map((t) => t.label.replace(/ (tense|voice|mood|case)$/, "")).filter((l) => !["positive degree", "participle", "gerund", "gerundive", "supine"].includes(l)).join(" ").replace(/ (\d\w\w person|singular|plural|masculine|feminine|neuter)/g, ", $1").replace(/^(\w+), /, "$1 ").replace("person, ", "person ");
  // "3rd conjugation" and "2nd declension" link to the Grammar page's charts
  const kindLinks = (h) => h.replace(/(\d)(st|nd|rd|th) (conjugation|declension)/, (m, n, x, k) => `<a href="${routeURL(k === "declension" ? "declensions-" + n : "declensions-conj")}">${m}</a>`);
  // "facta sunt": the participle and the form of esse are one verb
  function compoundTopHTML(word, c) {
    const hw = en.dictionaryForm(c.r.e);
    const mean = c.r.e.mean.split(/;/).map((x) => x.trim()).filter(Boolean).slice(0, c.r.e.own || 3).slice(0, 3).join("; ");
    return `<p class="pbig">“${esc(c.english)}”</p>` +
      `<p class="pkind"><b>verb</b>${kindLinks(esc((hw.note || "").split(",").slice(1).map((x) => "," + x).join("")))}</p>` +
      `<p class="pkind">${termLinks(esc(c.label))} <span class="pg">(${esc(word)} + ${esc(c.aux)}: two words, one verb)</span></p>` +
      sourceHTML(hw, c.r.e, true, mean);
  }

  // the dictionary word a form comes from, each of its forms in English, then its meanings on a line of their own
  function sourceHTML(hw, e, from, mean) {
    return `<p class="pg">${from ? "From " : "Dictionary form" + (e && (hw.forms || []).length > 1 ? "s" : "") + ": "}${formsHTML(hw, e, true)}</p>` +
      `<p class="pg">Meaning${/[;,/]/.test(mean) ? "s" : ""}: ${esc(mean)}</p>`;
  }

  function popTopHTML(word, g, job, vocative, place) {
    const it = g.items.slice().sort((a, b) => b.score - a.score)[0];
    const hw = g.fam ? en.dictionaryForm(g.fam) : headword(it);
    // the meaning this verse needs, where it isn't the word's usual one (verse-meanings.json)
    const here = place && place.mean && !it.u && norm(hw.text.split(/[ ,/]/)[0]) === norm(place.head) ? place.mean : "";
    const d = L.describe(it, en, here);
    const labels = d.tags.map((t) => t.label);
    // what kind of word: "noun, masculine, 3rd declension", "verb, 3rd conjugation"; a participle
    // etc. names itself first: "participle · verb, 3rd conjugation"
    const special = it.x && { VPAR: labels.includes("gerund") ? "gerund" : labels.includes("gerundive") ? "gerundive" : "participle", SUPINE: "supine" }[it.x.pos];
    // a verb form with a case: say what it is doing as a noun or adjective
    const SPECIAL_W = { participle: "a verb used as an adjective", gerundive: "a verb used as an adjective", gerund: "a verb used as a noun", supine: "a verb used as a noun" };
    // a noun's gender is in its kind line already
    const nounGender = it.x && it.x.pos === "N";
    let gram = shortGram({ tags: d.tags.filter((t) => !(nounGender && /^(masculine|feminine|neuter)$/.test(t.label))) });
    // the case's job, in plain words: "genitive singular (“of”)"
    const kase = it.x && it.x.a && it.x.a.case;
    let cas = kase && G.CASE_SHORT[kase], english = d.english;
    if (job && !VerbaJob.fits(job.j, kase)) job = null;
    // the vocative has the nominative's form: in "Viri fratres" say what it is here
    if (vocative && kase === "NOM") { gram = gram.replace("nominative", "vocative"); cas = ""; english = english.replace(/ \(as the subject\)$/, ""); }
    if (job && kase) {
      // the line below says what the word is doing here, so the guess from its form alone goes: "the joy (as the
      // subject)", and after a preposition "by/with/from the place"
      if (job.j.kind === "speak" && kase === "NOM") { gram = gram.replace("nominative", "vocative"); cas = ""; }
      if (cas === "subject" || cas === "object" || job.j.kind === "prep") cas = "";
      english = english.replace(/ \(as the (subject|object)\)$/, "");
      if (job.j.kind === "prep") english = english.replace(/^(by\/with\/from|to\/for) /, "");
    }
    const caseNote = cas ? ` <span class="pg">(${esc({ subject: "the subject", object: "the object" }[cas] || "“" + cas + "”")})</span>` : "";
    const mean = (g.fam ? g.fam.senses.map((x) => x.mean) : [it.u ? it.u.mean : it.e.mean]).join(";").split(/;/).map((x) => x.trim()).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, (it.e && it.e.own) || 3).slice(0, 3).join("; ");
    const from = norm(hw.text.split(/[ ,/]/)[0]) !== norm(word);
    const usual = here && mean.split(/[;,]/)[0];
    return `<p class="pbig">“${esc(english)}”</p>` +
      (here ? `<p class="pkind">This word usually means “${esc(usual)}”. Here, “${esc(here)}” fits better.</p>` : "") +
      (job ? job.line : "") +
      `<p class="pkind"><b>${termLinks(esc(special ? special : (hw.note || "").split(",")[0]))}</b>${special ? ` <span class="pg">(${SPECIAL_W[special]})</span>` : ""}${termLinks(kindLinks(esc(special ? " · from a " + (hw.note || "") : (hw.note || "").split(",").slice(1).map((x) => "," + x).join(""))))}</p>` +
      (gram ? `<p class="pkind">${termLinks(esc(gram))}${caseNote}</p>` : "") +
      sourceHTML(hw, g.fam || (it.u ? null : it.e), from, mean);
  }
  // One short Vulgate verse per frequent headword (examples.json, tools/examples.js), shown under the
  // meanings so the first sense is seen in use
  let EXAMPLES = {};
  function exampleHTML(head) {
    const x = EXAMPLES[head];
    if (!x) return "";
    const t = esc(x.t), w = esc(x.w);
    const i = t.indexOf(w);
    return `<div class="pg pex"><b>Example:</b> <span lang="la">${i < 0 ? t : t.slice(0, i) + "<b>" + w + "</b>" + t.slice(i + w.length)}</span> <span class="pn">(${esc(x.r)})</span></div>`;
  }
  const CASE_W = { NOM: "nominative", GEN: "genitive", DAT: "dative", ACC: "accusative", ABL: "ablative", VOC: "vocative", LOC: "locative" };
  const GEND_W = { M: "masculine", F: "feminine", N: "neuter", C: "masculine or feminine" };
  // the forms a dictionary word's readings give this spelling: "neuter nominative/accusative singular; masculine accusative singular"
  function formsOf(items) {
    const by = new Map();
    for (const it of items) {
      const a = it.x ? it.x.a : it.direct;
      if (!a || !a.case || a.case === "X") continue;
      const k = (GEND_W[a.gender] || "") + "|" + (a.num === "S" ? "singular" : a.num === "P" ? "plural" : "");
      if (!by.has(k)) by.set(k, []);
      if (!by.get(k).includes(a.case)) by.get(k).push(a.case);
    }
    return [...by].map(([k, cs]) => { const [g, n] = k.split("|"); return [g, cs.map((c) => CASE_W[c] || c).join("/"), n].filter(Boolean).join(" "); }).slice(0, 3).join("; ");
  }
  // Where two different dictionary words tie or nearly tie (vestrum: "your", "of you"), no one reading is
  // picked as the right one: one line lists the meanings, each with the forms it would be.
  function couldBe(groups) {
    const close = groups.filter((g) => g.best >= groups[0].best - 22);
    if (close.length < 2) return null;
    const seen = new Set(), out = [];
    for (const g of close) {
      const it = g.items.slice().sort((a, b) => b.score - a.score)[0];
      const d = L.describe(it, en), e = d.english;
      if (!e || seen.has(e)) continue;
      seen.add(e);
      const ptc = it.x && it.x.pos === "VPAR" ? "a participle (a verb used as an adjective): " : "";
      out.push({ e, f: ptc + (formsOf(g.items) || shortGram(d)), g, it });
    }
    return out.length < 2 ? null : out.slice(0, 4);
  }
  // each meaning's dictionary word, so a noun's "of" form (genitive) shows without opening "More"
  function optionForms(word, { g, it }) {
    const hw = g.fam ? en.dictionaryForm(g.fam) : headword(it), e = g.fam || (it.u ? null : it.e);
    if (!e || (hw.forms || []).length < 2) return "";
    const from = norm(hw.text.split(/[ ,/]/)[0]) !== norm(word);
    return `<p class="pg">${from ? "From " : "Dictionary forms: "}${formsHTML(hw, e, false)}</p>`;
  }
  // no reading is picked as the right one: the meanings are the heading, each with the forms it would be
  function couldBeHTML(word, opts) {
    return `<p class="pbig">${opts.map((o) => `“${esc(o.e)}”`).join(' <span class="pg">or</span> ')}</p>` +
      opts.map((o) => `<p class="pkind">“${esc(o.e)}”${o.f ? ` <span class="pg">is ${termLinks(esc(o.f))}</span>` : ""}</p>` + optionForms(word, o)).join("");
  }

  // "Save" keeps the dictionary word for the flashcards (cards.js), with the verse it was met in
  const POS_W = { N: "noun", V: "verb", ADJ: "adjective", ADV: "adverb", PREP: "preposition", CONJ: "conjunction", PRON: "pronoun", INTERJ: "interjection", NUM: "number", PACK: "pronoun" };
  const saveLabel = (on) => (on ? "★ Saved" : "☆ Save");
  function saveButton(it, fam) {
    const hw = fam ? en.dictionaryForm(fam) : headword(it), e = fam || it.u || it.e;
    if (!hw || !hw.text) return "";
    const mean = fam ? fam.senses.map((x) => x.mean).join("; ") : cleanMean((it.u || it.e).mean);
    const on = !!VerbaCards.isSaved && VerbaCards.isSaved(hw.text); // (nothing is saved under Node)
    return `<button type="button" class="psave" data-save="${esc(hw.text)}" data-pos="${esc(POS_W[e.pos] || "")}" data-gloss="${esc(VerbaCards.shorten(mean))}" aria-pressed="${on}" aria-label="Save ${esc(hw.text.split(",")[0])} to your flashcards">${saveLabel(on)}</button>`;
  }

  const noteLine = (p) => `<p class="pkind">Here: ${VerbaBreakdown.noteHTML(p.note)}</p>` +
    (p.more ? `<details class="pwhy"><summary>${esc(p.ask)}</summary>${[].concat(p.more).map((t) => `<p>${VerbaBreakdown.noteHTML(t)}</p>`).join("")}</details>` : "");

  // ---------- a book named in short ----------
  // "Ethic" in "in VI Ethic.": the book Aquinas is pointing to, and not a word to look up (references.js)
  const orList = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " or " + a[a.length - 1]);
  const refPlace = (r) => (r.book === "ps" ? "Psalm" : r.title) + " " + (r.chapter || r.part[1]);
  const refName = (r) => (r.book === "ps" && r.chapter && !r.last ? refPlace(r) : r.title + (r.chapter && !r.last ? `, chapter ${r.chapter}` : r.last ? ", the last chapter" : r.part ? `, ${r.part[0]} ${r.part[1]}` : "")) + (r.verse ? `, verse ${r.verse}` : "");
  function refHTML(word, r, buttons) {
    const who = r.by && PEOPLE[r.by];
    const what = who ? `A book by <b>${esc(who[0])}</b>.` : r.maybe ? `A book by ${esc(orList(r.maybe.map((k) => PEOPLE[k][0])))}. Each of them wrote one with this name, and the sentence doesn’t say which is meant.` : r.bible || /^It is (a|the main) collection/.test(r.note) ? "" : "A book.";
    return `<p class="pbig">“${esc(refName(r))}”</p>` +
      `<p class="pkind">${[what, esc(r.note)].filter(Boolean).join(" ")}</p>` +
      (r.bible && !r.book ? `<p class="pkind">The Bible has more than one of these. The text here doesn’t say which is meant.</p>` : "") +
      (r.printed ? `<p class="pkind">The printed page says <i lang="la">${esc(r.printed)}</i>. But these words are in ${esc(refPlace(r) + ":" + r.verse)}.</p>` : "") +
      (r.on ? `<p class="pkind"><i lang="la">Super</i> means “on”. So this is someone’s comments on that book.</p>` : "") +
      (!r.short && r.word === r.en ? "" : `<p class="pg"><i lang="la">${esc(word)}${r.short ? "." : ""}</i> ${r.short ? `is short for <i lang="la">${esc(r.word)}</i>, ` : "means "}“${esc(r.en)}”.${r.last ? ` <i lang="la">Ult.</i> means “the last”: here, chapter ${r.chapter}.` : ""}</p>`) +
      (who && r.by !== "aquinas" ? `<details class="pwhy"><summary>Who was ${esc(who[0])}?</summary><p>${esc(who[1])}</p></details>` : "") +
      `<div class="pa">${buttons}${r.url ? `<a class="btnlink" href="${routeURL(r.url)}">Read ${esc(refPlace(r))}</a>` : ""}</div>`;
  }

  // the dictionary's readings of a word; in Aquinas's texts, with his meanings (aquinas.js)
  const look = (word, here) => (here && here.own === "aquinas" ? VerbaAquinas.readings(en, word, en.analyze(word)) : en.analyze(word));
  // a word's readings (res) with the one that fits its sentence first; here: as popHTML takes it
  function readAs(res, here) {
    const { tag, pick, cum } = here || {};
    let out = tag ? VerbaTags.apply(en, res, tag) : res;
    if (!tag && pick && pick.pos) out = VerbaCaseCtx.rescore(res, pick.pos, pick.want);
    out = pick ? VerbaCaseCtx.settle(out, pick.cases) : out;
    // after "cum" (when, since) a subjunctive is put into English as a plain statement (english.js)
    return cum ? out.map((r) => (r.x && (r.x.pos === "VPAR" || r.x.a.mood === "SUB") ? { ...r, x: { ...r.x, a: { ...r.x.a, cum: true } } } : r)) : out;
  }
  // the one reading a word gets in a breakdown: the popup's first
  function topItem(res) {
    return res.length ? groupResults(res)[0].items.slice().sort((a, b) => b.score - a.score)[0] : null;
  }
  // The meaning at the top of the popup, on its own, for the sentence breakdown: { en, aux, prep }, or null if the
  // dictionary lacks the word. aux: the form of esse beside it that makes one verb with it ("facta sunt"); prep: it is a preposition
  function meaning(word, here) {
    const { nb, job, place, ref } = here || {};
    if (ref) return { en: refName(ref) };
    const res = readAs(look(word, here), here);
    if (!res.length) return null;
    const cmp = nb && VerbaLookup.compound(res, nb);
    if (cmp) return { en: cmp.english, aux: cmp.aux };
    const g = groupResults(res)[0], it = topItem(res);
    const hw = g.fam ? en.dictionaryForm(g.fam) : headword(it);
    const own = place && place.mean && !it.u && norm(hw.text.split(/[ ,/]/)[0]) === norm(place.head) ? place.mean : "";
    const english = L.describe(it, en, own).english.replace(/ \(as the (subject|object)\)$/, "");
    return { prep: !it.u && it.e.pos === "PREP", en: job && job.j.kind === "prep" ? english.replace(/^(by\/with\/from|to\/for) /, "") : english };
  }

  // The form of a word where it stands, from the reading its popup shows: { end, says, cases, num, gender, family, noun, verb, other, aux }, or null for a
  // word whose form never changes (et, ad, David). end: its ending as the text spells it, "" where the word has none added
  // (pastor), null where the whole word is the form (me, est). says: what the form tells, in everyday words first.
  // cases, gender: what it can be; where the sentence leaves two cases open, says names both.
  // want: the case (or "IMP", a command) someone says it is here, and gender: that of the word it goes with; each taken where the word can be that.
  const FORM_CASE = { NOM: "subject form (nominative)", GEN: "“of” form (genitive)", DAT: "“to, for” form (dative)", ACC: "object form (accusative)", ABL: "“by, with, from, in” form (ablative)", VOC: "form for calling someone (vocative)", LOC: "“at” form (locative)" };
  const FORM_GENDER = { M: ["“he”", "masculine"], F: ["“she”", "feminine"], N: ["“it”", "neuter"] };
  const FORM_WHO = { "1S": "I", "2S": "you (one person)", "3S": "he, she or it", "1P": "we", "2P": "you (several people)", "3P": "they" };
  const FORM_TENSE = { PRES: ["now", "present"], IMPF: ["past, was going on", "imperfect"], PERF: ["past, finished", "perfect"], FUT: ["future, “will”", "future"], PLUP: ["past, “had”", "pluperfect"], FUTP: ["future, “will have”", "future perfect"] };
  const GENDERS = { C: "MF", X: "MFN" };
  // the declension whose endings a word takes: { n: 1-5, says, verb, fits: a describing word's }, or null where it has endings of its own (hic, unus, Iesus).
  // A describing word has no declension of its own, so says gives the reason: bonus uses the 1st's endings with a "she" word and
  // the 2nd's with the others. A name that came from Greek (Iesus, Andreas) has n 0: it follows none all the way
  const NTH = ["", "1st", "2nd", "3rd", "4th", "5th"];
  // A verb's is its conjugation, where the ending depends on it: the finished past ends the same in all four (amavit, dixit)
  function family(x, e, genders) {
    const a = x.a || {}, k = e.a || {}, n = +k.which;
    if (x.pos === "V") {
      const c = n === 3 && +k.var === 4 ? 4 : (n === 1 || n === 2 || n === 3) && +k.var === 1 ? n : 0;
      return c && /^(PRES|IMPF|FUT)$/.test(a.tense) && k.kind !== "PERFDEF" ? { n: c, says: `${NTH[c]} conjugation`, verb: true } : null;
    }
    if (x.pos === "N" && ((n >= 1 && n <= 3 && +k.var >= 6) || (n === 4 && +k.var === 3))) return { n: 0, says: "from Greek, with some endings of its own" };
    if (x.pos === "N") return n >= 1 && n <= 5 && +k.var <= (n === 4 ? 2 : n === 1 || n === 5 ? 1 : n === 2 ? 5 : 4) ? { n, says: `${NTH[n]} declension` } : null;
    const nth = x.pos === "NUM" && a.sort === "ORD"; // tertius, tertia, tertium changes as bonus does
    if (x.pos !== "ADJ" && x.pos !== "VPAR" && !nth) return null;
    const third = x.pos === "VPAR" ? a.tense === "PRES" : a.comp === "COMP" || (a.comp !== "SUPER" && n === 3);
    if (!third && x.pos === "ADJ" && a.comp !== "SUPER" && (n !== 1 || +k.var > 2)) return null;
    const m = third ? 3 : genders === "F" ? 1 : genders && !genders.includes("F") ? 2 : 0;
    return { n: m, fits: true, says: "describing word: " + (m === 3 ? "it always uses 3rd declension endings, whatever the noun"
      : m ? `with ${genders === "N" ? "an" : "a"} ${genders.split("").map((g) => FORM_GENDER[g][0]).join(" or ")} word, it uses ${NTH[m]} declension endings`
      : genders ? "it uses 1st or 2nd declension endings, to fit its noun" : "the 1st and 2nd declension share this ending") };
  }
  function form(word, here, want, gender) {
    if (here && here.ref) return null;
    const res = readAs(look(word, here), here), top = topItem(res), cmp = here && here.nb && res.length ? VerbaLookup.compound(res, here.nb) : null;
    const group = top ? groupResults(res)[0].items : [], of = (x) => (x.x && x.x.a) || {};
    const isCase = (x, c) => !!x.x && x.x.pos !== "V" && of(x).case === c, fits = (x) => (want === "IMP" ? of(x).mood === "IMP" : isCase(x, want));
    let it = top;
    // "vocati sunt": the participle agrees with the subject and with the number of sunt
    if (cmp) it = group.find((x) => x.x && x.x.pos === "VPAR" && of(x).case === "NOM" && of(x).num === (/^(sum|es|est|erat|eram|eras|erit|ero|eris|sit|sim|sis|esset|essem|esses|fuit|fuerat|fuerit|fuisset)$/.test(norm(cmp.aux)) ? "S" : "P")) || top;
    else if (want && top && !fits(top)) it = group.find(fits) || res.find(fits) || top;
    if (!it || it.u || !it.x || !it.e) return null;
    const x = it.x, a = of(it), says = [], pos = x.pos, dep = it.e.a && it.e.a.kind === "DEP";
    let cases = [], genders = "";
    if (!/^(N|PRON|ADJ|NUM|V|VPAR|SUPINE)$/.test(pos) || (it.e.a && it.e.a.which === "9")) return null;
    if (pos === "V") {
      if (a.mood === "INF") says.push(a.tense === "PERF" ? "“to have …” form (infinitive, perfect)" : "“to …” form (infinitive)");
      else if (a.mood === "IMP") says.push("a command (imperative)", a.num === "P" ? "to several people" : "to one person");
      else {
        const t = FORM_TENSE[a.tense] || ["", ""];
        says.push(FORM_WHO[a.person + a.num], a.mood === "SUB" ? `${a.tense === "PLUP" ? "past, “had”, in the " : ""}special “may, might” form (subjunctive, ${t[1]})` : `${t[0]} (${t[1]})`);
      }
      if (a.voice === "PASSIVE") says.push(dep ? "looks passive, but the subject does it (deponent)" : "done to the subject (passive)");
    } else {
      if (!FORM_CASE[a.case]) return null;
      if (pos === "VPAR" && !cmp) says.push(a.tense === "PRES" ? "“-ing” word" : a.tense === "FUT" ? (a.voice === "PASSIVE" ? "“to be done” word (gerundive)" : "“about to” word") : dep ? "“having done” word" : "“done” word, like “sent”");
      // the cases the sentence leaves open; a vocative looks like the nominative nearly everywhere
      cases = want === "VOC" && a.case === "NOM" ? ["VOC"] : [a.case];
      const open = !want && here && here.pick && Array.isArray(here.pick.cases) ? here.pick.cases : [];
      if (open.includes(a.case)) cases = [a.case, ...open.filter((c) => c !== a.case && FORM_CASE[c])];
      const same = group.filter((y) => cases.some((c) => isCase(y, c))), one = cases.length === 1 || new Set(same.map((y) => of(y).num)).size < 2;
      // a noun has one gender of its own; a describing word takes its noun's, as far as its ending tells ("novum": "he" or "it")
      // (dies is a "he" or a "she" word: the word beside it can say which)
      const own = pos === "N" && it.e.a ? it.e.a.gender : "";
      if (pos === "N") genders = FORM_GENDER[own] ? own : own === "C" && gender && "MF".includes(gender) ? gender : "";
      else {
        const can = same.concat(it).filter((y) => !one || of(y).num === a.num).map((y) => GENDERS[of(y).gender] || of(y).gender || "").join("");
        genders = "MFN".split("").filter((g) => can.includes(g)).join("");
        if (gender && genders.includes(gender)) genders = gender;
        if (genders.length === 3) genders = "";
      }
      const g = genders.split("").map((k) => FORM_GENDER[k]).filter(Boolean);
      says.push(cmp ? `goes with ${cmp.aux}: two words, one verb` : cases.map((c) => FORM_CASE[c]).join(" or "), !one && !cmp ? "" : a.num === "P" ? "several" : a.num === "S" ? "one" : "",
        g.length ? `${pos === "N" ? "" : "for "}${/^“it/.test(g[0][0]) ? "an" : "a"} ${g.map((k) => k[0]).join(" or ")} word (${g.map((k) => k[1]).join(" or ")})` : "");
    }
    const whole = !it.stem || /^(sum|es|est|erat)$/.test(norm(word)) || (pos === "PRON" && (it.e.a.which === "5" || norm(word).length < 5 && /^(hic|haec|hoc|quis|quid|quod)$/.test(norm(word))));
    let end = null;
    // quæcumque, patrisfamilias change in the middle, so they have no ending to point at
    if (!whole && !(it.enclitic && !/^(que|ve|ne|cum)$/.test(norm(it.enclitic.text)))) {
      end = it.ending || "";
      const w = it.enclitic ? word.slice(0, -it.enclitic.text.length) : word, e = norm(end), n = norm(w);
      if (e && n.endsWith(e)) { for (let k = w.length; k >= 0; k--) if (norm(w.slice(k)) === e) { end = w.slice(k); break; } }
      // a shortened form: ieiunasset for ieiunavisset. Its ending as it is written, "-asset"
      else if (e) { let k = 0; while (k < e.length && e[e.length - 1 - k] === n[n.length - 1 - k]) k++; end = k ? w.slice(-k - 1) : null; }
    }
    return { end, says: says.filter(Boolean).join(" · "), cases: cmp ? [] : cases, num: a.num || "", gender: genders, family: cmp ? null : family(x, it.e, genders), noun: pos === "N", either: pos === "N" && !genders && !!it.e.a && it.e.a.gender === "C", verb: pos === "V" || !!cmp, other: !group.includes(it), aux: cmp ? cmp.aux : "" };
  }
  // canBreak: the word stands in a text, whose sentence can be broken down.
  // here: what the sentence says of the word, or null. It comes from sentence.js popup(): tag, its context tag (tags.js); nb, the words
  // beside it; cum, it is a verb after "cum" (when, since); pick, its part of speech and case by the parse and the cases the marks show; job, what it is doing;
  // own, "aquinas" in his texts; ref, the book a shortened title names there (references.js); place, the meaning or the note this verse needs (verse-meanings.json; app.js adds it).
  function popHTML(word, here, canBreak) {
    const { tag, nb, pick, job: does, place, ref } = here || {};
    const close = `<button type="button" class="px" data-popclose aria-label="Close">×</button>`;
    const breakButton = canBreak ? `<button type="button" class="pbd" data-bdopen>Break down this sentence</button>` : "";
    if (ref) return close + `<h3 lang="la">${esc(word)}</h3>` + refHTML(word, ref, breakButton);
    // a verse's own note takes the place of the line made from the parse, which would say something else
    const job = place && place.note ? { j: does ? does.j : { kind: "other", parts: [] }, line: noteLine(place) } : does && { j: does.j, line: `<p class="pkind pjob">${VerbaBreakdown.termButton("job", "In this sentence")}${does.sure ? "" : ", probably"}: ${termLinks(does.html)}</p>` };
    let res = look(word, here);
    const top0 = res[0], tagged = readAs(res, here);
    const moved = tagged !== res && !((VerbaTags.isAlone(tag) || (pick && !tag)) && VerbaTags.sig(en, tagged[0]) === VerbaTags.sig(en, top0));
    res = tagged;
    const n = norm(word);
    let h = close + `<h3 lang="la">${esc(word)}</h3>`;
    if (!res.length) {
      h += names && names.has(n) || /^[A-Z]/.test(word) ? `<p class="pg">Probably a name. It is not in the dictionary.</p>` : `<p class="pg">Not in the dictionary.</p>`;
      const s = en.suggest(word, { max: 3, budgetMs: 150 });
      if (s.length) h += `<p class="pn">Similar: ${s.map((x) => esc(displayForm(x.best) || x.form)).join(", ")}</p>`;
    } else {
      const groups = groupResults(res);
      const top = groups[0].best;
      const show = shownGroups(groups).slice(0, 3);
      const cmp = nb && VerbaLookup.compound(res, nb);
      if (canBreak) h = close + saveButton(cmp ? { e: cmp.r.e, u: cmp.r.u } : groups[0].items.slice().sort((a, b) => b.score - a.score)[0], !cmp && groups[0].fam) + `<h3 lang="la">${esc(word)}</h3>`;
      const opts = cmp ? null : couldBe(groups);
      h += (cmp ? compoundTopHTML(word, cmp) + (job && job.j.kind === "verb" ? job.line : "") : opts ? couldBeHTML(word, opts) + (job ? job.line : "") : popTopHTML(word, groups[0], job, !!pick && String(pick.cases) === "VOC", place)) + `<details class="pmore"><summary>More</summary>`;
      h += show.map((g) => {
        const r = g.items[0];
        const hw = g.fam ? en.dictionaryForm(g.fam) : headword(r);
        const mean = g.fam ? g.fam.senses.map((x) => x.mean.split(";")[0]).filter((v, i, a) => a.indexOf(v) === i).join("; ") : cleanMean(r.u ? r.u.mean : r.e.mean);
        const many = show.length > 1;
        const items = g.items.slice().sort((a, b) => b.score - a.score).slice(0, many ? 1 : 3);
        // "from dico, dicere..." when the word clicked is another form of the headword, so the
        // headword's meanings and the clicked form's translation below aren't read as one thing
        const from = norm(hw.text.split(/[ ,/]/)[0]) !== n ? `<span class="pg">from</span> ` : "";
        if (g === groups[0] && !opts) {
          // the top lines already show this word's best reading: add only what they leave out
          const all = g.items.slice().sort((a, b) => b.score - a.score);
          const fullMean = g.fam ? g.fam.senses.map((x) => x.mean).join("; ") : mean;
          const sm = L.summary(all[0]);
          const others = all.slice(1, 3);
          return `<div class="pe">${sm && !opts ? `<div class="pc ps">${esc(sm)}</div>` : ""}<div class="pg"><b>All meanings:</b> ${esc(fullMean.length > 300 ? fullMean.slice(0, 300) + "…" : fullMean)}</div>` + (all[0].e && all[0].e.own ? `<p class="pn">The first of these is what the word usually means in Aquinas.</p>` : exampleHTML(hw.text)) +
            (opts ? [] : others).map((it) => { const d = L.describe(it, en); return `<div class="pt">or <b>${esc(word)}</b> = “${esc(d.english)}”</div><div class="pc">${esc(d.tags.map((t) => t.label).join(", "))}</div>`; }).join("") +
            (all[0].trick || all[0].enclitic ? `<p class="pn">${esc(L.describe(all[0], en).notes[0] || "")}</p>` : "") +
            (all.length > others.length + 1 ? `<p class="pn">+ ${all.length - others.length - 1} more possible ${all.length - others.length - 1 === 1 ? "form" : "forms"} (see full entry)</p>` : "") +
            (moved ? `<p class="pn">We picked the meaning that fits this sentence (<a href="${esc(TAGS_SOURCE.url)}" target="_blank" rel="noopener">how</a>).</p>` : "") + `</div>`;
        }
        return `<div class="pe"><div>${from}${formsHTML(hw, g.fam || (r.u ? null : r.e))}${hw.note ? ` <span class="pg">· ${esc(hw.note)}</span>` : ""}</div><div class="pg">${esc(mean.length > 140 ? mean.slice(0, 140) + "…" : mean)}</div>` +
          items.map((it) => { const d = L.describe(it, en); const sm = many ? "" : L.summary(it); return `<div class="pt"><b>${esc(word)}</b> = “${esc(d.english)}”</div><div class="pc">${esc(d.tags.map((t) => t.label).join(", "))}</div>${sm ? `<div class="pc ps">${esc(sm)}</div>` : ""}`; }).join("") +
          (g.items[0].trick || g.items[0].enclitic ? `<p class="pn">${esc(L.describe(g.items[0], en).notes[0] || "")}</p>` : "") +
          (g.items.length > items.length ? `<p class="pn">+ ${g.items.length - items.length} more possible ${g.items.length - items.length === 1 ? "form" : "forms"} (see full entry)</p>` : "") +
          (moved && g === groups[0] ? `<p class="pn">We picked the meaning that fits this sentence (<a href="${esc(TAGS_SOURCE.url)}" target="_blank" rel="noopener">how</a>).</p>` : "") + `</div>`;
      }).join("");
      if (groups.length > show.length) h += `<p class="pn">${groups.length - show.length} other possible ${groups.length - show.length === 1 ? "word" : "words"}</p>`;
      h += `</details>`;
    }
    h += `<div class="pa">${breakButton}<a class="btnlink" href="${wordHref(word)}" data-full="${esc(word)}">Full entry and tables</a></div>`;
    return h;
  }

  const setEngine = (e) => { en = e; };
  const setNames = (set) => { names = set; };
  const setExamples = (x) => { EXAMPLES = x; };
  root.VerbaPopup = { popHTML, meaning, form, readAs, couldBe, saveLabel, setEngine, setNames, setExamples };
  if (typeof module !== "undefined") module.exports = root.VerbaPopup;
})(typeof window !== "undefined" ? window : globalThis);
