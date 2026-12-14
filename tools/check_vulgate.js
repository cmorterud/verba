// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
const fs = require("fs"), path = require("path");
// Checks every word of the Clementine Vulgate against the Verba dictionary engine.
// Text: https://github.com/BibleGet-I-O/Clementine-Vulgate (src/utf8), from the Clementine Vulgate Project (public domain).
// usage: node tools/check_vulgate.js <folder of Clementine Vulgate .lat files> [output.json] [engine.js] [data.json]
const Engine = require(path.resolve(process.argv[4] || path.join(__dirname, "..", "engine.js")));
const en = new Engine(JSON.parse(fs.readFileSync(process.argv[5] || path.join(__dirname, "..", "data.json"), "utf8")));
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".lat"));
const words = new Map(); // norm -> {count, lower, upper, forms:Set, refs:[]}
let total = 0;
for (const f of files) {
  const book = f.replace(".lat", "");
  for (const line of fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/)) {
    const m = line.match(/^(\d+:\d+)\s+(.*)$/);
    if (!m) continue;
    const text = m[2].replace(/<[^>]*>/g, " ").replace(/\u009c/g, "oe").replace(/\u008c/g, "Oe").replace(/[æ]/g, "ae").replace(/[Æ]/g, "Ae").replace(/œ/g, "oe").replace(/Œ/g, "Oe");
    for (const tok of text.match(/[\p{L}]+/gu) || []) {
      const plain = tok.normalize("NFD").replace(/[̀-ͯ]/g, "");
      const n = Engine.norm(plain);
      if (!n) continue;
      total++;
      let w = words.get(n);
      if (!w) words.set(n, (w = { n, count: 0, lower: 0, upper: 0, forms: new Map(), refs: [] }));
      w.count++;
      if (/^[A-Z]/.test(plain)) w.upper++; else w.lower++;
      w.forms.set(plain, (w.forms.get(plain) || 0) + 1);
      if (w.refs.length < 3) w.refs.push(book + " " + m[1]);
    }
  }
}
console.error("tokens", total, "unique", words.size);
const out = [];
let t0 = Date.now(), i = 0;
for (const w of words.values()) {
  const isName = w.lower === 0;
  // names only count if the dictionary has them as written (spelling rules would match look-alike words)
  const r = isName ? en.analyzeCore(w.n) : en.analyze(w.n);
  w.found = r.length > 0;
  w.viaEnclitic = w.found && r.every((x) => x.enclitic);
  w.trick = w.found && r.every((x) => x.trick) ? r[0].trick.kind : null;
  if (w.trick) w.trickTo = r[0].trick.form || (r[0].trick.parts || []).join(" + ");
  if (!w.found) {
    // spelling variant? (ae/e/oe, ph/f, doubled letters, y/i, etc.)
    const s = isName ? [] : en.suggest(w.n, { max: 3, budgetMs: 60 });
    w.variant = s.find((x) => x.cost === 0.5) || null;
    w.near = !w.variant && s.find((x) => x.cost <= 1) || null;
    w.cat = w.lower === 0 ? "name" : w.variant ? "spelling" : "word";
  }
  if (++i % 2000 === 0) console.error(i, Date.now() - t0, "ms");
  out.push(w);
}
const missing = out.filter((w) => !w.found);
const tricks = {};
for (const w of out.filter((w) => w.trick)) {
  (tricks[w.trick] = tricks[w.trick] || { unique: 0, tokens: 0, top: [] });
  tricks[w.trick].unique++; tricks[w.trick].tokens += w.count;
  tricks[w.trick].top.push([[...w.forms.keys()][0], w.trickTo, w.count]);
}
for (const k in tricks) tricks[k].top = tricks[k].top.sort((a, b) => b[2] - a[2]).slice(0, 40);
const json = missing.map((w) => ({
  w: [...w.forms.entries()].sort((a, b) => b[1] - a[1])[0][0],
  n: w.n, c: w.count, cat: w.cat, refs: w.refs,
  v: w.variant ? { form: w.variant.form, mean: (w.variant.best.u ? w.variant.best.u.mean : w.variant.best.e.mean).slice(0, 80) } : null,
  near: w.near ? { form: w.near.form, mean: (w.near.best.u ? w.near.best.u.mean : w.near.best.e.mean).slice(0, 80) } : null,
}));
const tokMissing = missing.reduce((a, w) => a + w.count, 0);
const summary = { tricks, tokens: total, unique: words.size, uniqueFound: words.size - missing.length, tokensMissing: tokMissing, enclOnly: out.filter((w) => w.viaEnclitic).length };
for (const c of ["name", "spelling", "word"]) summary[c] = { unique: missing.filter((w) => w.cat === c).length, tokens: missing.filter((w) => w.cat === c).reduce((a, w) => a + w.count, 0) };
const outFile = process.argv[3] || path.join(__dirname, "..", "vulgate-check.json");
fs.writeFileSync(outFile, JSON.stringify({ source: "Clementine Vulgate (Clementine Vulgate Project text)", checked: new Date().toLocaleDateString("en-CA"), summary, missing: json.sort((a, b) => b.c - a.c) }));
console.log(JSON.stringify(summary, null, 1));
