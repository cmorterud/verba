// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The scan maps behind the word popup's "See it on the printed page" (<text>/scan/, made by
// tools/ocr/scan_map.py, tools/aquinas/summa.py, scg.py and copy_maps.py): every word they place
// lands on a page the scan has, inside it, and the primary scan places every word of the text.
// Rebuilding a text without rerunning its maps shows up here as words placed off by one.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const C = require("./lib/checks.js");
const K = require("./known-issues.js");
const T = require("./lib/texts.js");

const found = C.scanIssues();
const { worse, better } = K.compare("scans", found, C.SCAN_CHECKS);

for (const check of Object.keys(C.SCAN_CHECKS)) {
  test(`scan maps: no new "${check}" problems`, () => {
    const w = worse.filter((x) => x.startsWith(check + ", "));
    assert.ok(!w.length, K.report(C.SCAN_CHECKS, check, w));
  });
}
test("scan maps: fixed problems are taken off tests/known-issues.json", (t) => {
  if (better.length) t.diagnostic(`fewer problems than tests/known-issues.json counts; run node tests/known-issues.js --update:\n  ${better.join("\n  ")}`);
});

test("scan maps: each text's primary scan is the edition its text is read from", () => {
  const primary = Object.fromEntries(T.NAMES.map((n) => [n, T.readJSON(`${n}/scan/index.json`).scans[0].id]));
  assert.deepStrictEqual(primary, { bible: "vulgate", confessions: "confessions-1837", summa: "aquinas-st", scg: "aquinas-scg" });
});

test("scan maps: John 1:1 is placed word by word on one line of the 1914 Vulgate", () => {
  const m = T.readJSON("bible/scan/vulgate/jo.json");
  const boxes = m.words["1:1"];
  assert.strictEqual(boxes.length, T.words(T.load("bible").books.find((b) => b.id === "jo").paras[0].t).length);
  assert.ok(boxes.every((e) => e && e[0] === boxes[0][0]), "all on one page");
  // left to right along the first line
  assert.ok(boxes[0][1] < boxes[1][1] && boxes[1][1] < boxes[2][1]);
});

test("scan maps: packed for the published site (scanmap.js) and unpacked, every map is the same", () => {
  const { pack, unpack } = require("../scanmap.js"), fs = require("fs"), path = require("path");
  let n = 0;
  for (const text of T.NAMES) for (const { id } of T.readJSON(`${text}/scan/index.json`).scans) {
    for (const f of fs.readdirSync(path.join(T.ROOT, text, "scan", id))) {
      const map = T.readJSON(`${text}/scan/${id}/${f}`);
      // through JSON, as the page gets it
      if (JSON.stringify(unpack(JSON.parse(JSON.stringify(pack(map))))) !== JSON.stringify(map)) assert.fail(`${text}/scan/${id}/${f} doesn't come back the same`);
      n++;
    }
  }
  assert.ok(n > 1900, `${n} maps`);
});
