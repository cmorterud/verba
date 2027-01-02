// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The corrections made to the AI's parses of the Bible after someone read the verse again (sources/parse/bible.json),
// kept apart from the parses so that making those again does not lose them.
//   { "<book> <chapter>:<verse>": { "<piece>": { w: [first, last], t: { "<i>": [word, head, rel, pos, case?] }, sure? } } }
// piece: which of the verse's parses; i and head: counted from the piece's first word, as in bible/parse/<book>.json.
// Only the words whose place in the sentence changed are listed. case: for a word whose job in the sentence
// doesn't show its case (casectx.js), such as a noun that stands alone before its sentence. sure: the AI had marked the
// piece unsure, and the correction settled it.
//   node tools/breakdown/parse_fixes.js           put them into bible/parse/ again
//   node tools/breakdown/parse_fixes.js --check   only say which are missing there
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const fixes = () => JSON.parse(fs.readFileSync(path.join(ROOT, "sources", "parse", "bible.json"), "utf8"));
// parses: { "<chapter>:<verse>": pieces } of one book, changed in place. words(key): the verse's words.
// -> { set: verses changed, moved: verses whose text is no longer the one that was read (left alone) }
function apply(book, parses, words, all) {
  const set = [], moved = [];
  for (const [key, pieces] of Object.entries(all || fixes())) {
    const [b, cv] = key.split(" ");
    if (b !== book) continue;
    const ws = words(key), ps = parses[cv];
    const same = ps && ws && Object.entries(pieces).every(([k, f]) => ps[k] && ps[k].w.join() === f.w.join()
      && Object.entries(f.t).every(([i, t]) => ws[f.w[0] + +i] === t[0]));
    if (!same) { moved.push(key); continue; }
    let n = 0;
    for (const [k, f] of Object.entries(pieces)) {
      if (f.sure && ps[k].s === 0) { delete ps[k].s; n++; }
      for (const [i, t] of Object.entries(f.t)) if (ps[k].t[i].join() !== t.slice(1).join()) { ps[k].t[i] = t.slice(1); n++; }
    }
    if (n) set.push(key);
  }
  return { set, moved };
}
module.exports = { apply, fixes };
if (require.main === module) {
  const { verseWords } = require("../parsecheck/lib.js"), all = fixes(), check = process.argv.includes("--check");
  let missing = 0;
  for (const b of new Set(Object.keys(all).map((k) => k.split(" ")[0]))) {
    const f = path.join(ROOT, "bible", "parse", b + ".json"), P = JSON.parse(fs.readFileSync(f, "utf8"));
    const r = apply(b, P, (k) => (verseWords(k) || {}).words, all);
    if (r.moved.length) console.log(`${b}: the text has changed since these were read: ${r.moved.join(", ")}`);
    if (r.set.length) console.log(`${b}: ${check ? "missing" : "put back"}: ${r.set.join(", ")}`);
    missing += r.set.length;
    if (!check && r.set.length) fs.writeFileSync(f, JSON.stringify(P));
  }
  console.log(`${Object.keys(all).length} verses corrected; ${missing} ${check ? "missing from" : "put back into"} bible/parse/`);
  if (check && missing) process.exit(1);
}
