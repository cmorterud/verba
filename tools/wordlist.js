// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes wordlist.json, the flashcard deck (cards.js): the most frequent words of the Vulgate,
// each as the dictionary shows it first (so the Church-first meanings in tools/corrections.json
// are the ones learned). Every Vulgate word form is read as the popup would read it alone,
// (in its most common spelling: a capital can mean a name) and counted under its headword, and the top COUNT headwords are kept. Run: node tools/wordlist.js
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const T = require(path.join(ROOT, "tests", "lib", "texts.js"));
const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);

const COUNT = 500;
const KEEP_NAMES = new Set(["Simon, Simonis", "Paulus, Pauli", "Levita, Levitae", "Josue"]); // on the list, with flashcards, before the names were marked
const POS = { N: "noun", V: "verb", ADJ: "adjective", ADV: "adverb", PREP: "preposition", CONJ: "conjunction", PRON: "pronoun", INTERJ: "interjection", NUM: "number", PACK: "pronoun" };
// The dictionary's first reading for a few little words is a tie its sentence settles (cum "when"
// or "with", super), which a flashcard can't; these say both. Keyed by headword.
const GLOSS = { cum: "with (+ ablative); when, since, although", super: "above, over, upon (+ accusative or ablative)" };

// meaning -> a short gloss: the first three senses, without brackets and parentheses
function shorten(mean) {
  const parts = L.cleanMean(mean).replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, "").replace(/\s+([,;])/g, "$1").split(";").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
  let out = "";
  for (const p of parts.slice(0, 3)) { if (out && (out + "; " + p).length > 70) break; out += (out ? "; " : "") + p; }
  return out;
}

// the headword and entry the popup shows first for a form read alone, or null
function headOf(w) {
  const groups = L.groupResults(en.analyze(w));
  if (!groups.length) return null;
  const g = groups[0];
  const r = g.items.slice().sort((a, b) => b.score - a.score)[0];
  const e = g.fam || r.e;
  if (!e) return null;
  const hw = g.fam ? en.dictionaryForm(g.fam) : L.headword(r);
  const text = hw.text || L.displayForm(r);
  return text && e.mean ? { text, e } : null;
}

// every word form of the Vulgate counted under its headword (also for tools/readpath.js):
// heads: headword -> { h, n: uses, e: entry, forms }; of: form (norm) -> its headword, NAME for a name, or
// undefined where the dictionary lacks it; spelled: form -> how often each spelling of it is used
const NAME = Symbol("name");
function count() {
  const counts = new Map(), shown = new Map(); // shown: a form as the text spells it (venit, not uenit)
  const spelled = new Map();
  for (const b of T.load("bible").books) for (const p of b.paras) for (const w of T.words(p.t)) { const n = Engine.norm(w); if (!spelled.has(n)) spelled.set(n, new Map()); spelled.get(n).set(w, (spelled.get(n).get(w) || 0) + 1); counts.set(n, (counts.get(n) || 0) + 1); if (!shown.has(n) && !/^\p{Lu}/u.test(w)) shown.set(n, w); }
  const heads = new Map(), of = new Map();
  for (const [w, c] of counts) {
    const hd = headOf([...spelled.get(w)].sort((a, b) => b[1] - a[1])[0][0]);
    if (!hd) continue;
    const { text, e } = hd;
    if (en.names.has(e.id) && !KEEP_NAMES.has(text)) { of.set(w, NAME); continue; } // Ioseph, Moab...: names are not words to learn
    const h = heads.get(text) || { h: text, n: 0, top: 0, e, forms: [] };
    h.n += c;
    if (c > h.top) { h.top = c; h.e = e; }
    h.forms.push([w, c]);
    heads.set(text, h);
    of.set(w, text);
  }
  return { heads, of, spelled, counts, shown };
}

function build({ heads, shown } = count()) {
  return [...heads.values()].sort((a, b) => b.n - a.n || (a.h < b.h ? -1 : 1)).slice(0, COUNT).map((x) => {
    const key = x.h.split(",")[0].trim();
    return { h: x.h, p: POS[x.e.pos] || "", g: GLOSS[key] || shorten(x.e.mean), n: x.n, f: x.forms.sort((a, b) => b[1] - a[1]).slice(0, 3).map((f) => shown.get(f[0]) || f[0]) };
  });
}

if (require.main === module) {
  const list = build();
  fs.writeFileSync(path.join(ROOT, "wordlist.json"), JSON.stringify(list));
  console.log(`wordlist.json: ${list.length} words, ${list[0].h} (${list[0].n}) to ${list[list.length - 1].h} (${list[list.length - 1].n})`);
}
module.exports = { build, headOf, count, NAME };
