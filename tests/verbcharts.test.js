// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Every form on the Grammar page's verb charts, against paradigms typed out here: the charts are made from
// the dictionary, which has a few forms wrong or missing (verbcharts.js sets those right).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const H = require("../tools/breakdown/harness.js");
const C = require("../verbcharts.js");

// "am: o as at" -> amo amas amat
const on = (stem, ends) => ends.split(" ").map((e) => stem + e).join(" ");
const PASS = "r ris tur mur mini ntur";
const V = "o s t mus tis nt", M = "m s t mus tis nt";
const act = (perf) => [on(perf, "i isti it imus istis erunt"), on(perf, "eram eras erat eramus eratis erant"), on(perf, "ero eris erit erimus eritis erint")];
const subDone = (perf) => [on(perf, "erim eris erit erimus eritis erint"), on(perf, "issem isses isset issemus issetis issent")];
const SUM = { PERF: "sum es est sumus estis sunt", PLUP: "eram eras erat eramus eratis erant", FUTP: "ero eris erit erimus eritis erunt", sPERF: "sim sis sit simus sitis sint", sPLUP: "essem esses esset essemus essetis essent" };
const two = (ppp, keys) => keys.map((k) => SUM[k].split(" ").map((h, i) => ppp + (i < 3 ? "us " : "i ") + h).join(" "));

const EXPECTED = {
  amo: {
    ind: ["amo amas amat amamus amatis amant", on("amaba", M), "amabo amabis amabit amabimus amabitis amabunt", ...act("amav")],
    sub: [on("ame", M), on("amare", M), ...subDone("amav")],
    pind: ["amor amaris amatur amamur amamini amantur", on("amaba", PASS), "amabor amaberis amabitur amabimur amabimini amabuntur"],
    psub: [on("ame", PASS), on("amare", PASS)], ppp: "amat",
    imp: "ama amate", inf: "amare amari amavisse amaturus_esse", part: "amans amatus amaturus amandus", gerund: "amandi amando amandum amando",
  },
  video: {
    ind: ["video vides videt videmus videtis vident", on("videba", M), on("vide", "bo bis bit bimus bitis bunt"), ...act("vid")],
    sub: [on("videa", M), on("videre", M), ...subDone("vid")],
    pind: ["videor videris videtur videmur videmini videntur", on("videba", PASS), "videbor videberis videbitur videbimur videbimini videbuntur"],
    psub: [on("videa", PASS), on("videre", PASS)], ppp: "vis",
    imp: "vide videte", inf: "videre videri vidisse visurus_esse", part: "videns visus visurus videndus", gerund: "videndi videndo videndum videndo",
  },
  dico: {
    ind: ["dico dicis dicit dicimus dicitis dicunt", on("diceba", M), "dicam dices dicet dicemus dicetis dicent", ...act("dix")],
    sub: [on("dica", M), on("dicere", M), ...subDone("dix")],
    pind: ["dicor diceris dicitur dicimur dicimini dicuntur", on("diceba", PASS), "dicar diceris dicetur dicemur dicemini dicentur"],
    psub: [on("dica", PASS), on("dicere", PASS)], ppp: "dict",
    imp: "dic dicite", inf: "dicere dici dixisse dicturus_esse", part: "dicens dictus dicturus dicendus", gerund: "dicendi dicendo dicendum dicendo",
  },
  capio: {
    ind: ["capio capis capit capimus capitis capiunt", on("capieba", M), "capiam capies capiet capiemus capietis capient", ...act("cep")],
    sub: [on("capia", M), on("capere", M), ...subDone("cep")],
    pind: ["capior caperis capitur capimur capimini capiuntur", on("capieba", PASS), "capiar capieris capietur capiemur capiemini capientur"],
    psub: [on("capia", PASS), on("capere", PASS)], ppp: "capt",
    imp: "cape capite", inf: "capere capi cepisse capturus_esse", part: "capiens captus capturus capiendus", gerund: "capiendi capiendo capiendum capiendo",
  },
  audio: {
    ind: ["audio audis audit audimus auditis audiunt", on("audieba", M), "audiam audies audiet audiemus audietis audient", ...act("audiv")],
    sub: [on("audia", M), on("audire", M), ...subDone("audiv")],
    pind: ["audior audiris auditur audimur audimini audiuntur", on("audieba", PASS), "audiar audieris audietur audiemur audiemini audientur"],
    psub: [on("audia", PASS), on("audire", PASS)], ppp: "audit",
    imp: "audi audite", inf: "audire audiri audivisse auditurus_esse", part: "audiens auditus auditurus audiendus", gerund: "audiendi audiendo audiendum audiendo",
  },
  sequor: {
    ind: ["sequor sequeris sequitur sequimur sequimini sequuntur", on("sequeba", PASS), "sequar sequeris sequetur sequemur sequemini sequentur", ...two("secut", ["PERF", "PLUP", "FUTP"])],
    sub: [on("sequa", PASS), on("sequere", PASS), ...two("secut", ["sPERF", "sPLUP"])],
    imp: "sequere sequimini", inf: "sequi secutus_esse secuturus_esse", part: "sequens secutus secuturus sequendus", gerund: "sequendi sequendo sequendum sequendo",
  },
  sum: {
    ind: ["sum es est sumus estis sunt", SUM.PLUP, "ero eris erit erimus eritis erunt", ...act("fu")],
    sub: [SUM.sPERF, SUM.sPLUP, ...subDone("fu")],
    imp: "es este", inf: "esse fuisse fore", part: "futurus", gerund: "",
  },
  possum: {
    ind: ["possum potes potest possumus potestis possunt", on("potera", M), "potero poteris poterit poterimus poteritis poterunt", ...act("potu")],
    sub: ["possim possis possit possimus possitis possint", on("posse", M), ...subDone("potu")],
    imp: "", inf: "posse potuisse", part: "", gerund: "",
  },
  volo: {
    ind: ["volo vis vult volumus vultis volunt", on("voleba", M), "volam voles volet volemus voletis volent", ...act("volu")],
    sub: [on("veli", M), on("velle", M), ...subDone("volu")],
    imp: "", inf: "velle voluisse", part: "volens", gerund: "",
  },
  fero: {
    ind: ["fero fers fert ferimus fertis ferunt", on("fereba", M), "feram feres feret feremus feretis ferent", ...act("tul")],
    sub: [on("fera", M), on("ferre", M), ...subDone("tul")],
    pind: ["feror ferris fertur ferimur ferimini feruntur", on("fereba", PASS), "ferar fereris feretur feremur feremini ferentur"],
    psub: [on("fera", PASS), on("ferre", PASS)], ppp: "lat",
    imp: "fer ferte", inf: "ferre ferri tulisse laturus_esse", part: "ferens latus laturus ferendus", gerund: "ferendi ferendo ferendum ferendo",
  },
  eo: {
    ind: ["eo is it imus itis eunt", on("iba", M), on("ib", "o is it imus itis unt"), "ii isti iit iimus istis ierunt", on("i", "eram eras erat eramus eratis erant"), on("i", "ero eris erit erimus eritis erint")],
    sub: [on("ea", M), on("ire", M), on("i", "erim eris erit erimus eritis erint"), on("i", "ssem sses sset ssemus ssetis ssent")],
    imp: "i ite", inf: "ire isse iturus_esse", part: "iens iturus eundus", gerund: "eundi eundo eundum eundo",
  },
};

const word = (f) => (f ? f.s + f.e : "—");
const row = (six) => six.map(word).join(" ");
const flat = (rows) => rows.flatMap(([, fs]) => fs.map((f) => word(f).replace(/ /g, "_"))).join(" ");

test("every verb on the charts has a paradigm here", () => {
  assert.deepStrictEqual(C.VERBS.map((v) => v.word), Object.keys(EXPECTED));
});

for (const [w, want] of Object.entries(EXPECTED)) {
  test(`verb chart: ${w}`, () => {
    const p = C.paradigm(H.en, w);
    const all = (mood, voice) => p.moods[mood][voice].simple.concat(p.moods[mood][voice].done).map(row);
    assert.deepStrictEqual(all("IND", "own"), want.ind);
    assert.deepStrictEqual(all("SUB", "own"), want.sub);
    assert.strictEqual(!!p.moods.IND.passive, !!want.pind, "a passive chart or not");
    if (want.pind) {
      assert.deepStrictEqual(all("IND", "passive"), want.pind.concat(two(want.ppp, ["PERF", "PLUP", "FUTP"])));
      assert.deepStrictEqual(all("SUB", "passive"), want.psub.concat(two(want.ppp, ["sPERF", "sPLUP"])));
    }
    assert.strictEqual(p.imperative.map(word).join(" "), want.imp);
    assert.strictEqual(flat(p.infinitives), want.inf);
    assert.strictEqual(flat(p.participles), want.part);
    assert.strictEqual(flat(p.gerund), want.gerund);
    assert.ok(!/undefined|NaN|—/.test(C.chart(H.en, w)), "a gap in the chart");
  });
}

// the popup's own tables (engine.table) for the verbs whose forms don't all come from stems and endings
test("popup tables: volo, nolo, malo and possum", () => {
  const rows = (w) => {
    const e = H.en.analyze(w).find((r) => r.e && r.e.pos === "V" && r.e.a.which !== "1").e;
    return H.en.table(e).flatMap((s) => s.rows.map((r) => [s.title.trim() + " " + r[0], r.slice(1).map((c) => c.map(word).join("/"))]));
  };
  const get = (all, name) => (all.find((r) => r[0] === name) || [name, []])[1][0];
  for (const [w, forms] of [["volo", ["vis", "vult", "vultis"]], ["nolo", ["non vis", "non vult", "non vultis"]], ["malo", ["mavis", "mavult", "mavultis"]]]) {
    const t = rows(w);
    assert.deepStrictEqual(["you", "he/she/it", "you all"].map((p) => get(t, "Indicative active " + p)), forms, w);
    assert.strictEqual(get(t, "Commands, infinitives, participles command to you"), w === "nolo" ? "noli" : undefined, w + " command");
  }
  assert.strictEqual(get(rows("possum"), "Commands, infinitives, participles infinitive, future"), undefined);
});
