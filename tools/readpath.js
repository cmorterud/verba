// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes readpath.json, the "Start here" tab (start.js): every chapter of the Vulgate from the easiest
// to the hardest to read, and a short path through them. Run: node tools/readpath.js
//
// Two things are measured, both in the site's own text (bible/); no outside word list, ranking or
// reading scale is used:
//   words      how common a chapter's words are: the average over its words of log(uses of that word, under
//              its headword, in the whole Vulgate). Names are left out: they are neither learned nor looked up.
//   sentences  how long its sentences are: log(words per sentence), a sentence ending at . ; : ? or !
//              (the printed edition's colons and semicolons end a thought, as the sentence breakdowns take them).
// Each is put on the same scale (how many standard deviations a chapter is from the average chapter) and
// they count equally. What this can't see: word order, poetry, and how familiar the story is.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const { norm } = require(path.join(ROOT, "engine.js"));
const T = require(path.join(ROOT, "tests", "lib", "texts.js"));

const NAMES_MAX = 0.2; // a chapter with more names than this is a list of names, not a text to practise on
// The path: well-known chapters, picked by hand at every level of the ranking, with what each is about.
// Only the picking is by hand. Their order, and so the step each falls in, is the ranking's.
const STEPS = 5;
const PATH = {
  "ps-116": "The shortest psalm: praise the Lord, all nations",
  "ps-135": "A psalm with the same line after every verse",
  "ps-99": "“Sing joyfully to God, all the earth”",
  "jo-9": "Jesus heals a man born blind",
  "jo-14": "“I am the way, and the truth, and the life”",
  "jo-1": "“In the beginning was the Word”",
  "ez-37": "The valley of dry bones",
  "jon-1": "Jonah runs away to sea, and a storm comes",
  "ex-3": "Moses and the burning bush",
  "jo-10": "The good shepherd",
  "jo-20": "The empty tomb, and Thomas’s doubt",
  "is-6": "Isaiah’s vision: “Holy, holy, holy”",
  "ps-22": "The shepherd psalm: “The Lord ruleth me”",
  "1rg-16": "Samuel anoints the boy David",
  "mt-28": "The resurrection, and the sending of the apostles",
  "gn-1": "The creation of the world",
  "ps-50": "The Miserere: “Have mercy on me, O God”",
  "ex-20": "The Ten Commandments",
  "act-9": "Paul on the road to Damascus",
  "3rg-18": "Elijah and the prophets of Baal",
  "mc-4": "The sower, and the calming of the storm",
  "mt-5": "The Sermon on the Mount begins: the Beatitudes",
  "gn-3": "Adam and Eve and the serpent",
  "lc-2": "The birth of Jesus",
  "mt-6": "The Our Father, and the lilies of the field",
  "rom-8": "“If God be for us, who is against us?”",
  "1jo-1": "God is light",
  "job-1": "Job loses everything",
  "1cor-15": "The resurrection of the dead",
  "rt-1": "Ruth stays with Naomi",
  "is-55": "“All you that thirst, come to the waters”",
  "dt-6": "“Hear, O Israel”: the great commandment",
  "sap-3": "“The souls of the just are in the hand of God”",
  "act-2": "Pentecost",
  "dn-6": "Daniel in the lions’ den",
  "1cor-13": "“Charity is patient, is kind”",
  "phlp-2": "The hymn of Christ’s humility",
  "jac-1": "Trials, and doing what you hear",
  "hbr-11": "The great chapter on faith",
  "2mcc-7": "The seven brothers and their mother",
};

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
// how far each value is from the average, in standard deviations
function scale(v) {
  const m = mean(v), sd = Math.sqrt(mean(v.map((x) => (x - m) ** 2)));
  return v.map((x) => (x - m) / sd);
}
// a chapter's sentences, each a list of its words
const sentences = (verses) => verses.map((v) => v[1]).join(" ").replace(/<[^<>]*>/g, " ").split(/[.;:?!]+/).map((s) => T.words(s)).filter((s) => s.length);

// counted: tools/wordlist.js count(); wordlist: wordlist.json
function build(counted, wordlist) {
  const { NAME } = require("./wordlist.js");
  const { heads, of, spelled, counts } = counted;
  const onList = new Set(wordlist.map((x) => x.h));
  // a form -> { n: uses of its word in the Vulgate, list: is it a flashcard }, or null for a name
  const info = new Map();
  for (const [w, n] of counts) {
    const h = of.get(w);
    if (h === NAME) info.set(w, null);
    else if (h) info.set(w, { n: heads.get(h).n, list: onList.has(h) });
    // not in the dictionary: a name if it is usually printed with a capital, else a rare word
    else info.set(w, /^\p{Lu}/u.test([...spelled.get(w)].sort((a, b) => b[1] - a[1])[0][0]) ? null : { n, list: false });
  }
  const all = [];
  for (const b of T.load("bible").books) b.data.ch.forEach((verses, i) => {
    const ss = sentences(verses), ws = ss.flat(), known = ws.map((w) => info.get(norm(w))).filter(Boolean);
    all.push({
      key: `${b.id}-${i + 1}`, n: ws.length, names: 1 - known.length / ws.length,
      common: mean(known.map((x) => Math.log(x.n))), long: Math.log(ws.length / ss.length),
      list: Math.round((100 * known.filter((x) => x.list).length) / known.length),
    });
  });
  const chs = all.filter((c) => c.names <= NAMES_MAX);
  const common = scale(chs.map((c) => c.common)), long = scale(chs.map((c) => c.long));
  chs.forEach((c, i) => { c.hard = long[i] - common[i]; });
  chs.sort((a, b) => a.hard - b.hard || (a.key < b.key ? -1 : 1));

  const keys = new Set(chs.map((c) => c.key));
  for (const k in PATH) if (!keys.has(k)) throw new Error(`tools/readpath.js: ${k} on the path isn't in the ranking`);
  const picked = chs.filter((c) => PATH[c.key]), size = picked.length / STEPS;
  if (!Number.isInteger(size)) throw new Error(`tools/readpath.js: ${picked.length} chapters don't make ${STEPS} equal steps`);
  return {
    // each step: its chapters, [chapter, what it is about, words, % of them (names aside) on the Word list]
    steps: Array.from({ length: STEPS }, (_, s) => picked.slice(s * size, (s + 1) * size).map((c) => [c.key, PATH[c.key], c.n, c.list])),
    all: chs.map((c) => c.key), // easiest first
    names: all.filter((c) => c.names > NAMES_MAX).map((c) => c.key), // lists of names, not ranked
  };
}

if (require.main === module) {
  const W = require("./wordlist.js"), counted = W.count();
  const out = build(counted, W.build(counted));
  fs.writeFileSync(path.join(ROOT, "readpath.json"), JSON.stringify(out));
  console.log(`readpath.json: ${out.all.length} chapters, ${out.all[0]} to ${out.all[out.all.length - 1]}; ${out.names.length} lists of names left out: ${out.names.join(" ")}`);
  out.steps.forEach((s, i) => console.log(`step ${i + 1}: ` + s.map((x) => `${x[0]} (#${out.all.indexOf(x[0]) + 1}, ${x[2]} words, ${x[3]}%)`).join(", ")));
}
module.exports = { build, sentences };
