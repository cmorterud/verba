#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes the items file for the `greek` job: every dictionary entry the New Testament (or, with --books, the
// wisdom books) uses, checked against the Greek (and the Douay-Rheims English) of the verses it stands in.
//
//   git clone --depth 1 https://github.com/byztxt/byzantine-majority-text /tmp/byz
//   sh tools/douay/build.sh /tmp/douay-work
//   node tools/batch/items/greek.js /tmp/byz /tmp/douay-work greek-items.json [--sample N] [--seed S]
//        [--verses 5] [--refs "Jac 1:13,Jo 1:1"] [--data other-data.json]
//
// The Greek is Robinson and Pierpont's Byzantine text (public domain; the repository's LICENSE says so).
// An entry's word forms are split into groups of --verses, and each form gets one verse, chosen by a hash,
// so every form is looked at once: a form read as the wrong word (James 1:13 intentator, read as a command
// of intento) shows up even when the entry's other forms are right. Words with no reading at all are items
// too, except capitalized ones (names). Prepositions, conjunctions, pronouns, numerals and interjections are
// left out: their sense depends on the sentence, and tools/audit has been through them.
// --books "Ps,Sap" (or any other Old Testament books) checks Old Testament books instead, against Swete's Septuagint (his 1909-1930 printings are out
// of copyright; the files are https://github.com/eliranwong/LXX-Swete-1930), given in place of the Byzantine text.
// --seen "a.json b.json" leaves out the word forms that those items files already showed under the same headword.
// --skip FILE leaves out the items of another items file; --part 2/4 keeps the second of four random parts.
// --sample N takes N random items (a trial); --refs only the words of those verses; --data reads another
// data.json, to see whether the job finds a mistake that is already fixed.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..", "..", "..");
const { splitSenses } = require("./senses.js");

const hash01 = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 4294967296;
const CSV_DIR = "editions/rp2005-2019/csv/accented/no-variants";
// Verba's book codes -> the Byzantine text's file names
const BOOKS = { Mt: "MAT", Mc: "MAR", Lc: "LUK", Jo: "JOH", Act: "ACT", Rom: "ROM", "1Cor": "1CO", "2Cor": "2CO", Gal: "GAL", Eph: "EPH", Phlp: "PHP", Col: "COL", "1Thes": "1TH", "2Thes": "2TH", "1Tim": "1TI", "2Tim": "2TI", Tit: "TIT", Phlm: "PHM", Hbr: "HEB", Jac: "JAM", "1Ptr": "1PE", "2Ptr": "2PE", "1Jo": "1JO", "2Jo": "2JO", "3Jo": "3JO", Jud: "JUD", Apc: "REV" };
// the same for the Septuagint. Job, Proverbs, Ecclesiastes and the Song of Songs were put into Latin from the Hebrew,
// so there the Greek is a second translation and not the source.
const LXX = { Job: "Job", Ps: "Psa", Pr: "Pro", Ecl: "Ecc", Ct: "Sol", Sap: "Wis", Sir: "Sir" };
const FROM_HEBREW = new Set(["Job", "Pr", "Ecl", "Ct"]);
// The rest of the Old Testament. Its Latin was made from the Hebrew (Tobit and Judith from Aramaic), except Baruch,
// 1 and 2 Machabees and Daniel 13-14.
const LXX_REST = { Gn: "Gen", Ex: "Exo", Lv: "Lev", Nm: "Num", Dt: "Deu", Jos: "Jos", Jdc: "Jdg", Rt: "Rut", "1Rg": "1Sa", "2Rg": "2Sa", "3Rg": "1Ki", "4Rg": "2Ki", "1Par": "1Ch", "2Par": "2Ch", Esr: "Ezr", Neh: "Neh", Tob: "Tob", Jdt: "Jdt", Est: "Est", Is: "Isa", Jr: "Jer", Lam: "Lam", Bar: "Bar", Ez: "Eze", Dn: "Dat", Os: "Hos", Joel: "Joe", Am: "Amo", Abd: "Oba", Jon: "Jon", Mch: "Mic", Nah: "Nah", Hab: "Hab", Soph: "Zep", Agg: "Hag", Zach: "Zec", Mal: "Mal", "1Mcc": "1Ma", "2Mcc": "2Ma" };
const FROM_GREEK_REST = new Set(["Bar", "1Mcc", "2Mcc"]);
// the Greek Jeremiah puts the chapters in another order
const JER = { 26: 33, 27: 34, 28: 35, 29: 36, 30: 37, 31: 38, 32: 39, 33: 40, 34: 41, 35: 42, 36: 43, 37: 44, 38: 45, 39: 46, 40: 47, 41: 48, 42: 49, 43: 50, 44: 51, 45: 51, 46: 26, 47: 29, 48: 31, 50: 27, 51: 28, 52: 52 };

// Where a Vulgate chapter is in the Septuagint files: [book, chapter], or null where the two are too unlike to pair
// (the prompt then has only the Douay-Rheims). Two more numbers: only those verses of it.
function lxxPlace(code, ch) {
  const c = Number(ch);
  if (code === "Tob" || code === "Jdt") return null;                 // Jerome's Latin follows another text
  if (code === "Est" && c > 9) return null;                          // the Greek additions, which Swete numbers otherwise
  if (code === "Ex" && c >= 36 && c <= 39) return null;              // the tabernacle chapters are rearranged
  if (code === "3Rg" && (c === 20 || c === 21)) return ["1Ki", 41 - c];
  if (code === "Jr") {
    if (c === 25 || c === 49) return null;                           // split up in the Greek
    if (c === 44) return ["Jer", 51, 1, 30];                         // Baruch's chapter 45 is the end of the Greek 51
    if (c === 45) return ["Jer", 51, 31, 35];
    if (c === 47) return ["Jer", 29, 1, 7];                          // the Philistines; Edom follows in the same Greek chapter
    return ["Jer", JER[c] || c];
  }
  if (code === "Bar" && c === 6) return ["Epj", 1];                  // the Letter of Jeremiah
  if (code === "Dn" && c === 13) return ["Sut", 1];                  // Susanna, then Bel: Theodotion's, as in the Vulgate
  if (code === "Dn" && c === 14) return ["Bet", 1];
  return [LXX_REST[code], c];
}
const POS = new Set(["N", "ADJ", "V", "VPAR", "SUPINE", "ADV"]);

// chapter,verse,"text" lines -> [{k, t}]
function parseCsv(text) {
  const out = [];
  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = /^(\d+),(\d+),(.*)$/.exec(line);
    if (!m) continue;
    const t = m[3].replace(/^"(.*)"$/, "$1").replace(/""/g, '"').replace(/¶/g, "").trim();
    if (t) out.push({ k: `${m[1]}:${m[2]}`, t });
  }
  return out;
}
// The Vulgate divides some chapters differently (Mt 17, Mc 9, Jo 6, ...), so verse numbers alone pair the wrong
// verses. This pairs a book's verses in order by length, preferring equal numbers and allowing one verse
// against two and a verse with no partner. la, gr: [{k, t}] -> for each Latin verse the Greek (string) or null.
function align(la, gr) {
  const n = la.length, m = gr.length, BAND = Math.max(8, Math.abs(n - m) + 4), key = (i, j) => i * (m + 1) + j;
  const sum = (xs) => xs.reduce((s, x) => s + x.t.length, 0);
  const ratio = sum(gr) / Math.max(1, sum(la));
  const cost = (a, b) => Math.abs(Math.log((sum(b) + 5) / (sum(a) * ratio + 5)));
  const best = new Map([[0, { c: 0 }]]);
  const relax = (i, j, c, from, g) => { if (i > n || j > m) return; const k = key(i, j), o = best.get(k); if (!o || c < o.c) best.set(k, { c, from, g }); };
  for (let i = 0; i <= n; i++) for (let j = Math.max(0, i - BAND); j <= Math.min(m, i + BAND); j++) {
    const s = best.get(key(i, j));
    if (!s) continue;
    const at = key(i, j), A = la[i], B = gr[j];
    if (A && B) relax(i + 1, j + 1, s.c + cost([A], [B]) + (A.k === B.k ? 0 : 0.15), at, [[i, [j]]]);
    if (A && gr[j + 1]) relax(i + 1, j + 2, s.c + cost([A], [B, gr[j + 1]]) + 0.8, at, [[i, [j, j + 1]]]);
    if (la[i + 1] && B) relax(i + 2, j + 1, s.c + cost([A, la[i + 1]], [B]) + 0.8, at, [[i, [j]], [i + 1, [j]]]);
    if (A) relax(i + 1, j, s.c + 1.5, at, [[i, []]]);
    if (B) relax(i, j + 1, s.c + 1.5, at, []);
  }
  const out = Array(n).fill(null);
  for (let k = key(n, m), s = best.get(k); s && s.from !== undefined; k = s.from, s = best.get(k)) for (const [i, js] of s.g) out[i] = js.length ? js.map((j) => gr[j].t).join(" ") : null;
  return out;
}
// The Septuagint files: every word on a line of its own, and the number of the first word of each verse.
// -> { "Psa": [{ch, k, t}] }
function parseSwete(words, verses) {
  const w = words.split(/\r?\n/).map((l) => l.split("\t")[1] || ""), out = {};
  const at = verses.split(/\r?\n/).map((l) => /^(\d+)\t(\w+)\.(\d+):(\w+)$/.exec(l)).filter(Boolean);
  at.forEach((m, i) => {
    const t = w.slice(m[1] - 1, i + 1 < at.length ? at[i + 1][1] - 1 : w.length).filter(Boolean).join(" ");
    if (t) (out[m[2]] = out[m[2]] || []).push({ ch: m[3], k: `${m[3]}:${m[4]}`, t });
  });
  return out;
}
// The Septuagint's chapters agree with the Vulgate's in these books, so its verses are paired inside each chapter.
// Sirach has many Latin verses the Greek lacks, so each of its verses gets the Greek verses beside its own too.
function lxxGreek(code, paras, gr) {
  // the Greek Proverbs lack many verses but keep the numbers of the rest, so there the number is the better guide
  if (code === "Pr") { const by = new Map(gr.map((v) => [v.k, v.t])); return paras.map((p) => by.get(p.k) || null); }
  const out = Array(paras.length).fill(null), chapters = [...new Set(paras.map((p) => String(p.ch)))];
  for (const ch of chapters) {
    const at = paras.map((p, i) => i).filter((i) => String(paras[i].ch) === ch), g = gr.filter((v) => v.ch === ch);
    if (!g.length) continue;
    const got = align(at.map((i) => paras[i]), g);
    at.forEach((i, j) => { out[i] = code === "Sir" ? [...new Set([got[j - 1], got[j], got[j + 1]])].filter(Boolean).join(" ") || null : got[j]; });
  }
  return out;
}
// The other books, chapter by chapter. swete: parseSwete's result.
function restGreek(code, paras, swete) {
  const out = Array(paras.length).fill(null), chapters = [...new Set(paras.map((p) => String(p.ch)))];
  for (const ch of chapters) {
    const at = paras.map((p, i) => i).filter((i) => String(paras[i].ch) === ch), place = lxxPlace(code, ch);
    const [, , lo = 1, hi = Infinity] = place || [], num = (v) => parseInt(String(v.k).split(":")[1], 10);
    const g = place ? (swete[place[0]] || []).filter((v) => String(v.ch) === String(place[1]) && num(v) >= lo && num(v) <= hi) : [];
    if (!g.length) continue;
    // the same number is the better guide where the lengths bear it out: the Greek often lacks whole runs of verses
    const la = at.map((i) => paras[i]), by = new Map();
    for (const v of g) by.set(num(v) - lo + 1, [by.get(num(v) - lo + 1), v.t].filter(Boolean).join(" "));
    const off = la.map((p) => [p, by.get(num(p))]).filter((x) => x[1]).map(([p, t]) => Math.log(t.length / p.t.length));
    const mid = off.slice().sort((a, b) => a - b)[off.length >> 1], miss = off.filter((x) => Math.abs(x - mid) > 0.5).length;
    const got = off.length && miss <= off.length * 0.2 ? la.map((p) => by.get(num(p)) || null) : align(la, g);
    at.forEach((i, j) => { out[i] = got[j]; });
  }
  return out;
}
// Romans' closing praise stands after chapter 14 in the Byzantine text and at the end in the Vulgate
function romansOrder(gr) {
  const dox = gr.filter((v) => /^14:2[456]$/.test(v.k));
  return gr.filter((v) => !dox.includes(v)).concat(dox.map((v) => ({ ...v, k: "16:" + (Number(v.k.slice(3)) + 1) })));
}

// The popup's first readings of a verse's words: each {id, h, pos, mean, english}, or null. As in the popup
// (sentence.js), the verse's parse (bible/parse) helps to choose where it has one.
function reader(dataFile) {
  const Engine = require(path.join(ROOT, "engine.js")), L = require(path.join(ROOT, "lookup.js")), EN = require(path.join(ROOT, "english.js"));
  const CC = require(path.join(ROOT, "casectx.js")), B = require(path.join(ROOT, "breakdown.js"));
  const en = new Engine(JSON.parse(fs.readFileSync(dataFile, "utf8")));
  L.setEngine(en);
  const first = (res) => {
    const g = L.groupResults(res)[0];
    let r = null;
    if (g) {
      const it = g.items.slice().sort((a, b) => b.score - a.score)[0], e = g.fam || it.e || it.u;     // it.u: a whole form listed by itself (vult, memento)
      if (e) {
        const h = (g.fam ? en.dictionaryForm(g.fam) : L.headword(it)).text || L.displayForm(it);
        r = { id: e === it.u ? "u" + e.id : e.id !== undefined ? String(e.id) : "h:" + h, h, pos: e.pos, mean: L.cleanMean(e.mean), english: EN.describe(it, en).english };
      }
    }
    return r;
  };
  return (words, pieces) => {
    const res = words.map((w) => en.analyze(w)), out = res.slice();
    for (const p of pieces || []) {
      const [lo, hi] = p.w;
      if (p.t.length !== hi - lo + 1 || hi >= words.length) continue;
      const ws = words.slice(lo, hi + 1), rs = res.slice(lo, hi + 1).map((x) => B.readings(en, L, x)), wants = CC.resolveParse(p.t, ws, rs);
      p.t.forEach((t, k) => { out[lo + k] = CC.rescore(res[lo + k], t[2], CC.prepWant(p.t, ws, rs, wants, k) || wants[k]); });
    }
    return out.map(first);
  };
}

// verses: [{ref, words, gr, en, parse}] -> items
function build(verses, read, norm, o = {}) {
  const seen = o.seen || new Set();                // "headword|form"
  const per = o.verses ?? 5, seed = o.seed || "verba", refs = o.refs ? new Set(o.refs) : null;
  const by = new Map(), reads = [];
  verses.forEach((v, vi) => {
    if ((!v.gr && !v.noGreek) || (refs && !refs.has(v.ref))) return;
    const rs = (reads[vi] = read(v.words, v.parse));
    v.words.forEach((w, wi) => {
      const r = rs[wi], f = norm(w);
      if (!r && (!/^\p{Ll}/u.test(w) || f.length < 2)) return;
      if (r && !POS.has(r.pos)) return;
      const id = r ? r.id : "?" + f;
      let e = by.get(id);
      if (!e) by.set(id, (e = { id, r, n: 0, forms: new Map() }));
      e.n++;
      if (!e.forms.has(f)) e.forms.set(f, []);
      e.forms.get(f).push([vi, wi]);
    });
  });
  const items = [];
  for (const e of by.values()) {
    const forms = [...e.forms].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
    const left = forms.filter(([f]) => !seen.has(`${e.r ? e.r.h : ""}|${f}`));
    for (let c = 0; c * per < left.length; c++) {
      const shown = left.slice(c * per, c * per + per).map(([f, occ]) => {
        const at = (x) => hash01(`${seed}|${e.id}|${f}|${verses[x[0]].ref}|${x[1]}`);
        const [vi, wi] = occ.slice().sort((a, b) => at(a) - at(b))[0], v = verses[vi], r = reads[vi][wi];
        return { ref: v.ref, form: f, shows: r ? r.english : null, la: v.words.map((w, j) => (j === wi ? `[[${w}]]` : w)).join(" "), gr: v.gr, en: v.en || null, ...(v.heb ? { heb: true } : {}) };
      });
      items.push({ id: `${e.id}/${c + 1}`, entry: e.id, h: e.r ? e.r.h : null, pos: e.r ? e.r.pos : null, senses: e.r ? splitSenses(e.r.mean, 8) : [], uses: e.n, verses: shown, baseline: e.r ? 1 : null });
    }
  }
  return items.sort((a, b) => b.uses - a.uses || (a.id < b.id ? -1 : 1));
}
const sample = (items, n, seed = "verba") => items.slice().sort((a, b) => hash01(`${seed}|${a.id}`) - hash01(`${seed}|${b.id}`)).slice(0, n);

function loadVerses(byz, douay, books) {
  const T = require(path.join(ROOT, "tests/lib/texts.js")), bible = T.load("bible");
  const dr = JSON.parse(fs.readFileSync(path.join(douay, "dr.json"), "utf8"));
  const out = [], read = (f) => fs.readFileSync(path.join(byz, f), "utf8");
  const swete = books ? parseSwete(read("01-Swete_word_with_punctuations.csv"), read("00-Swete_versification.csv")) : null;
  bible.books.forEach((b, bi) => {
    const code = b.entry.code;
    if (books ? !books.includes(code) : !BOOKS[code]) return;
    let greek;
    const rest = books && !!LXX_REST[code];
    if (rest) greek = restGreek(code, b.paras, swete);
    else if (books) greek = lxxGreek(code, b.paras, swete[LXX[code]]);
    else {
      let gr = parseCsv(read(path.join(CSV_DIR, BOOKS[code] + ".csv")));
      if (code === "Rom") gr = romansOrder(gr);
      greek = align(b.paras, gr);
    }
    const pf = path.join(ROOT, "bible/parse", b.id + ".json"), parses = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, "utf8")) : {};
    b.paras.forEach((p, i) => out.push({ heb: rest ? !FROM_GREEK_REST.has(code) && !(code === "Dn" && Number(p.ch) > 12) : books ? FROM_HEBREW.has(code) : false, ...(rest ? { noGreek: !greek[i] } : {}), parse: parses[p.k] || null, ref: `${code} ${p.k}`, words: T.words(p.t), gr: greek[i], en: (dr.b[dr.order[bi]] || {})[p.ch]?.[p.v] || null }));
  });
  return out;
}

if (require.main === module) {
  const argv = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith("--")) { opt[argv[i].slice(2)] = argv[i + 1]; i++; } else pos.push(argv[i]); }
  if (pos.length < 3) { console.log("usage: node tools/batch/items/greek.js <byzantine-majority-text dir> <douay work dir> <out.json> [--sample N] [--seed S] [--verses 5] [--refs \"Jac 1:13,...\"] [--data data.json]"); process.exit(1); }
  const books = opt.books ? opt.books.split(",").map((s) => s.trim()) : null, bad = (books || []).filter((b) => !LXX[b] && !LXX_REST[b]);
  if (bad.length) { console.log(`no Septuagint for: ${bad.join(", ")} (one of ${Object.keys({ ...LXX, ...LXX_REST }).join(", ")})`); process.exit(1); }
  const verses = loadVerses(pos[0], pos[1], books), seen = new Set();
  for (const f of (opt.seen || "").split(" ").filter(Boolean)) for (const x of JSON.parse(fs.readFileSync(f, "utf8"))) for (const v of x.verses) seen.add(`${x.h || ""}|${v.form}`);
  let items = build(verses, reader(path.resolve(opt.data || path.join(ROOT, "data.json"))), require(path.join(ROOT, "engine.js")).norm,
    { seen, verses: opt.verses ? Number(opt.verses) : undefined, seed: opt.seed, refs: opt.refs ? opt.refs.split(",").map((s) => s.trim()) : null });
  if (books) for (const x of items) x.id += "/" + books[0];          // one review file can hold several sets of books
  const all = items.length, entries = new Set(items.map((x) => x.entry)).size;
  if (opt.skip) { const done = new Set(JSON.parse(fs.readFileSync(opt.skip, "utf8")).map((x) => x.id)); items = items.filter((x) => !done.has(x.id)); }
  if (opt.part) { const [k, n] = opt.part.split("/").map(Number); items = items.filter((x) => Math.floor(hash01(`part|${x.id}`) * n) === k - 1); }
  if (opt.sample) items = sample(items, Number(opt.sample), opt.seed);
  fs.writeFileSync(pos[2], JSON.stringify(items, null, 1) + "\n");
  console.log(`${verses.length} ${books ? books.join(", ") : "New Testament"} verses, ${verses.filter((v) => !v.gr).length} with no Greek; ${entries} entries (${items.length < all ? "whole set " : ""}${all} items, ${items.filter((x) => !x.h).length} of the written ones for words with no reading); wrote ${items.length} -> ${pos[2]}`);
}
module.exports = { reader, build, sample, align, parseCsv, romansOrder, loadVerses, parseSwete, lxxGreek, lxxPlace, restGreek };
