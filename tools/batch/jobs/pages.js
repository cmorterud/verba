// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The Vulgate read again from its page images (items/pages.py, README.md). Two jobs:
//   pages: types what is printed on half a page, without being shown our text
//   judge: where that differs from our text, looks at the spot again and says which of the two is printed
// Neither writes to a text or to corrections.json.
"use strict";
const fs = require("fs");
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const save = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + "\n");
const image = (f) => ({ type: "image", source: { type: "base64", media_type: "image/webp", data: fs.readFileSync(f).toString("base64") } });
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (properties) => obj({ lines: { type: "array", items: obj(properties) } });

const pages = {
  system: [
    "You type out printed Latin from a picture of part of a page: the Vulgate Bible, edited by Hetzenauer, printed in 1914.",
    "Type exactly what is printed. You are a camera, not an editor. You may know this text by heart, and this printing may differ from what you remember, or have a misprint: type the letters on the page, never the ones you expect. Do not correct, complete or modernize anything.",
    "Give one entry for every printed line, from top to bottom, leaving none out. t is the whole line from left to right. Where a line has wide gaps, it is still one line.",
    "Keep æ and œ, capitals, punctuation, and the hyphen of a word broken at the end of a line. Type each half of a broken word on its own line.",
    "Leave out the verse and chapter numbers, and the small raised letters that point to footnotes.",
    "kind is 'text' for the words of Scripture, 'heading' for titles and section headings (centered, bold or in large capitals), and 'other' for footnotes, page numbers and margin notes.",
    "If a word cannot be read, put ? for each letter you cannot see.",
  ].join("\n"),
  schema: list({ t: { type: "string" }, kind: { type: "string", enum: ["text", "heading", "other"] } }),
  effort: "low",                                   // copying, not reasoning
  maxTokens: 8000,
  outFor: () => 1500,                              // a guess until the trial: about 25 lines of 13 words, and a little thinking
  load: json,
  prompt: (it) => [image(it.img), { type: "text", text: "Type out this part of the page." }],
  validate(a, it) {
    if (!a || !Array.isArray(a.lines) || a.lines.some((l) => typeof l.t !== "string" || typeof l.kind !== "string")) return "not a list of lines";
    // much less than our text has there: the answer stopped early
    const n = a.lines.filter((l) => l.kind === "text").reduce((s, l) => s + (l.t.match(/\p{L}+/gu) || []).length, 0);
    if (n < it.words * 0.6) return `only ${n} words of about ${it.words}`;
    return { sure: true, lines: a.lines.map((l) => ({ t: l.t, kind: l.kind })) };
  },
  differs: () => false,
  same: () => true,
  none: () => false,
  // the fake reader copies our text, ten words to a line, and misreads one word on every third picture
  mock(it, pass, i) {
    const w = it.mock.slice(), lines = [];
    if (i % 3 === 0 && w.length > 20) w[15] = "mockword";
    for (let k = 0; k < w.length; k += 10) lines.push({ t: w.slice(k, k + 10).join(" "), kind: "text" });
    return { lines };
  },
  write(final, { out }) {
    const cur = fs.existsSync(out) ? json(out) : {};
    for (const f of final) cur[f.item.id] = f.ans.lines;
    save(out, cur);
    return Object.keys(cur).length;
  },
};

const PICKS = ["A", "B", "neither", "unclear"];
const judge = {
  system: [
    "You settle differences between two typed copies of a printed Latin book, the Vulgate Bible printed in 1914, by looking at the page.",
    "For each numbered spot you get a picture of the printed lines around it, and two copies, A and B, of a few words there. They differ in one place.",
    "pick: 'A' or 'B' for the copy whose words are the ones printed, 'neither' if the page has something else there, 'unclear' if the print cannot be read or the words are not in the picture.",
    "Decide only from the letters in the picture, never from what the Latin should say or what you remember of the Bible. A misprint on the page is still what is printed.",
    "Ignore capitals, punctuation, verse numbers and small raised footnote letters. A word broken by a hyphen at the end of a line counts as one whole word. Its second half stands at the start of the next line.",
    "Headings, margin notes and footnotes are not part of the text: if the difference is only that one copy has words from them, pick the other.",
    "print: for 'neither', the words that are printed there. Otherwise an empty string.",
    "Answer every spot once, with its number as n.",
  ].join("\n"),
  schema: list({ n: { type: "integer" }, pick: { type: "string", enum: PICKS }, print: { type: "string" } }),
  outFor: (r) => 100 * r.params.messages[0].content.filter((c) => c.type === "image").length,   // a guess until the trial
  load: json,
  prompt: (it) => it.spots.flatMap((s, k) => [{ type: "text", text: `Spot ${k + 1}\nA: ${s.A}\nB: ${s.B}` }, image(s.img)]),
  validate(a, it) {
    if (!a || !Array.isArray(a.lines)) return "not a list of answers";
    const n = new Set(a.lines.map((l) => l.n));
    if (a.lines.length !== it.spots.length || it.spots.some((_, k) => !n.has(k + 1))) return "not one answer for each spot";
    if (a.lines.some((l) => !PICKS.includes(l.pick))) return "pick is not one of the choices";
    return { sure: true, spots: Object.fromEntries(a.lines.map((l) => [l.n, { pick: l.pick, print: String(l.print || "").slice(0, 200) }])) };
  },
  differs: () => false,
  same: () => true,
  none: () => false,
  mock: (it) => ({ lines: it.spots.map((s, k) => ({ n: k + 1, pick: s.ours_is, print: "" })) }),
  write(final, { out }) {
    const cur = fs.existsSync(out) ? json(out) : {};
    for (const f of final) cur[f.item.id] = f.ans.spots;
    save(out, cur);
    return Object.keys(cur).length;
  },
};

module.exports = { pages, judge };
