// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Whether the Home Screen app has something to go back to (homescreen.js). tests/browser.js uses the bar itself.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const { depth } = require("../homescreen.js");

test("app: the first page has nothing before it", () => {
  assert.strictEqual(depth(null, null, 1), 0);
  assert.strictEqual(depth(null, "resume", 1), 0);
  assert.strictEqual(depth(null, "resume", 2), 0);
  assert.strictEqual(depth(null, "4", 1), 0); // a new history, an old count
});
test("app: a new entry comes after the last one shown; an old one keeps its number", () => {
  assert.strictEqual(depth(null, "0", 2), 1);
  assert.strictEqual(depth({}, "3", 5), 4);
  assert.strictEqual(depth({ y: 10, i: 1 }, "3", 5), 1);
  assert.strictEqual(depth({ i: 0 }, "1", 2), 0);
});
test("app: the manifest opens the front page, which goes on to the last page", () => {
  const src = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), m = JSON.parse(src("site.webmanifest"));
  assert.strictEqual(m.display, "standalone");
  assert.strictEqual(m.start_url, "./");
  assert.match(src("index.html"), /<script id="resume">/);
});
