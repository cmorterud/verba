// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Turns merged Vulgate parse files (tools/batch/overnight.js merge, format verba-parse-vulgate-1)
// into the site's per-book files: bible/parse/<book>.json = { "<chapter>:<verse>": [{ w, t, s }] }
// (t = [[head, rel, pos], ...], s = 0 if the model marked the piece unsure) and bible/parse/index.json.
//   node tools/breakdown/export_parse.js FILE.json[.gz] [FILE2 ...]
// The corrections in sources/parse/bible.json are put in again (parse_fixes.js).
// Books already in bible/parse/ and not in the given files are kept.
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
// A file made by the `confessions` job goes to confessions/parse/ instead, keyed by "<section>".
const root = path.join(__dirname, "..", "..");
const texts = { bible: {}, confessions: {} };
for (const f of process.argv.slice(2)) {
  let raw = fs.readFileSync(f);
  if (/\.gz$/.test(f) || (raw[0] === 0x1f && raw[1] === 0x8b)) raw = zlib.gunzipSync(raw);
  const P = JSON.parse(raw);
  if (P.format !== "verba-parse-vulgate-1") throw new Error(f + ": not a verba-parse-vulgate-1 file");
  const books = texts[P.job === "confessions" ? "confessions" : "bible"];
  for (const [key, pieces] of Object.entries(P.verses)) {
    const m = /^(\S+) (\d+(?::\d+)?)$/.exec(key);
    if (!m) throw new Error("bad verse key " + key);
    ((books[m[1]] = books[m[1]] || {})[m[2]] = pieces.map((p) => ({ w: p.w, t: p.tokens, ...(p.sure ? {} : { s: 0 }) })));
  }
}
for (const [text, books] of Object.entries(texts)) {
  if (!Object.keys(books).length) continue;
  const dir = path.join(root, text, "parse");
  fs.mkdirSync(dir, { recursive: true });
  for (const [b, v] of Object.entries(books)) {
    // two files can hold different sections of one book (the trial and the rest)
    const f = path.join(dir, b + ".json"), old = text === "confessions" && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
    // what was corrected by hand after the last time stays corrected
    if (text === "bible") {
      const { verseWords } = require("../parsecheck/lib.js");
      const r = require("./parse_fixes.js").apply(b, v, (k) => (verseWords(k) || {}).words);
      if (r.moved.length) console.log(`${b}: corrections that no longer fit (read these verses again): ${r.moved.join(", ")}`);
    }
    fs.writeFileSync(f, JSON.stringify({ ...old, ...v }));
  }
  const ids = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.slice(0, -5)).sort();
  fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(ids));
  console.log(`${text}: ${Object.keys(books).length} books written; index: ${ids.join(" ")}`);
}
