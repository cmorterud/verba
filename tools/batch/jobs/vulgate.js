// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The `vulgate` job: the same dependency parse as the `parse` job (same answer shape, schema, checks, second-read
// rules), but for the Latin Vulgate (Jerome's biblical Latin, the Hetzenauer 1914 text the site shows), one verse
// or piece of a verse per item (tools/batch/items/vulgate.js). Only the instructions differ: it is built from the
// `parse` job's own text by replacing the two Aquinas-specific sentences, so any change made to the shared rules
// (a prompt version bump, new input fields in `prompt`) reaches this job too. The tests fail if a replaced
// sentence is no longer found, so a rewrite of those sentences in parse.js cannot silently drop the Vulgate wording.
"use strict";
const parse = require("./parse.js");

const FIRST_OLD = "You parse one sentence of medieval scholastic Latin (Thomas Aquinas: Summa contra Gentiles or Summa Theologiae) into a dependency tree, as a Latin teacher would.";
const FIRST_NEW = "You parse one verse, or one piece of a verse, of the Latin Vulgate Bible (Jerome's biblical Latin, the Hetzenauer 1914 text) into a dependency tree, as a Latin teacher would.";
const LAST_RE = /Fixed Summa formulas \([^)]*\) are parsed like any other sentence: dicendum is the root there, est or esse its cop or aux\./;
const LAST_NEW = "Biblical Latin: it follows Hebrew and Greek idiom, so expect et at the start of clauses (cc on the clause's verb), 'et factum est ut ...' (factum est is the root, the ut clause its ccomp), a genitive of quality or a repeated noun for emphasis, 'ecce' (an interjection: discourse, never the root), 'dixit ... dicens' (dicens is an acl or advcl on dixit), and Hebrew names (PROPN; a list of names joined by et or commas is one conj chain from the first name; 'filius X' puts X in nmod or flat). The text may be a verse in the middle of a sentence or a piece cut from a longer verse: parse the words you are given as they stand, a fragment without a main verb has the head of the fragment as its root. Psalm headings, speaker names and lists are parsed like any other words.";

const system = (() => {
  if (!parse.system.includes(FIRST_OLD)) throw new Error("jobs/vulgate.js: parse.js's first sentence changed; update FIRST_OLD");
  if (!LAST_RE.test(parse.system)) throw new Error("jobs/vulgate.js: parse.js's Summa-formulas sentence changed; update LAST_RE");
  return parse.system.replace(FIRST_OLD, FIRST_NEW).replace(LAST_RE, LAST_NEW);
})();

// Output tokens grow with the number of words (one {i, head, rel, pos} per word, plus thinking). The `parse` job's
// fixed 1,100 / 2,200 are for its 12-word average; a Vulgate verse averages 17 words, so the estimate scales:
// fixed + per word, matching 1,100 and 2,200 at 12 words. A guess until `sample` gives the real tokens.
const OUT = { 1: { base: 150, perWord: 80 }, 2: { base: 300, perWord: 160 } };
const wordsOf = (request) => Math.max(1, (String(request.params.messages[0].content).match(/\n\d+ /g) || []).length);
const outFor = (request, pass) => OUT[pass].base + OUT[pass].perWord * wordsOf(request);

module.exports = {
  ...parse,
  outFor,
  system,
  // the cap on unsure items is shared out by book group and length, so a trial or a capped second read covers the whole Bible
  stratum: (it) => (it.group || it.src) + " " + (it.words.length < 10 ? "short" : it.words.length < 25 ? "mid" : "long"),
  write(final, opts) { return parse.write(final, opts); },
};
