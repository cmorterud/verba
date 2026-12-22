// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Checks a built site (node tools/site/build.js <dir>) before it is published: every chapter,
// book, question and common word has its page, the sitemap lists exactly the pages there are,
// every page is whole (title, canonical address, heading, the text drawn with no empty
// paragraphs) and every link inside the site leads to a page or file that exists.
// .github/workflows/pages.yml runs it after each build, on pull requests and before deploying.
//
// usage: node tests/check-site.js [site dir, default _site] [--site URL, default https://verbalatin.org/]
"use strict";
const fs = require("fs"), path = require("path");
const T = require("./lib/texts.js");

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const SITE = opt("--site", "https://verbalatin.org/").replace(/\/?$/, "/");
const DIR = path.resolve(args[0] || path.join(T.ROOT, "_site"));
const MIN_WORD_PAGES = 5000; // ~9,100 today: common headwords and the 3,000 commonest forms

const errors = [];
const fail = (msg) => { if (errors.length < 200) errors.push(msg); else if (errors.length === 200) errors.push("... (more)"); };
const file = (rel) => path.join(DIR, rel.endsWith("/") || rel === "" ? rel + "index.html" : rel);
const exists = (rel) => { try { return fs.statSync(file(rel)).isFile(); } catch (e) { return false; } };
const read = (rel) => fs.readFileSync(file(rel), "utf8");

// ---------- the files every visit needs ----------
for (const f of ["index.html", "404.html", "sitemap.xml", "robots.txt", "app.js", "app.css", "site.js", "lookup.js", "engine.js",
  "english.js", "grammar.js", "marks.js", "cards.js", "start.js", "wordlist.json", "readpath.json", "examples.json", "tags.js", "breakdown.js", "parsecheck.js", "casectx.js", "job.js", "popup.js", "reader.js", "bible/en/index.json", "bible/en/jo.json", "confessions/en/1.json", "data.json", "bible/books.json", "confessions/books.json", "summa/index.json", "scg/index.json",
  "bible/scan/index.json", "confessions/scan/index.json", "summa/scan/index.json", "scg/scan/index.json"]) {
  if (!exists(f)) fail(`missing ${f}`);
}
if (new URL(SITE).pathname === "/" && (!exists("CNAME") || read("CNAME").trim() !== new URL(SITE).hostname)) fail("CNAME doesn't name the site's domain");

// ---------- the sitemap ----------
const locs = new Set();
const index = exists("sitemap.xml") ? read("sitemap.xml") : "";
const maps = [...index.matchAll(/<sitemap><loc>([^<]+)<\/loc><\/sitemap>/g)].map((m) => m[1]);
if (!maps.length) fail("sitemap.xml lists no sitemaps");
for (const m of maps) {
  if (!m.startsWith(SITE)) { fail(`sitemap.xml: ${m} is not on ${SITE}`); continue; }
  const rel = m.slice(SITE.length);
  if (!exists(rel)) { fail(`sitemap.xml lists ${rel}, which isn't there`); continue; }
  const xml = read(rel);
  if (!xml.startsWith('<?xml') || !xml.trimEnd().endsWith("</urlset>")) fail(`${rel} is cut off`);
  const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>/g)].map((x) => x[1]);
  if (urls.length > 50000) fail(`${rel} has ${urls.length} addresses (50,000 at most)`);
  if (!urls.length) fail(`${rel} is empty`);
  for (const u of urls) {
    if (!u.startsWith(SITE)) { fail(`${rel}: ${u} is not on ${SITE}`); continue; }
    if (locs.has(u)) fail(`${rel}: ${u} is listed twice`);
    locs.add(u);
  }
}
const inMap = (rel) => locs.has(SITE + rel);

// ---------- the pages the texts call for ----------
// [path, the number of paragraphs the reader draws, the marker of the drawn text]
const expected = [["", 0, null], ["bible/", 0, null], ["confessions/", 0, null], ["summa/", 0, null], ["scg/", 0, null], ["words/", 0, null]];
for (const b of T.load("bible").books) b.data.ch.forEach((vs, i) => expected.push([`bible/${b.id}/${i + 1}/`, vs.length, `data-ch="${b.id}-${i + 1}"`]));
for (const b of T.load("confessions").books) expected.push([`confessions/${b.id}/`, b.paras.length, `data-book="${b.id}"`]);
for (const q of T.load("summa").books) expected.push([`summa/${q.part.id}/${q.entry[0]}/`, q.paras.length, `data-q="${q.id}"`]);
for (const c of T.load("scg").books) expected.push([`scg/${c.book.n}/${c.entry[0]}/`, c.paras.length, `data-g="${c.id}"`]);

const KNOWN_EMPTY = (require("./known-issues.js").read().texts || {})["empty-paragraph"] || {};
// bible/gn/1/ -> bible/gn, summa/ia/2/ -> summa/ia-2, scg/1/13/ -> scg/1-13: the buckets of tests/lib/checks.js
function bucket(rel) {
  const p = rel.split("/").filter(Boolean);
  return p[0] === "summa" || p[0] === "scg" ? `${p[0]}/${p[1]}-${p[2]}` : `${p[0]}/${p[1]}`;
}

let checked = 0;
const LINK = /\s(?:href|src)="([^"]*)"/g;
const linkTargets = new Map(); // a page or file -> the first page that links to it
function checkPage(rel, html) {
  checked++;
  const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1];
  if (!title || !title.trim()) fail(`${rel}: no title`);
  const canon = [...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((m) => m[1]);
  if (rel !== "" && !(canon.length === 1 && canon[0] === SITE + rel)) fail(`${rel}: canonical ${JSON.stringify(canon)}`);
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fail(`${rel}: ${h1} headings <h1>`);
  const odd = />[^<]*\b(undefined|NaN|\[object Object\])[^<]*</.exec(html);
  if (odd) fail(`${rel}: shows "${odd[0].slice(1, 80)}"`);
  for (const m of html.matchAll(LINK)) {
    let u = m[1].replace(/&amp;/g, "&");
    if (!u || /^(?:[a-z]+:|\/\/|#|\.\/#|\.\/$|\/$)/i.test(u)) continue;
    u = u.replace(/^\.?\//, "").replace(/[#?].*$/, "");
    if (!linkTargets.has(u)) linkTargets.set(u, rel);
  }
}
function checkReader(rel, html, paras, marker) {
  if (!html.includes(marker)) { fail(`${rel}: the text isn't drawn (no ${marker})`); return; }
  // each paragraph: <p class="v..." ... data-k="..."> ... </p>, with at least one word to tap
  const ps = [...html.matchAll(/<p class="v[^"]*"[^>]*data-k="([^"]*)"[^>]*>([\s\S]*?)<\/p>/g)];
  if (ps.length !== paras) fail(`${rel}: ${ps.length} paragraphs drawn, the text has ${paras}`);
  const empty = ps.filter((m) => !m[2].includes('<span class="w')).map((m) => m[1]);
  // the few empty paragraphs the text already had are counted in tests/known-issues.json
  if (empty.length > (KNOWN_EMPTY[bucket(rel)] || 0)) fail(`${rel}: paragraphs with no words: ${empty.slice(0, 10).join(", ")}`);
}

for (const [rel, paras, marker] of expected) {
  if (!exists(rel)) { fail(`missing page ${rel}`); continue; }
  if (!inMap(rel)) fail(`the sitemap doesn't list ${rel}`);
  const html = read(rel);
  checkPage(rel, html);
  if (marker) checkReader(rel, html, paras, marker);
}
const known = new Set(expected.map((e) => SITE + e[0]));

// ---------- every other page in the sitemap: word pages and lists ----------
let words = 0;
for (const u of locs) {
  if (known.has(u)) continue;
  const rel = u.slice(SITE.length);
  if (!exists(rel)) { fail(`the sitemap lists ${rel}, which isn't there`); continue; }
  const html = read(rel);
  checkPage(rel, html);
  if (/^word\/[a-z0-9-]+\/$/.test(rel)) {
    words++;
    if (!/<div id="out"[^>]*><section class="word"><article class="card">/.test(html)) fail(`${rel}: the lookup isn't drawn`);
  } else if (!/^(bible|confessions|summa|scg|words)\/([a-z0-9-]+\/)?$/.test(rel)) fail(`the sitemap lists ${rel}, which is no kind of page the site has`);
}
if (words < MIN_WORD_PAGES) fail(`only ${words} word pages (at least ${MIN_WORD_PAGES} expected)`);
for (const w of ["deus", "gratia", "sum", "amo", "verbum"]) if (!inMap(`word/${w}/`)) fail(`no page for the word ${w}`);

// ---------- links inside the site ----------
for (const [u, from] of linkTargets) {
  if (!exists(u) && !exists(u.replace(/\/?$/, "/"))) fail(`${from || "index.html"} links to ${u}, which isn't there`);
}

console.log(`${checked} pages checked (${expected.length} chapters, books, questions and lists, ${words} word pages), ${locs.size} addresses in the sitemap, ${linkTargets.size} link targets`);
if (errors.length) {
  console.error(`\n${errors.length} problems:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log("The site is whole.");
