// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Builds the word list for a source from its OCR pages, using the Verba engine as a
// "compiler": every word must parse as a Latin form.
//
// For each word it keeps what Tesseract read ("ocr"), the final reading ("text"), and
// why they differ ("rule"), so the published text can always be rebuilt from the scans:
//   review         a person's reading, from sources/<id>/corrections.json
//   joined         two OCR words that are one word (the second is left empty)
//   split          one OCR word that is two words ("ethomo" -> "et homo")
//   second-opinion the Internet Archive's own OCR of the same spot, which parses and
//                  is close to ours ("invocahunt" -> "invocabunt")
//   letter-swap    the only Latin word reachable by one common OCR confusion
//                  (h/b, n/u, rn/m, f/s, ...)
// A word that still doesn't parse, that only parses as an unusual derived form, that the
// Archive's OCR reads differently, or that Tesseract was unsure of, is flagged for review.
//
// Writes <ocr-dir>/words.json and <ocr-dir>/word-check.md (also the Actions job summary).
// The automatic fixes (every rule but "review") are kept in sources/<id>/auto-fixes.json, and
// a build applies that list and no other. The rules ask the dictionary which words are Latin, so
// without the list a word added to the dictionary could change the text of a book: "econtrario",
// once it parsed, turned "e contrario" into "e econtrario". A source with no list yet has its
// fixes worked out as before; --new-fixes works them out afresh and writes the list (after the
// OCR is rerun, or to take up a better dictionary: read the list's diff before committing it).
//
// usage: node tools/ocr/build_words.js <manifest.json> <ocr-dir> [--raw]
//   --text-only: just the readings, none of the flags for review (ten times faster; tools/rebuild.py)
//   --new-fixes: work the automatic fixes out again and write auto-fixes.json
//   --raw: no automatic fixes (used by tune_ocr.py to score raw OCR)
//   --no-review: leave out corrections.json
const fs = require("fs"), path = require("path");
const Engine = require(path.join(__dirname, "..", "..", "engine.js"));
const en = new Engine(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "data.json"), "utf8")));

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const RAW = process.argv.includes("--raw");
const [manifestPath, ocrDir] = args;
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
// page files and grammar.json are kept out of git (tools/ocr/bulk.py): fetch any that a
// pointer names and that aren't here yet; files already here are never replaced
if (fs.readdirSync(ocrDir).some((n) => n.endsWith(".ref.json")))
  require("child_process").execFileSync("python3", [path.join(__dirname, "bulk.py"), "fetch", ocrDir], { stdio: "inherit" });
const LOW_CONFIDENCE = 60;

// ---- normalizing and parsing --------------------------------------------------------
const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/æ/g, "ae").replace(/Æ/g, "Ae").replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/ſ/g, "s");
const letters = (s) => plain(s).replace(/[^\p{L}]/gu, "");
const norm = (s) => Engine.norm(letters(s).toLowerCase());
// Engine results that count as a real word. Derived forms the engine guesses at
// (unlisted suffixes, prefixes, compounds, medieval spellings) are too permissive to
// vouch for OCR: they accept "inte" and "Doninum".
const LOOSE = new Set(["suffix", "prefixed", "compound", "medieval"]);
const cache = new Map();
function parse(word) {
  const n = norm(word);
  if (!n) return "none";
  if (cache.has(n)) return cache.get(n);
  let r;
  if (/^[IVXLCDM]+$/.test(letters(word))) r = "ok"; // Roman numerals
  else {
    const rs = en.analyze(n);
    r = !rs.length ? "no" : rs.some((x) => !x.trick || !LOOSE.has(x.trick.kind)) ? "ok" : "loose";
  }
  cache.set(n, r);
  return r;
}
// How often each form occurs in the Vulgate: an automatic fix may only produce forms that
// really occur in Latin text, not every form the engine can build. The counts are from the
// Clementine Vulgate Project transcription (tools/ocr/vulgate-forms.json), kept apart from
// bible/*.json because the site's Vulgate is now itself built from this OCR. (A different
// text from the one being checked, so no readings are copied from it.)
const attested = new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, "vulgate-forms.json"), "utf8")).forms));
const common = (s, min = 3) => (attested.get(norm(s)) || 0) >= min;
const ONE_LETTER = new Set(["a", "e", "o"]);
const isWord = (s) => s.length > 1 ? parse(s) === "ok" : ONE_LETTER.has(s.toLowerCase());
const isAbbrev = (tok) => /^\(?\p{Lu}\p{Ll}*\.\)?[,;:]?$/u.test(tok) && parse(tok) !== "ok";

// ---- read the OCR pages, joining words hyphenated at line ends ------------------------
// Lines at the top or foot of a page that aren't text: a speck the OCR read as a line of its
// own, and the printer's signature at the foot ("AUGUST. CONFESS. B", "B 2"), which a source
// describes in its manifest ("signature": {"pattern": regex, "short_right": bool}). Left in,
// a signature can be glued to the word hyphenated across the page ("fle-" + "tus").
const SIGNATURE = manifest.signature ? new RegExp(manifest.signature.pattern, "u") : null;
function isFurniture(data, li) {
  const lines = data.lines;
  if (li !== 0 && li !== lines.length - 1) return false;
  const line = lines[li], [x0, y0, x1, y1] = line.bbox;
  if (line.words.length === 1 && Math.max(x1 - x0, y1 - y0) < 25) return true;
  if (li !== lines.length - 1 || !SIGNATURE) return false;
  const text = line.words.map((w) => w[0]).join(" ");
  if (SIGNATURE.test(text)) return true;
  const width = (data.size || [0])[0];
  return !!manifest.signature.short_right && line.words.length <= 2 && x0 > 0.45 * width;
}

const CAPS_TEXT = (() => {
  const p = path.join(path.dirname(manifestPath), "caps-text.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")).lines : [];
})();
// per-source switches for the automatic fixes, in word-rules.json beside the manifest
// (kept apart from the manifest, which a re-collected run replaces with its own copy)
const RULES = (() => {
  const p = path.join(path.dirname(manifestPath), "word-rules.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
})();
const words = []; // {leaf, bbox, conf, ocr}
const pageWidth = new Map();
let carry = null;
for (const page of manifest.pages.filter((p) => p.role === "text")) {
  const data = JSON.parse(fs.readFileSync(path.join(ocrDir, String(page.leaf).padStart(4, "0") + ".json"), "utf8"));
  pageWidth.set(page.leaf, (data.size || [0])[0]);
  for (const [li, line] of data.lines.entries()) {
    const ws = line.words.slice();
    if (!ws.length) continue;
    // running heads and chapter numbers ("AURELII AUGUSTINI", "C. V.") are mostly capitals
    const caps = letters(ws.map((w) => w[0]).join("")); 
    // lines of the text printed in capitals ("ORATIO HABACUC PROPHETÆ ...", Hab 3:1) are
    // listed by leaf and the top of the line in caps-text.json beside the manifest
    const capsText = CAPS_TEXT.some(([leaf, top]) => leaf === page.leaf && Math.abs(line.bbox[1] - top) <= 15);
    if (!capsText && caps.length >= 1 && caps.replace(/\P{Lu}/gu, "").length / caps.length >= 0.7
        || isFurniture(data, li)) {
      for (const w of ws) words.push({ leaf: page.leaf, bbox: w.slice(1, 5), conf: w[5], ocr: w[0], heading: true });
      continue;
    }
    if (carry) {
      const first = ws.shift();
      words.push({ leaf: carry.leaf, bbox: carry.w.slice(1, 5), conf: Math.min(carry.w[5] ?? 0, first[5] ?? 0),
        ocr: carry.w[0].slice(0, -1) + first[0], hyphen: { leaf: page.leaf, bbox: first.slice(1, 5) } });
      carry = null;
    }
    const last = ws[ws.length - 1];
    if (last && last[0].length > 1 && /[-¬]$/.test(last[0])) carry = { w: ws.pop(), leaf: page.leaf };
    const firstAt = words.length;
    for (const w of ws) words.push({ leaf: page.leaf, bbox: w.slice(1, 5), conf: w[5], ocr: w[0] });
    // the last word of a line, unless it is hyphenated (then it joins the next line's first)
    if (words.length > firstAt && !(carry && carry.leaf === page.leaf && carry.w === last)) words[words.length - 1].lineEnd = true;
  }
}
if (carry) words.push({ leaf: carry.leaf, bbox: carry.w.slice(1, 5), conf: carry.w[5], ocr: carry.w[0] });

// keep the punctuation around a word when its letters are replaced
const reword = (tok, newLetters) => {
  const m = tok.match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u);
  return m[1] + newLetters + m[3];
};
const core = (tok) => tok.match(/^[^\p{L}]*(.*?)[^\p{L}]*$/u)[1];

// ---- the Internet Archive's OCR of the same pages, if second_opinion.py fetched it --
const ia = new Map();
for (const page of manifest.pages.filter((p) => p.role === "text")) {
  const f = path.join(ocrDir, "ia", String(page.leaf).padStart(4, "0") + ".json");
  if (fs.existsSync(f)) ia.set(page.leaf, JSON.parse(fs.readFileSync(f, "utf8")).words);
}
function iaAt(leaf, bbox) {
  const list = ia.get(leaf);
  if (!list) return null;
  const [x0, y0, x1, y1] = bbox;
  const inside = list.filter(([, a, b, c, d]) => {
    const cx = (a + c) / 2, cy = (b + d) / 2;
    return cx >= x0 - 4 && cx <= x1 + 4 && cy >= y0 - 4 && cy <= y1 + 4;
  });
  return inside.map((x) => x[0]).join(" ");
}
function secondOpinion(w) {
  const first = iaAt(w.leaf, w.bbox);
  if (first === null || !w.hyphen) return first;
  // a word hyphenated across lines: join the Archive's two halves the same way
  const rest = iaAt(w.hyphen.leaf, w.hyphen.bbox);
  return /[-¬]$/.test(first) && rest ? first.slice(0, -1) + rest : first + (rest ? " " + rest : "");
}

// ---- manual corrections -----------------------------------------------------------------
const corrPath = path.join(path.dirname(manifestPath), "corrections.json");
const NO_REVIEW = process.argv.includes("--no-review"); // to measure the OCR and checks before any review
const corrections = !NO_REVIEW && fs.existsSync(corrPath) ? JSON.parse(fs.readFileSync(corrPath, "utf8")) : [];
const overlap = (a, b) => {
  const ix = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const inter = ix * iy, area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
  return inter / Math.max(1, Math.min(area(a), area(b)));
};
const iou = (a, b) => {
  const ix = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
  return (ix * iy) / Math.max(1, area(a) + area(b) - ix * iy);
};
const unusedCorrections = new Set(corrections.map((_, i) => i));

// ---- OCR confusions, as [read, meant] ---------------------------------------------------
const CONFUSIONS = [
  ["h", "b"], ["b", "h"], ["n", "u"], ["u", "n"], ["rn", "m"], ["m", "rn"], ["in", "m"], ["m", "in"],
  ["ni", "m"], ["ii", "u"], ["u", "ii"], ["li", "h"], ["h", "li"], ["l", "i"], ["i", "l"], ["1", "l"],
  ["1", "i"], ["!", "l"], ["|", "l"], ["c", "e"], ["e", "c"], ["f", "s"], ["s", "f"], ["f", "t"],
  ["t", "f"], ["c", "o"], ["o", "c"], ["e", "o"], ["o", "e"], ["cl", "d"], ["d", "cl"], ["r", "t"],
  ["t", "r"], ["s", "g"], ["g", "s"], ["n", "m"], ["m", "n"], ["a", "s"], ["0", "o"], ["5", "s"],
  ["8", "s"], ["ſ", "s"], ["fi", "h"], ["tl", "d"], ["ri", "n"], ["v", "y"], ["y", "v"], ["k", "h"],
  // the ligatures, which the OCR reads as one of their letters or another round letter
  ["o", "œ"], ["c", "œ"], ["e", "æ"],
];
function swaps(s) {
  const out = new Set();
  for (const [a, b] of CONFUSIONS) {
    for (let i = s.indexOf(a); i !== -1; i = s.indexOf(a, i + 1)) out.add(s.slice(0, i) + b + s.slice(i + a.length));
  }
  // a stray mark read in place of a letter: 'redens -> credens, "ine -> sine
  const m = s.match(/^[^\p{L}]+/u);
  if (m && m[0].length === 1) for (const c of "abcdefghilmnopqrstuvx") out.add(c + s.slice(1));
  return [...out].filter((x) => x !== s);
}
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const capLike = (src, out) => (/^\p{Lu}/u.test(src) ? out[0].toUpperCase() + out.slice(1) : out);

// ---- which correction goes with which word ------------------------------------------
// A reading belongs to a place on the page. First match the same OCR text in the same
// place; then, for readings made before the OCR changed (a new model), whatever word now
// sits in the same place that covers about the same box.
const assigned = new Map(); // word index -> correction index
{
  const free = new Map(); // leaf -> the corrections there that no word has taken
  corrections.forEach((k, j) => { if (!free.has(k.leaf)) free.set(k.leaf, new Set()); free.get(k.leaf).add(j); });
  for (const exact of [true, false])
    words.forEach((w, i) => {
      if (w.merged || w.heading || assigned.has(i)) return;
      const here = free.get(w.leaf);
      if (!here) return;
      for (const j of here) {
        const k = corrections[j];
        if (overlap(k.bbox, w.bbox) <= 0.5) continue;
        if (exact ? k.ocr !== w.ocr : iou(k.bbox, w.bbox) < 0.6) continue;
        assigned.set(i, j); here.delete(j); return;
      }
    });
}

function resolved(k) {
  const inside = words.filter((w) => w.leaf === k.leaf && !w.merged && (() => {
    const cx = (w.bbox[0] + w.bbox[2]) / 2, cy = (w.bbox[1] + w.bbox[3]) / 2;
    return cx >= k.bbox[0] && cx <= k.bbox[2] && cy >= k.bbox[1] && cy <= k.bbox[3];
  })());
  return inside.length > 0 && norm(inside.map((w) => w.text ?? w.ocr).join("")) === norm(k.reading);
}

// ---- the automatic fixes --------------------------------------------------------------
// What the rules say of the word at i: { rule, text } for a fix ("joined" also takes the next
// word), { candidates } where several readings are possible, or null. Changes nothing itself.
function autoFix(i) {
  const w = words[i], lw = core(w.ocr);
  // a name the OCR broke in two after a capital that is itself a word ("Is maelis")
  {
    const nx = words[i + 1];
    if (nx && !nx.merged && nx.leaf === w.leaf && !assigned.has(i + 1) && /^\p{Lu}\p{Ll}*$/u.test(w.ocr)) {
      const b = core(nx.ocr);
      if (/^\p{Ll}{2,}$/u.test(b) && !isWord(b) && common(w.ocr + b, 5)) {
        return { rule: "joined", text: reword(w.ocr + nx.ocr, w.ocr + b) };
      }
    }
  }
  // a lower-case footnote letter glued to the front of a capitalized word ("eEt", "aEcce",
  // "hQui", "aET"): checked before the word is parsed, since the parser ignores case and reads
  // some of these whole ("eet", "aecce" pass as forms)
  if (manifest.note_marks) {
    const nm = w.ocr.match(/^([a-z])([A-ZÆŒ](?:[a-zæœ]+|[A-ZÆŒ]+))([^\p{L}]*)$/u);
    if (nm && (isWord(nm[2]) || common(nm[2], 1) || /^\p{Lu}+$/u.test(nm[2]) && isWord(nm[2].toLowerCase()))) {
      return { rule: "note-mark", text: nm[2] + nm[3] };
    }
  }
  if (lw.length > 1 && parse(lw) === "ok") return null;
  const looseForm = parse(lw) === "loose"; // maybe a real derived word: only flag it

  // joined: this word and the next make one word
  const next = words[i + 1];
  if (next && next.leaf === w.leaf && !isAbbrev(next.ocr)) {
    const [a, b] = [core(w.ocr), core(next.ocr)];
    const joined = a + b;
    if (/^\p{L}+$/u.test(joined) && a.length > 1 && b.length > 1 && /^\p{Ll}+$/u.test(b) && !/[.;:!?]$/.test(w.ocr) &&
        (isWord(joined) || /^\p{Lu}/u.test(a)) && common(joined) && !(isWord(a) && isWord(b))) {
      return { rule: "joined", text: reword(w.ocr + next.ocr, joined) };
    }
  }
  const lt = letters(lw);
  // second opinion: the Archive's OCR reads a real word here, close to ours
  // (one word, a common form, as long as ours or one letter longer, and really different)
  const iaw = w.ia ? core(w.ia.trim()) : "";
  if (RULES.second_opinion_fixes !== false && iaw && !/\s/.test(iaw) && norm(iaw) !== norm(lw) && letters(iaw).length >= lt.length && letters(iaw).length <= lt.length + 1 &&
      isWord(iaw) && common(iaw) && editDistance(norm(iaw), norm(lw)) <= 2) {
    return { rule: "second-opinion", text: reword(w.ocr, capLike(lt, letters(core(w.ia)))) };
  }
  // a footnote letter or a mark from the facing page glued to the front of a word
  // ("bFiat", "daridam", "wquem"): only for printings whose manifest says they have them,
  // and only when the rest is a common Vulgate form and the whole is not
  if (manifest.note_marks) {
    const nm = w.ocr.match(/^([a-zA-Z]|[^\p{L}(\[]{1,2})(\p{L}{2,})([^\p{L}]*)$/u);
    // a lower-case letter before a capitalized word ("aIncenderunt") is a mark; before a
    // lower-case word the rest must be common, since "e contrario" is also read as one word
    const upperRest = nm && /^\p{Ll}$/u.test(nm[1]) && (/^\p{Lu}\p{Ll}/u.test(nm[2]) && isWord(nm[2]) ||
      /^\p{Lu}{3,}$/u.test(nm[2]) && isWord(nm[2].toLowerCase()));
    const lowerRest = nm && nm[2].length >= 3 && /^\p{Ll}/u.test(nm[2]) && isWord(nm[2]) &&
      common(nm[2], nm[2].length >= 6 ? 2 : 10);
    if (nm && !common(lw, 1) && (upperRest || lowerRest || nm[2] === "et" || (!/\p{L}/u.test(nm[1]) && isWord(nm[2]) && common(nm[2])))) {
      return { rule: "note-mark", text: nm[2] + nm[3] };
    }
  }
  // Every Latin reading within one OCR slip, and whether each is safe to apply alone:
  // a "strong" reading only produces forms that occur in the Vulgate.
  const found = new Map(); // candidate -> {rule, text, strong}
  // words that OCR often runs into their neighbours; a split needs one of them
  const FUNCTION_WORDS = new Set(("et in ut ad de ex ab ac at sed non nec neque vel aut cum si ne te me se tu nos vos " +
    "quo qua quod quid qui quae quam iam nam enim autem tamen ita sic per pro sub eius huius ille illa illud " +
    "iste ista istud hoc haec hic is ea id est sum sunt es mihi tibi sibi eum eam ego meus mea tuus tua").split(" "));
  const PREFIXES = new Set(["in", "per", "de", "ex", "ab", "ad", "sub", "super", "prae", "re", "con", "ob", "pro"]);
  // split: one OCR word that is two Latin words ("ethomo" -> "et homo")
  if (lt !== lt.toUpperCase() && !(looseForm && common(lw, 1)))
    for (let k = 2; k <= lt.length - 2; k++) {
      const [a, b] = [lt.slice(0, k), lt.slice(k)];
      if (!isWord(a) || !isWord(b)) continue;
      // after a prefix-like word, the rest must be very common, or it is probably a
      // compound in this edition's spelling (adsatiandas, supererogatur)
      const [al, bl] = [a.toLowerCase(), b.toLowerCase()];
      let strong = (FUNCTION_WORDS.has(al) && (PREFIXES.has(al) ? common(b, 50) : common(b, 1) || b.length >= 6)) ||
        (FUNCTION_WORDS.has(bl) && !["is", "es", "id", "ea", "eum", "eam"].includes(bl) && (common(a, 1) || a.length >= 6));
      // "-is", "-es" look like word endings (praedicator + is); "-que" parts are rarely what was meant
      if (/que$/.test(bl)) strong = false;
      found.set(a + " " + b, { rule: "split", text: reword(w.ocr, a + " " + b), strong });
    }
  // letter swap: a Latin word one common OCR confusion away ("invocahunt" -> "invocabunt")
  if (!(looseForm && common(lw, 1))) {
    if (/^\p{L}{4,}$/u.test(lw))
      for (const c of swaps(lw.toLowerCase()))
        if (/^\p{L}+$/u.test(c) && isWord(c)) found.set(c, { rule: "letter-swap", text: reword(w.ocr, capLike(lt, c)), strong: common(c) });
    // a capital Æ read as A, I, J or JE, or lost: Agypti, Jgypti, gypti -> Ægypti
    for (const lead of ["", "a", "i", "j", "je", "e"]) {
      const low = lw.toLowerCase();
      if (!low.startsWith(lead) || !/^\p{L}{3,}$/u.test(lw)) continue;
      const c = "æ" + low.slice(lead.length);
      if (isWord(c) && common(c)) found.set(c, { rule: "letter-swap", text: reword(w.ocr, capLike(lt, c)), strong: true });
    }
    // a mark read in place of a first letter: »mnia -> omnia, "ine -> sine
    const mark = w.ocr.match(/^([^\p{L}([])(\p{L}{3,})([^\p{L}]*)$/u);
    if (mark && !isWord(mark[2]))
      for (const ch of "abcdefghilmnopqrstuvx") {
        const c = ch + mark[2];
        if (isWord(c)) found.set(c, { rule: "letter-swap", text: c + mark[3], strong: common(c) });
      }
  }
  // fix only when exactly one reading is safe; otherwise offer the options
  const strong = [...found.values()].filter((f) => f.strong);
  if (strong.length === 1) return { rule: strong[0].rule, text: strong[0].text };
  return found.size ? { candidates: [...found.keys()].slice(0, 6) } : null;
}

const fixPath = path.join(path.dirname(manifestPath), "auto-fixes.json");
const KEPT = !RAW && !process.argv.includes("--new-fixes") && fs.existsSync(fixPath)
  ? new Map(JSON.parse(fs.readFileSync(fixPath, "utf8")).fixes.map(([leaf, x, y, ocr, rule, text]) => [`${leaf} ${x} ${y} ${ocr}`, { rule, text }])) : null;
const TEXT_ONLY = process.argv.includes("--text-only");
if (TEXT_ONLY && !KEPT) { console.error(`--text-only needs ${fixPath}`); process.exit(2); }
const place = (w) => `${w.leaf} ${w.bbox[0]} ${w.bbox[1]} ${w.ocr}`;
const notKept = []; // fixes the rules would make today that the list doesn't have
const usedFixes = new Set();
function applyFix(i, fix) {
  const w = words[i];
  w.text = fix.text; w.rule = fix.rule;
  if (fix.rule === "joined") Object.assign(words[i + 1], { text: "", merged: true, rule: "joined" });
}

// ---- decide each word ----------------------------------------------------------------
for (let i = 0; i < words.length; i++) {
  const w = words[i];
  if (w.merged) continue;
  w.text = w.ocr;
  if (w.heading) continue;
  const c = assigned.has(i) ? assigned.get(i) : -1;
  if (c !== -1) {
    const k = corrections[c];
    w.text = k.reading; w.rule = "review"; unusedCorrections.delete(c);
    w.review = { by: k.by || "unknown", ...(k.note ? { note: k.note } : {}), ...(k.ocr !== w.ocr ? { read_when_ocr_was: k.ocr } : {}) };
    continue;
  }
  const kept = KEPT && KEPT.get(place(w));
  if (kept && kept.rule !== "ligature") {
    usedFixes.add(place(w));
    if (letters(core(w.ocr))) w.ia = secondOpinion(w);
    applyFix(i, kept);
    continue;
  }
  if (TEXT_ONLY) continue;
  if (isAbbrev(w.ocr)) { w.abbrev = true; continue; }
  const lw = core(w.ocr);
  if (!letters(lw)) continue; // numbers, marks
  w.ia = secondOpinion(w);
  if (RAW) continue;
  const fix = autoFix(i);
  if (!fix) continue;
  if (fix.candidates) w.candidates = fix.candidates;
  else if (KEPT) { w.candidates = [core(fix.text)]; notKept.push([w, fix]); }
  else applyFix(i, fix);
}

// ---- the œ ligature, which the OCR reads as æ ----------------------------------------------
// The two ligatures differ by a hairline, and the model reads nearly every œ as æ
// ("fædus", "cæpit" where the 1914 Vulgate prints fœdus, cœpit). Where the form with œ
// occurs in the Vulgate and the form with æ (almost) never does, the word gets œ.
if (!RAW) for (const w of words) {
  if (w.merged || w.heading || w.rule || !/[æÆ]/.test(w.text || "")) continue;
  if (KEPT) {
    const kept = KEPT.get(place(w));
    if (kept) { usedFixes.add(place(w)); w.text = kept.text; w.rule = kept.rule; }
    continue;
  }
  const t = w.text, pos = [...t].map((c, i) => (/[æÆ]/.test(c) ? i : -1)).filter((i) => i >= 0);
  const count = (s) => attested.get(norm(s)) || 0;
  let best = null;
  for (let mask = 1; mask < 1 << pos.length; mask++) {
    const chars = [...t];
    pos.forEach((p, k) => { if (mask & (1 << k)) chars[p] = chars[p] === "Æ" ? "Œ" : "œ"; });
    const c = chars.join("");
    if (count(c) >= 3 && count(t) * 5 < count(c) && (!best || count(c) > count(best))) best = c;
  }
  if (best) { w.text = best; w.rule = "ligature"; }
}

if (!RAW && !NO_REVIEW && process.argv.includes("--new-fixes")) {
  const fixes = words.filter((w) => w.rule && w.rule !== "review" && !w.merged).map((w) => [w.leaf, w.bbox[0], w.bbox[1], w.ocr, w.rule, w.text]);
  const note = "The automatic fixes tools/ocr/build_words.js makes to this source, one per line: leaf, left and top of the word on the page, what the OCR read, the rule, the reading. A build applies these and no others; --new-fixes writes the list again.";
  fs.writeFileSync(fixPath, `{\n"note": ${JSON.stringify(note)},\n"fixes": [\n${fixes.map((f) => JSON.stringify(f)).join(",\n")}\n]\n}\n`);
  console.log(`${fixes.length} automatic fixes -> ${path.relative(process.cwd(), fixPath)}`);
}
if (KEPT) {
  // a fix whose place has since been read by a person is only out of date; one whose word is gone means the OCR changed
  const reviewed = new Set(words.filter((w) => w.rule === "review").map(place));
  const lost = [...KEPT.keys()].filter((k) => !usedFixes.has(k) && !reviewed.has(k));
  if (lost.length) {
    console.error(`${lost.length} fixes in ${fixPath} match no word (was the OCR rerun? then use --new-fixes): ${lost.slice(0, 5).join("; ")}`);
    process.exitCode = 1;
  }
  if (notKept.length) console.log(`${notKept.length} words the rules would now fix but the list doesn't have, left as read (e.g. ${notKept.slice(0, 5).map(([w, f]) => `${w.ocr} -> ${f.text}`).join(", ")})`);
}

// ---- flag what a person should look at --------------------------------------------------
let total = 0;
const counts = { no: 0, loose: 0, disagree: 0, unsure: 0 };
const EDGE = 12; // pixels: a word this close to the scan's side may have lost letters
const grammar = new Map(); // from grammar_check.py, if it has run
{
  const g = path.join(ocrDir, "grammar.json");
  if (fs.existsSync(g)) for (const f of JSON.parse(fs.readFileSync(g, "utf8")).flags) grammar.set(f.leaf + ":" + f.bbox.join(","), f);
}
for (let i = 0; i < words.length; i++) {
  const w = words[i];
  if (TEXT_ONLY || w.merged || w.abbrev || w.heading || w.rule === "review") { delete w.ia; continue; }
  const parts = w.text.split(/\s+/).map(core).filter((p) => letters(p));
  if (!parts.length) { delete w.ia; continue; }
  total += parts.length;
  const flags = [];
  const status = parts.map((p) => (p.length === 1 ? (isWord(p) ? "ok" : "no") : parse(p)));
  const isName = parts.length === 1 && /^\p{Lu}\p{Ll}+$/u.test(parts[0]);
  if (status.includes("no")) flags.push(isName ? "name?" : "not Latin");
  else if (status.includes("loose")) flags.push("unusual form");
  // the Archive's word boxes don't always line up with ours: no word there, or several of
  // its words run together around ours, is not a disagreement
  const iaRun = w.ia ? norm(w.ia.replace(/\s+/g, "")) : "";
  if (iaRun && iaRun !== norm(w.text) && !(iaRun.length > norm(w.text).length && iaRun.includes(norm(w.text))))
    flags.push("Archive OCR differs");
  else delete w.ia;
  if (w.conf != null && w.conf < LOW_CONFIDENCE && !w.rule) flags.push("low confidence");
  // Real-word slips: the engine accepts the word, but the scan or the OCR may still be
  // wrong. Flagged generously (more false alarms, fewer missed errors), as asked.
  const W = pageWidth.get(w.leaf) || 0;
  const nearEdge = (b) => b[0] <= EDGE || (W && b[2] >= W - EDGE);
  if (nearEdge(w.bbox) || (w.hyphen && nearEdge(w.hyphen.bbox))) flags.push("at the page edge");
  if (w.lineEnd && !w.hyphen && i + 1 < words.length) {
    let nx = null; // the next word of text (not a copy of the rest: that is quadratic on big sources)
    for (let j = i + 1; j < words.length; j++) if (!words[j].heading && !words[j].merged) { nx = words[j]; break; }
    const [a, b] = [core(w.text), nx ? core(nx.text ?? nx.ocr) : ""];
    if (nx && /^\p{Ll}/u.test(b) && /^\p{L}+$/u.test(a + b) && parse(a + b) === "ok") flags.push(`may run on to the next line ("${a + b}")`);
  }
  if (parts.length === 1 && status[0] === "ok" && !w.rule) {
    const lw = parts[0], mine = attested.get(norm(lw)) || 0;
    const alts = [...swaps(lw.toLowerCase()), ...[..."abcdefghilmnopqrstuvx"].map((c) => c + lw.toLowerCase())]
      .filter((x) => /^\p{L}+$/u.test(x) && isWord(x) && (attested.get(norm(x)) || 0) >= Math.max(20, 5 * mine));
    if (alts.length) flags.push(`could be "${[...new Set(alts)].slice(0, 3).join('", "')}"`);
  }
  if (/[-¬]$/.test(w.text)) flags.push("hyphen not joined");
  const gram = grammar.get(w.leaf + ":" + w.bbox.join(","));
  if (gram) flags.push("grammar: " + gram.reasons[0]);
  if (flags.length) w.flags = flags;
  if (status.includes("no")) counts.no++;
  else if (status.includes("loose")) counts.loose++;
  if (flags.includes("Archive OCR differs")) counts.disagree++;
  if (flags.includes("low confidence")) counts.unsure++;
}
const rules = {};
for (const w of words) if (w.rule && !(w.rule === "joined" && w.merged)) rules[w.rule] = (rules[w.rule] || 0) + 1;

const out = {
  source: manifest.id,
  engine: "Verba engine.js with data.json (Whitaker's WORDS)",
  automatic_fixes: !RAW,
  word_format: "ocr = what Tesseract read; text = final reading; rule = why they differ",
  summary: {
    words: total,
    parsed: total - counts.no - counts.loose,
    not_latin: counts.no, unusual_form: counts.loose,
    archive_ocr_differs: counts.disagree, low_confidence: counts.unsure,
    changes: rules,
    flag_kinds: words.reduce((m, w) => { for (const f of w.flags || []) { const k = f.startsWith("grammar:") ? "grammar" : f.split(/ [("]/)[0]; m[k] = (m[k] || 0) + 1; } return m; }, {}),
    // a reading that no word took is moot if the OCR now reads that place the same way
    corrections_resolved_by_ocr: [...unusedCorrections].filter((i) => resolved(corrections[i])).length,
    corrections_not_matched: [...unusedCorrections].filter((i) => !resolved(corrections[i])).map((i) => corrections[i]),
  },
  words: words.map((w) => {
    const o = { leaf: w.leaf, bbox: w.bbox, conf: w.conf, ocr: w.ocr };
    if (w.text !== w.ocr) o.text = w.text;
    for (const k of ["rule", "review", "flags", "ia", "candidates", "hyphen", "heading"]) if (w[k] !== undefined && w[k] !== null) o[k] = w[k];
    return o;
  }),
};
// Written in pieces: for a big source (Aquinas, ~9M words) the whole file as one string
// passes V8's longest string. The bytes are the same as JSON.stringify(out).
{
  const fd = fs.openSync(path.join(ocrDir, RAW ? "words-raw.json" : "words.json"), "w");
  const head = JSON.stringify({ ...out, words: [] });
  if (!head.endsWith('"words":[]}')) throw new Error("words must be the last key of words.json");
  fs.writeSync(fd, head.slice(0, -2));
  for (let i = 0; i < out.words.length; i += 50000)
    fs.writeSync(fd, (i ? "," : "") + out.words.slice(i, i + 50000).map((w) => JSON.stringify(w)).join(","));
  fs.writeSync(fd, "]}");
  fs.closeSync(fd);
}

if (!RAW && !TEXT_ONLY) {
  const s = out.summary;
  const pct = (n) => (total ? ((100 * n) / total).toFixed(1) + "%" : "-");
  const esc = (t) => String(t ?? "").replace(/\|/g, "\\|");
  const fixed = out.words.filter((w) => w.rule && w.rule !== "review" && w.text !== "");
  const flagged = out.words.filter((w) => w.flags);
  const md = [
    `## ${manifest.id}: OCR checked with the Verba engine`, "",
    `- Words: ${total}. Parse as Latin: ${s.parsed} (${pct(s.parsed)}).`,
    `- Automatic fixes: ${Object.entries(rules).filter(([k]) => k !== "review").map(([k, v]) => `${v} ${k}`).join(", ") || "none"}. Reviewed against the page image: ${rules.review || 0} (see corrections.json for who read each).`,
    `- Flagged for review: ${flagged.length} (${Object.entries(s.flag_kinds).map(([k, v]) => `${k} ${v}`).join(", ")}).`,
    s.corrections_not_matched.length ? `- **${s.corrections_not_matched.length} corrections in corrections.json matched no word.**` : "",
    "", "### Automatic fixes", "", "| Leaf | OCR read | Now reads | Rule |", "| ---: | --- | --- | --- |",
    ...fixed.slice(0, 300).map((w) => `| ${w.leaf} | ${esc(w.ocr)} | ${esc(w.text)} | ${w.rule} |`),
    fixed.length > 300 ? `\n...and ${fixed.length - 300} more in words.json.` : "",
    "", "### Flagged for review", "", "| Leaf | Reads | Archive OCR | Why | Possible readings |", "| ---: | --- | --- | --- | --- |",
    ...flagged.slice(0, 400).map((w) => `| ${w.leaf} | ${esc(w.text ?? w.ocr)} | ${esc(w.ia)} | ${w.flags.join(", ")} | ${esc((w.candidates || []).join(", "))} |`),
    flagged.length > 400 ? `\n...and ${flagged.length - 400} more in words.json.` : "", "",
  ].join("\n");
  fs.writeFileSync(path.join(ocrDir, "word-check.md"), md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}
console.log(JSON.stringify({ raw: RAW, words: total, parsed: out.summary.parsed, changes: rules, flagged: out.words.filter((w) => w.flags).length }));
