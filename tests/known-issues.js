// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// tests/known-issues.json counts, for each check of tests/lib/checks.js, the problems each book,
// question or chapter already had when the check was added (mostly OCR leftovers still to fix).
// The tests fail only where a count goes up, so a change can't quietly make a text worse, and
// the old problems can be fixed at their own pace.
//
// After fixing some, lower the counts (the tests say when they can go down):
//   node tests/known-issues.js --update
// Raise a count only for a problem that is really in the printed book, and say why in the PR.
"use strict";
const fs = require("fs"), path = require("path");

const FILE = path.join(__dirname, "known-issues.json");
const read = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {});

// found: { check: { bucket: [details] } } -> { worse: ["check bucket: n (was m): details"], better: [...] }
function compare(group, found, checks) {
  const known = read()[group] || {};
  const worse = [], better = [];
  for (const check of Object.keys(checks)) {
    const f = found[check] || {}, k = known[check] || {};
    for (const [bucket, list] of Object.entries(f)) {
      const was = k[bucket] || 0;
      if (list.length > was) worse.push(`${check}, ${bucket}: ${list.length}${was ? ` (was ${was})` : ""}: ${list.slice(0, 8).join("; ")}${list.length > 8 ? "; ..." : ""}`);
    }
    for (const [bucket, was] of Object.entries(k)) {
      const n = (f[bucket] || []).length;
      if (n < was) better.push(`${check}, ${bucket}: ${n} (was ${was})`);
    }
  }
  return { worse, better };
}
// the message for a failing check
function report(checks, check, worse) {
  return `${checks[check]}:\n  ${worse.join("\n  ")}\n` +
    "If this is really in the printed book, raise its count in tests/known-issues.json and say why in the PR.";
}

function counts(found) {
  const out = {};
  for (const check of Object.keys(found).sort()) {
    out[check] = {};
    for (const bucket of Object.keys(found[check]).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) out[check][bucket] = found[check][bucket].length;
  }
  return out;
}

if (require.main === module) {
  if (!process.argv.includes("--update")) { console.error("usage: node tests/known-issues.js --update"); process.exit(2); }
  const C = require("./lib/checks.js");
  const R = require("./lib/reading.js");
  const data = { texts: counts(C.textIssues()), scans: counts(C.scanIssues()), reading: counts(R.readingIssues()) };
  // one bucket per line: readable diffs
  const body = "{\n" + Object.entries(data).map(([g, checks]) => `  ${JSON.stringify(g)}: {\n` + Object.entries(checks).map(([c, b]) =>
    `    ${JSON.stringify(c)}: {\n` + Object.entries(b).map(([k, n]) => `      ${JSON.stringify(k)}: ${n}`).join(",\n") + "\n    }").join(",\n") + "\n  }").join(",\n") + "\n}\n";
  fs.writeFileSync(FILE, body);
  for (const [g, checks] of Object.entries(data)) for (const [c, b] of Object.entries(checks))
    console.log(`${g} ${c}: ${Object.values(b).reduce((a, n) => a + n, 0)} in ${Object.keys(b).length} places`);
}

module.exports = { compare, report, read };
