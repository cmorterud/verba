// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// When a tagged reading (tagger.js) is worth more than the dictionary's own first reading. The tagger is
// far better than the dictionary at a word's case and number, but worse at some other choices unless it is sure
// ("venit" he comes / he came; "illo" that man / that thing), so those need a wider margin. The limits were set
// on the train part of the PROIEL New Testament and measured on its test part (measure_nt.js, README.md).
//   careful(en, res, line) -> the tag to write for a word, or null to leave the dictionary's order
//     res: Engine.prototype.analyze's readings; line: a tagger line { sig, margin }
// A tag ending in "!" is sure enough to stand alone: the popup drops its "X or Y" (tags.js).
"use strict";
const path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const L = require(path.join(ROOT, "lookup.js")), EN = require(path.join(ROOT, "english.js")), Tags = require(path.join(ROOT, "tags.js"));

const OTHER_WORD = 7, GENDER = 7, TENSE = 15, SURE = 20, RARE = 25, FAR = 40;
const FORM = ["case", "num", "gender", "tense", "voice", "mood", "person"];
const HEDGE = 22; // popup.js couldBe: a second word this close to the first is offered beside it

function careful(en, res, line) {
  const hit = res.find((r) => Tags.sig(en, r) === line.sig);
  if (!hit) return null;
  const groups = L.groupResults(res);
  const first = groups[0].items.slice().sort((a, b) => b.score - a.score)[0];
  const sure = line.margin >= SURE && groups.filter((g) => g.best >= groups[0].best - HEDGE).length > 1 ? "!" : "";
  const a = (r) => (r.x ? r.x.a : r.u ? r.u.a : {}), pos = (r) => (r.u || r.x || r.e).pos;
  const word = (r) => (r.u ? r.u.orig : en.dictionaryForm(r.e).text);
  const english = (r) => EN.describe(r, en).english;
  const same = Tags.sig(en, first) === line.sig;
  if (same) return sure ? line.sig + sure : null;
  // "as" the conjunction and "as" the adverb: nothing a reader would see
  if (!a(hit).case && !a(hit).mood && english(first) === english(hit)) return null;
  // a word of its own (nonne) is not taken apart (non + ne), and unus is "one", not "alone"
  if (hit.enclitic && !first.enclitic) return null;
  if (/^unus, una, unum\|ADJ/.test(line.sig)) return null;
  // a name stays a name (Abram is not "the maid"), and "quinto" is not Quintus
  const name = (r) => /^[A-Z]/.test(word(r));
  if (name(first) !== name(hit) || (name(first) && word(first) !== word(hit))) return null;
  // nor a word the dictionary steps back on purpose (mare from mas, "male"), or ranks far below the first
  // (eram from era, "mistress"); "mane" is "in the morning", never the shades of the dead
  const gap = word(first) === word(hit) ? 0 : first.score - hit.score;
  // ("modo" steps back from modus for "only", but "nullo modo" is "in no way")
  if (/^modus, modi\|/.test(line.sig)) return line.margin >= OTHER_WORD ? line.sig + sure : null;
  if (hit.back || gap >= FAR || /^manis, manis/.test(line.sig)) return null;
  if (gap >= RARE && line.margin < SURE) return null;
  let need = 1;
  if (word(first) !== word(hit) || pos(first) !== pos(hit)) need = english(first) === english(hit) ? 1 : OTHER_WORD;
  else {
    const d = FORM.filter((k) => a(first)[k] !== a(hit)[k]);
    if (d.join() === "gender") need = GENDER;
    else if (d.includes("tense") && !d.includes("person") && !d.includes("case")) need = TENSE;
  }
  return line.margin >= need ? line.sig + sure : null;
}
module.exports = { careful };
