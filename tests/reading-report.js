// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Every problem tests/lib/reading.js finds in the texts (the ones tests/known-issues.json counts),
// listed by text, check and place, to fix them from: broken words, words in two pieces, doubled
// words and words the popup can't look up.
//
// usage: node tests/reading-report.js [out.md, default: print]
"use strict";
const fs = require("fs");
const R = require("./lib/reading.js");

const found = R.readingIssues();
const lines = ["# What a reader trips over", "", "Made by `node tests/reading-report.js` from tests/lib/reading.js.", ""];
for (const [check, desc] of Object.entries(R.CHECKS)) {
  const buckets = found[check] || {};
  const total = Object.values(buckets).reduce((n, l) => n + l.length, 0);
  lines.push(`## ${check}: ${total}`, "", desc + ".", "");
  // the commonest words first, so one fix can clear many
  if (check === "unknown-word") {
    const by = new Map();
    for (const list of Object.values(buckets)) for (const d of list) { const w = d.split(" ").pop(); by.set(w, (by.get(w) || 0) + 1); }
    lines.push("Commonest: " + [...by].sort((a, b) => b[1] - a[1]).slice(0, 150).map(([w, n]) => `${w} (${n})`).join(", "), "");
  }
  for (const [bucket, list] of Object.entries(buckets)) lines.push(`- **${bucket}**: ${list.join("; ")}`);
  lines.push("");
}
const out = lines.join("\n");
if (process.argv[2]) { fs.writeFileSync(process.argv[2], out); console.log(`wrote ${process.argv[2]}`); } else console.log(out);
