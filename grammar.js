// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Declension guidance, reference charts and the ending finder. Uses LatinEngine.
(function (root) {
  "use strict";
  const ORD = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };
  const GEN_SHOW = { 1: "-ae", 2: "-ī", 3: "-is", 4: "-ūs", 5: "-eī" };
  const GENDER_NOTE = {
    1: "Usually feminine. A few nouns for men are masculine: agricola (farmer), nauta (sailor), poēta (poet).",
    2: "Nouns ending in -us or -er are usually masculine. Nouns ending in -um are neuter.",
    3: "Can be any gender, so learn the gender with each word.",
    4: "Usually masculine. Nouns ending in -ū are neuter; manus (hand) and domus (house) are feminine.",
    5: "Usually feminine. diēs (day) is usually masculine.",
  };
  const VAR_NAME = {
    "2 2": "neuter", "2 3": "-er type", "2 4": "-ius/-ium type", "2 5": "-ius type, like fīlius",
    "3 1": "consonant stem", "3 2": "consonant stem, neuter", "3 3": "i-stem", "3 4": "i-stem, neuter",
    "4 2": "neuter",
  };
  const VAR_NOTE = {
    "2 1": "When you speak to someone (the vocative), it ends in -e: domine! (master!).",
    "2 2": "It is neuter, so it looks the same as subject (nominative) and object (accusative). In the plural both end in -a.",
    "2 3": "Its first form has no -us (puer, ager). Some of these words, like ager, drop the e in the other forms (agrī).",
    "2 4": "The \"of\" form (genitive singular) is often spelled with one i (-ī) instead of two (-iī).",
    "2 5": "Two forms end in a single -ī: fīlī! (son!) and fīlī (of the son).",
    "3 2": "It is neuter, so it looks the same as subject (nominative) and object (accusative). In the plural both end in -a.",
    "3 3": "It is an \"i-stem\": its \"of\" form in the plural (genitive) ends in -ium instead of -um.",
    "3 4": "It is a neuter \"i-stem\", so it has an extra i in three places: -ī (ablative singular), -ia (nominative and accusative plural) and -ium (genitive plural).",
    "4 2": "It is neuter, so it looks the same as subject (nominative) and object (accusative): -ū for one, -ua for several.",
  };
  const CASE_SHORT = { NOM: "subject", GEN: "of", DAT: "to, for", ACC: "object", ABL: "by, with, from", VOC: "speaking to", LOC: "at, in (place)" };
  const CASE_NAME = { NOM: "Nominative", GEN: "Genitive", DAT: "Dative", ACC: "Accusative", ABL: "Ablative", VOC: "Vocative", LOC: "Locative" };

  const isGreek = (e) => (e.a.which === "1" && +e.a.var >= 6) || (e.a.which === "2" && +e.a.var >= 6) || (e.a.which === "3" && +e.a.var >= 6);

  function declInfo(en, e, x) {
    if (e.pos === "ADJ" && x && x.a && (x.a.comp === "COMP" || x.a.comp === "SUPER")) {
      return x.a.comp === "COMP"
        ? { name: "Comparative adjective (3rd declension)", text: "This is the \"more ___\" form. Masculine and feminine end in -ior (melior). Neuter ends in -ius (melius). Its other endings are 3rd declension.", link: "declensions-adj" }
        : { name: "Superlative adjective (1st/2nd declension)", text: "This is the \"most ___\" or \"very ___\" form (-issimus, -errimus, -illimus). It takes the same endings as bonus, bona, bonum.", link: "declensions-adj" };
    }
    if (e.pos === "N") {
      const w = e.a.which;
      if (!ORD[w]) return { name: "Indeclinable", text: "This word never changes its ending.", link: "" };
      const key = w + " " + e.a.var;
      const label = ORD[w] + " declension" + (isGreek(e) ? " (Greek type)" : VAR_NAME[key] ? " (" + VAR_NAME[key] + ")" : "");
      const gen = en.formsSplit(e, (x) => x.pos === "N" && x.a.case === "GEN" && x.a.num === "S", 1)[0];
      let how = "";
      if (gen) {
        const genForm = gen.s + gen.e;
        how = "How to tell: look at the second word of its dictionary form, " + genForm + ". The ending " + GEN_SHOW[w] + " there means " + ORD[w] + " declension.";
      }
      const parts = [how, VAR_NOTE[key] || "", isGreek(e) ? "Borrowed from Greek, so some singular forms keep Greek endings. The plural is regular." : ""].filter(Boolean);
      return { name: label, text: parts.join(" "), link: "declensions-" + w };
    }
    if (e.pos === "ADJ") {
      const w = e.a.which, v = e.a.var;
      if (w === "1") return { name: "1st/2nd declension adjective", text: "It changes its ending to match the noun it describes. With a “he” word it uses 2nd declension endings, like dominus. With a “she” word it uses 1st declension endings, like rosa. With an “it” word it uses 2nd declension endings, like bellum.", link: "declensions-adj" };
      if (w === "3") {
        // how many subject forms it has for one: ingēns; fortis, forte; ācer, ācris, ācre
        const forms = { 1: "Its subject form (nominative) is the same with “he”, “she” and “it” words: ingēns (huge). ", 2: "It has two subject forms (nominative). One is for “he” and “she” words: fortis (strong). The other is for “it” words: forte. ", 3: "It has three subject forms (nominative): ācer (sharp) with a “he” word, ācris with a “she” word, ācre with an “it” word. " }[v] || "";
        return { name: "3rd declension adjective", text: "It always uses 3rd declension endings, whatever noun it describes. " + forms + "Some of its endings have an extra i: -ī for “by, with, from, in” (ablative singular), -ium for “of” several (genitive plural), and -ia for several “it” words (neuter plural).", link: "declensions-adj" };
      }
      if (w === "0") return { name: "Comparative or superlative form", text: "-ior and -ius mean \"more ___\", with 3rd declension endings. -issimus means \"most ___\", with the same endings as bonus.", link: "declensions-adj" };
      return { name: "Adjective (Greek type)", text: "This adjective is borrowed from Greek and keeps some Greek endings.", link: "declensions-adj" };
    }
    return null;
  }

  // ---- reference charts ----
  const NOUN_EX = {
    1: [["rosa", "1", "1", "rose"]],
    2: [["dominus", "2", "1", "master"], ["puer", "2", "3", "boy"], ["bellum", "2", "2", "war"]],
    3: [["rex", "3", "1", "king"], ["corpus", "3", "2", "body"]],
    "3i": [["civis", "3", "3", "citizen"], ["mare", "3", "4", "sea"]],
    4: [["manus", "4", "1", "hand"], ["cornu", "4", "2", "horn"]],
    5: [["res", "5", "1", "thing"]],
  };
  const ADJ_EX = [["bonus", "1", "1", "good"], ["fortis", "3", "2", "strong, brave"], ["ingens", "3", "1", "huge"]];

  function findEntry(en, word, pos, w, v) {
    const r = en.analyze(word).find((r) => r.e && r.e.pos === pos && r.e.a.which === w && r.e.a.var === v);
    return r ? r.e : null;
  }
  function cellsFor(en, e, cas, num) {
    let r = en.formsSplit(e, (x) => x.pos === "N" && x.a.case === cas && x.a.num === num, 1);
    return r;
  }
  function examples(en, key) {
    return (NOUN_EX[key] || []).map(([w, a, b, gl]) => ({ word: w, gloss: gl, e: findEntry(en, w, "N", a, b) })).filter((x) => x.e);
  }
  function nounChart(en, key) {
    const ex = examples(en, key);
    const cases = ["NOM", "GEN", "DAT", "ACC", "ABL", "VOC"];
    return ["S", "P"].map((num) => ({
      title: num === "S" ? "Singular" : "Plural",
      cols: ex.map((x) => ({ word: x.word, gloss: x.gloss, gender: x.e.a.gender })),
      rows: cases.map((c) => ({ c, name: CASE_NAME[c], short: CASE_SHORT[c], cells: ex.map((x) => cellsFor(en, x.e, c, num)) })),
    }));
  }
  function summary(en) {
    // one main example per declension; endings only
    const main = { 1: NOUN_EX[1][0], 2: NOUN_EX[2][0], 3: NOUN_EX[3][0], 4: NOUN_EX[4][0], 5: NOUN_EX[5][0] };
    const ents = Object.entries(main).map(([d, [w, a, b]]) => [d, findEntry(en, w, "N", a, b)]);
    const cases = ["NOM", "GEN", "DAT", "ACC", "ABL"];
    return ["S", "P"].map((num) => ({
      title: num === "S" ? "Singular" : "Plural",
      rows: cases.map((c) => ({
        c,
        name: CASE_NAME[c],
        ends: ents.map(([d, e]) => {
          if (!e) return "";
          const f = cellsFor(en, e, c, num)[0];
          if (!f) return "";
          return f.e ? "-" + f.e : "(varies)";
        }),
      })),
      heads: ents.map(([d, e]) => ({ d, word: main[d][0] })),
    }));
  }
  function adjEntries(en) {
    return ADJ_EX.map(([w, a, b, gl]) => ({ word: w, gloss: gl, e: findEntry(en, w, "ADJ", a, b) })).filter((x) => x.e);
  }

  // ---- ending finder ----
  function allExamples(en) {
    if (en._declEx) return en._declEx;
    const out = [];
    for (const k of ["1", "2", "3", "3i", "4", "5"]) for (const x of examples(en, k)) out.push(Object.assign({ kind: "N" }, x));
    for (const x of adjEntries(en)) out.push(Object.assign({ kind: "ADJ" }, x));
    return (en._declEx = out);
  }
  function findEnding(en, q, rare) {
    const end = LatinEngine.norm(q.replace(/^[-\s]+/, ""));
    if (!end) return { end, rows: [] };
    const rows = [];
    for (const x of allExamples(en)) {
      const e = x.e;
      const hits = new Map();
      const add = (y, stem, common) => {
        const form = stem + y.end;
        const label = CASE_NAME[y.a.case] + " " + (y.a.num === "S" ? "singular" : "plural");
        const k = form + "|" + label;
        if (!hits.has(k)) hits.set(k, { form, s: stem, e: y.end, label, case: y.a.case, genders: new Set(), common });
        const g = e.pos === "ADJ" ? y.a.gender : null;
        if (g) (g === "C" ? ["M", "F"] : g === "X" ? ["M", "F", "N"] : [g]).forEach((z) => hits.get(k).genders.add(z));
      };
      const pos = e.pos;
      const cases = ["NOM", "GEN", "DAT", "ACC", "ABL", "VOC"].concat(LatinEngine.locOk(e) ? ["LOC"] : []);
      for (const c of cases) for (const num of ["S", "P"]) for (const gd of pos === "ADJ" ? ["M", "F", "N"] : [null]) {
        const okG = (y) => !gd || y.a.gender === gd || y.a.gender === "X" || (y.a.gender === "C" && gd !== "N");
        const pred = (y) => y.pos === pos && y.a.case === c && y.a.num === num && okG(y) && (pos !== "ADJ" || y.a.comp === "POS");
        // the standard forms shown in the charts
        for (const f of en.formsSplit(e, pred, 1)) if (f.e === end) add(Object.assign({}, f.x, { a: Object.assign({}, f.x.a, { gender: gd || f.x.a.gender }) }), f.s, true);
        if (rare) for (const y of en.inflFor(e, pred)) if (y.end === end) add(Object.assign({}, y, { a: Object.assign({}, y.a, { gender: gd || y.a.gender }) }), en.keyStem(e, y.key), false);
      }
      if (hits.size) {
        const info = declInfo(en, e);
        rows.push({ word: x.word, gloss: x.gloss, decl: info ? info.name : "", link: info ? info.link : "", kind: x.kind, hits: [...hits.values()] });
      }
    }
    return { end, rows };
  }

  root.LatinGrammar = { declInfo, nounChart, summary, adjEntries, findEnding, CASE_NAME, CASE_SHORT, ORD, GEN_SHOW, GENDER_NOTE };
  if (typeof module !== "undefined") module.exports = root.LatinGrammar;
})(typeof window !== "undefined" ? window : globalThis);
