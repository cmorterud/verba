// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// A context tagger that chooses among the dictionary's own readings of each word (engine.js):
// an averaged perceptron over the word, its neighbours and the readings chosen just before it,
// trained on Universal Dependencies treebanks. It never invents a reading the dictionary hasn't
// got, so whatever it picks the popup can show.
//
//   node tools/tags/tagger.js train model.json.gz a.conllu b.conllu ...
//   node tools/tags/tagger.js eval model.json.gz gold.jsonl [--books 1-1,1-2]
//   node tools/tags/tagger.js tag model.json.gz scg out.jsonl [--books 1-1]
//
// "tag" writes {book, k, i, w, sig, margin} lines for a site text (tests/lib/texts.js names);
// margin is how far the choice beat the runner-up, the tagger's confidence.
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const Tags = require(path.join(ROOT, "tags.js"));
const U = require("./ud.js");

const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);

// ---------- Readings of a form, once each ----------
const cache = new Map();
function readings(form) {
  const n = U.norm(form);
  const key = (/^[A-Z]/.test(form) ? "^" : "") + n;
  if (cache.has(key)) return cache.get(key);
  const res = en.analyze(form);
  const seen = new Map();
  const top = res.length ? Math.max(...res.map((r) => r.score)) : 0;
  res.forEach((r, rank) => {
    const s = Tags.sig(en, r);
    if (seen.has(s)) return;
    const [head, pos, gram] = s.split("|");
    const g = gram.split(" ");
    seen.set(s, { sig: s, r, head, pos, lab: pos + "|" + gram, rank: seen.size, gap: Math.min(8, Math.round((top - r.score) / 5)), g });
  });
  const out = { n, cands: [...seen.values()] };
  cache.set(key, out);
  return out;
}
const CASES = new Set(["NOM", "GEN", "DAT", "ACC", "ABL", "VOC", "LOC"]);
const caseOf = (c) => (c && c.g.find((x) => CASES.has(x))) || "-";
const numOf = (c) => (c && (c.pos === "V" ? c.g[c.g.length - 1] : c.g[1])) || "-";
const moodOf = (c) => (c && c.pos === "V" ? c.g.slice(-3, -2)[0] : "-") || "-";

// ---------- Features ----------
function feats(seq, i, c, prev) {
  const w = seq[i], f = [];
  const C = caseOf(c), N = numOf(c), M = moodOf(c), P = c.pos;
  f.push("w|" + w.n + "|" + c.sig, "h|" + c.head + "|" + P, "l|" + c.lab, "p|" + P, "r|" + c.rank, "gap|" + c.gap, "sfx|" + w.n.slice(-3) + "|" + c.lab);
  for (const o of [-2, -1, 1, 2]) {
    const x = seq[i + o];
    const xn = x ? x.n : o < 0 ? "<s>" : "</s>";
    f.push("o" + o + "|" + xn + "|" + P + C, "om" + o + "|" + xn + "|" + M + N);
  }
  if (!seq[i - 1] || seq[i - 1].stop) f.push("first|" + c.lab);
  const nx = seq[i + 1];
  if (nx) f.push("npos|" + [...new Set(nx.r.cands.map((x) => x.pos))].sort().join(",") + "|" + P + C);
  const p1 = prev[i - 1], p2 = prev[i - 2];
  f.push("pl|" + (p1 ? p1.lab : "-") + "|" + c.lab, "pp|" + (p1 ? p1.pos : "-") + "|" + (p2 ? p2.pos : "-") + "|" + P);
  if (p1) f.push("agr|" + p1.pos + "|" + P + "|" + (caseOf(p1) === C) + (numOf(p1) === N));
  // the preposition that governs this word: the last one within three words
  for (let k = 1; k <= 3; k++) {
    const p = prev[i - k];
    if (!p) break;
    if (p.pos === "PREP") { f.push("prep|" + k + "|" + p.head + "|" + C); break; }
  }
  return f;
}

// ---------- Averaged perceptron ----------
class Model {
  constructor() { this.w = new Map(); this.u = new Map(); this.t = 1; }
  score(fs) { let s = 0; for (const f of fs) s += this.w.get(f) || 0; return s; }
  update(fs, d) {
    for (const f of fs) {
      this.w.set(f, (this.w.get(f) || 0) + d);
      this.u.set(f, (this.u.get(f) || 0) + this.t * d);
    }
  }
  average() {
    const out = new Map();
    for (const [f, v] of this.w) { const a = v - (this.u.get(f) || 0) / this.t; if (Math.abs(a) > 1e-3) out.set(f, Math.round(a * 1000) / 1000); }
    this.w = out; this.u = new Map();
  }
}
// Best reading for each word of a sequence, left to right
function decode(model, seq, gold) {
  const prev = [], out = [];
  for (let i = 0; i < seq.length; i++) {
    const cs = seq[i].r.cands;
    if (!cs.length) { prev.push(null); out.push(null); continue; }
    const scored = cs.map((c) => ({ c, f: feats(seq, i, c, prev) })).map((x) => Object.assign(x, { s: model.score(x.f) }));
    scored.sort((a, b) => b.s - a.s);
    out.push({ best: scored[0], second: scored[1], all: scored });
    prev.push(gold && gold[i] ? gold[i] : scored[0].c);
  }
  return out;
}

// ---------- Treebank sentences as training sequences ----------
function udSequences(files) {
  const seqs = [];
  for (const file of files) {
    for (const s of U.readConllu(file)) {
      const seq = [], gold = [];
      for (const t of s.toks) {
        const ud = U.mainPart(t);
        const r = readings(t.form);
        const { fits } = U.bestFits(en, r.cands.map((c) => c.r), ud);
        seq.push({ n: r.n, r });
        gold.push(fits.length ? r.cands.find((c) => fits.includes(c.r)) : null);
      }
      seqs.push({ seq, gold, ref: s.ref });
    }
  }
  return seqs;
}

// Reviewed site words as training sequences: {book, k, i, w, sig} lines (tag output with a
// review applied); a paragraph is one sequence, and a word whose sig names no reading is untaught.
function siteTraining(file) {
  const byPara = new Map();
  for (const line of fs.readFileSync(file, "utf8").trim().split("\n")) {
    const g = JSON.parse(line);
    const k = g.book + " " + g.k;
    if (!byPara.has(k)) byPara.set(k, { book: g.book, k: g.k, sig: new Map() });
    if (g.sig) byPara.get(k).sig.set(g.i, g.sig);
  }
  const books = new Set([...byPara.values()].map((p) => p.book));
  const name = [...books][0].includes(":") ? "bible" : "scg";
  const out = [];
  for (const p of siteSequences(name, books)) {
    const want = byPara.get(p.book + " " + p.k);
    if (!want) continue;
    out.push({ seq: p.seq, gold: p.seq.map((t, i) => t.r.cands.find((c) => c.sig === want.sig.get(i)) || null), ref: p.book });
  }
  return out;
}

function train(seqs, epochs) {
  const m = new Model();
  for (let ep = 0; ep < epochs; ep++) {
    let right = 0, all = 0;
    for (let k = seqs.length - 1; k > 0; k--) { const j = (k * 7919 + ep * 104729) % (k + 1); [seqs[k], seqs[j]] = [seqs[j], seqs[k]]; }
    for (const { seq, gold } of seqs) {
      const prev = [];
      for (let i = 0; i < seq.length; i++) {
        const g = gold[i], cs = seq[i].r.cands;
        if (!g || cs.length < 2) { prev.push(g || cs[0] || null); continue; }
        let best = null, bs = -Infinity, bf = null, gf = null;
        for (const c of cs) {
          const f = feats(seq, i, c, prev);
          const s = m.score(f);
          if (c === g) gf = f;
          if (s > bs) { bs = s; best = c; bf = f; }
        }
        all++;
        if (best === g) right++;
        else { m.update(gf, 1); m.update(bf, -1); }
        m.t++;
        prev.push(g);
      }
    }
    console.error(`epoch ${ep + 1}: ${(100 * right / all).toFixed(2)}% on training`);
  }
  m.average();
  return m;
}
const save = (m, file) => fs.writeFileSync(file, zlib.gzipSync(JSON.stringify([...m.w])));
const load = (file) => { const m = new Model(); m.w = new Map(JSON.parse(zlib.gunzipSync(fs.readFileSync(file)))); return m; };

// ---------- A site text as sequences (one per paragraph) ----------
function siteSequences(name, only) {
  const T = require(path.join(ROOT, "tests", "lib", "texts.js"));
  const out = [];
  for (const b of T.load(name).books) {
    if (only && !only.has(b.id)) continue;
    for (const p of b.paras) {
      const ws = T.words(p.t);
      out.push({ book: b.id, k: p.k, ws, seq: ws.map((w) => { const r = readings(w); return { n: r.n, r }; }) });
    }
  }
  return out;
}
function tagSite(model, name, only) {
  const lines = [];
  for (const p of siteSequences(name, only)) {
    decode(model, p.seq).forEach((d, i) => {
      if (!d) return;
      lines.push({ book: p.book, k: p.k, i, w: p.ws[i], sig: d.best.c.sig, margin: d.second ? Math.round((d.best.s - d.second.s) * 100) / 100 : 99 });
    });
  }
  return lines;
}

if (require.main === module) {
  const [cmd, modelFile, ...rest] = process.argv.slice(2);
  const bi = rest.indexOf("--books");
  const only = bi >= 0 ? new Set(rest.splice(bi, 2)[1].split(",")) : null;
  const ei = rest.indexOf("--epochs");
  const epochs = ei >= 0 ? Number(rest.splice(ei, 2)[1]) : 6;
  const xi = rest.indexOf("--exclude");
  const exclude = xi >= 0 ? new RegExp(rest.splice(xi, 2)[1]) : null;
  const si = rest.indexOf("--site");
  const siteFile = si >= 0 ? rest.splice(si, 2)[1] : null;
  if (cmd === "train") {
    let seqs = udSequences(rest);
    // the site's own reviewed words count several times over: they are the kind of text to be tagged
    if (siteFile) { const own = siteTraining(siteFile); for (let k = 0; k < 5; k++) seqs = seqs.concat(own.map((s) => Object.assign({}, s))); }
    if (exclude) seqs = seqs.filter((s) => !exclude.test(s.ref));
    console.error(`${seqs.length} sentences, ${seqs.reduce((a, s) => a + s.seq.length, 0)} words`);
    const m = train(seqs, epochs);
    save(m, modelFile);
    console.error(`${m.w.size} weights`);
  } else if (cmd === "tag") {
    const lines = tagSite(load(modelFile), rest[0], only);
    fs.writeFileSync(rest[1], lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
    console.error(`${lines.length} words tagged`);
  }
}
module.exports = { readings, decode, load, siteSequences, tagSite };
