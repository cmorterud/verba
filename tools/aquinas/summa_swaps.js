// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Letter-swap corrections for the Summa's OCR (tools/aquinas/summa.py applies them).
//
// For every word of Thomas's text that the dictionary doesn't know, try the OCR's common
// confusions on the Leonine type (italic I read as Z, q as g, e as c, T as 7, the ligature
// endings ae/ac, ...). Where exactly one result is a Latin word the dictionary knows, that
// is the correction (a form the dictionary parses and the Summa prints often), logged with the rule "letter-swap". Abbreviations in Thomas's
// references that the OCR misreads the same way every time (Efhic. for Ethic.) come from a
// fixed table, rule "abbreviation". Corrections are keyed by the word's place on the scan
// ("<leaf>:<x0>:<y0>"), so a rebuild keeps them.
//
// usage: node tools/aquinas/summa_swaps.js   (after summa.py build; writes
//        sources/aquinas-st/summa-swaps.json; then run summa.py build again)
//        node tools/aquinas/summa_swaps.js scg   (the same for scg.py: sources/aquinas-scg/scg-swaps.json)
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const en = new Engine(JSON.parse(fs.readFileSync(path.join(ROOT, "data.json"), "utf8")));
const memo = new Map();
const parses = (w) => { if (!memo.has(w)) memo.set(w, en.analyze(w).length > 0); return memo.get(w); };
// The dictionary's parser accepts many non-words (it builds forms from stems), so a
// correction must also be a form the Summa itself prints often: FREQ_MIN times or more.
// A word read that often is taken as printed and never corrected.
const FREQ_MIN = 5;
const freq = new Map();
const known = (w) => (freq.get(w) || 0) >= FREQ_MIN;

// abbreviations of the works Thomas cites, as the OCR reads them
const ABBREV = {
  Ethic: ["Efhic", "Erhic", "Etbic", "Ezhic", "Etic", "Eihic", "Ethie", "Etliic"],
  Physic: ["Dysic", "ysic", "Pysic", "Dhysic", "Zhysic", "P5ysic", "D5ysic", "Z5ysic", "Pbysic", "Physie"],
  Metaphys: ["Aeaphys", "Meaphys", "Aetaphys", "Metaphyx", "Aetaphys", "Aelaphys"],
  Trin: ["Zrin", "rin", "Trn", "Irin"],
  Ioan: ["Zoan", "Toan", "loan"],
  Moral: ["Aoral", "Moal"],
  Topic: ["Zopic", "opic"],
  Isaiae: ["Zsaiae", "lsaiae"],
};
const ABBREV_OF = new Map();
for (const [right, wrongs] of Object.entries(ABBREV)) for (const w of wrongs) ABBREV_OF.set(w, right);

// confusions: [what the OCR read, what was printed]
const SWAPS = [
  ["Z", "I"], ["Z", "T"], ["Z", "H"], ["z", "i"], ["7", "T"], ["g", "q"], ["G", "Q"], ["c", "e"], ["e", "c"],
  ["f", "t"], ["l", "t"], ["t", "l"], ["rn", "m"], ["m", "rn"], ["b", "h"], ["h", "b"], ["y", "v"], ["r", "v"],
  ["ü", "ii"], ["u", "n"], ["n", "u"], ["ri", "n"], ["cl", "d"], ["d", "cl"], ["W", ""], ["w", ""], ["ii", "u"],
  ["s", "e"], ["o", "e"], ["a", "e"], ["Y", "V"], ["i", "l"], ["l", "i"], ["I", "l"], ["N", ""],
];
function candidates(w) {
  const out = new Set();
  for (const [from, to] of SWAPS) {
    let at = w.indexOf(from);
    while (at >= 0) {
      out.add(w.slice(0, at) + to + w.slice(at + from.length));
      at = w.indexOf(from, at + 1);
    }
  }
  out.delete(w);
  return [...out].filter((c) => c.length >= 2);
}
function swap(w) {
  if (ABBREV_OF.has(w)) return [ABBREV_OF.get(w), "abbreviation"];
  if (w.length < 5 || known(w) || /^[ivxlcmu]+$/i.test(w)) return null;
  const good = [...new Set(candidates(w).filter((c) => c.length >= 4 && known(c) && parses(c)))];
  if (good.length === 1) return [good[0], "letter-swap"];
  const lower = [...new Set(good.map((g) => g.toLowerCase()))];
  if (lower.length === 1) return [good[0], "letter-swap"];
  return null;
}

// The texts: the Summa (default), or the Summa contra Gentiles ("scg", tools/aquinas/scg.py):
// each a list of [scan map, [[paragraph key, text], ...]].
const which = process.argv[2] || "summa";
function units() {
  const out = [];
  if (which === "scg") {
    const idx = JSON.parse(fs.readFileSync(path.join(ROOT, "scg", "index.json")));
    for (const b of idx.books) for (const [c] of b.chs) {
      const d = JSON.parse(fs.readFileSync(path.join(ROOT, "scg", String(b.n), c + ".json")));
      const map = JSON.parse(fs.readFileSync(path.join(ROOT, "scg", "scan", "aquinas-scg", `${b.n}-${c}.json`))).words;
      out.push([map, d.paras.map((t, k) => [`p${k + 1}`, t])]);
    }
    return out;
  }
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, "summa", "index.json")));
  for (const p of idx.parts) for (const [q] of p.qs) {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, "summa", p.id, q + ".json")));
    const map = JSON.parse(fs.readFileSync(path.join(ROOT, "summa", "scan", "aquinas-st", `${p.id}-${q}.json`))).words;
    const secs = [];
    if (d.intro) secs.push(["i", d.intro]);
    for (const a of d.arts) for (const [k, t] of a.secs) secs.push([`a${a.n}.${k}`, t]);
    out.push([map, secs]);
  }
  return out;
}
const all = units();
for (const [, secs] of all) for (const [, t] of secs) for (const w of t.match(/[\p{L}]+/gu) || []) freq.set(w, (freq.get(w) || 0) + 1);
const fixes = {};
let seen = 0;
for (const [map, secs] of all) {
  for (const [k, t] of secs) {
    const ws = t.match(/[\p{L}]+/gu) || [];
    ws.forEach((w, i) => {
      if (!ABBREV_OF.has(w) && (known(w) || parses(w))) return;
      seen++;
      const e = map[k] && map[k][i];
      if (!e || e[6]) return; // no place, or the word already has a fix (joined, ...)
      const s = swap(w);
      if (s) fixes[`${e[0]}:${e[1]}:${e[2]}`] = { ocr: w, t: s[0], rule: s[1] };
    });
  }
}
const out = which === "scg" ? path.join(ROOT, "sources", "aquinas-scg", "scg-swaps.json")
  : path.join(ROOT, "sources", "aquinas-st", "summa-swaps.json");
fs.writeFileSync(out, JSON.stringify(fixes, null, 0).replace(/},"/g, '},\n"') + "\n");
const byRule = {};
for (const f of Object.values(fixes)) byRule[f.rule] = (byRule[f.rule] || 0) + 1;
console.log(`${seen} words the dictionary doesn't know; ${Object.keys(fixes).length} corrected`, byRule);
