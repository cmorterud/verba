#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Measures the parse checker against hand-made parses: the PROIEL treebank of the Vulgate New Testament
// (UD_Latin-PROIEL, CC BY-NC-SA 4.0). MEASURING ONLY: the treebank is read from a clone outside the repository,
// nothing is trained on it and none of it is written into the repository.
//   git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-PROIEL /tmp/proiel
//   node tools/parsecheck/proiel.js /tmp/proiel [PARSES] [--split test|train|dev|all] [--show 10] [--rule R]
// Reports:
//  1. false alarms: each rule run over the treebank's OWN parses (right by definition, up to its conventions):
//     how many flags per 1,000 words. A rule that fires on right parses wastes a reviewer's time.
//  2. the model's parses against the treebank, word by word (verse words aligned to the treebank's by spelling):
//     head right (UAS), head and relation right (LAS, relation compared up to the colon), and the same for
//     verses with and without a flag.
//  3. for each rule: of the words it flags, how many really are wrong (precision), and of all wrong words, how many
//     sit in a flag (recall).
// --split: which part of the treebank's verses to score (the rules were tuned looking at train/dev; test is held out).
"use strict";
const fs = require("fs"), path = require("path");
const L = require("./lib.js"), Rules = require("../../parsecheck.js");

const BOOK = { MATT: "mt", MARK: "mc", LUKE: "lc", JOHN: "jo", ACTS: "act", ROM: "rom", "1COR": "1cor", "2COR": "2cor", GAL: "gal", EPH: "eph",
  PHIL: "phlp", COL: "col", "1THESS": "1thes", "2THESS": "2thes", "1TIM": "1tim", "2TIM": "2tim", TIT: "tit", PHILEM: "phlm", HEB: "hbr", JAS: "jac",
  "1PET": "1ptr", "2PET": "2ptr", "1JOHN": "1jo", "2JOHN": "2jo", "3JOHN": "3jo", JUDE: "jud", REV: "apc" };

// the treebank's Vulgate sentences: [{ split, toks: [{ id, form, head, rel, upos, ref }] }]
function readTreebank(dir) {
  const out = [];
  for (const split of ["train", "dev", "test"]) {
    const f = path.join(dir, `la_proiel-ud-${split}.conllu`);
    let cur = null, vulg = false;
    for (const line of fs.readFileSync(f, "utf8").split("\n")) {
      if (line.startsWith("# source")) vulg = /Vulgate/.test(line);
      else if (/^1\t/.test(line) && !cur) cur = { split, toks: [] };
      if (!line.trim()) { if (cur && vulg && cur.toks.length) out.push(cur); cur = null; continue; }
      if (line.startsWith("#") || !cur) continue;
      const c = line.split("\t");
      if (!/^\d+$/.test(c[0])) continue;   // no multiword or empty nodes
      const m = /Ref=([A-Z0-9]+)_(\d+)\.(\d+)/.exec(c[9]);
      cur.toks.push({ id: +c[0], form: c[1], head: +c[6], rel: c[7], upos: c[3], feats: c[5], ref: m && BOOK[m[1]] ? `${BOOK[m[1]]} ${m[2]}:${m[3]}` : null });
    }
  }
  return out;
}
const norm = (w) => String(w).toLowerCase().replace(/æ/g, "ae").replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/j/g, "i").replace(/v/g, "u").replace(/[^a-z]/g, "");
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const same = (a, b) => a === b || (a.length > 3 && b.length > 3 && a[0] === b[0] && lev(a, b) <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 4)));
// align two word lists (longest common subsequence under `same`): map from index in a to index in b
function align(a, b) {
  const A = a.map(norm), Bn = b.map(norm), n = A.length, m = Bn.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = same(A[i], Bn[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const map = new Map();
  for (let i = 0, j = 0; i < n && j < m;) {
    if (same(A[i], Bn[j])) { map.set(i, j); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  return map;
}
const POSEQ = (a, b) => a === b || (/^(PRON|DET)$/.test(a) && /^(PRON|DET)$/.test(b)) || (/^(NOUN|PROPN)$/.test(a) && /^(NOUN|PROPN)$/.test(b)) || (/^(VERB|AUX)$/.test(a) && /^(VERB|AUX)$/.test(b));

function main() {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const dir = a[0];
  if (!dir || !fs.existsSync(path.join(dir, "la_proiel-ud-test.conllu"))) { console.error("usage: proiel.js <UD_Latin-PROIEL clone> [PARSES] [--split test]"); process.exit(1); }
  const src = a[1] && !a[1].startsWith("--") ? a[1] : null;
  const split = opt("--split", "all"), show = +opt("--show", 0), only = opt("--rule", null);
  const tb = readTreebank(dir).filter((s) => split === "all" || s.split === split);

  // 1. false alarms on the treebank's own parses (each sentence as one piece)
  const fa = {}; let faWords = 0, faSent = 0, faSentFlag = 0; const faShow = [];
  for (const s of tb) {
    const ids = new Map(s.toks.map((t, k) => [t.id, k]));
    const tokens = s.toks.map((t) => [t.head === 0 ? -1 : ids.get(t.head), t.rel, t.upos]);
    const words = s.toks.map((t) => t.form);
    const fl = Rules.check(tokens, words, words.map(L.allReadings));
    faWords += words.length; faSent++;
    if (fl.some((f) => !f.soft)) faSentFlag++;
    for (const f of fl) { fa[f.rule] = (fa[f.rule] || 0) + 1; if (only === f.rule && faShow.length < show) faShow.push(`${s.toks[f.i].ref}  ${f.msg}  |  ${words.join(" ")}`); }
  }
  console.log(`1. Rules run on the treebank's own (hand-made) parses, ${tb.length} sentences, ${faWords} words (${split}):`);
  console.log(`   sentences flagged: ${faSentFlag} (${(100 * faSentFlag / faSent).toFixed(1)}%)`);
  for (const [r, c] of Object.entries(fa).sort((x, y) => y[1] - x[1])) console.log(`   ${r.padEnd(11)} ${String(c).padStart(5)}  ${(1000 * c / faWords).toFixed(2)} per 1,000 words${Rules.SOFT.has(r) ? "  (soft)" : ""}`);
  for (const x of faShow) console.log("     " + x);

  // gold per verse: tokens of the verse with their gold head as a token of the same verse (or -1 root, or null elsewhere)
  const gold = new Map();
  for (const s of tb) {
    const byId = new Map(s.toks.map((t) => [t.id, t]));
    for (const t of s.toks) {
      if (!t.ref) continue;
      if (!gold.has(t.ref)) gold.set(t.ref, []);
      gold.get(t.ref).push(t);
    }
    for (const t of s.toks) t.headTok = t.head === 0 ? "root" : byId.get(t.head);
  }

  // 2. model parses vs gold
  const parses = L.loadParses(src);
  const agg = () => ({ n: 0, uas: 0, las: 0, verses: 0 });
  const all = agg(), flagged = agg(), clean = agg(), sure = agg(), unsure = agg();
  const rule = {};   // rule -> { flags, scored, wrong }
  let wrongTotal = 0, wrongInFlag = 0, posWrong = 0, posN = 0;
  const showList = [];
  for (const [key, pieces] of Object.entries(parses)) {
    const g = gold.get(key), vw = L.verseWords(key);
    if (!g || !vw) continue;
    const map = align(vw.words, g.map((t) => t.form));
    const back = new Map([...map].map(([i, j]) => [j, i]));
    const verseRes = new Map();   // word index -> { ok head, ok label }
    const flagsHere = [];
    for (const p of pieces) {
      const words = vw.words.slice(p.w[0], p.w[1] + 1);
      if (words.length !== p.t.length) continue;
      const fl = Rules.check(p.t, words, words.map(L.allReadings));
      p.t.forEach(([h, rel, pos], k) => {
        const i = p.w[0] + k, j = map.get(i);
        if (j == null) return;
        const gt = g[j];
        let gh;
        if (gt.headTok === "root") gh = -1;
        else if (gt.headTok && gt.headTok.ref === key) { const jj = g.indexOf(gt.headTok); gh = back.has(jj) ? back.get(jj) : undefined; }
        if (gh === undefined) return;   // head outside the verse or not aligned: not scorable
        const mh = h < 0 ? -1 : p.w[0] + h;
        // a piece's root against a gold head outside the piece counts as wrong (the piece cut the sentence)
        const okH = mh === gh || (mh === -1 && gh !== -1 && (gh < p.w[0] || gh > p.w[1]) && false);
        const okL = okH && Rules.base(rel) === Rules.base(gt.rel);
        verseRes.set(i, { okH, okL, pos, gpos: gt.upos, sure: p.s !== 0 });
      });
      for (const f of fl) {
        const k = f.i, words2 = [k];
        if (/^(prep-case|agree-mod|agree-verb)$/.test(f.rule) && p.t[k][0] >= 0) words2.push(p.t[k][0]);
        flagsHere.push({ ...f, abs: words2.map((x) => p.w[0] + x), piece: p });
      }
    }
    if (!verseRes.size) continue;
    const hard = flagsHere.filter((f) => !f.soft);
    const flaggedWords = new Set(hard.flatMap((f) => f.abs));
    const bucketV = hard.length ? flagged : clean;
    bucketV.verses++; all.verses++;
    for (const [i, r] of verseRes) {
      for (const b of [all, bucketV, r.sure ? sure : unsure]) { b.n++; b.uas += r.okH; b.las += r.okL; }
      if (!r.okL) { wrongTotal++; if (flaggedWords.has(i)) wrongInFlag++; }
      posN++; if (!POSEQ(r.pos, r.gpos)) posWrong++;
    }
    for (const f of flagsHere) {
      const o = (rule[f.rule] = rule[f.rule] || { flags: 0, scored: 0, wrong: 0 });
      o.flags++;
      const rs = f.abs.map((i) => verseRes.get(i)).filter(Boolean);
      if (!rs.length) continue;
      o.scored++;
      // a flag is right when the flagged word (or its partner) has a wrong head or relation; for `pos`, a wrong part of speech
      const wrong = f.rule === "pos" ? !POSEQ(rs[0].pos, rs[0].gpos) || !rs[0].okL : rs.some((r) => !r.okL);
      if (wrong) o.wrong++;
      if (only === f.rule && showList.length < show) showList.push(`${key}  ${wrong ? "REAL " : "FALSE"}  ${f.msg}  |  ${vw.words.join(" ")}`);
    }
  }
  const pc = (x, n) => (n ? (100 * x / n).toFixed(1) : "-").padStart(5) + "%";
  const line = (name, b) => `   ${name.padEnd(28)} ${String(b.n).padStart(6)} words${b.verses ? `, ${String(b.verses).padStart(5)} verses` : "              "}   head right ${pc(b.uas, b.n)}   head+relation right ${pc(b.las, b.n)}`;
  console.log(`\n2. The model's parses against the treebank (${split}), aligned words only:`);
  console.log(line("all", all));
  console.log(line("verses with a flag", flagged));
  console.log(line("verses with no flag", clean));
  console.log(line("pieces the model called sure", sure));
  console.log(line("pieces the model called unsure", unsure));
  console.log(`   part of speech differs from the treebank's: ${pc(posWrong, posN)} of words`);
  console.log(`\n3. Do flags point at real errors? (word wrong = head or relation differs; baseline: ${pc(all.n - all.las, all.n)} of all words are wrong)`);
  for (const [r, o] of Object.entries(rule).sort((x, y) => y[1].flags - x[1].flags)) console.log(`   ${r.padEnd(11)} ${String(o.flags).padStart(5)} flags, ${String(o.scored).padStart(5)} scorable, really wrong ${pc(o.wrong, o.scored)}${Rules.SOFT.has(r) ? "  (soft)" : ""}`);
  const tot = Object.entries(rule).filter(([r]) => !Rules.SOFT.has(r)).reduce((s, [, o]) => ({ scored: s.scored + o.scored, wrong: s.wrong + o.wrong }), { scored: 0, wrong: 0 });
  console.log(`   all hard rules: really wrong ${pc(tot.wrong, tot.scored)} of ${tot.scored} scorable flags`);
  console.log(`   recall: ${wrongInFlag} of ${wrongTotal} wrong words are in a flag (${pc(wrongInFlag, wrongTotal)})`);
  for (const x of showList) console.log("     " + x);

  // 4. the breakdown panel's "confirmed" mark, as the page works it out (breakdown.js fromParse + verify, the rules'
  //    auto() on the same words): of the subjects and objects the panel shows, how many the treebank agrees with,
  //    confirmed (the rules found the same) or not. The treebank's own S/O come from its tree the same way the batch
  //    tool reads a parse (jobs/parse.js derive).
  const H = require("../breakdown/harness.js"), PJ = require("../batch/jobs/parse.js"), T = require("../../tests/lib/texts.js");
  const groles = new Map();
  for (const s of tb) {
    const ids = new Map(s.toks.map((t, k) => [t.id, k]));
    const d = PJ.derive(s.toks.map((t) => [t.head === 0 ? -1 : ids.get(t.head), t.rel, t.upos]));
    s.toks.forEach((t, k) => { if (t.ref) { if (!groles.has(t.ref)) groles.set(t.ref, []); groles.get(t.ref).push({ form: t.form, role: d[k] || null }); } });
  }
  const texts = new Map();
  for (const b of T.load("bible").books) for (const p of b.paras) texts.set(b.id + " " + p.k, { b: b.id, k: p.k, t: p.t });
  const conf = { yes: { n: 0, ok: 0 }, no: { n: 0, ok: 0 } };
  for (const [key, pieces] of Object.entries(parses)) {
    const g = groles.get(key), x = texts.get(key);
    if (!g || !x) continue;
    const r = H.sentences("bible", x.b, x.k, x.t);
    const map = align(r.words, g.map((t) => t.form));
    for (const p of pieces) {
      const fp = L.B.fromParse(p, r.words);
      if (!fp) continue;
      const autos = r.out.filter((o) => o.lo <= p.w[1] && o.hi >= p.w[0]).map((o) => o.s);
      L.B.verify(fp, autos, []);
      const okSet = new Set(fp.verify.ok), role = new Map();
      for (const c of fp.clauses) for (const [i, ro] of Object.entries(c.roles)) role.set(+i, ro);
      for (const i of fp.verify.so) {
        const j = map.get(i);
        if (j == null) continue;
        const b = okSet.has(i) ? conf.yes : conf.no;
        b.n++; if (g[j].role === role.get(i)) b.ok++;
      }
    }
  }
  console.log(`\n4. Subjects and objects in the breakdown panel, against the treebank's (${split}):`);
  console.log(`   confirmed by the rules: ${conf.yes.n} words, treebank agrees ${pc(conf.yes.ok, conf.yes.n)}`);
  console.log(`   AI only:                ${conf.no.n} words, treebank agrees ${pc(conf.no.ok, conf.no.n)}`);
}
if (require.main === module) main();
module.exports = { readTreebank, align, norm };
