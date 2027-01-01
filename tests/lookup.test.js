// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The dictionary lookup (engine.js, english.js, lookup.js over data.json): for forms readers
// meet all the time in the Vulgate, the Confessions and the Summa, the meaning shown first, as
// the word popup and the word pages show it. A change to the ranking (Engine.prototype.score),
// to the data or to the corrections (tools/corrections.json) that moves one of these fails here.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const EN = require(path.join(ROOT, "english.js"));
const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);

// The first match the popup shows (app.js popHTML): the best group's headword, and its best
// parse as a rough translation and grammar labels.
function first(word) {
  const groups = L.groupResults(en.analyze(word));
  if (!groups.length) return null;
  const g = groups[0];
  const r = g.items.slice().sort((a, b) => b.score - a.score)[0];
  const hw = g.fam ? en.dictionaryForm(g.fam) : L.headword(r);
  const d = EN.describe(r, en);
  return { head: hw.text, english: d.english, tags: d.tags.map((t) => t.label).join(", ") };
}

// [form, headword, the rough translation, words the grammar labels must include]
const FORMS = [
  // esse first: its forms collide with nouns (sitis "thirst") and other verbs (estis "you eat")
  ["sum", "sum, esse, fui, futurus", "I am"],
  // James 1:13 intentator (Greek apeirastos): missing from Whitaker, read as an imperative of intento "point"
  ["intentator", "intentator, intentatoris", "the one who cannot be tempted (as the subject)"],
  // Roman numerals in capitals (engine.js romanValue): "II" was read as "they", "III" had no reading at all
  ["XLVI", "XLVI", "46"],
  ["III", "III", "3"],
  ["ii", "is, ea, id", "they"],
  ["DI", "di", "the gods (as the subject)"],
  // what the Greek and Hebrew of the wisdom books showed to be wrong (tools/batch/greek_wisdom.sh)
  ["responsio", "responsio, responsionis", "the answer (as the subject)"],
  ["processio", "processio, processionis", "the going forth (as the subject)"],
  ["salutare", "salutare, salutaris", "the salvation (as the subject)"],
  ["meritum", "meritum, meriti", "the merit (as the subject)"],
  ["ubicumque", "ubicumque", "wherever"],
  ["suavis", "suavis, suave", ""],
  ["generis", "genus, generis", "of the kind"],
  ["fundatur", "fundo, fundare, fundavi, fundatus", ""],
  ["educere", "educo, educere, eduxi, eductus", "to lead out"],
  ["palus", "palus, pali", "the stake (as the subject)"],
  ["venialis", "venialis, veniale", "venial"],
  ["successive", "successive", "one after another"],
  ["comparatio", "comparatio, comparationis", "the comparison (as the subject)"],
  ["murenulas", "murenula, murenulae", "the small chains (as the object)"],
  // what the Greek New Testament showed to be wrong (tools/batch, the greek job)
  ["tentator", "tentator, tentatoris", "the tempter (as the subject)"],
  ["palam", "palam", ""],
  ["quandam", "quandam", "a certain"],
  ["rei", "res, rei", "of the thing"],
  ["statura", "statura, staturae", ""],
  ["traditor", "traditor, traditoris", "the betrayer (as the subject)"],
  ["existis", "existis", "you all went out (or: you all have gone out)"],
  ["fletus", "fletus, fletus", "the weeping (as the subject)"],
  ["incontaminatus", "incontaminatus, incontaminata, incontaminatum", ""],
  ["praedicator", "praedicator, praedicatoris", "the preacher (as the subject)"],
  ["denunciamus", "denuncio, denunciare, denunciavi, denunciatus", "we charge"],
  ["liber", "liber, libri", "the book (as the subject)"],
  ["Maria", "Maria, Mariae", "Mary (as the subject)"],
  ["pateretur", "patior, pati, passus sum", "he/she/it would suffer"],
  ["decidit", "decido, decidere, decidi", ""],
  ["genus", "genus, generis", "the kind (as the subject)"],
  ["nequis", "nequis", ""],
  ["pavit", "pasco, pascere, pavi, pastus", ""],
  ["dure", "dure, durius, durissime", "harshly"],
  ["maturius", "mature, maturius, maturissime", "sooner"],
  ["prius", "prius", "earlier"],
  ["prior", "prior, prius", "earlier / rather previous"],
  ["nequiores", "nequiores", ""],
  ["gentiliter", "gentiliter", "in the manner of the Gentiles"],
  ["Ianne", "Ianne", "Janne"],
  ["arbitror", "arbitror, arbitrari, arbitratus sum", "I think"],
  // vero "but, however" (Matthew 16:26), not the dative/ablative of verus "true", nor Whitaker's first meaning "yes"
  ["vero", "vero", "but"],
  ["Vero", "vero", "but"],
  // the word meant, not a rare one of the same form ("yields" in tools/corrections.json)
  ["mane", "mane", "in the morning"],
  ["hostium", "hostis, hostis", "of the enemies"],
  ["obviam", "obviam", null],
  ["partum", "partus, partus", "the birth (as the object)"],
  // Adam and Samaria, not the names Ada and Samarias
  ["Adam", "Adae, Adae", null],
  ["Samariam", "Samaria, Samariae", "Samaria (as the object)"],
  // with -que on the end, the same word as without it
  ["crevitque", "cresco, crescere, crevi, cretus", null],
  ["retulitque", "refero, referre, retuli, relatus", null],
  ["magisque", "magis", "and more"],
  ["opera", "opus, operis", "the works (as the subject)"],
  ["pedes", "pes, pedis", "the feet (as the subject)"],
  ["secundum", "secundum", "according to"],
  ["contra", "contra", "against"],
  ["magis", "magis", "more"],
  ["tantum", "tantum", "only"],
  ["quoque", "quoque", "also"],
  ["mi", "mi", "my"],
  // the plural in -os is the object, not an archaic nominative singular
  ["discipulos", "discipulus, discipuli", "the disciples (as the object)"],
  ["Iudaeorum", "Judaeus, Judaei", "of the Jews"],
  // the participle or the noun, not the rare supine ("to make", "to observe")
  ["factum", "facio, facere, feci, factus", "(having been) made"],
  ["conspectu", "conspectus, conspectus", null, "ablative"],
  ["Absalom", "Absalom", "Absalom"],
  // canere "to sing" (2 Chronicles 5:13), not caneo "to be white"; canentes "singing", not the adjective "gray"
  ["canere", "cano, canere, cani, canitus", "to sing"],
  ["canentes", "cano, canere, cani, canitus", "singing"],
  ["canebant", "cano, canere, cani, canitus", "they were singing"],
  ["es", "sum, esse, fui, futurus", "you are"],
  ["estis", "sum, esse, fui, futurus", "you all are"],
  ["sitis", "sum, esse, fui, futurus", "you all may be", "subjunctive"],
  ["sit", "sum, esse, fui, futurus", null, "subjunctive"],
  ["erat", "sum, esse, fui, futurus", "he/she/it was", "imperfect"],
  ["fuit", "sum, esse, fui, futurus", null, "perfect"],
  ["esse", "sum, esse, fui, futurus", "to be", "infinitive"],
  // -re: the infinitive before the 2nd-singular passive (= -ris) of the same verb
  ["dicere", "dico, dicere, dixi, dictus", "to say", "infinitive"],
  ["amare", "amo, amare, amavi, amatus", "to love", "infinitive"],
  ["facere", "facio, facere, feci, factus", "to make", "infinitive"],
  // a noun's own dictionary form beats a participle (patientia, not "suffering things")
  ["patientia", "patientia, patientiae", "the patience (as the subject)"],
  ["verbum", "verbum, verbi", "the word (as the subject)"],
  ["Verbum", "verbum, verbi", "the word (as the subject)"],
  ["Deus", "Deus, Dei", "God (as the subject)"],
  ["Dei", "Deus, Dei", "of God"],
  ["Domine", "dominus, domini", null, "vocative"],
  ["Iesus", "Jesus, Jesu", "Jesus (as the subject)"],
  ["Christus", "Christus, Christi"],
  ["gratia", "gratia, gratiae", null, "nominative"],
  ["plena", "plenus, plena, plenum", "full"],
  ["mulieribus", "mulier, mulieris", "to/for the women"],
  ["fructus", "fructus, fructus"],
  ["Pater", "pater, patris", "the father (as the subject)"],
  ["nomen", "nomen, nominis", "the name (as the subject)"],
  ["fiat", "fio, fieri, factus", "he/she/it may happen / become"],
  ["voluntas", "voluntas, voluntatis", "the will (as the subject)"],
  ["panem", "panis, panis", "the bread (as the object)"],
  ["da", "do, dare, dedi, datus", "(you) give!"],
  ["dimitte", "dimitto, dimittere, dimisi, dimissus", null, "imperative"],
  ["nobis", "nos", "to/for us"],
  ["lux", "lux, lucis", "the light (as the subject)"],
  ["caro", "caro, carnis", null, "nominative"],
  ["opus", "opus, operis", "the work (as the subject)"],
  ["misericordiam", "misericordia, misericordiae", null, "accusative"],
  ["dixit", "dico, dicere, dixi, dictus", null, "perfect"],
  ["ait", "aio, ait", "he/she/it says"],
  ["operatur", "operor, operari, operatus sum", null, "present"],
  ["caritas", "caritas, caritatis", "the charity (as the subject)"],
  ["fide", "fides, fidei", null, "ablative"],
  ["vitam", "vita, vitae", "the life (as the object)"],
  ["aeternam", "aeternus, aeterna, aeternum", "eternal"],
  ["hominem", "homo, hominis", null, "accusative"],
  ["qui", "qui / quis, quae / qua, quod / quid"],
  // an indefinite pronoun's gloss follows the form's gender: aliquid is "something", never "anyone"
  ["aliquid", "aliqui / aliquis, aliqua / aliquae, aliquid / aliquod", "something / anything"],
  ["aliquem", "aliqui / aliquis, aliqua / aliquae, aliquid / aliquod", "someone / anyone"],
  ["alicuius", "aliqui / aliquis, aliqua / aliquae, aliquid / aliquod", "of someone / anyone"],
  ["aliquis", "aliqui / aliquis, aliqua / aliquae, aliquid / aliquod", "someone / anyone"],
  ["quicquam", "quicquam", "anything"],
  ["quisquam", "quisquam", "anyone"],
  ["quiddam", "quiddam", "a certain thing"],
  // spellings the printed texts use: æ and œ, j and v, capitals
  ["cælum", "caelum, caeli", null, "nominative"],
  ["cæli", "caelum, caeli", "of the heaven"],
  ["Iustitia", "justitia, justitiae"],
  // the Summa's own vocabulary
  ["videtur", "video, videre, vidi, visus", null, "passive"],
  ["respondeo", "respondeo, respondere, respondi, responsus", "I answer"],
  ["dicendum", "dico, dicere, dixi, dictus", null, "gerundive"],
  ["ergo", "ergo", "therefore"],
  ["praeterea", "praeterea", "besides"],
  ["anima", "anima, animae", "the soul / life (as the subject)"],
  ["essentia", "essentia, essentiae", "the essence (as the subject)"],
  ["veritas", "veritas, veritatis", "the truth (as the subject)"],
  // the Biblical and Church sense first (tools/corrections.json)
  ["Ave", "ave", null],
  ["peccatum", "peccatum, peccati", "the sin (as the subject)"],
  ["peccata", "peccatum, peccati"],
  ["peccatorum", "peccatum, peccati", "of the sins"],
  ["peccatis", "peccatum, peccati"],
  ["Utrum", "utrum", "whether"],
  // Contra Gentiles I 1: "ut sapientes dicantur qui res directe ordinant et eas bene gubernant"
  ["ut", "ut", "that"],
  ["sapientes", "sapiens, sapientis", "wise"],
  ["ordinant", "ordino, ordinare, ordinavi, ordinatus", "they set in order"],
  ["gubernant", "guberno, gubernare, gubernavi, gubernatus", "they govern"],
  ["communiter", "communiter", "commonly"],
  // an adverb in -e beats the vocative of its adjective or participle ("O straight one!")
  ["directe", "directe, directius, directissime", "directly"],
  ["recte", "recte", "rightly"],
  ["proprie", "proprie", "properly"],
  ["vere", "vere, verius, verissime", "really"],
  ["male", "male, pejus, pessime", "badly"],
  ["sancte", "sanctus, sancta, sanctum", null, "vocative"],
  ["optime", "bene, melius, optime", "best"],
  ["maxime", "maxime", "especially"],
  // is, ea, id by gender and number: eas is "them", not "him"
  ["eas", "is, ea, id", "them"],
  ["eos", "is, ea, id", "them"],
  ["eius", "is, ea, id", "of him/her/it"],
  ["id", "is, ea, id", "it"],
  // deponents whose passive-looking forms are active in meaning, though Whitaker also lists an active twin
  ["dominabitur", "dominor, dominari, dominatus sum", "he/she/it will rule", "deponent"],
  ["dominatur", "dominor, dominari, dominatus sum", "he/she/it rules", "deponent"],
  ["miserebitur", "misereor, misereri, miseritus sum", "he/she/it will pity", "deponent"],
  ["meretur", "mereor, mereri, meritus sum", "he/she/it earns", "deponent"],
  ["imitantur", "imitor, imitari, imitatus sum", "they imitate", "deponent"],
  ["dominator", "dominator, dominatoris", null, "nominative"],
  // James 1:7 "non ergo aestimet homo ille": aestimo is "think/consider" in the Vulgate, not "value"
  ["aestimet", "aestimo, aestimare, aestimavi, aestimatus", "he/she/it may think", "subjunctive"],
  ["æstimet", "aestimo, aestimare, aestimavi, aestimatus", "he/she/it may think", "subjunctive"],
  ["accipiat", "accipio, accipere, accepi, acceptus", "he/she/it may receive", "subjunctive"],
  ["aestimans", "aestimo, aestimare, aestimavi, aestimatus", null, "participle"],
  // Vulgate senses first (Dec 2026 review of the most frequent words)
  ["gratia", "gratia, gratiae", "the grace (as the subject)"],
  ["spiritus", "spiritus, spiritus", "the spirit (as the subject)"],
  ["sacramentum", "sacramentum, sacramenti", "the sacrament (as the subject)"],
  ["carnem", "caro, carnis", "the flesh (as the object)"],
  ["iniquitatem", "iniquitas, iniquitatis", "the iniquity (as the object)"],
  ["viri", "vir, viri", "the men (as the subject)"],
  ["suis", "suus, sua, suum", "his"],
  ["sine", "sine", "without"],
  // a true passive stays passive when the deponent twin is the rarer line
  ["punitur", "punio, punire, punivi, punitus", "he/she/it is (being) punished", "passive"],
  ["convertitur", "converto, convertere, converti, conversus", "he/she/it is (being) turned", "passive"],
];

for (const [form, head, english, tag] of FORMS) {
  test(`lookup: ${form} is first read as ${head}${english ? ` = "${english}"` : ""}`, () => {
    const f = first(form);
    assert.ok(f, `${form}: no match at all`);
    assert.strictEqual(f.head, head, `${form}: first match`);
    if (english) assert.strictEqual(f.english, english, `${form}: translation`);
    if (tag) assert.ok(f.tags.includes(tag), `${form}: labels "${f.tags}" should include "${tag}"`);
  });
}

// Known to be wrong today, for the Biblical and Church Latin reading. They run but don't fail
// (todo); when one starts passing, move it up into FORMS.
const WANTED = [
  // [form, headword, why]
];
for (const [form, head, why] of WANTED) {
  test(`lookup: ${form} should be first read as ${head} (${why})`, { todo: true }, () => {
    assert.ok(first(form).head.startsWith(head), `first match is ${first(form).head}`);
  });
}

test("lookup: a plural noun phrase makes its head noun plural", () => {
  const P = EN._v.plural;
  assert.strictEqual(P("wise man"), "wise men");
  assert.strictEqual(P("teacher of wisdom"), "teachers of wisdom");
  assert.strictEqual(P("high priest"), "high priests");
  assert.strictEqual(P("changing about"), "changings about");
  assert.strictEqual(P("sum deposited in a civil process"), "sums deposited in a civil process");
  assert.strictEqual(P("his men"), "his men");
  assert.strictEqual(P("carnal things"), "carnal things");
});
test("lookup: a word not in the dictionary gets suggestions", () => {
  assert.deepStrictEqual(en.analyze("gratai"), []);
  const s = en.suggest("gratai", { max: 3 });
  assert.ok(s.some((x) => x.form === "gratia"), `suggestions: ${s.map((x) => x.form)}`);
});
test("lookup: English to Latin finds amo for love", () => {
  const res = en.searchEnglish("love", 10).map((r) => en.dictionaryForm(r.e).text);
  assert.ok(res.includes("amo, amare, amavi, amatus"), res.join("; "));
  assert.ok(res.includes("diligo, diligere, dilexi, dilectus"), res.join("; "));
});
test("lookup: the full entry draws a card with tables and no gaps", () => {
  for (const w of ["estis", "gratia", "Domine", "benedicta", "quod", "mane", "Ave", "Iesus", "cælum", "ergo"]) {
    L.resetChips();
    const h = L.wordHTML(w, false);
    assert.ok(h.includes('<article class="card">'), `${w}: no card`);
    assert.ok(!/undefined|NaN|\[object Object\]/.test(h), `${w}: ${(h.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,60}/) || [])[0]}`);
  }
});
test("lookup: spelling is normalized as the readers need (æ, œ, j, v, accents)", () => {
  assert.strictEqual(Engine.norm("Cælum"), "caelum");
  assert.strictEqual(Engine.norm("cœpit"), "coepit");
  assert.strictEqual(Engine.norm("Jesus"), "iesus");
  assert.strictEqual(Engine.norm("vivus"), "uiuus");
  assert.strictEqual(Engine.norm("Dóminus"), "dominus");
});
test("lookup: a perfect participle with a form of esse is one verb (facta sunt), with no case mark", () => {
  const M = require(path.join(ROOT, "marks.js"));
  const c = (w, next, prev, before) => { const nb = [next || "", prev || ""]; nb.before = before || ""; return L.compound(en.analyze(w), nb); };
  assert.strictEqual(c("facta", "sunt").english, "they were made");
  assert.strictEqual(c("facta", "est").english, "she was made");
  assert.strictEqual(c("locutus", "est").english, "he spoke");
  assert.strictEqual(c("factum", "esse").label, "perfect passive infinitive");
  assert.strictEqual(c("facta", "bona"), null);
  // "facta sunt intellecta": sunt goes with facta, so intellecta keeps its case
  assert.strictEqual(c("intellecta", "conspiciuntur", "sunt", "facta"), null);
  const nb = ["sunt", ""]; nb.before = "";
  assert.deepStrictEqual(M.describe("facta", en, { nb }).cases, []);
  assert.ok(M.describe("facta", en).cases.includes("NOM"));
});
test("lookup: common Vulgate verbs lead with their Biblical sense", () => {
  for (const [w, english] of [["comprehenderunt", "they grasped"], ["praecepit", "he/she/it commanded"], ["genuit", "he/she/it begot"], ["invenit", "he/she/it found"], ["adoravit", "he/she/it worshiped"], ["mandata", "the commandments (as the subject)"], ["delicta", "the sins (as the subject)"]]) {
    const g = L.groupResults(en.analyze(w));
    const r = g[0].items.slice().sort((a, b) => b.score - a.score)[0];
    assert.ok(EN.describe(r, en).english.startsWith(english), `${w}: ${EN.describe(r, en).english}`);
  }
});
test("marks: the preposition before a word settles its case", () => {
  const M = require(path.join(ROOT, "marks.js"));
  const d = (w, prev, before) => { const nb = ["", prev || ""]; nb.before = before || ""; return M.describe(w, en, { nb }).cases; };
  assert.deepStrictEqual(d("me"), ["ACC", "ABL"]);
  assert.deepStrictEqual(d("me", "post"), ["ACC"]);
  assert.deepStrictEqual(d("me", "a"), ["ABL"]);
  assert.deepStrictEqual(d("me", "cum"), ["ABL"]);
  // two-case prepositions leave it to the verb
  assert.deepStrictEqual(d("me", "in"), ["ACC", "ABL"]);
  // an adjective after the noun that follows the preposition: "cum amico meo"
  assert.deepStrictEqual(d("meo", "amico", "cum"), ["ABL"]);
  assert.deepStrictEqual(d("bono", "amico", "ad"), ["DAT", "ABL"]);
  // a word that cannot be in the preposition's case keeps its own ("cum Deus": cum is a conjunction)
  assert.deepStrictEqual(d("Deus", "cum"), ["NOM"]);
  assert.strictEqual(M.prepCase("me", { nb: ["", "ex"] }, en), "ABL");
});
test("marks: verbs are marked as verbs, with no case", () => {
  const M = require(path.join(ROOT, "marks.js"));
  assert.deepStrictEqual(M.describe("dixit", en), { cases: [], verb: true, hint: "verb\u00a0· 3sg perf" });
  assert.ok(M.describe("sunt", en).verb);
  assert.ok(!M.describe("Deus", en).verb);
  assert.strictEqual(M.describe("et", en), null);
});
test("marks: after in/sub/super a word keeps only accusative and ablative readings", () => {
  const M = require(path.join(ROOT, "marks.js"));
  const d = (w, prev, before) => { const nb = ["", prev || ""]; nb.before = before || ""; return M.describe(w, en, { nb }).cases; };
  assert.deepStrictEqual(d("principio"), ["DAT", "ABL"]);
  assert.deepStrictEqual(d("principio", "in"), ["ABL"]);
  assert.deepStrictEqual(d("me", "super"), ["ACC", "ABL"]);
  assert.deepStrictEqual(d("meo", "principio", "in"), ["ABL"]);
});

test("marks: gender and what noun an adjective or pronoun goes with", () => {
  const M = require(path.join(ROOT, "marks.js"));
  const q = M.describe("quae", en);
  assert.ok(q.agr && q.g.includes("f"), JSON.stringify(q));
  assert.ok(/feminine singular/.test(M.needText(q.need)), M.needText(q.need));
  assert.ok(/neuter plural/.test(M.needText(q.need)), M.needText(q.need));
  assert.strictEqual(M.describe("terra", en).g, "f");
  assert.ok(!M.describe("terra", en).agr);
  // parse: "verbum quod factum est": quod hangs on verbum through its clause
  const t = [[1, "nsubj", "NOUN"], [-1, "root", "VERB"], [3, "det", "DET"], [1, "obj", "NOUN"]];
  assert.strictEqual(M.partnerIndex(t, 2), 3);
  const r = [[3, "nsubj", "PRON"], [0, "x", "X"], [0, "x", "X"], [4, "acl:relcl", "VERB"], [-1, "root", "NOUN"]];
  assert.strictEqual(M.partnerIndex(r, 0), 4);
});

// Indefinite and reflexive pronouns: one dictionary entry covers every gender and number, so the
// first reading must follow the form (aliquid "something", seipsos "themselves").
// Function words, by how the Douay-Rheims translates every Vulgate use (tools/audit/REPORT.md, "Function words, counted").
const FUNCTION_WORDS = [
  ["iste", "this"], ["isti", "these"], ["istis", "to/for these"], ["hi", "these"], ["hic", "this"], ["illae", "those"], ["ille", "that"],
  ["quidam", "some / a certain"], ["quaedam", "a certain / some"], ["quosdam", "some"], ["cuiusdam", "of a certain"], ["quiddam", "a certain thing"],
  ["qui", "who"], ["quae", "which / who"], ["quam", "which / whom"], ["quem", "whom / which"], ["cuius", "whose / of which"], ["quod", "which, what"],
  ["sive", "or / whether"], ["seu", "or"], ["prae", "because of / above"], ["o", "O"], ["quæsumus", "we beg"], ["querulosi", "complaining"], ["Heli", "Heli"], ["Eli", "My God"],
  ["quodlibet", "any"], ["cuilibet", "to/for any"], ["quaecumque", "whatever"], ["quemcumque", "whoever"], ["aliquis", "someone / anyone"],
];
for (const [form, english] of FUNCTION_WORDS)
  test(`lookup: the function word ${form} reads "${english}"`, () => assert.strictEqual(first(form).english, english));

const GENDER_FORMS = [
  ["aliquid", "something / anything"], ["aliquem", "someone / anyone"], ["aliqua", "some / any"], ["quicquam", "anything"],
  ["quisque", "each one"], ["quidque", "each thing"], ["quiddam", "a certain thing"], ["quippiam", "something"],
  ["quidlibet", "anything"], ["quidvis", "whatever it be"], ["quilibet", "any"],
  ["seipsum", "himself"], ["nemo", "no one"], ["quicumque", "whoever"], ["seipsos", "themselves"], ["seipsa", "herself"], ["seipsis", "to/for themselves"],
];
for (const [form, english] of GENDER_FORMS) {
  test(`lookup: ${form} is first read as "${english}"`, () => {
    const f = first(form);
    assert.ok(f, `${form}: no match at all`);
    assert.strictEqual(f.english, english, `${form}: translation`);
  });
}

// Numbers: Whitaker gives one cardinal meaning to every form of a number; the ordinal, distributive and
// adverb forms must read "the third", "three each", "three times" (tertius was shown as "three").
for (const [form, english] of [
  ["tertius", "the third"], ["tertio", "to/for the third"], ["decimo", "to/for the tenth"], ["quartum", "the fourth"],
  ["bini", "two each"], ["bis", "twice"], ["semel", "once"], ["ter", "three times"], ["tria", "three"], ["decem", "ten"],
]) {
  test(`lookup: number ${form} reads "${english}"`, () => {
    assert.strictEqual(first(form).english, english);
  });
}

// Words with two common senses show both ("by / from"): the shared words stay, the differing ones are joined.
for (const [form, english] of [
  ["a", "from / by"], ["ab", "from / by"], ["ante", "before"], ["usque", "all the way / until"],
  ["imperare", "to order / rule over"], ["permanere", "to continue / remain"], ["virga", "the rod (as the subject)"], ["tabulae", "of the tablet / board"],
  // spelling and "be" phrases
  ["committi", "to be committed / joined"], ["vacandum", "(needing) to be free / attended to"], ["disciplinae", "of the teaching / discipline"],
]) {
  test(`lookup: two senses ${form} reads "${english}"`, () => {
    assert.strictEqual(first(form).english, english);
  });
}

// The popup's first line offers every word within 22 points of the best (app.js couldBe). These forms
// have a second word only a dictionary would think of; it must stay out of that line, and stay findable.
const close = (word) => {
  const g = L.groupResults(en.analyze(word));
  return g.filter((x) => x.best >= g[0].best - 22).map((x) => (x.fam ? en.dictionaryForm(x.fam) : L.headword(x.items[0])).text);
};
for (const [word, not] of [["sum", "sumo, sumere, sumpsi, sumptus"], ["populus", null], ["domine", "domus, domus"], ["filium", "filia, filiae"],
  ["mea", "meo, meare, meavi, meatus"], ["omnia", "omne, omnis"], ["atque", "at"], ["venit", "veneo, venire, venivi(ii), venitus"], ["iam", "eo, ire, ivi, itus"]])
  test(`lookup: ${word} is offered as one word, the other left for later`, () => {
    const c = close(word);
    assert.strictEqual(c.length, 1, word + ": " + c.join(" | "));
    if (not) assert.ok(L.groupResults(en.analyze(word)).some((x) => L.headword(x.items[0]).text.split(",")[0] === not.split(",")[0]), `${word} can still be found as ${not}`);
  });
test("lookup: a form that really is two words still offers both", () => {
  for (const w of ["vestrum", "cum", "os", "facies", "tribus"]) assert.ok(close(w).length > 1, w);
});
// Vulgate words Whitaker's dictionary lacks (tools/corrections.json "add"), and Clementine spellings
// the spelling rules reach (quu for cu, y for i).
for (const [form, english] of [["quendam", "a certain"], ["superscriptio", "the inscription (as the subject)"], ["usquedum", "until"], ["abintus", "from within"],
  ["nequissimi", "most wicked"], ["sequutæ", "having followed"], ["hyeme", "by/with/from the winter"], ["annunciasti", "you announced (or: you have announced)"],
  ["Cyrino", "to/for Quirinius"], ["Elymas", "Elymas"]])
  test(`lookup: ${form} is in the dictionary and reads "${english}"`, () => assert.strictEqual(first(form).english, english));

// Bible names the dictionary lacked, with their endings (tools/corrections.json "names").
for (const [form, english] of [
  ["Ioseph", "Joseph"], ["Aaron", "Aaron"], ["Abraham", "Abraham"], ["Abrahæ", "of Abraham"], ["Samuel", "Samuel"], ["Samuelem", "Samuel (as the object)"],
  ["Ieremiæ", "of Jeremias"], ["Ionathan", "Jonathan"], ["Iacobum", "James (as the object)"], ["Pharisæi", "the Pharisees (as the subject)"],
  ["Philisthiim", "Philistines"], ["Iordanem", "Jordan (as the object)"], ["Sichem", "Sichem"], ["Uriæ", "of Urias"]])
  test(`lookup: the Bible name ${form} reads "${english}"`, () => assert.strictEqual(first(form).english, english));

// The word meant, not a look-alike: Bible names by their capital, and common words that used to lose to a rarer one.
for (const [form, english] of [
  ["Abner", "Abner"], ["Core", "Core"], ["Levi", "Levi"], ["levi", "light"], ["Libani", "of Libanus"], ["Amasiam", "Amasias (as the object)"],
  ["Paulum", "Paul (as the object)"], ["Levitas", "the Levites (as the object)"], ["Ammonitarum", "of the Ammonites"], ["gallus", "the cock (as the subject)"],
  ["Gen", "Genesis"], ["instanti", "to/for the instant"], ["genere", "by/with/from the kind"], ["torrentem", "the torrent (as the object)"],
  ["librum", "the book (as the object)"], ["loca", "the places (as the subject)"], ["merces", "the reward (as the subject)"], ["pendet", "he/she/it hangs"],
  ["vectes", "the bars (as the subject)"], ["pene", "almost"], ["calendis", "to/for Kalends"], ["brutis", "brute"], ["hypostases", "the hypostases (as the subject)"],
  ["repereris", "you will have found"], ["palatii", "of the palace"],
]) {
  test(`lookup: right word ${form} reads "${english}"`, () => {
    assert.strictEqual(first(form).english, english);
  });
}
test("lookup: a name is not a misspelling or a stem of another (Ahicam is not from Ahias)", () => {
  assert.ok(en.analyze("Ahicam").every((r) => r.e.stems[0] === "Ahicam"));
  assert.strictEqual(en.analyze("Ahical").length, 0);
});
test("lookup: a lower-case deum is still God, not a form of goddess", () => {
  assert.strictEqual(first("deum").english, "God (as the object)");
  assert.strictEqual(first("deus").english, "God (as the subject)");
});
for (const [form, english] of [
  ["unionem", "the union (as the object)"], // not a pearl
  ["maiorem", "greater / rather great"], // not the ancestors
  ["continet", "he/she/it contains"],
  ["luminaria", "the lights (as the subject)"], // Gn 1:14; not window-shutters
  ["gratis", "freely / without cause"],
  ["maritus", "the husband (as the subject)"],
  ["continentia", "the continence (as the subject)"],
  ["pupillam", "the pupil of the eye (as the object)"], // Ps 16:8
  ["lunaticus", "lunatic"],
  ["fractione", "by/with/from the breaking"], // Lc 24:35
  ["petisses", "you would have asked"], // Jo 4:10
  ["plantis", "to/for the plants / soles of the foot"],
  ["labrum", "the basin (as the subject)"],
  ["labris", "to/for the lips"],
]) {
  test(`lookup: a meaning that fits its verses: ${form} reads "${english}"`, () => {
    assert.strictEqual(first(form).english, english);
  });
}

// The note on a word's endings is for a reader who knows no grammar words (grammar.js declInfo): what it looks like
// first, and a grammar name only after what it means
test("a word page's note on the endings is in plain words", () => {
  const G = require(path.join(ROOT, "grammar.js"));
  const note = (w) => { const r = L.groupResults(en.analyze(w))[0].items.slice().sort((a, b) => b.score - a.score)[0]; return G.declInfo(en, r.e, r.x); };
  const says = { civis: /^3rd declension: .*its “of” form, civis\. .*-ium instead of -um/, templum: /“it” word \(neuter\)/, mari: /“it” word/, omnibus: /^Describing word, 3rd declension: It always uses 3rd declension endings/, bonam: /^Describing word, 1st and 2nd declension: Its ending changes to match/, sanctissimus: /^The “most …” or “very …” form \(superlative\)/, Andreas: /^1st declension, from Greek/, Abraham: /^It never changes/ };
  for (const [w, re] of Object.entries(says)) {
    const d = note(w), all = `${d.name}: ${d.text}`;
    assert.match(all, re, w);
    assert.doesNotMatch(all, /consonant stem|genitive plural|ablative singular|-er type|Greek type/, w);
    // "i-stem" is what grammar books say: it never stands without the explanation before it
    if (/i-stem/.test(all)) assert.match(all, /extra i.*i-stem|i-stem”, because of the extra i/, w);
  }
});

test("a word page says in plain words what the word looked up can be", () => {
  const line = (w) => { const r = L.groupResults(en.analyze(w))[0].items.slice().sort((a, b) => b.score - a.score)[0]; return /<p class="hitsum">.*?<\/p>/.exec(L.tableHTML(r.e, Engine.norm(w), w))[0].replace(/<[^>]+>/g, ""); };
  assert.strictEqual(line("eum"), "eum is the object form (accusative) with a “he” word, for one.");
  assert.strictEqual(line("rosae"), "rosae can be, for one, the “of” form (genitive) or the “to, for” form (dative); for several, the subject form (nominative) or the form for calling someone (vocative).");
  assert.match(line("civis"), /^civis can be, for one, the subject form/, "spelled as the reader typed it");
});

test("the dictionary line names a verb's conjugation: audio is 4th, though Whitaker files it under the 3rd", () => {
  for (const [w, n] of [["amat", "1st"], ["videt", "2nd"], ["dicit", "3rd"], ["capit", "3rd"], ["audit", "4th"], ["dormit", "4th"], ["venit", "4th"]]) {
    const r = en.analyze(w).find((x) => x.e && x.e.pos === "V");
    assert.match(en.dictionaryForm(r.e).note, new RegExp(`^verb, ${n} conjugation`), w);
  }
});

// A word page says the meaning once where only the case differs (peccantes: "sinning", three times over)
test("readings that differ only in case are one entry", () => {
  const entries = (word) => {
    const g = L.groupResults(en.analyze(word))[0];
    return L.byCase(g.items.slice().sort((a, b) => b.score - a.score)).map((rs) => {
      const d = rs.length > 1 ? EN.describeCases(rs, en) : EN.describe(rs[0], en);
      return [[].concat(d.english).join(" | "), rs.map((r) => (r.x.a.case)).join(" ")];
    });
  };
  assert.deepEqual(entries("peccantes"), [["sinning", "NOM ACC VOC"]]);
  // the same number only: "of the rose" and "the roses" stay apart
  assert.deepEqual(entries("rosae"), [["of the rose | to/for the rose", "GEN DAT"], ["the roses", "NOM VOC"]]);
  const html = L.wordHTML("peccantes", false);
  assert.equal(html.split('<div class="parse">').length - 1, 1);
  assert.equal(html.split("sinning").length - 1, 1);
  for (const c of ["nominative", "accusative", "vocative"]) assert.ok(html.includes(`>${c} case</button>`), c);
  assert.ok(L.wordHTML("rosae", false).includes("someone being spoken to: <q>O roses!</q>"));
});
