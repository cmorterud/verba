// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The scan maps behind the word popup's "See it on the printed page" (<text>/scan/, made by
// tools/ocr/scan_map.py, tools/prayers/build.py, tools/talks/build.py, tools/aquinas/summa.py, scg.py and copy_maps.py): every word they place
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
  assert.deepStrictEqual(primary, { bible: "vulgate", confessions: "confessions-1837", prayers: "prayers", talks: "talks", summa: "aquinas-st", scg: "aquinas-scg" });
});

test("scan maps: John 1:1 is placed word by word on one line of the 1914 Vulgate", () => {
  const m = T.readJSON("bible/scan/vulgate/jo.json");
  const boxes = m.words["1:1"];
  assert.strictEqual(boxes.length, T.words(T.load("bible").books.find((b) => b.id === "jo").paras[0].t).length);
  assert.ok(boxes.every((e) => e && e[0] === boxes[0][0]), "all on one page");
  // left to right along the first line
  assert.ok(boxes[0][1] < boxes[1][1] && boxes[1][1] < boxes[2][1]);
});

test("scan maps: a word's link opens its own page at the Internet Archive, and names the number printed on it", () => {
  const { page } = require("../scanmap.js");
  const scan = (text, id) => T.readJSON(`${text}/scan/index.json`).scans.find((s) => s.id === id);
  const at = (text, id, leaf) => { const p = page(scan(text, id), leaf); return [p.url, p.label]; };
  const url = (item, leaf) => `https://archive.org/details/${item}#page/leaf${leaf}/mode/1up`;
  // Matthew 6:1, whose link opened the wrong page: read on the page image
  const mt = T.readJSON("bible/scan/vulgate/mt.json").words["6:1"][0][0];
  assert.deepStrictEqual(at("bible", "vulgate", mt), [url("bibliasacravulga00helzuoft", 981), "page 957"]);
  assert.deepStrictEqual(at("confessions", "confessions", 170), [url("saureliiaugustin0000carh", 170), "page 144"]);
  // a volume of several, with two leaves after page 389 that aren't in the count, and one that starts again at page 1
  assert.deepStrictEqual(at("summa", "aquinas-st", 10399), [url("operaomniaiussu05thom", 399), "tome 5, page 389"]);
  assert.deepStrictEqual(at("summa", "aquinas-st", 10402), [url("operaomniaiussu05thom", 402), "tome 5, page 390"]);
  assert.strictEqual(at("summa", "aquinas-st", 80362)[1], "tome 12, page 338");
  assert.strictEqual(at("summa", "aquinas-st", 80464)[1], "tome 12, page 4");
  assert.strictEqual(at("scg", "aquinas-copies-more", 30400)[1], "tome 13, page 328");
  // no number recorded
  assert.strictEqual(at("bible", "vulgate", 5)[1], "page image 5");
});

test("scan maps: every page the popup shows has its printed number, as sources/page-numbers.json gives it", () => {
  const { page } = require("../scanmap.js"), { items: known, unnumbered } = T.readJSON("sources/page-numbers.json");
  for (const text of T.NAMES) for (const scan of T.readJSON(`${text}/scan/index.json`).scans) {
    for (const src of scan.volumes ? Object.values(scan.volumes) : [scan]) assert.deepStrictEqual(src.page_numbers, known[src.item], src.item);
    for (const leaf of Object.keys(scan.pages)) assert.match(page(scan, +leaf).label, (unnumbered[scan.item] || []).includes(+leaf) ? /^page image \d+$/ : /(^|, )page \d+$/, `${text}/${scan.id} leaf ${leaf}`);
  }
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
