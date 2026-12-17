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
// a form the dictionary knows as it is, not only by taking it apart (e+inde, prefixes, compounds)
const strict = (w) => en.analyze(w).some((r) => !r.trick);
// The dictionary's parser accepts many non-words (it builds forms from stems), so a
// correction must also be a form the Summa itself prints often: FREQ_MIN times or more.
// A word read that often is taken as printed and never corrected.
const FREQ_MIN = 5;
const freq = new Map();
const known = (w) => (freq.get(w) || 0) >= FREQ_MIN;

// abbreviations of the works Thomas cites, as the OCR reads them
const ABBREV = {
  Ethic: ["E7bic", "E7hic", "Ehic", "Efhic", "Erhic", "Etbic", "Ezhic", "Etic", "Eihic", "Ethie", "Etliic"],
  Physic: ["P5Physic", "Z5Physic", "Dysic", "ysic", "Pysic", "Dhysic", "Zhysic", "P5ysic", "D5ysic", "Z5ysic", "Pbysic", "Physie"],
  Metaphys: ["Aeaphys", "Meaphys", "Aetaphys", "Metaphyx", "Aetaphys", "Aelaphys"],
  Trin: ["7Trin", "77Trin", "Zrin", "rin", "Trn", "Irin"],
  Ioan: ["Zoan", "Toan", "loan"],
  Moral: ["44oral", "47oral", "Aoral", "Moal"],
  Topic: ["7Topic", "Zopic", "opic"],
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
  const good = [...new Set(candidates(w).filter((c) => c.length >= 4 && known(c) && parses(c) && !/\p{Ll}\p{Lu}/u.test(c)))];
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
const out = which === "scg" ? path.join(ROOT, "sources", "aquinas-scg", "scg-swaps.json")
  : path.join(ROOT, "sources", "aquinas-st", "summa-swaps.json");
// the text was built with the corrections found before, so they no longer show as unknown
// words here: keep them, and add what this run finds
const fixes = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};
const before = Object.keys(fixes).length;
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
// Marks and misread letters inside a word that the dictionary may still accept as a form:
// a note number or a margin mark glued to the word ("7Timidis", "Con5traria", "requira4tur"),
// a capital read into a lower-case word ("digniWtatem", "seMcundum", "coNTRA"), I read for l
// ("popuIus"). The whole token, digits included, is tried as: the digits taken off (rule
// "mark"), a digit read for the letter it looks like, a stray capital taken out, the case
// set right, I for l (rule "letter-swap"). The one candidate the Summa prints often wins.
const DIGIT_LOOKS = { 0: ["o", "O"], 1: ["I", "l", "i"], 2: ["Z"], 4: ["A", "h", "H"], 5: ["S", "s"], 6: ["G", "b"],
  7: ["T", "V", "N", "I", "F", "Y", "t", "v", "n", "i", "f"], 8: ["B", "s"], 9: ["g", "q"] };
function gluedCandidates(tok) {
  const out = new Map(); // candidate -> rule
  const add = (c, rule) => { if (c && c !== tok && !out.has(c)) out.set(c, rule); };
  // a Roman numeral with 1 read for i (Isa. 1xv, Rom. 1x)
  if (/^[1ivxlc]+$/.test(tok) && /1/.test(tok) && /[ivxlc]/.test(tok)) return new Map([[tok.replace(/1/g, "i"), "letter-swap"]]);
  if (/\d/.test(tok)) {
    add(tok.replace(/\d+/g, ""), "mark");
    // the first run of digits read for one letter ("7otus", "77mago", "4omo")
    const m = tok.match(/\d+/);
    for (const l of DIGIT_LOOKS[m[0][0]] || []) add((tok.slice(0, m.index) + l + tok.slice(m.index + m[0].length)).replace(/\d+/g, ""), "letter-swap");
  }
  if (/\p{Ll}\p{Lu}/u.test(tok)) {
    add(tok[0] + tok.slice(1).toLowerCase(), "letter-swap");
    // a stray capital between two lower-case letters (digniWtatem, praecesseArit)
    for (let i = 1; i < tok.length - 1; i++) if (/\p{Lu}/u.test(tok[i]) && /\p{Ll}/u.test(tok[i - 1]) && /\p{Ll}/u.test(tok[i + 1])) add(tok.slice(0, i) + tok.slice(i + 1), "letter-swap");
  }
  if (/\p{Ll}I|I\p{Ll}/u.test(tok.slice(1))) add(tok[0] + tok.slice(1).replace(/I/g, "l"), "letter-swap");
  return out;
}
const NUMERAL = /^[IVXLCDM]+$/;
// a stricter bar than FREQ_MIN: the OCR's own slips recur (imor, EINDE), but not 20 times
const GLUED_FREQ_MIN = 20;
// two-letter words a glued mark may leave ("8et"); anything shorter or rarer is too easily wrong
const SHORT = new Set(["et", "in", "ad", "de", "ex", "ab", "ut", "si", "se", "me", "te", "ne", "an", "ob", "id", "is", "ea", "eo", "os", "es"]);
let glued = 0;
for (const [map, secs] of all) {
  for (const [k, t] of secs) {
    let i = 0; // index of the token's first word among the paragraph's words
    for (const raw of t.split(/\s+/)) {
      const words = raw.match(/[\p{L}]+/gu) || [];
      const tok = (raw.match(/[\p{L}\d](?:.*[\p{L}\d])?/u) || [""])[0];
      const first = i;
      i += words.length;
      if (!words.length || !/\p{L}/u.test(tok)) continue;
      if (!/\d/.test(tok) && !/\p{Ll}\p{Lu}/u.test(tok) && !/\p{Ll}I/u.test(tok)) continue;
      if (/[^\p{L}\d]/u.test(tok) || NUMERAL.test(tok.replace(/\d/g, ""))) continue;
      const e = map[k] && map[k][first];
      if (!e) continue;
      const key = `${e[0]}:${e[1]}:${e[2]}`;
      // an abbreviation set right with the OCR's mark still in front ("7rin." -> "7Trin."): take the mark off too
      if (e[6] && e[6][1] === "abbreviation" && /\d/.test(tok)) {
        const ocr = (e[6][0].match(/[\p{L}\d]+/u) || [""])[0];
        if (ocr) { fixes[key] = { ocr, t: tok.replace(/^[\p{L}\d]*\d/u, ""), rule: "abbreviation" }; glued++; }
        continue;
      }
      if (e[6] && e[6][1] !== "joined") continue;
      if (fixes[key]) continue;
      if (ABBREV_OF.has(tok)) { fixes[key] = { ocr: tok, t: ABBREV_OF.get(tok), rule: "abbreviation" }; glued++; continue; }
      if (/^[1ivxlc]+$/.test(tok) && /1/.test(tok) && /[ivxlc]/.test(tok)) { fixes[key] = { ocr: tok, t: tok.replace(/1/g, "i"), rule: "letter-swap" }; glued++; continue; }
      const letterCount = (tok.match(/\p{L}/gu) || []).length;
      const good = [...gluedCandidates(tok)].filter(([c]) => (freq.get(c) || 0) >= GLUED_FREQ_MIN && strict(c) && !/\p{Ll}\p{Lu}/u.test(c) &&
        (c.length >= 3 || SHORT.has(c.toLowerCase())) && c.length >= letterCount - 1);
      const forms = new Set(good.map(([c]) => c.toLowerCase()));
      if (forms.size !== 1) continue;
      // prefer the candidate that keeps the token's first letter as it was
      const [c, rule] = good.find(([c]) => c[0] === tok[0]) || good.sort((a, b) => freq.get(b[0]) - freq.get(a[0]))[0];
      fixes[key] = { ocr: tok, t: c, rule };
      glued++;
    }
  }
}
console.log(`${glued} words with a mark or a stray capital inside corrected`);
fs.writeFileSync(out, JSON.stringify(fixes, null, 0).replace(/},"/g, '},\n"') + "\n");
const byRule = {};
for (const f of Object.values(fixes)) byRule[f.rule] = (byRule[f.rule] || 0) + 1;
console.log(`${seen} words the dictionary doesn't know; ${Object.keys(fixes).length} corrected (${Object.keys(fixes).length - before} new)`, byRule);
