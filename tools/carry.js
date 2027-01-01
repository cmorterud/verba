// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Carries what hangs on a text's words through a change to the text. The context tags, the sentence
// parses and breakdowns, the reviewed tags and the other copies' scan maps all find a word by its
// number in its paragraph, so joining two words ("Dama scenum") moves every word after them. This
// lines up each changed paragraph's old and new words and moves each entry to its word's new place.
//
//   node tools/carry.js <bible|confessions|prayers|talks|summa|scg> --from <git revision>
//   node tools/carry.js <text> --from-dir <folder>   the old files, by their path in the repository;
//                                                     a file not there hasn't changed (tools/rebuild.py)
//
// tools/rebuild.py runs it after a build. What can't be carried is dropped and listed: a tag whose
// reading the changed word doesn't have, a parse whose sentence gained a word (the rules' own
// breakdown takes over). A written breakdown is never dropped: the run fails and names it.
// The scan's own map (<text>/scan/<main scan>/) is written by the build, not here.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync } = require("child_process");
const T = require("../tests/lib/texts.js");

// ---------- lining up a paragraph's old and new words ----------
const plain = (w) => T.norm(w).toLowerCase();

// for each new word, the old words it was made from ([] for a word that is new)
function lineUp(old, now) {
  const a = old.map(plain), b = now.map(plain), from = b.map(() => []);
  let lo = 0, ea = a.length, eb = b.length;
  while (lo < ea && lo < eb && a[lo] === b[lo]) { from[lo] = [lo]; lo++; }
  while (ea > lo && eb > lo && a[ea - 1] === b[eb - 1]) from[--eb] = [--ea];
  // the longest common run of words in between
  const n = ea - lo, m = eb - lo, W = m + 1, best = new Uint32Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    best[i * W + j] = a[lo + i] === b[lo + j] ? best[(i + 1) * W + j + 1] + 1 : Math.max(best[(i + 1) * W + j], best[i * W + j + 1]);
  let i = 0, j = 0, i0 = 0, j0 = 0;
  const gap = (i1, j1) => { if (i1 > i0 && j1 > j0) match(a, b, lo + i0, lo + i1, lo + j0, lo + j1, from); };
  while (i < n && j < m) {
    if (a[lo + i] === b[lo + j]) { gap(i, j); from[lo + j] = [lo + i]; i++; j++; i0 = i; j0 = j; }
    else if (best[(i + 1) * W + j] >= best[i * W + j + 1]) i++;
    else j++;
  }
  gap(n, m);
  return from;
}
// between two words that agree, some old words became some new ones. Letter by letter: a new word
// comes from the old words most of whose letters are in it
function match(a, b, i0, i1, j0, j1, from) {
  const A = a.slice(i0, i1).join(""), B = b.slice(j0, j1).join("");
  const pairs = letterPairs(A, B);
  // different words, unless one is what was left of the other ("trius" for "Demetrius")
  const [short, long] = A.length < B.length ? [A, B] : [B, A];
  const scrap = short.length >= 3 && (long.startsWith(short) || long.endsWith(short));
  if (pairs.length < 0.6 * long.length && !scrap) return;
  const wordAt = (ws, k0) => { const at = []; ws.forEach((w, k) => { for (let x = 0; x < w.length; x++) at.push(k0 + k); }); return at; };
  const wa = wordAt(a.slice(i0, i1), i0), wb = wordAt(b.slice(j0, j1), j0), shared = new Map();
  for (const [x, y] of pairs) { const k = wa[x] + " " + wb[y]; shared.set(k, (shared.get(k) || 0) + 1); }
  for (const [k, n] of shared) {
    const [i, j] = k.split(" ").map(Number);
    if (n >= 0.5 * Math.min(a[i].length, b[j].length)) from[j].push(i);
  }
  for (let j = j0; j < j1; j++) from[j].sort((x, y) => x - y);
}
function letterPairs(A, B) {
  const W = B.length + 1, best = new Uint32Array((A.length + 1) * W), out = [];
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--)
    best[i * W + j] = A[i] === B[j] ? best[(i + 1) * W + j + 1] + 1 : Math.max(best[(i + 1) * W + j], best[i * W + j + 1]);
  for (let i = 0, j = 0; i < A.length && j < B.length;) {
    if (A[i] === B[j]) out.push([i++, j++]);
    else if (best[(i + 1) * W + j] >= best[i * W + j + 1]) i++;
    else j++;
  }
  return out;
}
// old word -> the new words made from it
function forward(from, n) {
  const to = Array.from({ length: n }, () => []);
  from.forEach((olds, j) => olds.forEach((i) => to[i].push(j)));
  return to;
}

// ---------- each kind of entry ----------
// tags {i: sig}: to the word's new place, if the changed word still has that reading
function carryTags(tags, from, old, now, hasReading) {
  const out = {}, lost = [];
  const to = forward(from, old.length);
  for (const [i, sig] of Object.entries(tags)) {
    const js = to[i] || [], j = js.length === 1 ? js[0] : -1;
    const same = j >= 0 && from[j].length === 1 && old[i] === now[j];
    if (j >= 0 && !(j in out) && (same || hasReading(now[j], sig))) out[j] = sig;
    else lost.push(old[i]);
  }
  return { out, lost };
}
// a parsed sentence {w: [first, last], t: [[head, relation, part of speech], ...]}, or null if it can't
// be kept: a word was added or cut in two, or its root is gone
function carryPiece(piece, from, n) {
  const [lo, hi] = piece.w, to = forward(from, n), inside = (i) => i >= lo && i <= hi;
  const js = [...new Set(piece.t.flatMap((_, k) => to[lo + k]))].sort((x, y) => x - y);
  if (!js.length || js[js.length - 1] - js[0] + 1 !== js.length) return null;
  for (const j of js) if (!from[j].length || !from[j].every(inside)) return null;
  for (let i = lo; i <= hi; i++) if (to[i].length > 1) return null;
  if (piece.t.some((x, k) => x[0] < 0 && !to[lo + k].length)) return null;
  const head = (k) => piece.t[k][0], groupOf = (k) => (to[lo + k].length ? to[lo + k][0] : -1);
  const t = [];
  for (const j of js) {
    const ks = from[j].map((i) => i - lo);
    // of the words joined, the one the sentence hangs the others on speaks for the whole
    const k = ks.find((x) => head(x) < 0 || groupOf(head(x)) !== j);
    if (k === undefined) return null;
    let h = head(k);
    while (h >= 0 && groupOf(h) < 0) h = head(h); // its head was a scrap that is gone: that one's head
    t.push([h < 0 ? -1 : groupOf(h) - js[0], piece.t[k][1], piece.t[k][2]]);
  }
  if (t.filter((x) => x[0] < 0).length !== piece.t.filter((x) => x[0] < 0).length) return null;
  return { ...piece, w: [js[0], js[js.length - 1]], t };
}
// a written breakdown's sentence (breakdown.js), or null if a word in it is gone or new
function carrySentence(s, from, n) {
  const to = forward(from, n), at = (i) => (to[i] && to[i].length === 1 ? to[i][0] : null);
  const all = [];
  for (let i = s.w[0]; i <= s.w[1]; i++) { if (at(i) === null) return null; all.push(at(i)); }
  for (let j = all[0]; j <= all[all.length - 1]; j++) if (!from[j].length) return null;
  const clauses = s.clauses.map((c) => ({
    ...c,
    ...(typeof c.to === "number" ? { to: at(c.to) } : {}),
    w: [...new Set(c.w.map(at))],
    ...(c.roles ? { roles: Object.fromEntries(Object.entries(c.roles).map(([i, r]) => [at(i), r])) } : {}),
    ...(c.units ? { units: Object.fromEntries(Object.entries(c.units).map(([i, u]) => [at(i), at(u)])) } : {}),
  }));
  return { ...s, w: [all[0], all[all.length - 1]], clauses };
}
// a scan map's places: a joined word is shown where its first half is; 0 = not found on this scan
function carryPlaces(places, from) {
  return from.map((olds) => {
    const got = olds.map((i) => places[i]).filter(Boolean);
    if (olds.length === 1) return places[olds[0]] || 0;
    return got.length ? got[0].slice(0, 5) : 0;
  });
}

module.exports = { lineUp, carryTags, carryPiece, carrySentence, carryPlaces };
if (require.main !== module) return;

// ---------- the files ----------
const args = process.argv.slice(2), text = args[0];
const opt = (o) => (args.includes(o) ? args[args.indexOf(o) + 1] : null);
let dir = opt("--from-dir");
const rev = opt("--from");
if (!T.NAMES.includes(text) || !(dir || rev)) { console.error("usage: node tools/carry.js <bible|confessions|prayers|talks|summa|scg> --from <git revision> | --from-dir <folder>"); process.exit(2); }
if (rev) {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "verba-carry-"));
  process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...a) => execFileSync("git", a, { cwd: T.ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
  const skip = ["scan", "tags", "parse", "breakdown", "en"].map((d) => `:!${text}/${d}`);
  for (const f of git("diff", "--name-only", "--diff-filter=MD", rev, "--", text, ...skip).split("\n").filter(Boolean)) {
    fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), git("show", `${rev}:${f}`));
  }
}
const oldFile = (rel) => (fs.existsSync(path.join(dir, rel)) ? JSON.parse(fs.readFileSync(path.join(dir, rel), "utf8")) : T.readJSON(rel));
const before = new Map(T.loadWith(text, oldFile).books.map((b) => [b.id, b]));

// the changed paragraphs: book -> key -> { old, now, from }
const changed = new Map();
for (const b of T.load(text).books) {
  const was = before.get(b.id);
  if (!was) continue;
  const olds = new Map(was.paras.map((p) => [p.k, p.t])), here = new Map();
  for (const { k, t } of b.paras) {
    if (olds.get(k) === t) continue;
    const old = olds.has(k) ? T.words(olds.get(k)) : [], now = T.words(t);
    if (old.join(" ") !== now.join(" ")) here.set(k, { old, now, from: lineUp(old, now) });
  }
  const keys = new Set(b.paras.map((p) => p.k));
  for (const [k, t] of olds) if (!keys.has(k)) here.set(k, { old: T.words(t), now: [], from: [], gone: true });
  if (here.size) changed.set(b.id, here);
}

// written as it was found: Python's spacing (", " and ": ") or none, and a last newline or none
const spaced = (x) => (Array.isArray(x) ? `[${x.map(spaced).join(", ")}]` : x && typeof x === "object" ? `{${Object.entries(x).map(([k, v]) => `${JSON.stringify(k)}: ${spaced(v)}`).join(", ")}}` : JSON.stringify(x));
let files = 0;
function edit(rel, change) {
  const p = path.join(T.ROOT, rel);
  if (!fs.existsSync(p)) return;
  const raw = fs.readFileSync(p, "utf8"), data = JSON.parse(raw), was = JSON.stringify(data);
  change(data);
  if (JSON.stringify(data) === was) return;
  // (a file of written breakdowns has one paragraph to a line, so a change shows as that paragraph)
  const lines = (d) => "{" + Object.entries(d).map(([k, v]) => JSON.stringify(k) + ":" + JSON.stringify(v)).join(",\n") + "}";
  fs.writeFileSync(p, (/\],\n"/.test(raw) ? lines(data) : /^\{"[^"]*": /.test(raw) ? spaced(data) : JSON.stringify(data)) + (raw.endsWith("\n") ? "\n" : ""));
  files++;
}
const put = (data, k, v) => { if (v && (Array.isArray(v) ? v.length : Object.keys(v).length)) data[k] = v; else delete data[k]; };

let engine = null;
function hasReading(w, sig) {
  if (!engine) { const E = require("../engine.js"), L = require("../lookup.js"); engine = new E(T.readJSON("data.json")); L.setEngine(engine); }
  const Tags = require("../tags.js");
  return !Tags.named(sig) || engine.analyze(w).some((r) => Tags.sig(engine, r) === Tags.named(sig));
}
const scans = fs.readdirSync(path.join(T.ROOT, text, "scan"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const main = T.readJSON(`${text}/scan/index.json`).scans[0].id;
const lost = { tags: [], parses: [] }, byHand = [];
let paragraphs = 0;
for (const [book, here] of changed) {
  paragraphs += here.size;
  edit(`${text}/tags/${book}.json`, (d) => { for (const [k, c] of here) if (d[k]) { const r = carryTags(d[k], c.from, c.old, c.now, hasReading); put(d, k, r.out); lost.tags.push(...r.lost.map((w) => `${book} ${k} ${w}`)); } });
  edit(`${text}/parse/${book}.json`, (d) => { for (const [k, c] of here) if (d[k]) { const kept = d[k].map((p) => carryPiece(p, c.from, c.old.length)); lost.parses.push(...kept.flatMap((p, i) => (p ? [] : [`${book} ${k} words ${d[k][i].w.join("-")}`]))); put(d, k, kept.filter(Boolean)); } });
  edit(`${text}/breakdown/${book}.json`, (d) => { for (const [k, c] of here) if (d[k]) d[k] = d[k].map((s) => { const r = carrySentence(s, c.from, c.old.length); if (!r) byHand.push(`${text}/breakdown/${book}.json ${k} words ${s.w.join("-")}`); return r || s; }); });
  for (const s of scans) if (s !== main) edit(`${text}/scan/${s}/${book}.json`, (d) => { for (const [k, c] of here) if (d.words[k]) put(d.words, k, carryPlaces(d.words[k], c.from)); });
}
// the reviewed tags: { "<book> <key> <word number>": { w, sig, by } }
const review = `sources/tags/${text}-review.json`;
if (changed.size && fs.existsSync(path.join(T.ROOT, review))) {
  const raw = fs.readFileSync(path.join(T.ROOT, review), "utf8"), d = JSON.parse(raw), out = {};
  let moved = false;
  for (const [key, v] of Object.entries(d)) {
    const [book, k, i] = key.split(" "), c = changed.has(book) && changed.get(book).get(k);
    if (!c) { out[key] = v; continue; }
    const j = c.from.findIndex((olds) => olds.length === 1 && olds[0] === +i);
    if (j >= 0 && c.now[j] === v.w) { out[`${book} ${k} ${j}`] = v; if (j !== +i) moved = true; } else moved = true;
  }
  if (moved) { fs.writeFileSync(path.join(T.ROOT, review), `{\n${Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}` + (raw.endsWith("\n") ? "\n" : "")); files++; }
}
const list = (xs) => (xs.length ? `: ${xs.slice(0, 20).join("; ")}${xs.length > 20 ? " ..." : ""}` : "");
console.log(`${text}: ${paragraphs} paragraphs changed their words, ${files} files carried; dropped ${lost.tags.length} tags${list(lost.tags)}; ${lost.parses.length} parsed sentences${list(lost.parses)}`);
if (byHand.length) { console.error(`these written breakdowns need a person${list(byHand)}`); process.exitCode = 1; }
