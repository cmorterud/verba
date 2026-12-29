#!/bin/sh
# The sentence analysis of the Confessions (README.md, `confessions`): Sonnet 5.6 reads every sentence once.
#   sh tools/batch/confessions.sh trial      about 200 sentences first
#   sh tools/batch/confessions.sh            the rest
# Safe to run again: a batch already sent is collected, not sent twice. Nothing is sent if the estimate, with a
# margin, would take the two runs together over MAX_USD (default 45). MOCK=1 uses the fake API: no cost.
set -eu
cd "$(dirname "$0")/../.."
W="${CONF_WORK:-$HOME/verba-confessions}"
M="${MOCK:+--mock}"
MAX="${MAX_USD:-45}"
O="node tools/batch/overnight.js"
case "${1:-all}" in trial) PART=trial ;; all) PART=rest ;; *) echo "usage: sh tools/batch/confessions.sh [trial]"; exit 1 ;; esac
mkdir -p "$W"
[ -n "$M" ] || [ -d tools/batch/node_modules/@anthropic-ai/sdk ] || (cd tools/batch && npm install)
[ -s "$W/$PART.json" ] || node tools/batch/items/confessions.js "$W"
R="$W/run-$PART"
[ -f "$R/overnight.json" ] || $O plan confessions "$W/$PART.json" --run "$R" --model sonnet-5.6
# what the other part has billed comes out of the same limit
LEFT=$(node -e '
  const fs = require("fs"), path = require("path"); let s = 0;
  const [w, part, max] = process.argv.slice(1);
  for (const r of fs.readdirSync(w).filter((d) => d.startsWith("run-") && d !== "run-" + part))
    for (const c of fs.readdirSync(path.join(w, r)).filter((d) => d.startsWith("chunk-"))) {
      const f = path.join(w, r, c, "run.json");
      if (fs.existsSync(f)) for (const b of Object.values(JSON.parse(fs.readFileSync(f, "utf8")).batches)) s += b.actualUsd || 0;
    }
  console.log((max - s).toFixed(2));
' "$W" "$PART" "$MAX")
$O submit "$R" --pass 1 --max-cost "$LEFT" --yes $M
$O collect "$R" --pass 1 --wait $M
$O merge "$R" --out "$W/confessions-$PART.json" $M
$O status "$R"
echo "Send Claude this file: $W/confessions-$PART.json.gz"
