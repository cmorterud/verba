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
// what the features ask of a reading: its case, number, gender, mood and person ("-" where it has none)
function gram(c) {
  if (c.m) return c.m;
  const r = c.r, a = r.x ? r.x.a : r.u ? r.u.a : r.direct || {};
  c.m = { C: a.case || (c.pos === "PREP" && r.e && r.e.a && r.e.a.case) || "-", N: a.num || "-", G: a.gender || "-", M: a.mood || "-", S: a.person ? a.person + a.num : "-" };
  c.m.fin = c.pos === "V" && /^(IND|SUB|IMP)$/.test(c.m.M);
  c.m.nominal = /^(N|ADJ|PRON|PACK|NUM|VPAR)$/.test(c.pos);
  return c.m;
}
const genderOk = (a, b) => a === b || a === "X" || b === "X" || a === "-" || b === "-" || (a === "C" && b !== "N") || (b === "C" && a !== "N");
const numberOk = (a, b) => a === b || a === "X" || b === "X" || a === "-" || b === "-";
const agree = (x, y) => x.C === y.C && numberOk(x.N, y.N) && genderOk(x.G, y.G);

// ---------- Features ----------
// A sequence is [{ n, r, p }]: the plain form, its readings, and the punctuation after it ("." a stop, "," or "").
// where the nearest finite verb stands on each side, within the sentence
function layOut(seq) {
  if (seq.laid) return;
  const verb = (w) => { const c = w.r.cands[0]; return c && gram(c).fin ? c : null; };
  for (let i = 0, last = null; i < seq.length; i++) { seq[i].vl = last; const v = verb(seq[i]); if (v) last = v; if (seq[i].p === ".") last = null; }
  for (let i = seq.length - 1, next = null; i >= 0; i--) { if (seq[i].p === ".") next = null; seq[i].vr = next; const v = verb(seq[i]); if (v) next = v; }
  Object.defineProperty(seq, "laid", { value: true });
}
// the features that do not depend on the readings chosen before this word
function fixedFeats(seq, i, c) {
  const w = seq[i], f = [], g = gram(c), C = g.C, P = c.pos, MN = g.M + g.S;
  f.push("w|" + w.n + "|" + c.sig, "h|" + c.head + "|" + P, "l|" + c.lab, "p|" + P, "r|" + c.rank, "gap|" + c.gap, "sfx|" + w.n.slice(-3) + "|" + c.lab);
  for (const o of [-2, -1, 1, 2]) {
    const x = seq[i + o];
    const xn = x ? x.n : o < 0 ? "<s>" : "</s>";
    f.push("o" + o + "|" + xn + "|" + P + C, "om" + o + "|" + xn + "|" + MN);
  }
  const before = i ? seq[i - 1].p : ".";
  if (before) f.push("pb|" + before + "|" + c.lab, "pbh|" + before + "|" + c.head + "|" + P);
  if (w.p) f.push("pa|" + w.p + "|" + P + C + MN);
  for (const o of [1, 2]) {
    const nx = seq[i + o];
    if (!nx || (o === 2 && seq[i + 1].p)) break;
    if (o === 1) f.push("npos|" + [...new Set(nx.r.cands.map((x) => x.pos))].sort().join(",") + "|" + P + C, "nh|" + c.head + "|" + (nx.r.cands[0] ? nx.r.cands[0].lab : "-") + "|" + C);
    // could the next word go with this one (same case, number and gender)?
    if (g.nominal) f.push("nagr" + o + "|" + P + "|" + C + "|" + (nx.r.cands.some((x) => gram(x).nominal && agree(g, gram(x))) ? [...new Set(nx.r.cands.filter((x) => gram(x).nominal && agree(g, gram(x))).map((x) => x.pos))].sort().join(",") : "none"));
  }
  // the verbs on either side: what they take (their word), and whether this could be their subject
  for (const [side, v] of [["R", w.vr], ["L", w.vl]]) {
    if (!g.nominal && !g.fin) break;
    if (!v) { f.push("v" + side + "|none|" + P + C + g.M); continue; }
    const vg = gram(v);
    f.push("v" + side + "|" + v.head + "|" + P + C, "vn" + side + "|" + vg.S + "|" + (g.fin ? g.S : C + g.N) + "|" + (P === "PRON" ? c.head : P), "vv" + side + "|" + v.lab.split(" ").includes("PASSIVE") + "|" + C);
  }
  return f;
}
// the features that look at the readings chosen for the words before
function chosenFeats(seq, i, c, prev) {
  const f = [], g = gram(c), C = g.C, P = c.pos;
  const p1 = prev[i - 1], p2 = prev[i - 2], cut = i ? seq[i - 1].p : ".";
  f.push("pl|" + (p1 ? p1.lab : "-") + "|" + c.lab, "pp|" + (p1 ? p1.pos : "-") + "|" + (p2 ? p2.pos : "-") + "|" + P, "plc|" + (p1 ? p1.lab : "-") + "|" + (p2 ? p2.pos + gram(p2).C : "-") + "|" + P + C + g.M);
  if (p1) { const q = gram(p1); f.push("agr|" + p1.pos + "|" + P + "|" + cut + (q.C === C) + numberOk(q.N, g.N) + genderOk(q.G, g.G), "ph|" + p1.head + "|" + P + C); }
  if (p2 && !cut && g.nominal) f.push("agr2|" + p2.pos + "|" + p1?.pos + "|" + P + "|" + agree(gram(p2), g));
  // "patris et filii": the word before et, and, or
  if (p1 && p1.pos === "CONJ" && p2) f.push("co|" + p1.head + "|" + p2.pos + gram(p2).C + gram(p2).M + "|" + P + C + g.M);
  // the preposition that governs this word: the last one within three words
  for (let k = 1; k <= 3; k++) {
    const p = prev[i - k];
    if (!p) break;
    if (p.pos === "PREP") { f.push("prep|" + k + "|" + p.head + "|" + C, "prepc|" + k + "|" + gram(p).C + "|" + C + (k > 1 && gram(p1).C === C)); break; }
  }
  // what the sentence already has: a subject, a finite verb and its number
  if (g.nominal || g.fin) {
    let nom = "-", acc = "-", verb = "-";
    for (let k = i - 1; k >= 0 && k >= i - 12 && seq[k].p !== "."; k--) {
      const q = prev[k]; if (!q) continue;
      const m = gram(q);
      if (nom === "-" && m.nominal && m.C === "NOM") nom = m.N;
      if (acc === "-" && m.nominal && m.C === "ACC") acc = "A";
      if (m.fin) { verb = m.S; break; }
    }
    f.push("has|" + nom + acc + verb + "|" + (g.fin ? g.S : C + g.N), "hasv|" + nom + acc + "|" + (w1(seq[i].vr) || "-") + "|" + (g.fin ? "V" + g.S : C + g.N));
  }
  return f;
}
const w1 = (v) => v && gram(v).S;

// ---------- Averaged perceptron ----------
// features are numbered as they are met; a model file is [[feature, weight], ...]
class Model {
  constructor(weights) {
    this.ids = new Map(); this.w = new Float64Array(1 << 20); this.u = new Float64Array(1 << 20); this.t = 1; this.fixed = !!weights;
    for (const [f, v] of weights || []) this.w[this.id(f, true)] = v;
  }
  id(f, add) {
    let k = this.ids.get(f);
    if (k !== undefined || (this.fixed && !add)) return k;
    k = this.ids.size;
    this.ids.set(f, k);
    if (k >= this.w.length) for (const n of ["w", "u"]) { const a = new Float64Array(2 * this[n].length); a.set(this[n]); this[n] = a; }
    return k;
  }
  number(fs) { const out = []; for (const f of fs) { const k = this.id(f); if (k !== undefined) out.push(k); } return out; }
  score(ks) { let s = 0; for (const k of ks) s += this.w[k]; return s; }
  update(ks, d) { for (const k of ks) { this.w[k] += d; this.u[k] += this.t * d; } }
  // the averaged weights, as the model file holds them
  averaged() {
    const out = [];
    for (const [f, k] of this.ids) { const a = this.w[k] - this.u[k] / this.t; if (Math.abs(a) > 1e-2) out.push([f, Math.round(a * 1000) / 1000]); }
    return out;
  }
}
// "ad te" cannot be the ablative: right after a preposition, a word is in a case the preposition takes, or a
// genitive that goes with a later word ("ad eius domum"). The readings left, or all of them if none is.
function afterPrep(cs, before, chosen) {
  if (!before || before.p || !chosen || chosen.pos !== "PREP") return cs;
  const takes = new Set(before.r.cands.filter((c) => c.pos === "PREP").map((c) => gram(c).C));
  if (!takes.size || takes.has("-")) return cs;
  const left = cs.filter((c) => !gram(c).nominal || gram(c).C === "GEN" || gram(c).C === "X" || takes.has(gram(c).C));
  return left.some((c) => takes.has(gram(c).C)) ? left : cs;
}
// Best reading for each word of a sequence, left to right
function decode(model, seq) {
  const prev = [], out = [];
  layOut(seq);
  for (let i = 0; i < seq.length; i++) {
    const cs = afterPrep(seq[i].r.cands, seq[i - 1], prev[i - 1]);
    if (!cs.length) { prev.push(null); out.push(null); continue; }
    const scored = cs.map((c) => ({ c, s: model.score(model.number(fixedFeats(seq, i, c))) + model.score(model.number(chosenFeats(seq, i, c, prev))) }));
    scored.sort((a, b) => b.s - a.s);
    out.push({ best: scored[0], second: scored[1], all: scored });
    prev.push(scored[0].c);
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
        seq.push({ n: r.n, r, p: t.p || "" });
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
  // the features that never change, numbered once per word of each sequence
  for (const { seq, gold } of new Set(seqs)) {
    layOut(seq);
    seq.forEach((w, i) => { if (gold[i] && w.r.cands.length > 1) w.f = w.r.cands.map((c) => Int32Array.from(m.number(fixedFeats(seq, i, c)))); });
  }
  for (let ep = 0; ep < epochs; ep++) {
    let right = 0, all = 0;
    for (let k = seqs.length - 1; k > 0; k--) { const j = (k * 7919 + ep * 104729) % (k + 1); [seqs[k], seqs[j]] = [seqs[j], seqs[k]]; }
    for (const { seq, gold } of seqs) {
      const prev = [];
      for (let i = 0; i < seq.length; i++) {
        const g = gold[i], cs = seq[i].r.cands;
        if (!g || cs.length < 2) { prev.push(g || cs[0] || null); continue; }
        let best = null, bs = -Infinity, bk = 0, bf = null, gk = 0, gf = null, gs = 0;
        for (let k = 0; k < cs.length; k++) {
          const f = m.number(chosenFeats(seq, i, cs[k], prev));
          const s = m.score(seq[i].f[k]) + m.score(f);
          if (cs[k] === g) { gk = k; gf = f; gs = s; }
          if (s > bs) { bs = s; best = cs[k]; bk = k; bf = f; }
        }
        all++;
        if (best === g) right++;
        else { m.update(seq[i].f[gk], 1); m.update(gf, 1); m.update(seq[i].f[bk], -1); m.update(bf, -1); }
        m.t++;
        prev.push(g);
      }
    }
    console.error(`epoch ${ep + 1}: ${(100 * right / all).toFixed(2)}% on training`);
  }
  return m.averaged();
}
const save = (weights, file) => fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(weights)));
const load = (file) => new Model(JSON.parse(zlib.gunzipSync(fs.readFileSync(file))));

// ---------- A site text as sequences (one per paragraph) ----------
function siteSequences(name, only) {
  const T = require(path.join(ROOT, "tests", "lib", "texts.js")), { paraWords } = require("../breakdown/harness.js");
  const out = [];
  for (const b of T.load(name).books) {
    if (only && !only.has(b.id)) continue;
    for (const p of b.paras) {
      const { words: ws, punct } = paraWords(p.t);
      out.push({ book: b.id, k: p.k, ws, seq: ws.map((w, i) => { const r = readings(w); return { n: r.n, r, p: punct[i] }; }) });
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
  const ti = rest.indexOf("--site-times");
  const siteTimes = ti >= 0 ? Number(rest.splice(ti, 2)[1]) : 5;
  const si = rest.indexOf("--site");
  const siteFile = si >= 0 ? rest.splice(si, 2)[1] : null;
  if (cmd === "train") {
    let seqs = udSequences(rest);
    // the site's own reviewed words can count several times over, when they are the kind of text to be tagged
    if (siteFile) { const own = siteTraining(siteFile); for (let k = 0; k < siteTimes; k++) seqs = seqs.concat(own); }
    if (exclude) seqs = seqs.filter((s) => !exclude.test(s.ref));
    console.error(`${seqs.length} sentences, ${seqs.reduce((a, s) => a + s.seq.length, 0)} words`);
    const m = train(seqs, epochs);
    save(m, modelFile);
    console.error(`${m.length} weights`);
  } else if (cmd === "tag") {
    const lines = tagSite(load(modelFile), rest[0], only);
    fs.writeFileSync(rest[1], lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
    console.error(`${lines.length} words tagged`);
  }
}
module.exports = { readings, decode, load, siteSequences, tagSite };
