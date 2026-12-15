// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// "Compiles" OCR output with the Verba engine: every word read from the scans must
// parse as a Latin form. A word the engine can't parse is most likely an OCR misreading
// (or a name); the engine's nearest real word is offered as the probable reading.
// Words that do parse can still be misreadings of another real word, which is what
// compare_text.py catches, so the two checks together make the review queue.
//
// Writes <ocr-dir>/word-check.json and word-check.md (also the Actions job summary).
// usage: node tools/ocr/check_words.js <manifest.json> <ocr-dir>
const fs = require("fs"), path = require("path");
const Engine = require(path.join(__dirname, "..", "..", "engine.js"));
const en = new Engine(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "data.json"), "utf8")));

const [manifestPath, ocrDir] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/æ/g, "ae").replace(/Æ/g, "Ae").replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/ſ/g, "s");

// Words in reading order, joining words hyphenated across line (and page) ends,
// the same way compare_text.py does.
const tokens = []; // {text, leaf, bbox, conf}
let carry = null;
for (const page of manifest.pages.filter((p) => p.role === "text")) {
  const file = path.join(ocrDir, String(page.leaf).padStart(4, "0") + ".json");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const line of data.lines) {
    const words = line.words.slice();
    if (!words.length) continue;
    if (carry) {
      const first = words.shift();
      tokens.push({ text: carry.w[0].slice(0, -1) + first[0], leaf: carry.leaf, bbox: carry.w.slice(1, 5), conf: Math.min(carry.w[5] ?? 0, first[5] ?? 0) });
      carry = null;
    }
    const last = words[words.length - 1];
    if (last && last[0].length > 1 && /[-¬]$/.test(last[0])) carry = { w: words.pop(), leaf: page.leaf };
    for (const w of words) tokens.push({ text: w[0], leaf: page.leaf, bbox: w.slice(1, 5), conf: w[5] });
  }
}
if (carry) tokens.push({ text: carry.w[0], leaf: carry.leaf, bbox: carry.w.slice(1, 5), conf: carry.w[5] });

// Check each distinct word once.
const seen = new Map(); // norm -> {found, isName, suggestion}
let total = 0, numbers = 0;
const flagged = [];
for (const t of tokens) {
  const letters = plain(t.text).match(/\p{L}+/gu);
  if (!letters) { numbers++; continue; }
  for (const part of letters) {
    const n = Engine.norm(part);
    if (!n) continue;
    total++;
    let r = seen.get(n);
    if (!r) {
      const isName = /^\p{Lu}/u.test(part) && part.length > 1 && part.slice(1) === part.slice(1).toLowerCase();
      // Roman numerals in Bible references, e.g. (Psal. CXLIV, 3)
      const roman = /^[IVXLCDM]+$/.test(part);
      const found = roman || en.analyze(n).length > 0;
      let suggestion = null;
      if (!found) {
        const s = en.suggest(n, { max: 3, budgetMs: 80 });
        if (s.length) suggestion = s[0].form;
      }
      r = { found, isName, suggestion };
      seen.set(n, r);
    }
    if (r.found) continue;
    // Abbreviations such as the book names in (Psal. CXLIV, 3) are not words to parse.
    const kind = r.isName && /\.\)?[,;:]?$/.test(t.text) ? "abbreviation" : r.isName ? "name" : "word";
    flagged.push({ word: part, ocr_token: t.text, kind, leaf: t.leaf, bbox: t.bbox, ocr_confidence: t.conf, suggestion: kind === "abbreviation" ? null : r.suggestion });
  }
}

const unknownUnique = new Set(flagged.filter((f) => f.kind !== "abbreviation").map((f) => Engine.norm(f.word))).size;
const review = flagged.filter((f) => f.kind !== "abbreviation");
const abbreviations = flagged.length - review.length;
const result = {
  engine: "Verba engine.js with data.json (Whitaker's WORDS)",
  words_checked: total,
  distinct_words: seen.size,
  unparsed_words: review.length,
  abbreviations,
  unparsed_distinct: unknownUnique,
  parse_rate: total ? +(1 - review.length / (total - abbreviations)).toFixed(4) : 0,
  flagged,
};
fs.writeFileSync(path.join(ocrDir, "word-check.json"), JSON.stringify(result));

const md = [
  `## ${manifest.id}: words the engine can't parse`,
  "",
  `- Words read from the scans: ${total}`,
  `- Parsed as Latin: ${total - flagged.length} (${(result.parse_rate * 100).toFixed(1)}%), not counting ${abbreviations} abbreviations such as "Psal."`,
  `- Not parsed: ${review.length} (${unknownUnique} distinct). Likely OCR misreadings, or names.`,
  "",
  "| OCR word | Probable reading | Confidence | Leaf | Name? |",
  "| --- | --- | ---: | ---: | --- |",
  ...review.slice(0, 400).map((f) => `| ${f.ocr_token.replace(/\|/g, "\\|")} | ${f.suggestion || ""} | ${f.ocr_confidence ?? ""} | ${f.leaf} | ${f.kind === "name" ? "maybe" : ""} |`),
  review.length > 400 ? `\n...and ${review.length - 400} more in word-check.json.` : "",
  "",
].join("\n");
fs.writeFileSync(path.join(ocrDir, "word-check.md"), md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(`${total} words, ${review.length} not parsed (${unknownUnique} distinct), ${abbreviations} abbreviations`);
