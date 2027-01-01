// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds the Bible quotations in the Confessions and the two Summas, and the Vulgate verse of each.
// Nothing is written to git: tools/site/build.js runs this when the site is built, so the links
// follow every correction to the texts. Plain word matching, no AI. See README.md here.
//
// Two ways in:
//   cited    the text names the place ("dicitur Matth. xx, quod ..."). The words near the name are
//            matched against that chapter only, so a short quote is enough.
//   uncited  no name. The words must match a verse well enough, and rarely enough, to be no accident.
// A link that might be wrong is left out: a learner can't tell.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

// ---------- words ----------
// spellings that differ between the printed books (caelum / coelum, caritas / charitas, tamquam / tanquam)
function fold(w) {
  return w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/æ|œ/g, "e")
    .replace(/j/g, "i").replace(/v/g, "u").replace(/ae|oe/g, "e").replace(/y/g, "i").replace(/ch/g, "c")
    .replace(/n(?=qu)/g, "m").replace(/mpt/g, "mt").replace(/^adn/, "ann").replace(/^adp/, "app").replace(/^inm/, "imm").replace(/^inl/, "ill").replace(/^conl/, "coll");
}
// the words of a text as the reader draws them (site.js verseHTML): one per run of letters, <labels> left out
function words(text) {
  const out = [], re = /(<[^>]+>)|(\p{L}+)/gu;
  for (let m; (m = re.exec(text));) if (m[2]) out.push({ w: m[2], f: fold(m[2]), at: m.index, end: m.index + m[2].length });
  return out;
}
// two forms of one word, near enough: invocabo / invocabunt, resistit / resistis
function sameStem(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 4) return false;
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return i >= Math.max(4, Math.max(a.length, b.length) - 4);
}

// every spelling and every first four letters as a number: the matching below compares millions
const numbers = new Map(), number = (s) => { let n = numbers.get(s); if (n === undefined) numbers.set(s, (n = numbers.size + 1)); return n; };
const headOf = (f) => (f.length < 4 ? 0 : number(f.slice(0, 4)));

// ---------- the Bible ----------
function loadBible() {
  const books = readJSON("bible/books.json"), chapters = new Map(), df = new Map(), bigrams = new Map();
  let verses = 0;
  for (const b of books) {
    readJSON("bible/" + b.id + ".json").ch.forEach((ch, i) => {
      const key = b.id + " " + (i + 1), tok = [], text = new Map();
      for (const [v, t] of ch) {
        verses++;
        text.set(v, t);
        const ws = words(t);
        for (const f of new Set(ws.map((x) => x.f))) df.set(f, (df.get(f) || 0) + 1);
        ws.forEach((x, k) => tok.push({ f: x.f, v, k }));
      }
      chapters.set(key, { book: b, c: i + 1, tok, text, ids: Int32Array.from(tok, (x) => number(x.f)), heads: Int32Array.from(tok, (x) => headOf(x.f)) });
      for (let k = 0; k + 1 < tok.length; k++) {
        const g = tok[k].f + " " + tok[k + 1].f;
        if (!bigrams.has(g)) bigrams.set(g, []);
        bigrams.get(g).push([key, k]);
      }
    });
  }
  const known = new Map([...df].map(([f, n]) => [f, Math.log(verses / n)])), unseen = Math.log(verses);
  const idf = (f) => known.get(f) ?? unseen;
  return { books, chapters, bigrams, idf };
}

// ---------- matching ----------
// The best stretch of text words q[from..to) against chapter words t[lo..hi): local alignment
// (Smith-Waterman), so a quote may drop, add or change a word here and there.
const MISS = -3, SKIP = -2.5;
// (one scratch table, grown as needed: this runs a few million times)
let H = new Float64Array(1 << 16), D = new Uint8Array(1 << 16);
function align(bible, q, from, to, ch, lo, hi) {
  const t = ch.tok, ids = ch.ids, heads = ch.heads;
  const n = to - from, m = hi - lo, W = m + 1;
  const size = (n + 1) * W;
  if (size > H.length) { H = new Float64Array(size * 2); D = new Uint8Array(size * 2); }
  H.fill(0, 0, size); D.fill(0, 0, size);
  let best = 0, bi = 0, bj = 0;
  for (let i = 1; i <= n; i++) {
    const a = q[from + i - 1].f, weight = Math.max(0.4, bible.idf(a)), id = number(a), head = headOf(a) || -1;
    for (let j = 1; j <= m; j++) {
      const p = i * W + j, k = lo + j - 1;
      const s = ids[k] === id ? weight : heads[k] === head && sameStem(a, t[k].f) ? weight * 0.6 : MISS;
      let v = H[p - W - 1] + s, d = 1;
      const up = H[p - W] + SKIP, left = H[p - 1] + SKIP;
      if (up > v) { v = up; d = 2; }
      if (left > v) { v = left; d = 3; }
      if (v <= 0) continue;
      H[p] = v; D[p] = d;
      if (v > best) { best = v; bi = i; bj = j; }
    }
  }
  if (!best) return null;
  const pairs = [];
  for (let i = bi, j = bj; i > 0 && j > 0 && D[i * W + j];) {
    const d = D[i * W + j];
    if (d === 1) {
      const a = q[from + i - 1].f, b = t[lo + j - 1].f;
      if (a === b || sameStem(a, b)) pairs.push({ i: from + i - 1, j: lo + j - 1, exact: a === b });
      i--; j--;
    } else if (d === 2) i--; else j--;
  }
  pairs.reverse();
  // a stray word at either end, parted from the rest, is chance
  const stray = (a, b) => Math.abs(a.i - b.i) > 2 || Math.abs(a.j - b.j) > 2;
  while (pairs.length > 2 && stray(pairs[0], pairs[1])) pairs.shift();
  while (pairs.length > 2 && stray(pairs[pairs.length - 1], pairs[pairs.length - 2])) pairs.pop();
  if (!pairs.length) return null;
  let run = 1, longest = 1;
  for (let k = 1; k < pairs.length; k++) {
    run = pairs[k].i === pairs[k - 1].i + 1 && pairs[k].j === pairs[k - 1].j + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const rare = pairs.reduce((s, p) => s + bible.idf(q[p.i].f) * (p.exact ? 1 : 0.5), 0);
  const first = pairs[0], last = pairs[pairs.length - 1];
  const span = last.i - first.i + 1, tspan = last.j - first.j + 1;
  // quoted: how much of the text's stretch is matched; density: of the longer of the two
  return { score: best, pairs, run: longest, rare, n: pairs.length, exact: pairs.filter((p) => p.exact).length, density: pairs.length / Math.max(span, tspan), quoted: pairs.length / span, spread: pairs.length / tspan, from: first.i, to: last.i };
}
// the verses the match is in: the one with most of it, and its neighbors with two words or more
function versesOf(ch, m) {
  const count = new Map();
  for (const p of m.pairs) count.set(ch.tok[p.j].v, (count.get(ch.tok[p.j].v) || 0) + 1);
  const main = [...count].sort((a, b) => b[1] - a[1])[0][0];
  const order = [...ch.text.keys()];
  let lo = order.indexOf(main), hi = lo;
  while (count.get(order[lo - 1]) >= 2) lo--;
  while (count.get(order[hi + 1]) >= 2) hi++;
  return order.slice(lo, hi + 1);
}
// word for word: every word of the stretch is the Bible's, in the Bible's order, none left out
const verbatim = (m) => m.exact === m.n && m.density === 1;

// ---------- the places the texts name ----------
// Latin names and short forms -> book ids. A Roman number before the name picks among several.
const NAMES = [
  [/^(genesis|genes|gen)$/, ["gn"]], [/^(exodus|exodi|exod)$/, ["ex"]], [/^(leviticus|levit|lev)$/, ["lv"]],
  [/^(numeri|numer|num)$/, ["nm"]], [/^(deuteronomii|deuter|deut)$/, ["dt"]], [/^(iosue|ios)$/, ["jos"]], [/^(iudicum|iudic|iud)$/, ["jdc"]],
  [/^ruth$/, ["rt"]], [/^(regum|reg)$/, ["1rg", "2rg", "3rg", "4rg"]], [/^(paralipomenon|paralip|paral|par)$/, ["1par", "2par"]],
  [/^(esdrae|esdr)$/, ["esr"]], [/^(nehemiae|nehem)$/, ["neh"]], [/^(tobiae|tobias|tob)$/, ["tob"]], [/^iudith$/, ["jdt"]], [/^(esther|esth)$/, ["est"]],
  [/^(iob)$/, ["job"]], [/^(psalmus|psalmo|psalmi|psalm|psal|ps)$/, ["ps"]], [/^(proverbiorum|proverbia|proverb|prov)$/, ["pr"]],
  [/^(ecclesiastes|eccles|eccle|eccl)$/, ["ecl"]], [/^(ecclesiastici|ecclesiasticus|eccli)$/, ["sir"]], [/^(canticorum|cantic|cant)$/, ["ct"]],
  [/^(sapientiae|sapient|sap)$/, ["sap"]], [/^(isaiae|isaias|isaiam|isai|isa|is)$/, ["is"]], [/^(ieremiae|ieremias|ierem|ier|hierem|ler|lerem)$/, ["jr"]],
  [/^(threnorum|thren|lament)$/, ["lam"]], [/^(baruch|bar)$/, ["bar"]], [/^(ezechielis|ezechiel|ezech)$/, ["ez"]], [/^(danielis|daniel|dan)$/, ["dn"]],
  [/^(oseae|osee|os)$/, ["os"]], [/^(ioelis|ioel)$/, ["joel"]], [/^amos$/, ["am"]], [/^(abdiae|abd)$/, ["abd"]], [/^(ionae|ionas|ion)$/, ["jon"]],
  [/^(michaeae|mich)$/, ["mch"]], [/^nah(um)?$/, ["nah"]], [/^habac(uc)?$/, ["hab"]], [/^(sophoniae|soph)$/, ["soph"]], [/^(aggaei|agg)$/, ["agg"]],
  [/^(zachariae|zach)$/, ["zach"]], [/^(malachiae|malach|mal)$/, ["mal"]], [/^(machabaeorum|machab)$/, ["1mcc", "2mcc"]],
  [/^(matthaei|matthaeus|matthaeum|matth|matt|mat)$/, ["mt"]], [/^(marci|marcus|marc)$/, ["mc"]], [/^(lucae|lucas|luc)$/, ["lc"]],
  [/^(ioannis|ioannem|ioannes|ioann|ioan|joan|loan|ioa)$/, ["jo"]], [/^(actuum|actibus|actor|act)$/, ["act"]], [/^(romanos|roman|rom)$/, ["rom"]],
  [/^(corinthios|corinth|cor)$/, ["1cor", "2cor"]], [/^(galatas|galat|gal)$/, ["gal"]], [/^(ephesios|ephes|eph)$/, ["eph"]],
  [/^(philippenses|philipp|philip)$/, ["phlp"]], [/^(colossenses|coloss|colos|col)$/, ["col"]], [/^(thessalonicenses|thessal|thess)$/, ["1thes", "2thes"]],
  [/^(timotheum|timoth|tim)$/, ["1tim", "2tim"]], [/^(titum|tit)$/, ["tit"]], [/^(philemonem|philem)$/, ["phlm"]],
  [/^(hebraeos|hebr|heb)$/, ["hbr"]], [/^(iacobi|iacob|iac|jac)$/, ["jac"]], [/^(petri|petr|pet)$/, ["1ptr", "2ptr"]], [/^(apocalypsis|apocal|apoc)$/, ["apc"]],
];
// too like other words to be trusted without a chapter number right after: handled by requiring one for all
const ROMAN = { i: 1, v: 5, x: 10, l: 50, c: 100 };
function roman(w) {
  const s = w.toLowerCase().replace(/j/g, "i");
  if (!/^c{0,2}(xc|xl|l?x{0,4})(ix|iv|v?i{0,4})$/.test(s) || !s) return /^\d+$/.test(w) ? +w : 0;
  return [...s].reduce((n, c, i) => n + (ROMAN[s[i + 1]] > ROMAN[c] ? -ROMAN[c] : ROMAN[c]), 0);
}
const CITE = /(?<![\p{L}])(?:(IV|III|II|I|[1-4]) *\.? +)?(?:(?:ad|Ad) +)?(\p{Lu}\p{Ll}+)(?:\.,? *|,? +)([ivxlcIVXLC]{1,8}|\d{1,3})(?![\p{L}\d])/gu;
// (a stop or a space must part the two, or "Psalmi" is read as Psalm 1)
// Every "name chapter" in a paragraph: { at, end (string offsets), chapters: ["mt 20", ...] }
function citations(text, hebrewPsalms) {
  const out = [];
  CITE.lastIndex = 0;
  for (let m; (m = CITE.exec(text));) {
    const name = m[2].toLowerCase().replace(/j/g, "i");
    const hit = NAMES.find(([re]) => re.test(name));
    if (!hit) { CITE.lastIndex = m.index + 1; continue; }
    let ids = hit[1];
    const num = m[1] ? roman(m[1]) : 0;
    if (num && ids.length > 1) ids = ids.slice(num - 1, num);
    else if (num && ids[0] === "jo") ids = [["1jo", "2jo", "3jo"][num - 1]];
    else if (ids[0] === "jo") ids = ["jo", "1jo"];
    const c = roman(m[3]);
    if (!c || !ids[0]) continue;
    // (a modern editor counts the Psalms as the Hebrew does, mostly one higher than the Vulgate)
    const cs = hebrewPsalms && ids[0] === "ps" ? [c - 1, c, c - 2] : [c];
    out.push({ at: m.index, end: m.index + m[0].length, chapters: ids.flatMap((id) => cs.filter((x) => x > 0).map((x) => id + " " + x)) });
  }
  return out;
}

// ---------- ordinary words ----------
// "non solum ... sed etiam ex" is rare in the Bible but Aquinas's own everyday phrase, not a quote of
// Rom 9:24. So where a text names no place, its words must be rare in Aquinas too.
const OWN = 14;
// phrases that pass the count but were read and are no quotes, by the verse they would point to
const NOT_QUOTES = new Set(["nm 32:23", "jdc 17:10", "ex 18:19", "mc 14:60", "tob 1:10", "tob 8:8", "1par 24:31", "1cor 3:11"]);
function ordinary(bible, q, h, ownIdf) {
  const ch = bible.chapters.get(h.chapter);
  if (NOT_QUOTES.has(h.chapter + ":" + versesOf(ch, h.m)[0]) && h.m.n <= 8) return true;
  return !!ownIdf && h.m.pairs.reduce((s, p) => s + Math.min(ownIdf(q[p.i].f), bible.idf(q[p.i].f)) * (p.exact ? 1 : 0.5), 0) < OWN;
}
let aquinas = null;
function aquinasIdf() {
  if (aquinas) return aquinas;
  const df = new Map();
  let n = 0;
  for (const text of ["summa", "scg"]) for (const ch of chapters(text)) for (const [, t] of ch.paras) {
    n++;
    for (const f of new Set(words(t).map((x) => x.f))) df.set(f, (df.get(f) || 0) + 1);
  }
  return (aquinas = (f) => Math.log(n / (df.get(f) || 1)));
}

// ---------- read and corrected ----------
// Labels that were read beside their verse and were wrong (checked.json): { at: "<text>/<chapter>:<data-k>",
// says: the quoted words, was: the verse found, verse: the right one, or null for no quote }.
const CHECKED = new Map();
for (const e of readJSON("tools/quotes/checked.json")) CHECKED.set(e.at, [...(CHECKED.get(e.at) || []), e]);
// where an entry's words stand in a paragraph: [first, last], or null when the text has changed since
function placeOf(q, says) {
  const s = words(says).map((x) => x.f);
  for (let i = 0; i + s.length <= q.length; i++) if (s.every((f, k) => q[i + k].f === f)) return [i, i + s.length - 1];
  return null;
}
function corrected(bible, q, found, at) {
  for (const e of CHECKED.get(at) || []) {
    const span = placeOf(q, e.says);
    if (!span) continue;
    found = found.filter((f) => f.to < span[0] || f.from > span[1]);
    if (!e.verse) continue;
    const [, chapter, first, last] = e.verse.match(/^(\S+ \d+):(\d+)(?:-(\d+))?$/);
    const ch = bible.chapters.get(chapter), vs = [...ch.text.keys()].filter((v) => v >= +first && v <= +(last || first));
    const lo = ch.tok.findIndex((t) => t.v === vs[0]), hi = ch.tok.findLastIndex((t) => t.v === vs[vs.length - 1]) + 1;
    const m = align(bible, q, span[0], span[1] + 1, ch, lo, hi) || { pairs: [], n: 0, exact: 0, density: 0 };
    // (word for word only if the match is the whole of the quoted words)
    found.push({ from: span[0], to: span[1], chapter, vs, m: { ...m, density: m.n === span[1] - span[0] + 1 ? m.density : 0 }, cited: false });
  }
  return found.sort((a, b) => a.from - b.from);
}

// ---------- quotation marks ----------
// Where the text is printed with quotation marks (the talks), a quote ends at its closing mark: the match
// may run a word past it (“… mihi in fide.” Et inde), or stop short where Aquinas words the end his own way.
function toQuoteMarks(text, q, found) {
  for (const m of text.matchAll(/“[^“”]*”/g)) {
    const first = q.findIndex((x) => x.at > m.index), last = q.findLastIndex((x) => x.end < m.index + m[0].length);
    const inside = found.filter((f) => f.from <= last && f.to >= first);
    if (inside.length !== 1 || inside[0].from < first) continue;
    const [f] = inside, past = f.to - last;
    if (past && Math.abs(past) <= 4 && !found.some((o) => o !== f && o.from > f.from && o.from <= last)) f.to = last;
  }
  return found;
}

// ---------- one paragraph ----------
// -> [{ from, to (word indexes), chapter, vs (verses), m, cited }], not overlapping
function paragraph(bible, text, { hebrewPsalms = false, noCitations = false, ownIdf = null, at = null } = {}) {
  const q = words(text), found = [];
  const cites = noCitations ? [] : citations(text, hebrewPsalms);
  // the words of the citations themselves are no part of a quote
  const masked = q.map((x) => (cites.some((c) => x.at >= c.at && x.at < c.end) ? { ...x, f: "#" } : x));

  for (const c of cites) {
    let k = q.findIndex((x) => x.at >= c.at);
    if (k < 0) k = q.length;
    let after = k;
    while (after < q.length && q[after].at < c.end) after++;
    const from = Math.max(0, k - 30), to = Math.min(q.length, after + 45);
    let best = null;
    for (const key of c.chapters) {
      const ch = bible.chapters.get(key);
      if (!ch) continue;
      // the words after the name first, then those before it: the closer quote is the one it names
      for (const [a, b] of [[after, to], [from, k]]) {
        if (b - a < 2) continue;
        const m = align(bible, masked, a, b, ch, 0, ch.tok.length);
        if (!m) continue;
        const gap = a === after ? m.from - after : k - 1 - m.to;
        // (the text may leave out a clause of the verse: Matth. V "non iurare omnino ... neque per terram")
        const enough = m.run >= 2 && m.exact >= 2 && m.quoted >= 0.6 && m.spread >= 0.35
          && (gap <= 14 ? m.rare >= 13 && (gap <= 4 || m.n >= 3) : m.rare >= 18 && m.n >= 4);
        if (!enough) continue;
        const worth = m.score - gap * 0.3;
        if (!best || worth > best.worth) best = { worth, chapter: key, m };
      }
    }
    if (best) found.push({ chapter: best.chapter, m: best.m, cited: true });
  }

  // without a name: start where two words stand together as in the Bible
  const tried = new Set(), hits = [];
  for (let i = 0; i + 1 < masked.length; i++) {
    const at = bible.bigrams.get(masked[i].f + " " + masked[i + 1].f);
    if (!at || at.length > 60 || bible.idf(masked[i].f) + bible.idf(masked[i + 1].f) < 5) continue;
    for (const [key, j] of at) {
      const mark = key + " " + ((j - i) >> 3);
      if (tried.has(mark)) continue;
      tried.add(mark);
      const ch = bible.chapters.get(key);
      const m = align(bible, masked, Math.max(0, i - 12), Math.min(masked.length, i + 30), ch, Math.max(0, j - 16), Math.min(ch.tok.length, j + 34));
      if (m && m.run >= 3 && m.n >= 4 && m.exact >= 4 && m.density >= 0.7 && m.rare >= 22) hits.push({ chapter: key, m, cited: false });
    }
  }
  const overlap = (a, b) => a.m.from <= b.m.to && b.m.from <= a.m.to;
  // two verses that fit alike (Ps 31:9 and Tob 6:17 "sicut equus et mulus"): the Psalm, which was known by heart
  const psalm = (h) => (h.chapter.startsWith("ps ") ? 1 : 0);
  hits.sort((a, b) => b.m.score - a.m.score || psalm(b) - psalm(a));
  for (const h of hits) {
    if (found.some((f) => overlap(f, h)) || ordinary(bible, masked, h, ownIdf)) continue;
    // a stock phrase, found in many places alike, names none of them
    const alike = hits.filter((o) => o !== h && overlap(o, h) && o.m.score > h.m.score * 0.95);
    if (alike.length > 3 && h.m.rare < 35) continue;
    found.push(h);
  }
  // one link per stretch of words: the better of two that cross
  found.sort((a, b) => b.cited - a.cited || b.m.score - a.m.score);
  const kept = [];
  for (const f of found) if (!kept.some((k) => overlap(k, f))) kept.push(f);
  return toQuoteMarks(text, q, corrected(bible, q, kept.map((f) => ({
    from: f.m.from, to: f.m.to, chapter: f.chapter, vs: versesOf(bible.chapters.get(f.chapter), f.m), m: f.m, cited: f.cited,
  })), at));
}

// ---------- the texts ----------
// Each chapter of each text as the reader draws it: { file, paras: [[data-k, text]] }
function* chapters(text) {
  if (text === "confessions") {
    for (const b of readJSON("confessions/books.json")) yield { file: b.id, paras: readJSON(`confessions/${b.id}.json`).caps.flatMap((c) => c.secs.map(([s, t]) => [String(s), t])) };
  } else if (text === "summa") {
    for (const p of readJSON("summa/index.json").parts) for (const [q] of p.qs) {
      const d = readJSON(`summa/${p.id}/${q}.json`);
      yield { file: `${p.id}-${q}`, paras: [...(d.intro ? [["i", d.intro]] : []), ...d.arts.flatMap((a) => a.secs.map(([k, t]) => [`a${a.n}.${k}`, t]))] };
    }
  } else if (text === "scg") {
    for (const b of readJSON("scg/index.json").books) for (const [c] of b.chs) yield { file: `${b.n}-${c}`, paras: readJSON(`scg/${b.n}/${c}.json`).paras.map((t, k) => ["p" + (k + 1), t]) };
  } else if (text === "talks") {
    for (const t of readJSON("talks/index.json").talks) for (const [n] of t.chs) {
      const d = readJSON(`talks/${t.id}/${n}.json`);
      yield { file: `${t.id}-${n}`, paras: d.paras.map((x, k) => ["p" + (k + 1), x]) };
    }
  }
}
const TEXTS = ["confessions", "talks", "summa", "scg"];

// ---------- what the page is given ----------
// One chapter's file: { q: { data-k: [[from, to, n]] }, v: [verse] }, n an index into v:
// [book id, chapter, first verse, English name and place, Latin, English, matched word indexes, word for word]
// at: "<text>/<chapter>", for the corrections in checked.json
function chapterFile(bible, english, paras, opts, at) {
  const q = {}, v = [], seen = new Map();
  for (const [k, text] of paras) {
    for (const f of paragraph(bible, text, { ...opts, at: `${at}:${k}` })) {
      const ch = bible.chapters.get(f.chapter);
      const hit = new Set(f.m.pairs.map((p) => ch.tok[p.j].v + " " + ch.tok[p.j].k)), matched = [];
      let n = 0;
      for (const v2 of f.vs) words(ch.text.get(v2)).forEach((w, i) => { if (hit.has(v2 + " " + i)) matched.push(n); n++; });
      const first = f.vs[0], last = f.vs[f.vs.length - 1];
      const rec = [ch.book.id, ch.c, first, place(ch, first) + (last === first ? "" : "–" + last), f.vs.map((x) => ch.text.get(x)).join(" "),
        f.vs.map((x) => english(ch.book.id)[`${ch.c}:${x}`] || "").join(" ").trim(), matched, verbatim(f.m) ? 1 : 0];
      const id = JSON.stringify(rec);
      if (!seen.has(id)) { seen.set(id, v.length); v.push(rec); }
      (q[k] = q[k] || []).push([f.from, f.to, seen.get(id)]);
    }
  }
  return v.length ? { q, v } : null;
}
let site = null;
function place(ch, v) {
  site = site || require(path.join(ROOT, "site.js"));
  return site.chapterTitle(ch.book, ch.c) + ":" + v;
}
const englishCache = new Map();
function english(id) {
  if (!englishCache.has(id)) { let e = {}; try { e = readJSON(`bible/en/${id}.json`); } catch (x) {} englishCache.set(id, e); }
  return englishCache.get(id);
}
const optsFor = (text) => (text === "confessions" ? { hebrewPsalms: true } : { ownIdf: aquinasIdf() }); // the 1837 editor's references

// writes <out>/<text>/quotes/<chapter>.json and the list of those chapters, index.json
function write(out, log = () => {}) {
  const bible = loadBible();
  for (const text of TEXTS) {
    const dir = path.join(out, text, "quotes"), list = [];
    fs.mkdirSync(dir, { recursive: true });
    let links = 0;
    for (const ch of chapters(text)) {
      const data = chapterFile(bible, english, ch.paras, optsFor(text), `${text}/${ch.file}`);
      if (!data) continue;
      links += Object.values(data.q).reduce((s, a) => s + a.length, 0);
      list.push(ch.file);
      fs.writeFileSync(path.join(dir, ch.file + ".json"), JSON.stringify(data));
    }
    fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(list));
    log(`quotes: ${links} in ${text}`);
  }
}

module.exports = { fold, words, loadBible, citations, paragraph, chapters, chapterFile, english, optsFor, placeOf, write, TEXTS };
if (require.main === module) {
  if (!process.argv[2]) { console.error("usage: node tools/quotes/find.js <out dir>"); process.exit(2); }
  write(process.argv[2], console.error);
}
