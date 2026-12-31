// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Phones must leave typed Latin alone: every box a reader types in turns autocorrect off.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

test("every typing box turns off autocorrect, capitals and spell check", () => {
  const files = ["index.html", ...fs.readdirSync(ROOT).filter((f) => f.endsWith(".js"))];
  let boxes = 0;
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    for (const [tag] of text.matchAll(/<(?:input|textarea)\b[^>]*>/g)) {
      if (/type="(?:checkbox|radio|button|submit|hidden|range)"/.test(tag)) continue;
      boxes++;
      for (const want of ['autocorrect="off"', 'autocapitalize="off"', 'spellcheck="false"'])
        assert.ok(tag.includes(want), `${f}: ${tag} needs ${want}`);
    }
  }
  assert.ok(boxes >= 3, `found only ${boxes} typing boxes`);
});
