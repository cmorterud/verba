// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// A dictionary lookup drawn as HTML: the cards, parses, labels and tables the Dictionary view shows.
// Shared by the page (app.js) and the page generator (tools/site/build.js), which writes the same
// HTML into each word page, so the page looks the same before and after its script runs.
(function (root) {
  const S = root.VerbaSite || require("./site.js");
  const L = root.LatinEnglish || require("./english.js");
  const G = root.LatinGrammar || require("./grammar.js");
  const norm = (root.LatinEngine || require("./engine.js")).norm;
  const { esc, routeURL, slugWord } = S;
  const wordHref = (w) => routeURL(slugWord(w));
  let en = null;
  // the grammar labels drawn so far: a label button's data-chip is its index here (the page's tooltips read it)
  const chips = [];

  const CASES = { NOM: "Nominative", VOC: "Vocative", GEN: "Genitive", DAT: "Dative", ACC: "Accusative", ABL: "Ablative", LOC: "Locative" };

  function displayForm(r) {
    if (r.u) return r.u.orig;
    if (r.direct) return r.e.stems[{ POS: 0, COMP: 1, SUPER: 2 }[r.direct.comp] || 0] || r.e.stems[0];
    return (r.stem || "") + (r.ending || "") + (r.pack || "");
  }
  function headword(r) {
    if (r.u) return { text: r.u.orig, note: { N: "noun", V: "verb", PRON: "pronoun", ADJ: "adjective", NUM: "Roman numeral" }[r.u.pos] || "" };
    return en.dictionaryForm(r.e, r.x);
  }
  // A dictionary word's forms, each with what it says: "meditor “I meditate”, meditari “to meditate”, meditatus
  // sum “I meditated”". why: add the button that explains why there are several.
  const WHY = { N: "forms-noun", V: "forms-verb" };
  function formsHTML(hw, e, why) {
    const forms = e ? L.headForms(hw, e, en) : [];
    if (!forms.length) return `<b lang="la">${esc(hw.text)}</b>`;
    return forms.map((f) => `<b lang="la">${esc(f.text)}</b> ${f.english ? `“${esc(f.english)}”` : `(${esc(f.use)})`}`).join(", ") +
      (why ? `. ${(root.VerbaBreakdown || require("./breakdown.js")).termButton(WHY[e.pos] || "forms-gender", `Why ${forms.length} forms?`)}` : "");
  }
  function cleanMean(m) {
    return m.replace(/\s+/g, " ").trim();
  }
  function badges(f) {
    const out = [];
    if (f.freq && L.FREQ[f.freq]) out.push(L.FREQ[f.freq]);
    if (f.age && f.age !== "X" && L.AGE[f.age]) out.push(L.AGE[f.age]);
    return out.map((b) => `<span class="badge">${esc(b)}</span>`).join("");
  }

  // Which matches to show up front. Close scores always; also any other part of speech that is not rare,
  // since e.g. tantum the adverb ("only") and tantum the adjective ("so great") are different words.
  const posOfGroup = (g) => { const r = g.items[0]; return r.u ? r.u.pos : (g.fam || r.e).pos; };
  const freqOfGroup = (g) => { const r = g.items[0]; return (r.u ? r.u.f : (g.fam || r.e).f).freq; };
  function shownGroups(groups) {
    if (!groups.length) return [];
    const top = groups[0].best, seenPos = new Set([posOfGroup(groups[0])]);
    return groups.filter((g, i) => {
      if (i === 0 || g.best >= top - 22) { seenPos.add(posOfGroup(g)); return true; }
      const r = g.items[0];
      const plain = g.items.some((x) => !x.enclitic && !x.trick && !(x.x && x.x.pos === "VPAR"));
      const p = posOfGroup(g);
      if (plain && "ABCD".includes(freqOfGroup(g)) && !seenPos.has(p)) { seenPos.add(p); return true; }
      return false;
    });
  }
  function groupResults(res) {
    const groups = new Map();
    for (const r of res) {
      const fam = r.e && r.e.family;
      const k = r.u ? "u|" + r.u.mean + r.u.pos : fam ? "f|" + fam.id : "e|" + r.e.id;
      if (!groups.has(k)) groups.set(k, { key: k, best: r.score, items: [], fam: fam || null });
      const g = groups.get(k);
      // family members (relative, interrogative...) give the same parse several times: keep one
      const sig = (x) => (x.x ? x.x.pos + JSON.stringify(x.x.a) : JSON.stringify(x.direct || "")) + (x.enclitic ? x.enclitic.text : "");
      if (fam && g.items.some((o) => sig(o) === sig(r))) continue;
      g.items.push(r);
    }
    // merge duplicate dictionary entries that share headword and meaning
    const merged = new Map();
    for (const g of groups.values()) {
      const r = g.items[0];
      const k2 = r.u || g.fam ? g.key : headword(r).text + "|" + r.e.mean + "|" + r.e.pos;
      if (!merged.has(k2)) merged.set(k2, g);
      else {
        const m = merged.get(k2);
        for (const it of g.items) {
          const sig = JSON.stringify(it.x ? it.x.a : it.direct) + (it.enclitic ? it.enclitic.text : "");
          if (!m.items.some((o) => JSON.stringify(o.x ? o.x.a : o.direct) + (o.enclitic ? o.enclitic.text : "") === sig)) m.items.push(it);
        }
      }
    }
    return [...merged.values()].sort((a, b) => b.best - a.best);
  }

  // A word's readings, with those that differ only in case put together: [[nominative, accusative], [ablative]...].
  // Alike means every label the reader sees is the same. Each list stands where its first reading stood.
  const caseOf = (r) => (r.u ? r.u.a : r.x ? r.x.a : {}).case;
  function byCase(items) {
    const lists = [];
    for (const r of items) {
      const c = caseOf(r), d = L.describe(r, en);
      const key = L.hasJob(c) ? JSON.stringify([r.u ? r.u.mean : r.e.id, d.tags.map((t) => t.key).filter((k) => k !== c), r.enclitic && r.enclitic.text, r.trick && [r.trick.kind, r.trick.form], !!r.genComp]) : null;
      const same = lists.filter((l) => key && l.key === key);
      // the very same line again (two rules of the grammar can give one form): once is enough
      if (same.some((l) => l.rs.some((o, i) => caseOf(o) === c && l.english[i] === d.english))) continue;
      const to = same.find((l) => !l.rs.some((o) => caseOf(o) === c));
      if (to) { to.rs.push(r); to.english.push(d.english); } else lists.push({ key, rs: [r], english: [d.english] });
    }
    return lists.map((l) => l.rs);
  }

  // rs: one reading, or several that differ only in case
  function parseHTML(word, rs, open) {
    const r = rs[0], many = rs.length > 1;
    const d = many ? L.describeCases(rs, en) : L.describe(r, en);
    const sum = many ? d.summary : L.summary(r);
    const english = many ? d.english : d.english ? [d.english] : [];
    const isVerb = r.x ? ["V", "VPAR", "SUPINE"].includes(r.x.pos) : r.u ? r.u.pos === "V" : false;
    const chip = (r, t) => { chips.push({ r, key: t.key }); return `<button type="button" class="chip" data-chip="${chips.length - 1}" aria-haspopup="dialog">${esc(t.label)}</button>`; };
    const tags = d.tags.map((t) => chip(r, t)).join("");
    const jobs = many ? `<ul class="jobs">${d.jobs.map((j) => `<li>${chip(j.r, j.tag)} <span>${esc(j.say)}${j.english ? `: <q>${esc(j.english)}</q>` : ""}</span></li>`).join("")}</ul>` : "";
    const learn = `<p class="note" style="margin:6px 0 2px">Tap any label above to see the other choices. <a class="learn" href="${routeURL("declensions-" + (isVerb ? "verbs" : "nouns"))}">How to read these labels</a></p>`;
    const dl = d.tags.length ? `<dl class="terms">${d.tags.map((t) => `<dt>${esc(t.cat)}</dt><dd><b>${esc(t.label)}</b>: ${esc(t.help)}</dd>`).join("")}</dl>${learn}` : "";
    const cmp = L.compare(r, en);
    const cmpHTML = cmp ? `<details class="ex2"><summary>Compare with the other tenses</summary><div class="scroll"><table class="cmp"><tbody>${cmp.rows.map((x) => `<tr${x.current ? ' class="cur"' : ""}><th>${esc(x.tense)}</th><td>${esc(x.s)}<span class="end">${esc(x.e)}</span></td><td><q>${esc(x.english)}</q></td></tr>`).join("")}</tbody></table></div>${cmp.other ? `<p class="note">Same tense, ${esc(cmp.other.voice)}: ${esc(cmp.other.s)}<span class="end">${esc(cmp.other.e)}</span> = <q>${esc(cmp.other.english)}</q></p>` : ""}</details>` : "";
    const expl = dl ? (open ? `<div class="terms-box">${dl}</div>` : `<details class="ex2"><summary>What do these labels mean?</summary>${dl}</details>`) : "";
    return `<div class="parse">
      <div class="tr"><b>${esc(word)}</b>${english.length ? " = " + english.map((t) => `<q>${esc(t)}</q>`).join(" or ") : ""}</div>
      ${tags ? `<div class="chips">${tags}</div>` : ""}
      ${sum ? `<p class="plain"><span>In plain English:</span> ${esc(sum)}</p>` : ""}
      ${jobs}
      ${expl}
      ${cmpHTML}
      ${d.notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}
    </div>`;
  }

  const SENSE = { REL: "Describing (who, which, that)", INTERR: "Asking (who? what?)", INDEF: "Anyone in general (any, some, whoever)", ADJECT: "With a noun (which? what? any)", DEMONS: "Pointing (this, that)", PERS: "Personal", REFLEX: "Pointing back (himself, herself)", INTENS: "For emphasis (-self)", X: "" };
  function sensesHTML(F) {
    return `<ul class="senses">${F.senses.map((x) => `<li>${SENSE[x.kind] ? `<b>${esc(SENSE[x.kind])}:</b> ` : ""}${esc(x.mean)}</li>`).join("")}</ul>`;
  }
  const entryById = (id) => en.entries[id] || (en.familyById && en.familyById.get(id));
  function cardHTML(word, g, gi) {
    const r = g.items[0];
    const E = g.fam || r.e;
    const hw = g.fam ? en.dictionaryForm(g.fam) : headword(r);
    const f = r.u ? r.u.f : E.f;
    const mean = r.u ? r.u.mean : E.mean;
    const canTable = !r.u && !E.derived && ["N", "ADJ", "V", "PRON", "PACK", "NUM"].includes(E.pos);
    const nominalCard = canTable && E.pos !== "V";
    // forms to highlight: the word without any attached ending (-que, -ne...)
    const hitForms = [...new Set(g.items.filter((it) => it.x).map((it) => norm((it.stem || "") + (it.ending || "") + (it.pack || ""))))].join("|") || norm(word);
    const openChart = nominalCard && gi === 0;
    const items = g.items.slice().sort((a, b) => b.score - a.score);
    const di = !r.u && (r.e.pos === "N" || r.e.pos === "ADJ") ? G.declInfo(en, r.e, r.x) : null;
    // the heading is the first form; the line under it says what each of the forms means
    const several = !r.u && L.headForms(hw, E, en).length > 1;
    const formsLine = several ? `<p class="hforms">Dictionary forms: ${formsHTML(hw, E, true)}</p>` : "";
    const declLine = di ? `<p class="decl"><b>${esc(di.name)}.</b> ${esc(di.text).replace(/(^|[\s“(])-(?=\p{L})/gu, "$1-\u2060")}${di.link ? ` <a href="${routeURL(di.link)}">See the chart</a>` : ""}${di.lesson ? ` · <a href="lessons/${di.lesson}/">${di.lesson === "declensions" ? "What is a declension?" : "Lesson: two kinds of describing word"}</a>` : ""}</p>` : "";
    return `<article class="card">
      <div class="top">${norm(hw.text.split(/[ ,/]/)[0]) !== norm(word) ? `<span class="posn">from</span>` : ""}<h2 class="hw" lang="la">${esc(several ? hw.forms[0].text : hw.text)}</h2>${hw.note ? `<span class="posn">${esc(hw.note)}</span>` : ""}${badges(f)}</div>
      ${formsLine}
      ${g.fam ? sensesHTML(g.fam) : `<p class="mean">${esc(cleanMean(mean))}</p>`}
      ${declLine}
      ${openChart ? `<details class="forms" open data-done="1" data-e="${E.id}"><summary>All forms of ${esc(hw.text.split(",")[0])}</summary><div>${tableHTML(E, hitForms, word)}</div></details>` : ""}
      ${byCase(items).map((rs, i) => parseHTML(word, rs, i === 0 && gi < 2)).join("")}
      ${canTable && !openChart ? `<details class="forms" data-e="${E.id}" data-w="${esc(hitForms)}"><summary>Show all forms</summary><div></div></details>` : ""}
    </article>`;
  }


  function tipHTML(c) {
    const o = L.options(c.r, c.key, en);
    if (!o) return "";
    const rows = o.items.map((it) => `<tr${it.current ? ' class="cur"' : ""}><th>${esc(it.label)}${it.current ? ' <span class="this">this word</span>' : ""}</th><td>${it.form ? `<a class="cellw" href="${wordHref(it.form.s + it.form.e + (it.form.t || ""))}" data-w="${esc(it.form.s + it.form.e + (it.form.t || ""))}">${esc(it.form.s)}<span class="end">${esc(it.form.e)}</span>${esc(it.form.t || "")}</a>` : `<span class="g">—</span>`}</td><td class="g">${esc(it.help)}</td></tr>`).join("");
    return `<button type="button" class="px" data-tipclose aria-label="Close">×</button>
      <h3>${esc(o.label)}</h3><p class="tmean">${esc(o.help)}</p>
      ${rows ? `<p class="tsub">${esc(o.title)}. The choices, with this word's form:</p><div class="scroll"><table class="topts"><tbody>${rows}</tbody></table></div>` : ""}
      ${o.note ? `<p class="pn">${esc(o.note)}</p>` : ""}`;
  }

  const COLNAME = { "Masc.": "masculine", "Fem.": "feminine", "Neut.": "neuter", Singular: "singular", Plural: "plural" };
  const FORM_NAME = { NOM: "the subject form (nominative)", GEN: "the “of” form (genitive)", DAT: "the “to, for” form (dative)", ACC: "the object form (accusative)", ABL: "the “by, with, from, in” form (ablative)", VOC: "the form for calling someone (vocative)", LOC: "the “at” form, for a place (locative)" };
  const WITH = { "Masc.": "“he”", "Fem.": "“she”", "Neut.": "“it”" };
  const orList = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " or " + a[a.length - 1] : a[0] || "");
  // What the highlighted word can be, in plain words: "can be, for one, the “of” form (genitive); for several, the subject form (nominative)"
  function hitsSay(hits) {
    const can = hits.length > 1 ? "can be" : "is";
    if (!hits.every((h) => h.c && h.num)) return `${can} ${esc(orList(hits.map((h) => (h.c || / form$/.test(h.label) ? "the " : "") + h.label)))}`;
    let n = 0;
    const nums = [["singular", "for one"], ["plural", "for several"]].map(([k, name]) => {
      const by = new Map();
      for (const h of hits) if (h.num === k) by.set(h.c, [...(by.get(h.c) || []), h.g]);
      const list = [...by].map(([c, g]) => FORM_NAME[c] + (g[0] && g.length < 3 ? ` with ${g[0] === "“it”" ? "an" : "a"} ${orList(g)} word` : ""));
      n += list.length;
      return list.length ? [name, esc(orList(list))] : null;
    }).filter(Boolean);
    return n === 1 ? `is ${nums[0][1]}, ${nums[0][0]}` : "can be, " + nums.map((x) => x.join(", ")).join("; ");
  }
  // w: the form to highlight (normalized); may be a "|"-separated list of forms
  // word: the word as the reader typed it, if it is one of those forms
  function tableHTML(e, w, word) {
    const secs = en.table(e);
    if (!secs.length) return `<p class="note">No table available for this word.</p>`;
    const targets = new Set(String(w || "").split("|").filter(Boolean));
    const nominal = ["N", "ADJ", "PRON", "PACK", "NUM"].includes(e.pos);
    const hits = [];
    let as = ""; // the word as the table spells it
    const html = secs.map((s) => {
      const sec = /^(Singular|Plural)$/.test(s.title) ? s.title.toLowerCase() : "";
      return `<h4>${esc(s.title)}</h4><div class="scroll"><table class="ftab"><thead><tr>${s.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((row) => {
        const rowName = CASES[row[0]] || row[0];
        return `<tr><th>${esc(rowName)}</th>${row.slice(1).map((vs, i) => {
          const colName = s.cols[i + 1] || "";
          const label = nominal
            ? [rowName.toLowerCase(), sec || (COLNAME[colName] || colName.toLowerCase()), sec ? COLNAME[colName] || colName.toLowerCase() : ""].filter(Boolean).join(" ")
            : [s.title.trim(), rowName, colName].filter(Boolean).join(", ");
          const hit = (vs || []).some((v) => targets.has(norm(v.s + v.e + (v.t || ""))) || targets.has(norm(v.s + v.e)));
          if (hit) { hits.push({ label, c: FORM_NAME[row[0]] ? row[0] : "", num: sec || (COLNAME[colName] || ""), g: sec ? WITH[colName] || "" : "" }); as = as || vs.map((v) => v.s + v.e + (v.t || "")).find((t) => targets.has(norm(t))) || ""; }
          const inner = vs && vs.length ? vs.map((v) => `<a class="cellw" href="${wordHref(v.s + v.e + (v.t || ""))}" data-w="${esc(v.s + v.e + (v.t || ""))}">${esc(v.s)}${v.e ? `<span class="end">${esc(v.e)}</span>` : ""}${esc(v.t || "")}</a>`).join(" / ") : "—";
          return `<td${hit ? ' class="hit"' : ""} title="${esc(label)}">${inner}</td>`;
        }).join("")}</tr>`;
      }).join("")}</tbody></table></div>`;
    }).join("");
    const sumLine = hits.length ? `<p class="hitsum"><span class="hitkey"></span><b>${esc(word && targets.has(norm(word)) ? word : as || [...targets][0] || "")}</b> ${hitsSay(hits)}.</p>` : "";
    const key = `<p class="note">Your word is highlighted. The <span class="end">colored letters</span> are the endings. Tap any form to look it up.</p>`;
    return sumLine + html + key;
  }

  function suggestHTML(word, strong) {
    const s = en.suggest(word, { max: 6 });
    if (!s.length) return "";
    const btns = s.map((x) => {
      const r = x.best;
      const gloss = L.firstGloss(r.u ? r.u.mean : r.e.mean);
      const form = displayForm(r) || x.form;
      return `<button type="button" data-w="${esc(form)}"><b>${esc(form)}</b><i>${esc(gloss)}</i></button>`;
    }).join("");
    return `<div class="dym"><p>${strong ? `No Latin word matches <b>${esc(word)}</b>. Did you mean:` : "Did you mean one of these instead?"}</p><div class="sugg">${btns}</div></div>`;
  }

  function wordHTML(word, multi) {
    const res = en.analyze(word);
    let h = multi ? `<section class="word"><h3>${esc(word)}</h3>` : `<section class="word">`;
    if (!res.length) {
      h += suggestHTML(word, true) || `<div class="dym"><p>No Latin word matches <b>${esc(word)}</b>, and nothing close was found.</p></div>`;
      if (!multi) h += `<button type="button" class="link" data-en="${esc(word)}">Search the English meanings for "${esc(word)}" instead</button>`;
      return h + `</section>`;
    }
    const groups = groupResults(res);
    const top = groups[0].best;
    const main = shownGroups(groups);
    const rest = groups.filter((g) => !main.includes(g));
    const weak = top < 62 || groups.every((g) => g.items.every((r) => r.enclitic));
    if (weak) h += suggestHTML(word, false);
    h += main.map((g, i) => cardHTML(word, g, i)).join("");
    if (rest.length) {
      h += `<div class="restbox" hidden>${rest.map((g, i) => cardHTML(word, g, 9 + i)).join("")}</div>`;
      h += `<button type="button" class="more" data-more>Show ${rest.length} less likely ${rest.length === 1 ? "match" : "matches"}</button>`;
    }
    return h + `</section>`;
  }

  function englishHTML(q) {
    const res = en.searchEnglish(q, 30);
    if (!res.length) return `<div class="dym"><p>No dictionary meanings contain <b>${esc(q)}</b>. Try a simpler word, such as "love" rather than "loving".</p></div>`;
    return `<p class="note">Latin words whose meaning includes "${esc(q)}". Tap one to see it in full.</p>` + res.map((r) => {
      const hw = en.dictionaryForm(r.e);
      const look = hw.text.split(",")[0].trim();
      return `<button type="button" class="enrow" data-w="${esc(look)}"><b>${esc(hw.text)}</b> <span>${esc(hw.note)}</span><br>${esc(cleanMean(r.e.mean))}</button>`;
    }).join("");
  }


  // A perfect passive participle next to a form of esse is one verb, not an adjective with a case:
  // "facta sunt" = "they were made" (perfect passive), "locutus est" = "he spoke" (deponent).
  // Returns null, or { r: the participle's reading, a: the compound's grammar, aux, english, label }.
  const ESSE = {};
  [["IND", "PERF", ["sum", "es", "est", "sumus", "estis", "sunt"]], ["IND", "PLUP", ["eram", "eras", "erat", "eramus", "eratis", "erant"]],
    ["IND", "FUTP", ["ero", "eris", "erit", "erimus", "eritis", "erunt"]], ["SUB", "PERF", ["sim", "sis", "sit", "simus", "sitis", "sint"]],
    ["SUB", "PLUP", ["essem", "esses", "esset", "essemus", "essetis", "essent"]]].forEach(([mood, tense, fs]) =>
    fs.forEach((f, i) => { ESSE[f] = { mood, tense, person: String(i % 3 + 1), num: i < 3 ? "S" : "P" }; }));
  ESSE.esse = { mood: "INF", tense: "PERF" };
  const MOOD_W = { IND: "indicative", SUB: "subjunctive", INF: "infinitive" };
  const TENSE_W = { PERF: "perfect", PLUP: "pluperfect", FUTP: "future perfect" };
  const PERSON_W = { 1: "1st person", 2: "2nd person", 3: "3rd person" };
  // neighbors: [the word after, the word before], with .before = the word before that
  function compound(res, neighbors) {
    const fits = (rs, aux) => rs.find((it) => it.x && it.x.pos === "VPAR" && it.x.a.tense === "PERF" && !it.x.a.gerund && it.e && it.e.pos === "V" &&
        (aux.mood === "INF" ? ["NOM", "ACC"].includes(it.x.a.case) : it.x.a.case === "NOM" && it.x.a.num === aux.num));
    for (let k = 0; k < neighbors.length; k++) {
      const nb = neighbors[k];
      const aux = nb && ESSE[norm(nb)];
      if (!aux) continue;
      const r = fits(res, aux);
      if (!r) continue;
      // a form of esse before this word that already follows a participle belongs to that one
      if (k === 1 && neighbors.before && fits(en.analyze(neighbors.before), aux)) continue;
      const dep = r.e.a.kind === "DEP";
      const a = { mood: aux.mood, tense: aux.tense, voice: "PASSIVE", person: aux.person || "", num: aux.num || "", cum: r.x.a.cum };
      let english = L.verbPhrase(L.firstGloss(r.e.mean), a, dep);
      // the participle's gender says who: facta est = "she was made", factum est = "it was made"
      if (a.person === "3" && a.num === "S") english = english.replace(/^he\/she\/it/, { M: "he", F: "she", N: "it" }[r.x.a.gender] || "he/she/it");
      const label = [TENSE_W[a.tense], dep ? "" : "passive", MOOD_W[a.mood]].filter(Boolean).join(" ") + (a.person ? ", " + PERSON_W[a.person] + " " + (a.num === "S" ? "singular" : "plural") : "");
      return { r, a, aux: nb, english, label, deponent: dep };
    }
    return null;
  }

  root.VerbaLookup = {
    compound, isEsse: (w) => !!ESSE[norm(w)],
    setEngine(e) { en = e; },
    resetChips() { chips.length = 0; },
    chip: (i) => chips[i],
    wordHref, displayForm, headword, formsHTML, cleanMean, groupResults, shownGroups, entryById,
    byCase, wordHTML, englishHTML, tableHTML, tipHTML,
  };
  if (typeof module !== "undefined") module.exports = root.VerbaLookup;
})(typeof window !== "undefined" ? window : globalThis);
