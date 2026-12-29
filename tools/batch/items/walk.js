#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Items and results of the `walk` and `walkcheck` jobs (written walk-throughs for the Gospels).
//   node tools/batch/items/walk.js make OUTDIR [--books jo,lc,mt,mc] [--trial 40] [--seed S]
//        OUTDIR/trial.json and rest.json: one item per verse that has no written walk-through yet
//   node tools/batch/items/walk.js check ITEMS.json DRAFTS.json OUT.json    the items for `walkcheck`
//   node tools/batch/items/walk.js apply CHECKED.json...                    into bible/breakdown/
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const H = require("../../breakdown/harness.js");
const B = require(path.join(H.ROOT, "breakdown.js"));
const T = require(path.join(H.ROOT, "tests", "lib", "texts.js"));

const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);

// the sentences of a verse, by the rule tests/breakdown.test.js holds them to
function sentencesOf(t) {
  const plain = t.replace(/<[^>]*>/g, (m) => " ".repeat(m.length));
  const ends = [...plain.matchAll(/\p{L}+/gu)].map((m) => m.index + m[0].length);
  const out = [];
  let lo = 0;
  ends.forEach((e, i) => { if (i === ends.length - 1 || /^\s*[.;:?!]/.test(plain.slice(e))) { out.push([lo, i]); lo = i + 1; } });
  return out;
}

// the site's machine parse of the verse, in a few lines
function analysis(pieces, words) {
  return (pieces || []).map((p) => {
    const s = B.fromParse(p, words);
    return s ? s.clauses.map((c) => `  ${c.kind}${c.to !== undefined ? " on word " + c.to : ""}: words ${c.w.join(" ")}; ` + Object.entries(c.roles).map(([i, r]) => r + i).join(" ")).join("\n") : "";
  }).filter(Boolean).join("\n");
}

function make(opt = {}) {
  const o = { books: ["jo", "lc", "mt", "mc"], trial: 40, seed: "verba", ...opt };
  const all = [], texts = T.load("bible").books;
  for (const id of o.books) {
    const bk = texts.find((b) => b.id === id);
    if (!bk) throw new Error("no book " + id);
    const done = read(path.join(H.ROOT, "bible", "breakdown", id + ".json"), {});
    const parse = read(path.join(H.ROOT, "bible", "parse", id + ".json"), {});
    const english = read(path.join(H.ROOT, "bible", "en", id + ".json"), {});
    for (const p of bk.paras) {
      if (done[p.k]) continue;
      const { words, punct } = H.paraWords(p.t);
      if (!words.length || words.length !== T.words(p.t).length) continue;
      all.push({
        id: `walk ${id} ${p.k}`, book: id, k: p.k, ref: `${bk.entry.code} ${p.k}`, words, sentences: sentencesOf(p.t),
        text: words.map((w, i) => w + (punct[i] || "")).join(" "), english: english[p.k] || "", analysis: analysis(parse[p.k], words), baseline: null,
      });
    }
  }
  const chosen = new Set(all.slice().sort((a, b) => hash(o.seed + a.id).localeCompare(hash(o.seed + b.id))).slice(0, o.trial).map((x) => x.id));
  return { trial: all.filter((x) => chosen.has(x.id)), rest: all.filter((x) => !chosen.has(x.id)) };
}

// verses with no usable draft are left out: they can be made again later
const checkItems = (items, drafts) => items.filter((x) => drafts.items[x.id]).map((x) => ({ ...x, draft: drafts.items[x.id].sentences }));

// drafts of verses that are in no checked file: [[items, drafts, checked], ...] file names
const missing = (sets) => sets.flatMap(([items, drafts, checked]) => { const done = read(checked, { items: {} }).items; return checkItems(read(items), read(drafts)).filter((x) => !done[x.id]); });

// adds checked walk-throughs to bible/breakdown/; a verse that already has one keeps it
function apply(files, root = H.ROOT) {
  const dir = path.join(root, "bible", "breakdown"), books = {};
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(f, "utf8"));
    if (d.format !== "verba-walk-1") throw new Error(f + ": not a walk-through file");
    for (const x of Object.values(d.items)) (books[x.book] = books[x.book] || {})[x.k] = x.sentences;
  }
  let n = 0;
  for (const [id, verses] of Object.entries(books)) {
    const f = path.join(dir, id + ".json"), old = read(f, {});
    for (const k of Object.keys(verses)) if (!old[k]) n++;
    const merged = { ...verses, ...old };
    const sorted = Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
    // one verse to a line, so a change shows as that verse
    fs.writeFileSync(f, "{" + Object.entries(sorted).map(([k, v]) => JSON.stringify(k) + ":" + JSON.stringify(v)).join(",\n") + "}\n");
  }
  const ids = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => f.slice(0, -5)).sort();
  fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(ids));
  return n;
}

if (require.main === module) {
  const [cmd, ...argv] = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith("--")) opt[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
  if (cmd === "make" && pos[0]) {
    if (opt.books) opt.books = opt.books.split(",");
    if (opt.trial != null) opt.trial = Number(opt.trial);
    const r = make(opt);
    fs.mkdirSync(pos[0], { recursive: true });
    for (const [name, items] of Object.entries(r)) fs.writeFileSync(path.join(pos[0], name + ".json"), JSON.stringify(items) + "\n");
    console.log(`trial ${r.trial.length} verses, rest ${r.rest.length} verses -> ${pos[0]}`);
  } else if (cmd === "check" && pos.length === 3) {
    const out = checkItems(read(pos[0]), read(pos[1]));
    fs.writeFileSync(pos[2], JSON.stringify(out) + "\n");
    console.log(`${out.length} drafts to check -> ${pos[2]}`);
  } else if (cmd === "missing" && pos.length === 2) {
    const [w, out] = pos, at = (f) => path.join(w, f + ".json");
    const list = missing(["trial", "jo", "lc", "mt", "mc"].filter((p) => fs.existsSync(at("again-" + p))).map((p) => [at(p), at("again-" + p), at("walk-" + p)]));
    fs.writeFileSync(out, JSON.stringify(list) + "\n");
    console.log(`${list.length} verses to check -> ${out}`);
  } else if (cmd === "apply" && pos.length) console.log(`${apply(pos)} walk-throughs added to bible/breakdown/`);
  else { console.log("usage: node tools/batch/items/walk.js make OUTDIR | check ITEMS DRAFTS OUT | missing WORKDIR OUT | apply CHECKED..."); process.exit(1); }
}
module.exports = { make, checkItems, missing, apply, sentencesOf };
