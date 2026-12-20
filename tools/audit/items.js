#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Items for the Douay-Rheims read of the entries select.py picked: for each, the meanings in order, what the
// popup shows first, and five verses (Latin with the word in [[ ]], and the Douay-Rheims English).
//   node tools/audit/items.js WORK OUT_DIR [--per-file 30]     -> OUT_DIR/items-NN.txt and items.json
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const [WORK, OUT] = process.argv.slice(2);
const per = Number((process.argv.indexOf("--per-file") > 0 && process.argv[process.argv.indexOf("--per-file") + 1]) || 30);
const forms = JSON.parse(fs.readFileSync(path.join(WORK, "audit-forms.json"), "utf8"));
const verses = JSON.parse(fs.readFileSync(path.join(WORK, "audit-verses.json"), "utf8"));
const picks = JSON.parse(fs.readFileSync(path.join(WORK, "audit-picks.json"), "utf8"));
const h01 = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 4294967296;
const byId = new Map(picks.map((p) => [p.id, { ...p, occ: [] }]));
verses.forEach((v, vi) => { const seen = new Set(); v.w.forEach(([w, fi], wi) => { if (fi < 0) return; const e = byId.get(forms[fi].id); if (e && !seen.has(e.id)) { seen.add(e.id); e.occ.push([vi, wi]); } }); });
const items = picks.map((p) => {
  const e = byId.get(p.id);
  const srt = e.occ.slice().sort((a, b) => h01(`a|${p.id}|${verses[a[0]].ref}`) - h01(`a|${p.id}|${verses[b[0]].ref}`));
  const short = srt.filter(([vi]) => verses[vi].en.length <= 380);
  const pick = short.concat(srt.filter((x) => !short.includes(x))).slice(0, 5);
  return { id: String(p.id), h: p.h, pos: p.pos, kind: p.kind, uses: p.n, shown: p.shown.slice(0, 3), senses: p.mean.split(";").map((s) => s.trim()).filter(Boolean).slice(0, 8),
    verses: pick.map(([vi, wi]) => ({ ref: verses[vi].ref, la: verses[vi].w.map(([w], j) => (j === wi ? `[[${w}]]` : w)).join(" "), en: verses[vi].en.slice(0, 460) })) };
});
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "items.json"), JSON.stringify(items));
const txt = (it) => `### ${it.id} | ${it.h} (${it.pos}) | ${it.uses} uses\npopup shows: ${it.shown.map((s) => `"${s}"`).join(" / ")}\nmeanings:\n` + it.senses.map((s, j) => `  ${j + 1}) ${s}`).join("\n") + "\nverses:\n" + it.verses.map((v) => `  ${v.ref}: ${v.la}\n      DR: ${v.en}`).join("\n") + "\n";
for (let i = 0, n = 1; i < items.length; i += per, n++) fs.writeFileSync(path.join(OUT, `items-${String(n).padStart(2, "0")}.txt`), items.slice(i, i + per).map(txt).join("\n"));
console.log(items.length, "items,", Math.ceil(items.length / per), "files in", OUT);
