// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds the site for GitHub Pages: the app's own files, plus one page of plain HTML per Bible
// chapter, Confessions book and dictionary word, each with its own address, title, description
// and structured data, and a sitemap. Search engines read these pages; people get the same app,
// which takes over the page once its script runs (the text is already there, drawn by the same
// code the app uses: site.js and lookup.js).
//
// The published copy is made smaller than the repository's files: GitHub Pages allows 1 GB (see
// "the page template" and "the scan maps" below; tests/check-site.js watches the size).
//
// The pages are made when the site is deployed (.github/workflows/pages.yml), not kept in git.
//
// usage: node tools/site/build.js [out dir] [--site URL] [--only name,name]
//   out dir  default _site
//   --site   the site's public address, ending in / (default https://verbalatin.org/)
//   --only   build only these collections (for a quick look; the sitemap then lists only them)
//
// Collections: every file in tools/site/collections/ is one kind of page (bible.js, confessions.js,
// words.js...). To add one (say the Summa), drop in a file that exports
//   { name, order, pages(ctx) }  ->  pages: [{ path: "summa/1/2/3/", html, priority }]
// and build each page's html with ctx.page.read / ctx.page.text / ctx.page.list (see below).
"use strict";
const fs = require("fs"), path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const SITE = opt("--site", "https://verbalatin.org/").replace(/\/?$/, "/");
const ONLY = (opt("--only", "") || "").split(",").filter(Boolean);
const OUT = path.resolve(args[0] || path.join(ROOT, "_site"));
const BASE = new URL(SITE).pathname; // e.g. /verba/

const S = require(path.join(ROOT, "site.js"));
const { esc } = S;
const Engine = require(path.join(ROOT, "engine.js"));
const norm = Engine.norm;
const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

// ---------- the app's files ----------
// Everything the page loads. (bible/ and confessions/ also hold scan/, the maps from each word to
// its place on the printed page.)
const APP_FILES = ["app.css", "app.js", "site.js", "visits.js", "lookup.js", "tags.js", "breakdown.js", "parsecheck.js", "casectx.js", "job.js", "references.js", "sentence.js", "aquinas.js", "popup.js", "scanmap.js", "quotes.js", "variants.js", "variants.json", "reader.js", "homescreen.js", "marks.js", "cards.js", "start.js", "engine.js", "english.js", "grammar.js", "verbcharts.js",
  "data.json", "vulgate-check.json", "wordlist.json", "readpath.json", "examples.json", "verse-meanings.json", "aquinas.json", "favicon.ico", "site.webmanifest", "assets", "bible", "confessions", "prayers", "talks", "summa", "scg"];

// ---------- the page template: index.html ----------
// The front page holds every view (the readers, the word list, the ending finder). A generated page
// shows one; the others would repeat some 9 KB on each of 12,000 pages, so they are left empty and
// views.js, loaded once and kept by the browser, fills them before app.js runs.
// Each script and the stylesheet is named with a hash of its contents (app.js?v=1a2b3c4d), so
// after a deploy a browser never runs a new page with an old cached script, or the other way
// round (GitHub Pages lets browsers keep files for 10 minutes).
const version = (f) => require("crypto").createHash("sha256").update(fs.readFileSync(path.join(ROOT, f))).digest("hex").slice(0, 8);
const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8")
  // the site's root in full, so links mean the same on every page, also to programs that don't run scripts
  .replace('<base href="./">', `<base href="${BASE}">`)
  .replace(/(<script src="|<link rel="stylesheet" href=")([\w.-]+\.(?:js|css))"/g, (m, pre, f) => `${pre}${f}?v=${version(f)}"`);
if (!template.includes(`<base href="${BASE}">`)) throw new Error("index.html: no <base href=\"./\">");

const FILLED = ["vRead", "vConf", "vPrayers", "vTalks", "vSumma", "vScg", "vStart", "vCards", "vEnd"];
const VIEWS = Object.fromEntries(FILLED.map((id) => {
  // a view ends at the first line that closes a <div> at its own indent
  const m = new RegExp(`\\n( *)<div id="${id}" hidden>([\\s\\S]*?\\n)\\1</div>`).exec(template);
  if (!m) throw new Error("index.html: no hidden view " + id);
  return [id, m[2]];
}));
const VIEWS_JS = `// Made by tools/site/build.js from index.html: the views a generated page leaves empty.
for (const [id, html] of Object.entries(${JSON.stringify(VIEWS)})) {
  const el = document.getElementById(id);
  if (el && el.hasAttribute("data-fill")) { el.innerHTML = html; el.removeAttribute("data-fill"); }
}
`;
const VIEWS_TAG = `<script src="views.js?v=${require("crypto").createHash("sha256").update(VIEWS_JS).digest("hex").slice(0, 8)}"></script>\n`;
function emptyHidden(html) {
  for (const id of FILLED) {
    const whole = `<div id="${id}" hidden>${VIEWS[id]}`;
    if (html.includes(whole)) html = swap(html, whole, `<div id="${id}" hidden data-fill>`);
  }
  return swap(html, '<script src="engine.js', (s) => VIEWS_TAG + s);
}

// replace exactly one occurrence, so a change to index.html can't silently break a page
function swap(html, find, repl) {
  const i = html.indexOf(find);
  if (i < 0 || html.indexOf(find, i + 1) >= 0) throw new Error("template: expected exactly one of " + JSON.stringify(find.slice(0, 80)));
  return html.slice(0, i) + (typeof repl === "function" ? repl(find) : repl) + html.slice(i + find.length);
}
const abs = (p) => new URL(p, SITE).href;
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1) > n / 2 ? s.lastIndexOf(" ", n - 1) : n - 1) + "…");
// plain text of a verse or section (drops the reader's markup: <labels>, / \ [ ])
const plain = (t) => t.replace(/<[^>]*>/g, " ").replace(/[\/\\\[\]]/g, " ").replace(/\s+/g, " ").trim();

function head(html, p) {
  const ld = (p.jsonld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n");
  const block = `<!-- seo -->
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${esc(abs(p.path))}">
<meta property="og:type" content="${p.ogType || "article"}">
<meta property="og:title" content="${esc(p.ogTitle || p.title.replace(/ \| Verba$/, ""))}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${esc(abs(p.path))}">
${ld}
<!-- /seo -->`;
  const a = html.indexOf("<!-- seo:"), b = html.indexOf("<!-- /seo -->");
  if (a < 0 || b < a) throw new Error("index.html: no <!-- seo --> block");
  return html.slice(0, a) + block + html.slice(b + "<!-- /seo -->".length);
}
// index.html's script that takes the Home Screen app to its last page: the front page's alone
const RESUME = /<script id="resume">[\s\S]*?<\/script>\n/;
if (!RESUME.test(template)) throw new Error('index.html: no <script id="resume">');
// show one view, as the app's showView would
function showView(html, v) {
  html = swap(html, '<div id="vDict">', v === "dict" ? '<div id="vDict">' : '<div id="vDict" hidden>');
  html = swap(html, '<div id="vRead" hidden>', v === "read" ? '<div id="vRead">' : '<div id="vRead" hidden>');
  html = swap(html, '<div id="vConf" hidden>', v === "conf" ? '<div id="vConf">' : '<div id="vConf" hidden>');
  html = swap(html, '<div id="vPrayers" hidden>', v === "prayers" ? '<div id="vPrayers">' : '<div id="vPrayers" hidden>');
  html = swap(html, '<div id="vTalks" hidden>', v === "talks" ? '<div id="vTalks">' : '<div id="vTalks" hidden>');
  html = swap(html, '<div id="vSumma" hidden>', v === "summa" ? '<div id="vSumma">' : '<div id="vSumma" hidden>');
  html = swap(html, '<div id="vScg" hidden>', v === "scg" ? '<div id="vScg">' : '<div id="vScg" hidden>');
  if (v !== "dict") {
    html = swap(html, '<div id="dictCtl">', '<div id="dictCtl" hidden>');
    html = swap(html, '<p id="status">', '<p id="status" hidden>');
  }
  const tab = { dict: "dict", read: "read", conf: "conf", prayers: "prayers", talks: "prayers", summa: "summa", scg: "scg" }[v];
  html = swap(html, '<button type="button" data-view="dict" aria-current="page">', '<button type="button" data-view="dict">');
  if (tab) html = swap(html, `<button type="button" data-view="${tab}">`, `<button type="button" data-view="${tab}" aria-current="page">`);
  // the page's own heading is its h1; the site's name links home
  html = html.replace(RESUME, "");
  html = swap(html, "<h1>Verba</h1>", '<p class="brand"><a href="./">Verba</a></p>');
  return emptyHidden(html);
}
const navLink = (html, id, name) => swap(html, `<a id="${id}" `, name ? `<a id="${id}" href="${esc(S.routeURL(name))}" ` : `<a id="${id}" aria-disabled="true" `);

const breadcrumb = (items) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(p) })),
});

// ---------- kinds of page ----------
const page = {
  // a Bible chapter in the reader: { path, title, description, h1, text (html), key "<book>-<ch>",
  // books (menu html), chapters (menu html), prev, next (route names), jsonld }
  read(p) {
    let h = head(template, p);
    h = showView(h, "read");
    // the menus come filled and set, so nothing moves when the script fills them
    h = swap(h, '<select id="rBook"></select>', `<select id="rBook">${p.books.replace(`value="${p.key.split("-")[0]}"`, "$& selected")}</select>`);
    h = swap(h, '<select id="rCh"></select>', `<select id="rCh" data-b="${esc(p.key.split("-")[0])}">${p.chapters.replace(`value="${p.key.split("-")[1]}"`, "$& selected")}</select>`);
    h = swap(h, '<h2 class="vh" id="rTitle"></h2>', `<h1 class="vh" id="rTitle">${esc(p.h1)}</h1>`);
    h = swap(h, '<div id="rText" class="rtext" lang="la" aria-live="polite"></div>', `<div id="rText" class="rtext" lang="la" aria-live="polite" data-ch="${esc(p.key)}">${p.text}</div>`);
    h = navLink(h, "rPrev2", p.prev);
    h = navLink(h, "rNext2", p.next);
    return h;
  },
  // a Confessions book: { path, title, description, h1, text, book, books, caps (menu html), prev, next, jsonld }
  conf(p) {
    let h = head(template, p);
    h = showView(h, "conf");
    h = swap(h, '<select id="cBook"></select>', `<select id="cBook">${p.books.replace(`value="${p.book}"`, "$& selected")}</select>`);
    h = swap(h, '<h2 class="vh" id="cTitle"></h2>', `<h1 class="vh" id="cTitle">${esc(p.h1)}</h1>`);
    h = swap(h, '<select id="cCap"></select>', `<select id="cCap">${p.caps}</select>`);
    h = swap(h, '<div id="cText" class="rtext" lang="la" aria-live="polite"></div>', `<div id="cText" class="rtext" lang="la" aria-live="polite" data-book="${esc(p.book)}">${p.text}</div>`);
    h = navLink(h, "cPrev2", p.prev);
    h = navLink(h, "cNext2", p.next);
    return h;
  },
  // a prayer: { path, title, description, h1, text, id, prayers (menu html), prev, next, jsonld }
  prayer(p) {
    let h = head(template, p);
    h = showView(h, "prayers");
    h = swap(h, '<select id="pBook"></select>', `<select id="pBook">${p.prayers.replace(`value="${p.id}"`, "$& selected")}</select>`);
    h = swap(h, '<h2 class="vh" id="pTitle"></h2>', `<h1 class="vh" id="pTitle">${esc(p.h1)}</h1>`);
    h = swap(h, '<div id="pText" class="rtext" lang="la" aria-live="polite"></div>', `<div id="pText" class="rtext" lang="la" aria-live="polite" data-prayer="${esc(p.id)}">${p.text}</div>`);
    h = navLink(h, "pPrev2", p.prev);
    h = navLink(h, "pNext2", p.next);
    return h;
  },
  // a question of the Summa: { path, title, description, h1, text, key "<part>-<q>", parts, qs, arts (menu html), prev, next, jsonld }
  summa(p) {
    let h = head(template, p);
    h = showView(h, "summa");
    const [part, q] = p.key.split("-");
    h = swap(h, '<select id="sPart"></select>', `<select id="sPart">${p.parts.replace(`value="${part}"`, "$& selected")}</select>`);
    h = swap(h, '<select id="sQ"></select>', `<select id="sQ" data-p="${esc(part)}">${p.qs.replace(`value="${q}"`, "$& selected")}</select>`);
    h = swap(h, '<select id="sArt"></select>', p.arts ? `<select id="sArt">${p.arts}</select>` : '<select id="sArt" hidden></select>');
    h = swap(h, '<h2 class="vh" id="sTitle"></h2>', `<h1 class="vh" id="sTitle">${esc(p.h1)}</h1>`);
    h = swap(h, '<div id="sText" class="rtext" lang="la" aria-live="polite"></div>', `<div id="sText" class="rtext" lang="la" aria-live="polite" data-q="${esc(p.key)}">${p.text}</div>`);
    h = navLink(h, "sPrev2", p.prev);
    h = navLink(h, "sNext2", p.next);
    return h;
  },
  // a chapter of the Summa contra Gentiles: { path, title, description, h1, text, key "<book>-<ch>", books, chs (menu html), prev, next, jsonld }
  scg(p) {
    let h = head(template, p);
    h = showView(h, "scg");
    const [book, ch] = p.key.split("-");
    h = swap(h, '<select id="gBook"></select>', `<select id="gBook">${p.books.replace(`value="${book}"`, "$& selected")}</select>`);
    h = swap(h, '<select id="gCh"></select>', `<select id="gCh" data-b="${esc(book)}">${p.chs.replace(`value="${ch}"`, "$& selected")}</select>`);
    h = swap(h, '<h2 class="vh" id="gTitle"></h2>', `<h1 class="vh" id="gTitle">${esc(p.h1)}</h1>`);
    h = swap(h, '<div id="gText" class="rtext" lang="la" aria-live="polite"></div>', `<div id="gText" class="rtext" lang="la" aria-live="polite" data-g="${esc(p.key)}">${p.text}</div>`);
    h = navLink(h, "gPrev2", p.prev);
    h = navLink(h, "gNext2", p.next);
    return h;
  },
  // a part of one of Aquinas's talks: { path, title, description, h1, text, key "<talk>-<part>", talks, parts (menu html), prev, next, jsonld }
  talk(p) {
    let h = head(template, p);
    h = showView(h, "talks");
    const [talk, n] = p.key.split("-");
    h = swap(h, '<select id="tBook"></select>', `<select id="tBook">${p.talks.replace(`value="${talk}"`, "$& selected")}</select>`);
    h = swap(h, '<select id="tCh"></select>', `<select id="tCh" data-b="${esc(talk)}">${p.parts.replace(`value="${n}"`, "$& selected")}</select>`);
    h = swap(h, '<h2 class="vh" id="tTitle"></h2>', `<h1 class="vh" id="tTitle">${esc(p.h1)}</h1>`);
    h = swap(h, '<div id="tText" class="rtext" lang="la" aria-live="polite"></div>', `<div id="tText" class="rtext" lang="la" aria-live="polite" data-t="${esc(p.key)}">${p.text}</div>`);
    h = navLink(h, "tPrev2", p.prev);
    h = navLink(h, "tNext2", p.next);
    return h;
  },
  // a dictionary lookup: { path, title, description, word, slug, out (html of the lookup), jsonld }
  word(p) {
    let h = head(template, p);
    h = showView(h, "dict");
    h = swap(h, '<input id="q" type="search"', `<input id="q" type="search" value="${esc(p.word)}"`);
    h = swap(h, '<p id="status">Loading the dictionary…<span class="bar">', '<p id="status"><span class="bar" hidden>');
    h = swap(h, '<div id="vDict"><div id="out" aria-live="polite"></div></div>',
      `<div id="vDict"><h1 class="vh" id="dTitle" data-w="${esc(p.slug)}">${esc(p.h1)}</h1><div id="out" aria-live="polite">${p.out}</div></div>`);
    return h;
  },
  // the main page: index.html with its first lookup (estis) already drawn, as the app draws it on arrival
  home() {
    let h = template;
    h = swap(h, '<input id="q" type="search"', '<input id="q" type="search" value="estis"');
    h = swap(h, '<p id="status">Loading the dictionary…<span class="bar">', '<p id="status"><span class="bar" hidden>');
    ctx.lookup().resetChips();
    h = swap(h, '<div id="out" aria-live="polite"></div>', `<div id="out" aria-live="polite">${ctx.lookup().wordHTML("estis", false)}</div>`);
    return h;
  },
  // an old address whose page has a new one. GitHub Pages can't redirect, so the page does; search engines
  // take a refresh after 0 seconds for a permanent move
  moved(to, name) {
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} | Verba</title>
<link rel="canonical" href="${esc(abs(to))}">
<meta http-equiv="refresh" content="0; url=${esc(abs(to))}">
</head><body><p>This page has moved to <a href="${esc(abs(to))}">${esc(name)}</a>.</p></body></html>
`;
  },
  // any other page of plain HTML (lists of chapters or words): { path, title, description, h1, body, tab, jsonld }
  list(p) {
    let h = head(template, Object.assign({ ogType: "website" }, p));
    h = showView(h, "page");
    if (p.tab) h = swap(h, `<button type="button" data-view="${p.tab}">`, `<button type="button" data-view="${p.tab}" aria-current="page">`);
    h = swap(h, '<div id="vDict" hidden>', `<div id="vPage"><h1 class="vh">${esc(p.h1)}</h1>${p.body}</div>\n    <div id="vDict" hidden>`);
    return h;
  },
};

// ---------- context handed to each collection ----------
let en = null, lookup = null;
const ctx = {
  ROOT, SITE, BASE, S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb,
  engine() { if (!en) en = new Engine(readJSON("data.json")); return en; },
  lookup() {
    if (!lookup) { lookup = require(path.join(ROOT, "lookup.js")); lookup.setEngine(ctx.engine()); }
    return lookup;
  },
};

// ---------- the scan maps ----------
// Each word's place on the printed page, packed (scanmap.js): plain, they were a quarter of the site.
function packMaps() {
  const { pack } = require(path.join(ROOT, "scanmap.js")), zlib = require("zlib");
  for (const text of ["bible", "confessions", "prayers", "talks", "summa", "scg"]) {
    const dir = path.join(OUT, text, "scan"), index = path.join(dir, "index.json");
    const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
    for (const { id } of read(index).scans) {
      for (const f of fs.readdirSync(path.join(dir, id)).filter((x) => x.endsWith(".json"))) {
        const file = path.join(dir, id, f);
        fs.writeFileSync(file + ".gz", zlib.gzipSync(JSON.stringify(pack(read(file))), { level: 9 }));
        fs.rmSync(file);
      }
    }
    fs.writeFileSync(index, JSON.stringify({ ...read(index), packed: true }));
  }
}

// ---------- the Bible's breakdowns and parses, a file per chapter ----------
// The repository keeps a book to a file, which is easier to correct. A chapter's page needs only its own
// verses: Matthew's written breakdowns are 330 KB compressed, a chapter of them about 12 KB.
function splitChapters() {
  for (const kind of ["breakdown", "parse"]) {
    const dir = path.join(OUT, "bible", kind), ids = [];
    for (const book of JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"))) {
      const file = path.join(dir, book + ".json"), chapters = new Map();
      for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(file, "utf8")))) {
        const id = book + "-" + k.split(":")[0];
        if (!chapters.has(id)) chapters.set(id, {});
        chapters.get(id)[k] = v;
      }
      fs.rmSync(file);
      for (const [id, t] of chapters) { fs.writeFileSync(path.join(dir, id + ".json"), JSON.stringify(t)); ids.push(id); }
    }
    fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(ids));
  }
}

// ---------- build ----------
function main() {
  const t0 = Date.now();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of APP_FILES) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
  packMaps();
  splitChapters();
  // the Bible quotations in the Confessions, the talks and the Summas, found afresh from the texts as they are
  require("../quotes/find.js").write(OUT, (m) => console.error(m));
  fs.writeFileSync(path.join(OUT, "views.js"), VIEWS_JS);
  fs.writeFileSync(path.join(OUT, "index.html"), page.home());
  fs.writeFileSync(path.join(OUT, "404.html"), notFound());

  const dir = path.join(__dirname, "collections");
  const cols = fs.readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => require(path.join(dir, f)))
    .filter((c) => !ONLY.length || ONLY.includes(c.name)).sort((a, b) => (a.order || 50) - (b.order || 50));
  const maps = [{ name: "main", urls: [{ loc: SITE, priority: 1 }] }];
  let total = 0, bytes = 0;
  for (const c of cols) {
    const t = Date.now();
    const urls = [];
    for (const p of c.pages(ctx)) {
      const file = path.join(OUT, p.path, "index.html");
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, p.html);
      bytes += Buffer.byteLength(p.html);
      if (!p.moved) urls.push({ loc: abs(p.path), priority: p.priority });
    }
    total += urls.length;
    maps.push({ name: c.name, urls });
    console.error(`${c.name}: ${urls.length} pages (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  }
  writeSitemaps(maps);
  // GitHub Pages' custom domain (set in Settings > Pages; the file records it beside the site)
  if (BASE === "/") fs.writeFileSync(path.join(OUT, "CNAME"), new URL(SITE).hostname + "\n");
  console.error(`${total} pages, ${(bytes / 1e6).toFixed(0)} MB of HTML, in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${OUT}`);
}

// sitemap.xml is an index of one sitemap per collection (each at most 50,000 addresses, as the format allows)
function writeSitemaps(maps) {
  const files = [];
  for (const m of maps) {
    for (let i = 0; i < m.urls.length; i += 50000) {
      const name = `sitemap-${m.name}${i ? "-" + (i / 50000 + 1) : ""}.xml`;
      const body = m.urls.slice(i, i + 50000).map((u) => `<url><loc>${esc(u.loc)}</loc>${u.priority ? `<priority>${u.priority}</priority>` : ""}</url>`).join("\n");
      fs.writeFileSync(path.join(OUT, name), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
      files.push(name);
    }
  }
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map((f) => `<sitemap><loc>${esc(abs(f))}</loc></sitemap>`).join("\n")}\n</sitemapindex>\n`);
  // robots.txt only counts at the root of the domain; this one is for a site served at a domain's root
  if (BASE === "/") fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${abs("sitemap.xml")}\n`);
}

// GitHub Pages serves 404.html for any address it doesn't have. Old-style and mistyped chapter
// addresses go to the main page, which draws what they name (or the dictionary lookup of the last part).
function notFound() {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Not found | Verba</title><meta name="robots" content="noindex">
<script>
(function () {
  var base = ${JSON.stringify(BASE)}, p = location.pathname;
  if (p.indexOf(base) !== 0) return;
  var rel = p.slice(base.length).replace(/index\\.html$/, ""), m, to = null;
  if ((m = /^bible\\/([0-9a-z]+)\\/?(\\d+)?\\/?$/.exec(rel))) to = "#bible-" + m[1] + (m[2] ? "-" + m[2] : "") + (/^#v\\d+$/.test(location.hash) ? "-" + location.hash.slice(2) : "");
  else if ((m = /^confessions\\/(\\d+)\\/?$/.exec(rel))) to = "#conf-" + m[1] + (/^#s\\d+$/.test(location.hash) ? "-" + location.hash.slice(2) : "");
  else if ((m = /^prayers\\/([a-z-]+)\\/?$/.exec(rel))) to = "#prayer-" + m[1] + (/^#l\\d+$/.test(location.hash) ? "-" + location.hash.slice(2) : "");
  else if ((m = /^summa\\/([a-z]+)\\/(\\d+)\\/?$/.exec(rel))) to = "#summa-" + m[1] + "-" + m[2];
  else if ((m = /^scg\\/([1-4])\\/(\\d+)\\/?$/.exec(rel))) to = "#scg-" + m[1] + "-" + m[2] + (/^#p\\d+$/.test(location.hash) ? "-" + location.hash.slice(2) : "");
  else if ((m = /^talks\\/([a-z]+)\\/(\\d+)\\/?$/.exec(rel))) to = "#talk-" + m[1] + "-" + m[2] + (/^#p\\d+$/.test(location.hash) ? "-" + location.hash.slice(2) : "");
  else if ((m = /^words?\\/([^\\/]+)\\/?$/.exec(rel))) to = "#" + m[1];
  if (to) location.replace(base + to);
})();
</script>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:40em;margin:3em auto;padding:0 16px}</style>
</head><body><h1>Not found</h1><p>There is no page here. <a href="${esc(BASE)}">Go to Verba</a>, the Latin dictionary and Bible reader.</p></body></html>
`;
}

main();
