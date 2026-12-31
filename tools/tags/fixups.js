// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Small, rule-made corrections to a text's context tags where the tagger is regularly wrong in the
// same way (found by measuring against the Index Thomisticus, which is only read, never copied):
//   aliquid, alicuius…  the tagger chose the adjective reading, but "something, someone" is the pronoun (INDEF)
//   quasi          "as if, as it were" is an adverb here, not the conjunction
//   cum            a preposition only if an ablative follows (cum ratione); otherwise "when, since"
//   quod           "that, because" after a verb of saying, knowing, showing, and in ex hoc quod, ita quod
//   agens          the agent (noun), not "doing", unless an accusative follows it (agens aliquid)
//   esse           the noun "being": after a preposition (in esse), after ipsum / suum / divinum / habet, after et / sed
//   modo           an ablative of modus after a word that describes it (hoc modo, alio modo)
//   contra         "on the contrary" in Sed contra est, the Summa's heading (elsewhere the preposition)
//   secundum       "the second" after ad (Ad secundum dicendum), not the preposition "according to"
//   dicendum       the subject in Ad primum ergo dicendum quod ("it is to be said"), not the object; Respondeo dicendum is left alone
//   cuius, quorum, quarum  "whose, of which", not "of anyone", unless si, nisi, ne, num or sive comes before
//   unus, una      "one", not "alone" (the adjective)
//   quintum, sextum…  "the fifth", "the sixth" (Ad quintum dicendum), not the names Quintus and Sextus, unless it has a capital
//   quod           the relative "which", not the adverb "with respect to which"
// It takes off the "~" of tools/tags/alone.js, so run that again after it.
// Run again after remaking tags: `node tools/tags/fixups.js scg [summa ...] [--dry]`. It is
// idempotent, and prints how many tags each rule changed.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const Tags = require(path.join(ROOT, "tags.js"));
const T = require(path.join(ROOT, "tests", "lib", "texts.js"));
const en = new Engine(JSON.parse(fs.readFileSync(path.join(ROOT, "data.json"), "utf8")));

const args = process.argv.slice(2), dry = args.includes("--dry");
const low = (w) => Engine.norm(String(w)).toLowerCase();
const first = (w, tag) => { const res = en.analyze(w); const r = tag ? Tags.apply(en, res, tag)[0] : res[0]; return r; };
const abl = (r) => r && ((r.x && r.x.a.case === "ABL") || (r.u && r.u.a.case === "ABL")) && /^(N|ADJ|PRON|NUM|VPAR)$/.test(r.x ? r.x.pos : r.u.pos);
// quod after a verb that takes "that …" is the conjunction (dicit quod, patet quod, oportet quod)
const SAYING = /^(dico|aio|puto|credo|censeo|existimo|video|audio|sentio|scio|nescio|intelligo|cognosco|considero|ostendo|demonstro|probo|concludo|affirmo|nego|doceo|praedico|oportet|constat|apparet|appareo|pateo|sequor|accido|contingo|convenio|inquam|dictus|ostensus|probatus|manifestus|declaro|assero|suppono|pono|invenio|reperio|dubito|ignoro|memini|oporteo|accipio|exprimo|significo|notum)$/;
const FIXED_PREV = /^(ita|adeo|dato|posito|praeter|eo|hoc|ideo|propterea|ac|tantum|nisi|ante|post|tam)$/;
function thatQuod(ws, i) {
  const pw = low(ws[i - 1]);
  const verb = en.analyze(ws[i - 1]).some((r) => r.x && /^(V|VPAR)$/.test(r.x.pos) && SAYING.test(low(en.dictionaryForm(r.e).text.split(/[ ,]/)[0])) );
  if (verb) return true;
  if (/^(ita|adeo|dato|posito|praeter|ideo|propterea)$/.test(pw)) return true;
  // ex hoc quod, propter hoc quod, per hoc quod, eo quod
  if (/^(hoc|eo)$/.test(pw) && i > 1 && /^(ex|propter|per|in|de|ab|pro)$/.test(low(ws[i - 2]))) return true;
  if (pw === "eo" && i > 0) return true;
  return false;
}
// esse as a noun ("being"): Whitaker lacks it, so the dictionary has it (tools/corrections.json) as a last reading
const ESSE_SIG = Tags.sig(en, en.analyze("esse").find((r) => r.e && r.e.pos === "N"));
function esseNoun(ws, i) {
  const pw = low(ws[i - 1]);
  // what comes before it, by how it goes in the Index Thomisticus: suum esse, ipsum esse, divinum esse, habet esse are almost always the noun
  if (/^(ipsum|suum|eius|divinum|nostrum|habet|habent|habens|et|sed)$/.test(pw)) return true;
  return en.analyze(ws[i - 1]).some((r) => (r.e && r.e.pos === "PREP") && /^(in|de|ab|ex|ad|per|pro|propter|secundum|sine|cum|ante|post|super|supra|inter|circa|contra|praeter|ultra|infra)$/.test(pw));
}
const DICENDUM = Tags.sig(en, en.analyze("dicendum").find((r) => r.x && r.x.pos === "VPAR" && r.x.a.case === "NOM" && r.x.a.gender === "N"));
const count = {};
const bump = (k) => { count[k] = (count[k] || 0) + 1; };

for (const text of args.filter((a) => !a.startsWith("--"))) {
  for (const b of T.load(text).books) {
    const file = path.join(ROOT, text, "tags", b.id + ".json");
    if (!fs.existsSync(file)) continue;
    const tags = JSON.parse(fs.readFileSync(file, "utf8"));
    let changed = false;
    for (const p of b.paras) {
      const ws = T.words(p.t);
      const t = tags[p.k] || (tags[p.k] = {});
      for (const i in t) if (t[i].endsWith("~")) { if (Tags.named(t[i])) t[i] = Tags.named(t[i]); else delete t[i]; changed = true; }
      for (let i = 0; i < ws.length; i++) {
        const w = low(ws[i]);
        let tg = t[i];
        // an indeclinable noun's headword used to be blank ("|N|X X X"); name the reading by its word now
        if (tg && tg[0] === "|") {
          const r = en.analyze(ws[i]).find((x) => Tags.sig(en, x).split("|").slice(1).join("|") === tg.slice(1));
          if (r) { t[i] = tg = Tags.sig(en, r); bump("renamed"); changed = true; }
        }
        if (/^aliqu/.test(w) && tg && /^(aliquid|aliqui, aliquae|aliquis) ADJECT\|/.test(tg)) { t[i] = tg.replace("ADJECT", "INDEF"); bump("aliquid"); changed = true; }
        else if (/^alic/.test(w) && !tg) {
          // alicuius, alicui: the dictionary's first reading is the adjective; the pronoun is the one the treebank has
          const res = en.analyze(ws[i]), f0 = res[0] && Tags.sig(en, res[0]);
          const alt = f0 && /^aliqui, aliquae ADJECT\|/.test(f0) ? res.find((r) => Tags.sig(en, r) === f0.replace("ADJECT", "INDEF")) : null;
          if (alt) { t[i] = Tags.sig(en, alt); bump("aliquid"); changed = true; }
        }
        else if (w === "quod" && i > 0 && tg !== "quod|CONJ|" && thatQuod(ws, i)) { t[i] = "quod|CONJ|"; bump("quod"); changed = true; }
        else if (/^agen(s|tis|ti|tem|te|tes|tium|tibus)$/.test(w) && /^ago, agere[^|]*\|VPAR\|/.test(tg || Tags.sig(en, en.analyze(ws[i])[0]))) {
          const [, cs, nm] = (tg || Tags.sig(en, en.analyze(ws[i])[0])).split("|")[2].match(/^(\w+) (\w)/) || [];
          const noun = en.analyze(ws[i]).find((r) => r.x && r.x.pos === "N" && /^agens/.test(en.dictionaryForm(r.e).text) && r.x.a.case === cs && r.x.a.num === nm);
          const nx = ws[i + 1] && !/[.,;:]/.test((p.t.split(ws[i])[1] || "").slice(0, 2)) ? en.analyze(ws[i + 1]).find((r) => r.x && /^(N|PRON|ADJ)$/.test(r.x.pos) && r.x.a.case === "ACC") : null;
          if (noun && !nx) { t[i] = Tags.sig(en, noun); bump("agens"); changed = true; }
        }
        else if (w === "esse" && i > 0 && (!tg || /\|V\|/.test(tg)) && esseNoun(ws, i)) { t[i] = ESSE_SIG; bump("esse"); changed = true; }
        else if (w === "contra" && !tg && i > 0 && /^se[dp]$/.test(low(ws[i - 1]))) { t[i] = "contra|ADV|POS"; bump("contra"); changed = true; }
        else if (w === "secundum" && !tg && i > 0 && low(ws[i - 1]) === "ad") { t[i] = "secundus, secunda, secundum|ADJ|ACC S N POS"; bump("secundum"); changed = true; }
        else if (w === "dicendum" && i > 0 && low(ws[i - 1]) !== "respondeo" && /^(quod|est)$/.test(low(ws[i + 1] || "")) && (!tg || /^dico, .*\|VPAR\|ACC S/.test(tg))) { t[i] = DICENDUM; bump("dicendum"); changed = true; }
        else if (/^(cuius|quorum|quarum)$/.test(w) && tg && /^qui, quae INDEF\|/.test(tg) && !(i > 0 && /^(si|nisi|ne|num|sive)$/.test(low(ws[i - 1])))) {
          // the relative is often the dictionary's own first reading: then no tag is needed
          const rel = tg.replace("INDEF", "REL"), res = en.analyze(ws[i]);
          if (Tags.sig(en, res[0]) === rel) { delete t[i]; bump("cuius"); changed = true; }
          else if (res.some((r) => Tags.sig(en, r) === rel)) { t[i] = rel; bump("cuius"); changed = true; }
        }
        else if (tg && /^unus, una, unum\|ADJ\|\w+ S /.test(tg)) {
          const one = tg.replace("unus, una, unum|ADJ", "unus|NUM").replace(/ POS$/, ""), res = en.analyze(ws[i]);
          if (Tags.sig(en, res[0]) === one) { delete t[i]; bump("unus"); changed = true; }
          else if (res.some((r) => Tags.sig(en, r) === one)) { t[i] = one; bump("unus"); changed = true; }
        }
        else if (tg && /^(Quintus|Sextus), /.test(tg) && /^[a-z]/.test(ws[i])) { delete t[i]; bump("quintum"); changed = true; }
        else if (w === "quod" && tg && /^quod\|ADV\|/.test(tg)) { delete t[i]; bump("quod adverb"); changed = true; }
        else if (w === "quasi" && tg === "quasi|CONJ|") { delete t[i]; bump("quasi"); changed = true; }
        else if (w === "cum" && tg === "cum|PREP|") {
          const nx = ws[i + 1] ? first(ws[i + 1], t[i + 1]) : null;
          if (!abl(nx)) { delete t[i]; bump("cum"); changed = true; }
        } else if (w === "modo" && i > 0 && (!tg || tg === "modo|ADV|POS")) {
          // the adverb "only": after a word that describes it (hoc modo, alio modo, uno modo) it is modus
          const noun = en.analyze(ws[i]).find((r) => r.x && r.x.pos === "N" && r.x.a.case === "ABL" && r.x.a.num === "S" && /^modus/.test(en.dictionaryForm(r.e).text));
          const desc = en.analyze(ws[i - 1]).some((r) => r.x && r.x.a.case === "ABL" && r.x.a.num === "S" && /^(ADJ|PRON|NUM)$/.test(r.x.pos) && !/^(REL|INTERR)$/.test(r.e && r.e.a ? r.e.a.kind || "" : ""));
          if (noun && desc) { t[i] = Tags.sig(en, noun); bump("modo"); changed = true; }
        }
      }
      if (!Object.keys(t).length) delete tags[p.k];
    }
    if (changed && !dry) fs.writeFileSync(file, JSON.stringify(tags));
  }
}
console.log(count, dry ? "(dry run: nothing written)" : "");
