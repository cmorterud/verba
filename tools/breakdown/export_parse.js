// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Turns merged Vulgate parse files (tools/batch/overnight.js merge, format verba-parse-vulgate-1)
// into the site's per-book files: bible/parse/<book>.json = { "<chapter>:<verse>": [{ w, t, s }] }
// (t = [[head, rel, pos], ...], s = 0 if the model marked the piece unsure) and bible/parse/index.json.
//   node tools/breakdown/export_parse.js FILE.json[.gz] [FILE2 ...]
// Books already in bible/parse/ and not in the given files are kept.
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const dir = path.join(__dirname, "..", "..", "bible", "parse");
const books = {};
for (const f of process.argv.slice(2)) {
  let raw = fs.readFileSync(f);
  if (/\.gz$/.test(f) || (raw[0] === 0x1f && raw[1] === 0x8b)) raw = zlib.gunzipSync(raw);
  const P = JSON.parse(raw);
  if (P.format !== "verba-parse-vulgate-1") throw new Error(f + ": not a verba-parse-vulgate-1 file");
  for (const [key, pieces] of Object.entries(P.verses)) {
    const m = /^(\S+) (\d+:\d+)$/.exec(key);
    if (!m) throw new Error("bad verse key " + key);
    ((books[m[1]] = books[m[1]] || {})[m[2]] = pieces.map((p) => ({ w: p.w, t: p.tokens, ...(p.sure ? {} : { s: 0 }) })));
  }
}
fs.mkdirSync(dir, { recursive: true });
for (const [b, v] of Object.entries(books)) fs.writeFileSync(path.join(dir, b + ".json"), JSON.stringify(v));
const ids = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.slice(0, -5)).sort();
fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(ids));
console.log(Object.keys(books).length + " books written; index: " + ids.join(" "));
