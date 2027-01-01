// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What leaves the reader's browser (visits.js, index.html, app.css): the visit counter never hears
// a word someone looked up, and the page loads nothing from another site but the counter.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const V = require("../visits.js");
const ROOT = path.join(__dirname, "..");
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

test("visits: a lookup counts as the main page", () => {
  for (const h of ["#gratia", "#en-my-secret", "#my-secret", "#bible-secret", "#conf-secret", "#start-secret", "#declensions-secret", "#conf-5551234567", "#v3", "#bible", ""]) assert.strictEqual(V.path("", h), "/", h);
  assert.strictEqual(V.path("", "#endings-ibus"), "/#endings");
  assert.strictEqual(V.path("index.html", "#gratia"), "/");
  assert.strictEqual(V.path("bible/jo/1/", "#secret"), "/bible/jo/1/");
  assert.strictEqual(V.title("/", "secret: Latin word", "Home"), "Home");
  assert.strictEqual(V.title("/#endings", "secret: Latin word", "Home"), "Home");
});
test("visits: pages, views and places in a text keep their address", () => {
  for (const h of ["#start", "#flashcards", "#bible-check", "#declensions", "#declensions-3", "#bible-1cor-13-4", "#conf-10-38", "#summa-ia-2-3", "#scg-1-13", "#talk-ave-1-3"]) assert.strictEqual(V.path("", h), "/" + h);
  assert.strictEqual(V.path("bible/jo/1/", "#v3"), "/bible/jo/1/#v3");
  assert.strictEqual(V.path("word/amo/", ""), "/word/amo/");
  assert.strictEqual(V.title("/bible/jo/1/", "John 1", "Home"), "John 1");
});
test("visits: another site is named as where a reader came from, this one isn't", () => {
  assert.strictEqual(V.referrer("https://verbalatin.org/word/secret/", "https://verbalatin.org"), "");
  assert.strictEqual(V.referrer("https://example.com/latin", "https://verbalatin.org"), "https://example.com/latin");
});
test("visits: the page loads nothing from another site but the counter, after visits.js", () => {
  const html = src("index.html");
  const tags = [...html.matchAll(/<(?:script|link|img|iframe)\b[^>]*?\b(?:src|href)="((?:https?:)?\/\/[^"]+)"[^>]*>/g)].filter((m) => !/rel="canonical"/.test(m[0])).map((m) => m[1]);
  assert.deepStrictEqual(tags, ["//gc.zgo.at/count.js"]);
  assert.ok(html.indexOf('<script src="visits.js">') > 0 && html.indexOf('<script src="visits.js">') < html.indexOf("gc.zgo.at"));
  const files = [...src("app.css").matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]).filter((u) => !/^["']?data:/.test(u));
  assert.ok(files.length >= 8, `${files.length} fonts`);
  for (const f of files) assert.ok(fs.existsSync(path.join(ROOT, f)), `app.css names ${f}, which isn't in the repository`);
});
