// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// How right the rule-based breakdown is, as numbers, so each change to breakdown.js shows its effect.
//
//   node tools/breakdown/measure.js john [--show 20]
//       against the hand-written John 1:1-18 breakdowns (bible/breakdown/jo.json)
//   node tools/breakdown/measure.js ittb /tmp/ud/UD_Latin-ITTB [--books 1-1,1-2 | --book-prefix 1-] [--show 20]
//       against the Index Thomisticus Treebank's hand-made dependency parse of the Summa contra
//       Gentiles. The treebank is CC BY-NC-SA 3.0: used here only to measure. Nothing is trained
//       on it and none of it is copied into the repository.
//
// Scores, per word: verbs (V: finite verbs, and the participle of a perfect passive), subjects (S),
// objects (O): precision, recall and F1 of the words marked. Clause count: the share of
// sentences where the number of clauses with a verb equals the number of finite verbs (and
// infinitives with a subject of their own) in the treebank, or of clauses with a verb in John.
"use strict";
const fs = require("fs"), path = require("path");
const H = require("./harness.js");
const T = require(path.join(H.ROOT, "tests", "lib", "texts.js"));

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOW = Number(opt("--show", 0)), CONF = args.includes("--conf") || args.includes("--key"), key0 = opt("--key", ""), ex = new Map(), conf = new Map(), diff = new Map();

class Score {
  constructor() { this.tp = {}; this.fp = {}; this.fn = {}; this.cc = [0, 0]; this.miss = []; }
  word(role, gold, found, label) {
    if (gold && found) this.tp[role] = (this.tp[role] || 0) + 1;
    else if (found) { this.fp[role] = (this.fp[role] || 0) + 1; this.miss.push(`+${role} ${label}`); }
    else if (gold) { this.fn[role] = (this.fn[role] || 0) + 1; this.miss.push(`-${role} ${label}`); }
  }
  count(ok) { this.cc[1]++; if (ok) this.cc[0]++; }
  report(title) {
    const pct = (a) => (100 * a).toFixed(1).padStart(5) + "%";
    console.log(title);
    for (const r of ["V", "S", "O"]) {
      const tp = this.tp[r] || 0, fp = this.fp[r] || 0, fn = this.fn[r] || 0;
      const p = tp / (tp + fp || 1), c = tp / (tp + fn || 1);
      console.log(`  ${r}: precision ${pct(p)}  recall ${pct(c)}  F1 ${pct(2 * p * c / (p + c || 1))}   (${tp + fn} gold)`);
    }
    console.log(`  clause count right: ${pct(this.cc[0] / (this.cc[1] || 1))}   (${this.cc[1]} sentences)`);
    if (SHOW) { const m = new Map(); for (const x of this.miss) m.set(x, (m.get(x) || 0) + 1); console.log("  most common misses:"); for (const [x, n] of [...m].sort((a, b) => b[1] - a[1]).slice(0, SHOW)) console.log(`   ${n}× ${x}`); }
  }
}

function john() {
  const jo = JSON.parse(fs.readFileSync(path.join(H.ROOT, "bible/breakdown/jo.json"), "utf8"));
  const bk = T.load("bible").books.find((b) => b.id === "jo");
  const sc = new Score();
  for (const [k, list] of Object.entries(jo)) {
    const p = bk.paras.find((x) => x.k === k);
    const { words, out } = H.sentences("bible", "jo", k, p.t, { tags: false });
    for (const g of list) {
      const mine = out.find((o) => o.lo === g.w[0] && o.hi === g.w[1]);
      // the written sentences follow the verses' own stops; where Verba splits differently the sentence is merged
      const found = {};
      let n = 0;
      for (const o of out) if (o.lo >= g.w[0] && o.hi <= g.w[1]) { Object.assign(found, H.roles(o.s)); n += o.s.clauses.filter((c) => Object.values(c.roles).includes("V")).length; }
      const gold = {};
      for (const c of g.clauses) for (const [i, r] of Object.entries(c.roles || {})) gold[+i] = r;
      for (let i = g.w[0]; i <= g.w[1]; i++) {
        for (const r of ["V", "S", "O"]) sc.word(r, gold[i] === r, found[i] === r, `${words[i]} (${p.k}:${i})`);
      }
      sc.count(n === g.clauses.filter((c) => Object.values(c.roles || {}).includes("V")).length);
    }
  }
  sc.report("John 1:1-18 (hand-written breakdowns)");
  return sc;
}

function ittb(dir) {
  const U = require("./../tags/ud.js");
  const I = require("./../tags/ittb_scg.js");
  const prefix = opt("--book-prefix", ""), only = opt("--books", "") ? opt("--books", "").split(",") : null;
  const A = I.siteStream(), Bt = I.ittbStream(dir);
  const pairs = I.align(A, Bt);
  const goldAt = new Map(); // "book|k|i" -> { V, S, O, fin }
  // gold roles of every token of every treebank sentence
  const bySent = new Map();
  for (const t of Bt) { if (!bySent.has(t.sent)) bySent.set(t.sent, []); bySent.get(t.sent).push(t); }
  const roleOf = new Map();
  for (const toks of bySent.values()) {
    const parts = toks.flatMap((t) => t.parts), byId = new Map(parts.map((p) => [p.id, p]));
    const fin = (p) => p.feats.VerbForm === "Fin" && /^(VERB|AUX)$/.test(p.upos);
    // an infinitive with a subject of its own (accusative + infinitive) is a clause too
    const accinf = (p) => p.feats.VerbForm === "Inf" && parts.some((q) => q.head === p.id && /^nsubj/.test(q.deprel));
    // the role a part's dependency gives it, passed on along conjunctions (caelum et terram)
    const rel = (p, seen = 0) => {
      if (/^nsubj/.test(p.deprel)) return "S";
      if (p.deprel === "obj") return "O";
      if (p.deprel === "conj" && seen < 8) { const h = byId.get(p.head); return h ? rel(h, seen + 1) : null; }
      return null;
    };
    for (const p of parts) {
      let r = rel(p);
      // verbs: finite verbs and the participle that a finite form of sum helps (facta est)
      if (!r && (fin(p) || accinf(p) || parts.some((q) => q.head === p.id && /^aux/.test(q.deprel) && fin(q) && q.lemma === "sum" && /^(Part)$/.test(p.feats.VerbForm || "")))) r = "V";
      roleOf.set(p, { r, fin: fin(p) || accinf(p) });
    }
  }
  const sc = new Score();
  const tok = new Map(); // site word key -> treebank token
  for (const [a, b] of pairs) { const s = A[a]; tok.set(`${s.book}|${s.k}|${s.i}`, Bt[b]); }
  const books = T.load("scg").books.filter((b) => (!only || only.includes(b.id)) && b.id.startsWith(prefix));
  for (const b of books) for (const p of b.paras) {
    const { words, out } = H.sentences("scg", b.id, p.k, p.t);
    for (const o of out) {
      const ts = [];
      for (let i = o.lo; i <= o.hi; i++) ts.push(tok.get(`${b.id}|${p.k}|${i}`));
      if (ts.some((x) => !x)) continue; // a word the treebank lacks or reads differently: leave the sentence out
      const found = H.roles(o.s);
      let fins = 0;
      for (let i = o.lo; i <= o.hi; i++) {
        const gs = ts[i - o.lo].parts.map((x) => roleOf.get(x)).filter(Boolean);
        const g = gs.find((x) => x.r === "V")?.r || gs.find((x) => x.r)?.r || null;
        fins += gs.some((x) => x.fin) ? 1 : 0;
        // a relative pronoun or other linking word is marked as the link (L), by design, whatever job it has in its clause
        if (found[i] === "L") continue;
        for (const r of ["V", "S", "O"]) sc.word(r, g === r, found[i] === r, `${words[i]} (${b.id} ${p.k}:${i})`);
        if (CONF && (/^[SO]$/.test(g) || /^[SO]$/.test(found[i])) && g !== found[i]) { const cl = o.s.clauses.find((c) => c.w.includes(i)); const where = !cl ? "?" : !Object.values(cl.roles).includes("V") ? "noV" : Object.values(cl.roles).includes(g) ? "role-taken" : "V"; const key = `[${where}] gold ${g || "-"} ${ts[i - o.lo].parts[0].deprel} ${ts[i - o.lo].parts[0].feats.Case || ""} / found ${found[i] || "-"}`; conf.set(key, (conf.get(key) || 0) + 1); if (key0 && key === key0) { if (opt("--dump", "") && Math.random() < 0.05) console.log(U.norm(words[i]), "::", o.s.clauses.map((c) => c.kind + ":" + c.w.map((j) => words[j] + (c.roles[j] ? "/" + c.roles[j] : "")).join(" ")).join("  ||  ")); const k2 = U.norm(words[i]); ex.set(k2, (ex.get(k2) || 0) + 1); } }
      }
      const nv = o.s.clauses.filter((c) => Object.values(c.roles).includes("V")).length; sc.count(nv === fins); if (CONF) { const d = nv - fins; if (d === 1 && opt("--dump", "") && Math.random() < 0.02) console.log(o.s.clauses.map((c) => c.kind + ":" + c.w.map((i) => words[i] + (c.roles[i] ? "/" + c.roles[i] : "")).join(" ")).join("  ||  "), "  gold fins", fins); diff.set(d, (diff.get(d) || 0) + 1); }
    }
  }
  if (key0) console.log([...ex].sort((a, b) => b[1] - a[1]).slice(0, 40).map((x) => x.join(":")).join(" "));
  if (CONF) console.log("clauses found minus gold:", [...diff].sort((a, b) => a[0] - b[0]).map((x) => x.join(":")).join(" "));
  if (CONF) for (const [k, n] of [...conf].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(String(n).padStart(6), k);
  sc.report(`Summa contra Gentiles vs the Index Thomisticus Treebank (${books.length} chapters)`);
}

const mode = args[0];
if (require.main !== module) module.exports = { john, Score };
else if (mode === "john") john();
else if (mode === "ittb") ittb(args[1]);
else console.log("usage: measure.js john | ittb <UD_Latin-ITTB dir> [--book-prefix 1-] [--show 20]");
