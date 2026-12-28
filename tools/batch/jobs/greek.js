// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The `greek` job: is each word of the New Testament (or the Old Testament) read as the right word, with the right meaning first, judged
// from the Greek it translates? Items come from items/greek.js.
// Output: tools/greek-review.json { "<item id>": {h, uses, pick, wrong:[{ref, form}], suggest, ...} }, and beside it a
// .txt to read. Proposals only: tools/corrections.json is changed by a person (or a later step) after reading them.
"use strict";
const fs = require("fs");

const SCHEMA = {
  type: "object",
  properties: { pick: { type: "integer" }, wrong: { type: "array", items: { type: "integer" } }, suggest: { type: "string" }, sure: { type: "boolean" }, why: { type: "string" } },
  required: ["pick", "wrong", "suggest", "sure", "why"],
  additionalProperties: false,
};
const system = [
  "You check a Latin dictionary for readers of the Vulgate, using the Greek text the Latin translates.",
  "You get one dictionary entry with its numbered meanings, and verses that each contain a form the dictionary assigns to that entry, marked in [[double brackets]]. Under each verse are the Greek, the Douay-Rheims English, and the English the dictionary shows for that form.",
  "pick: the number of the meaning that best fits the word in these verses, found from the Greek word it translates. Answer 1 if the first meaning is acceptable, even if another is slightly better. Answer 0 if none fits.",
  "wrong: the numbers of the verses where the form is not a form of this entry at all, but of a different Latin word or part of speech (for example a noun in -tor taken for a command of a verb). Empty if there are none. If the dictionary only shows the wrong case, person, number or gender of the right word, do not list it.",
  "suggest: when pick is 0 or wrong is not empty, the right Latin headword and a short English meaning, such as 'intentator, -oris m.: one who cannot be tempted'. Otherwise an empty string.",
  "If the entry is given as 'no entry', the dictionary does not know the word: answer pick 0, and suggest its headword and meaning. If the form looks like a misprint, say so in why.",
  "The Vulgate sometimes follows a different Greek text or translates freely, and the Greek verse may be cut differently from the Latin one. If the Greek has no word for the Latin one, judge from the Latin and the English and set sure to false unless the Latin is plain.",
  "Where a verse's Greek is marked 'Septuagint, not the source', the Latin was made from the Hebrew: use the Greek only as a second witness, and judge from the Latin and the English where they agree against it.",
  "Set sure to false whenever you do not know: that is better than a wrong correction. Give a reason in one short sentence that names the Greek word.",
].join("\n");

const flagged = (a) => a.pick !== 1 || a.wrong.length > 0;
const read = (a) => (a ? { pick: a.pick, wrong: a.wrong, suggest: a.suggest, sure: a.sure, why: a.why } : null);

module.exports = {
  system,
  schema: SCHEMA,
  // Sonnet 5.6: from the 300-item trial (2026-12-22, billed $0.753); the others are still guesses
  outFor: (r) => (/haiku/.test(r.params.model) ? 400 : /-5-6/.test(r.params.model) ? 300 : 900),
  load: (file) => JSON.parse(fs.readFileSync(file, "utf8")),
  prompt: (it) => (it.h ? `entry: ${it.h} (${it.pos})\nmeanings:\n${it.senses.map((s, j) => `  ${j + 1}) ${s}`).join("\n")}` : "entry: no entry") + "\nverses:\n" +
    it.verses.map((v, j) => `  ${j + 1}) ${v.ref}: ${v.la}\n      Greek${v.heb ? " (Septuagint, not the source)" : ""}: ${v.gr || "(none for this verse: judge from the Latin and the Douay-Rheims)"}\n      Douay-Rheims: ${v.en || "(not available)"}\n      dictionary shows: ${v.shows || "(nothing)"}`).join("\n"),
  validate(a, it) {
    if (!a || !Number.isInteger(a.pick) || a.pick < 0 || a.pick > it.senses.length || typeof a.sure !== "boolean") return "answer out of range";
    if (!Array.isArray(a.wrong) || a.wrong.some((n) => !Number.isInteger(n) || n < 1 || n > it.verses.length)) return "wrong: not a verse number";
    return { pick: a.pick, wrong: [...new Set(a.wrong)].sort((x, y) => x - y), suggest: String(a.suggest || "").slice(0, 300), sure: a.sure, why: String(a.why || "").slice(0, 400) };
  },
  // a second read goes to every item whose first read proposes a change
  differs: (a) => flagged(a),
  same: (a, b) => a.pick === b.pick && String(a.wrong) === String(b.wrong),
  none: () => false,                               // "none fits" is a finding here, not a failure
  mock: (it, pass, i) => ({ pick: it.senses.length ? 1 : 0, wrong: [], suggest: it.senses.length ? "" : "mock", sure: pass === 2 || i % 5 !== 3, why: "mock answer" }),
  write(final, { out }) {
    const cur = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};
    for (const f of final) {
      const it = f.item, a = f.ans;
      cur[it.id] = { h: it.h, pos: it.pos, uses: it.uses, first: it.senses[0] || null, pick: a.pick, sense: a.pick ? it.senses[a.pick - 1] : null, wrong: a.wrong.map((n) => ({ ref: it.verses[n - 1].ref, form: it.verses[n - 1].form })), suggest: a.suggest, why: a.why, forms: it.verses.map((v) => `${v.form} (${v.ref})`), sure: a.sure, first_read: read(f.a1), second_read: read(f.a2) };
    }
    fs.writeFileSync(out, JSON.stringify(cur, null, 1) + "\n");
    fs.writeFileSync(out.replace(/\.json$/, "") + ".txt", report(cur));
    return Object.keys(cur).length;
  },
};

function report(d) {
  const every = Object.values(d).sort((a, b) => b.uses - a.uses), all = every.filter((x) => x.sure !== false), part = (title, xs, line) => `# ${title}: ${xs.length}\n${xs.map(line).join("\n")}\n`;
  const at = (x) => x.wrong.map((w) => `${w.form} (${w.ref})`).join(", ");
  return [
    part("No entry", all.filter((x) => !x.h), (x) => `${x.forms[0]}: ${x.suggest} | ${x.why}`),
    part("Read as the wrong word", all.filter((x) => x.h && x.wrong.length), (x) => `${at(x)}: read as ${x.h} "${x.first}"; ${x.suggest} | ${x.why}`),
    part("None of the meanings fits", all.filter((x) => x.h && !x.wrong.length && x.pick === 0), (x) => `${x.h} "${x.first}", ${x.forms.join(", ")}: ${x.suggest} | ${x.why}`),
    part("Another meaning should come first", all.filter((x) => x.h && !x.wrong.length && x.pick > 1), (x) => `${x.h}, ${x.uses} uses, ${x.forms.length} forms here: "${x.sense}" before "${x.first}" | ${x.why}`),
    part("Not sure", every.filter((x) => x.sure === false), (x) => `${x.h || "no entry"} "${x.first || ""}", ${x.forms.join(", ")}: ${x.suggest || (x.pick > 1 ? `"${x.sense}" first` : "")} | ${x.why}`),
    `# Fine as it is: ${all.filter((x) => x.h && !flagged(x)).length}\n`,
  ].join("\n");
}
