// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The page's addresses and files (site.js, index.html, tools/site/build.js): every chapter, book,
// question and word has an address that leads back to it, every script the page loads is copied by
// the build and required by tests/check-site.js, and what site.js draws for a verse holds every
// word to tap. A new script added to index.html but not to the build (a blank page on the live
// site) or a route that sends a link to the wrong chapter fails here, before a build.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const T = require("./lib/texts.js");

const ROOT = T.ROOT, S = T.S;
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// ---------- the files ----------
const index = src("index.html");
const loaded = [...index.matchAll(/<script src="([\w.-]+\.js)"><\/script>|<link rel="stylesheet" href="([\w.-]+\.css)">/g)].map((m) => m[1] || m[2]);
const appFiles = JSON.parse(/const APP_FILES = (\[[\s\S]*?\]);/.exec(src("tools/site/build.js"))[1].replace(/\s+/g, " "));
const required = JSON.parse(/for \(const f of (\[[\s\S]*?\])\) \{\s*if \(!exists\(f\)\)/.exec(src("tests/check-site.js"))[1].replace(/\s+/g, " "));

test("files: every script and stylesheet the page loads is in the repository", () => {
  assert.ok(loaded.length >= 10, `only ${loaded.length} files found in index.html`);
  for (const f of loaded) assert.ok(fs.existsSync(path.join(ROOT, f)), `index.html loads ${f}, which isn't there`);
});
test("files: the build copies every file the page loads, and check-site requires it", () => {
  for (const f of loaded) {
    assert.ok(appFiles.includes(f), `index.html loads ${f}, but tools/site/build.js APP_FILES doesn't copy it`);
    assert.ok(required.includes(f), `index.html loads ${f}, but tests/check-site.js doesn't check it is published`);
  }
  for (const f of appFiles) assert.ok(fs.existsSync(path.join(ROOT, f)), `the build copies ${f}, which isn't there`);
});
test("files: the data files the app fetches are copied by the build", () => {
  const fetched = new Set();
  for (const f of loaded.filter((x) => x.endsWith(".js"))) {
    for (const m of src(f).matchAll(/fetch\(\s*["'`]([\w.-]+\.json)["'`]/g)) fetched.add(m[1]);
  }
  assert.ok(fetched.has("data.json"), `found ${[...fetched]}`);
  for (const f of fetched) assert.ok(appFiles.includes(f), `the page fetches ${f}, but the build doesn't copy it`);
});
test("files: scripts load in an order where each finds what it needs", () => {
  // each script's dependencies (the globals it reads at load) come before it
  const before = (a, b) => assert.ok(loaded.indexOf(a) >= 0 && loaded.indexOf(a) < loaded.indexOf(b), `${a} must load before ${b}`);
  for (const f of ["lookup.js", "tags.js", "marks.js", "app.js", "breakdown.js", "casectx.js", "job.js"]) before("engine.js", f);
  before("site.js", "app.js");
  before("lookup.js", "marks.js");
  before("tags.js", "marks.js");
  before("marks.js", "app.js");
  for (const f of ["engine.js", "english.js", "grammar.js", "site.js", "lookup.js", "tags.js", "breakdown.js", "casectx.js", "job.js", "cards.js"]) before(f, "popup.js");
  before("site.js", "reader.js");
  before("site.js", "start.js");
  assert.strictEqual(loaded[loaded.length - 1], "app.js", "app.js runs last");
});
test("files: every app script parses", () => {
  const vm = require("vm");
  for (const f of loaded.filter((x) => x.endsWith(".js"))) assert.doesNotThrow(() => new vm.Script(src(f), { filename: f }), f);
});

// ---------- the addresses ----------
function roundTrip(name, url) {
  assert.strictEqual(S.routeURL(name), url, `routeURL(${name})`);
  const [rel, hash] = url.split("#");
  assert.strictEqual(S.parseRoute(rel, hash ? "#" + hash : ""), name, `parseRoute(${url})`);
}
test("addresses: every Bible chapter and verse leads back to itself", () => {
  for (const b of T.load("bible").books) {
    b.data.ch.forEach((vs, i) => {
      roundTrip(`bible-${b.id}-${i + 1}`, `bible/${b.id}/${i + 1}/`);
      roundTrip(`bible-${b.id}-${i + 1}-${vs[vs.length - 1][0]}`, `bible/${b.id}/${i + 1}/#v${vs[vs.length - 1][0]}`);
    });
  }
});
test("addresses: every Confessions book, prayer, talk, Summa question and Contra Gentiles chapter leads back to itself", () => {
  for (const b of T.load("confessions").books) roundTrip(`conf-${b.id}`, `confessions/${b.id}/`);
  roundTrip("conf-1-5", "confessions/1/#s5");
  for (const q of T.load("summa").books) roundTrip(`summa-${q.part.id}-${q.entry[0]}`, `summa/${q.part.id}/${q.entry[0]}/`);
  for (const p of T.load("prayers").books) roundTrip(`prayer-${p.id}`, `prayers/${p.id}/`);
  roundTrip("prayer-te-deum-29", "prayers/te-deum/#l29");
  roundTrip("summa-ia-2-3", "summa/ia/2/#a3");
  for (const c of T.load("talks").books) roundTrip(`talk-${c.id}`, `talks/${c.id.replace("-", "/")}/`);
  roundTrip("talk-pater-2-3", "talks/pater/2/#p3");
  for (const c of T.load("scg").books) roundTrip(`scg-${c.book.n}-${c.entry[0]}`, `scg/${c.book.n}/${c.entry[0]}/`);
  roundTrip("scg-1-13-4", "scg/1/13/#p4");
});
test("addresses: the other views stay on the front page", () => {
  assert.strictEqual(S.routeURL("gratia"), "./#gratia");
  assert.strictEqual(S.routeURL(""), "./");
  assert.strictEqual(S.parseRoute("", "#declensions-3"), "declensions-3");
  assert.strictEqual(S.parseRoute("index.html", ""), "");
  assert.strictEqual(S.parseRoute("word/gratia/", ""), "gratia");
  assert.strictEqual(S.parseRoute("bible/", ""), null);
  assert.strictEqual(S.parseRoute("bible/gn/1/index.html", "#v3"), "bible-gn-1-3");
});
test("addresses: a broken % in a link does not stop the page", () => {
  assert.strictEqual(S.parseRoute("", "#%E0%A4%A"), "%E0%A4%A");
  assert.strictEqual(S.parseRoute("bible/gn/1/", "#%"), "bible-gn-1");
});
test("addresses: word slugs are plain a-z, with æ, œ and accents spelled out", () => {
  assert.strictEqual(S.slugWord("cælum"), "caelum");
  assert.strictEqual(S.slugWord("Cœpit"), "coepit");
  assert.strictEqual(S.slugWord("Dómine"), "domine");
  assert.strictEqual(S.slugWord("in principio"), "in-principio");
  assert.strictEqual(S.slugWord("--x--"), "x");
});

// ---------- what a reader draws ----------
test("drawing: each verse draws every word once, in order, and nothing outside its spans is a letter that should be tappable", () => {
  const norm = T.norm;
  const samples = [["jo", 1], ["gn", 1], ["ps", 22], ["jac", 1], ["apc", 22]];
  const bible = T.load("bible");
  for (const [id, c] of samples) {
    for (const [v, t] of bible.books.find((b) => b.id === id).data.ch[c - 1]) {
      const [html] = S.verseHTML(norm, t, false);
      assert.ok(!/undefined|NaN|\[object/.test(html), `${id} ${c}:${v}: ${html.slice(0, 120)}`);
      // the words drawn, put back together, are the letters of the verse
      const drawn = [...html.matchAll(/<span class="w">([^<]*)<\/span>/g)].map((m) => m[1]).join("");
      const letters = t.replace(/<[^<>]*>/g, "").replace(/[^\p{L}]/gu, "");
      assert.strictEqual(drawn.replace(/[^\p{L}]/gu, ""), letters, `${id} ${c}:${v}: some letters are not inside a tappable word`);
    }
  }
});
test("drawing: chapter titles name the book and chapter, with nothing missing", () => {
  const bible = T.load("bible");
  for (const b of bible.books) {
    const t = S.chapterTitle(b.entry, 1);
    assert.ok(t && !/undefined|NaN|null/.test(t) && /\b1\b/.test(t), `${b.id}: ${JSON.stringify(t)}`);
  }
});
