#!/usr/bin/env bash
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
# Merge an OCR run's shard artifacts (downloaded to <art-dir>) into ocr/<source>, put
# two-column pages in reading order, write plain text and the word check, and commit.
# Per-word data (page files, words.json) goes to the source's GitHub Release, pinned from git
# by sha256 (tools/ocr/bulk.py); git keeps the text, reports and pointers.
# usage: tools/aquinas/collect.sh <source> <art-dir> <run-url>
set -euo pipefail
SOURCE=$1 ART=$2 RUN_URL=$3
if [ -f "$ART/plan/scan-manifest.json" ]; then
  # keep pages pinned by earlier runs: merge the plan's manifest only if ours has no pages yet
  python3 - "$ART/plan/scan-manifest.json" "sources/$SOURCE/scan-manifest.json" <<'PY'
import json, sys
new, old = (json.load(open(p)) for p in sys.argv[1:3])
if not old.get("pages"):
    json.dump(new, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
PY
  [ -f "$ART/plan/discovery.json" ] && [ ! -f "sources/$SOURCE/discovery.json" ] && cp "$ART/plan/discovery.json" "sources/$SOURCE/"
fi
mkdir -p "ocr/$SOURCE"
# pages read by earlier runs (a "missing" run only reads the rest)
python3 tools/ocr/bulk.py fetch "ocr/$SOURCE"
for d in "$ART"/ocr-*; do cp "$d"/ocr/[0-9]*.json "ocr/$SOURCE/" 2>/dev/null || true; [ -f "$d/ocr/run.json" ] && cp "$d/ocr/run.json" "ocr/$SOURCE/run.json"; done
python3 tools/ocr/shard.py merge "sources/$SOURCE/scan-manifest.json" "$ART"/ocr-*/shard-*.json
python3 tools/ocr/reorder_columns.py "ocr/$SOURCE"
python3 tools/aquinas/page_text.py "sources/$SOURCE/scan-manifest.json" "ocr/$SOURCE" || true
NODE_OPTIONS=--max-old-space-size=12288 node tools/ocr/build_words.js "sources/$SOURCE/scan-manifest.json" "ocr/$SOURCE" || echo "::warning::word check failed"
python3 tools/ocr/bulk.py push "ocr/$SOURCE"  # needs GITHUB_TOKEN (contents: write)
rm -f "ocr/$SOURCE/words.json.gz"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A "sources/$SOURCE" "ocr/$SOURCE"  # .gitignore keeps the per-word files out
git diff --cached --quiet && { echo "nothing to commit"; exit 0; }
git commit -q -m "OCR $SOURCE from scans" -m "Run: $RUN_URL"
for i in 1 2 3 4 5; do git pull -q --rebase && git push && exit 0; sleep 10; done
exit 1
