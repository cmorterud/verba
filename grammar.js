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
  // What is special about a kind of noun, for a reader who knows no grammar words: what it looks like first, its grammar name last
  const IT_WORD = "It is an “it” word (neuter). So its subject form and its object form are always the same. ";
  const VAR_NOTE = {
    "2 1": "When you speak to someone, -us becomes -e: domine! (master!). That form is called the vocative.",
    "2 2": IT_WORD + "For several, both end in -a.",
    "2 3": "Its first form has no -us, like puer (boy). Some of these words lose their e in the other forms: ager (field), but agrī (of the field).",
    "2 4": "Its “of” form for one is often written with one i (-ī) instead of two (-iī).",
    "2 5": "Two of its forms end in a single -ī: fīlī! (son!) and fīlī (of the son).",
    "3 2": IT_WORD + "For several, both end in -a.",
    "3 3": "For several, its “of” form ends in -ium instead of -um, like cīvium (of the citizens). Grammar books call this an “i-stem”, because of the extra i.",
    "3 4": IT_WORD + "It also has an extra i in some endings: -ī for “by, with, from, in”, -ia for several (subject and object), and -ium for “of” several. Grammar books call this an “i-stem”.",
    "4 2": IT_WORD + "They end in -ū for one and -ua for several.",
  };
  const CASE_SHORT = { NOM: "subject", GEN: "of", DAT: "to, for", ACC: "object", ABL: "by, with, from", VOC: "speaking to", LOC: "at, in (place)" };
  const CASE_NAME = { NOM: "Nominative", GEN: "Genitive", DAT: "Dative", ACC: "Accusative", ABL: "Ablative", VOC: "Vocative", LOC: "Locative" };

  const isGreek = (e) => (e.a.which === "1" && +e.a.var >= 6) || (e.a.which === "2" && +e.a.var >= 6) || (e.a.which === "3" && +e.a.var >= 6);

  // The note on a noun's or an adjective's endings: { name, text, link (its chart), lesson (the lesson on it) }. In plain words, as the
  // lessons put it: subject form, “of” form, “he” word. A grammar name comes after what it means
  function declInfo(en, e, x) {
    if (e.pos === "ADJ" && x && x.a && (x.a.comp === "COMP" || x.a.comp === "SUPER")) {
      return x.a.comp === "COMP"
        ? { name: "The “more …” form (comparative)", text: "With a “he” or “she” word it ends in -ior: melior (better). With an “it” word it ends in -ius: melius. Its other endings are 3rd declension endings.", link: "declensions-adj" }
        : { name: "The “most …” or “very …” form (superlative)", text: "It often ends in -issimus, -errimus or -illimus. Its endings change the way those of bonus, bona, bonum (good) do.", link: "declensions-adj" };
    }
    if (e.pos === "N") {
      const w = e.a.which;
      if (!ORD[w]) return { name: "It never changes", text: "This word has only one form, whatever its job in the sentence. Grammar books call it “indeclinable”.", link: "" };
      const gen = en.formsSplit(e, (x) => x.pos === "N" && x.a.case === "GEN" && x.a.num === "S", 1)[0];
      const genForm = gen ? gen.s + gen.e : "", end = LatinEngine.norm(GEN_SHOW[w]).replace(/^-/, "");
      const how = genForm && LatinEngine.norm(genForm).endsWith(end) ? `How to tell: look at its “of” form, ${genForm}. It ends in ${GEN_SHOW[w]}, as in every ${ORD[w]} declension word.` : "";
      const parts = [how, VAR_NOTE[w + " " + e.a.var] || "", isGreek(e) ? "Some of its forms for one keep their Greek endings. Its forms for several are the usual ones." : ""].filter(Boolean);
      return { name: ORD[w] + " declension" + (isGreek(e) ? ", from Greek" : ""), text: parts.join(" "), link: "declensions-" + w, lesson: "declensions" };
    }
    if (e.pos === "ADJ") {
      const w = e.a.which, v = e.a.var;
      if (w === "1") return { name: "Describing word, 1st and 2nd declension", text: "Its ending changes to match the noun it describes, like bonus (good). With a “he” word it uses 2nd declension endings: bonus. With a “she” word it uses 1st declension endings: bona. With an “it” word it uses 2nd declension endings again: bonum." + (v === "3" || v === "4" ? " Two of its forms for one are different: “of” ends in -īus, and “to, for” ends in -ī." : ""), link: "declensions-adj", lesson: "describing-words" };
      if (w === "3") {
        // how many subject forms it has for one: ingēns; fortis, forte; ācer, ācris, ācre
        const forms = { 1: "It has one subject form for “he”, “she” and “it” words, like ingēns (huge). ", 2: "It has two subject forms. One is for “he” and “she” words, like fortis (strong). The other is for “it” words, like forte. ", 3: "It has three subject forms, like ācer (sharp): ācer with a “he” word, ācris with a “she” word and ācre with an “it” word. " }[v] || "";
        return { name: "Describing word, 3rd declension", text: "It always uses 3rd declension endings, whatever noun it describes. " + forms + "Some of its endings have an extra i: -ī for “by, with, from, in”, -ium for “of” several, and -ia for several “it” words.", link: "declensions-adj", lesson: "describing-words" };
      }
      if (w === "0") return { name: "A “more …” or “most …” form", text: "-ior and -ius mean “more …”, with 3rd declension endings. -issimus means “most …”, and its endings change the way those of bonus (good) do.", link: "declensions-adj" };
      return { name: "Describing word, from Greek", text: "Some of its forms keep their Greek endings.", link: "declensions-adj" };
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
