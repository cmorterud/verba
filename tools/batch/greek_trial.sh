#!/bin/sh
# The Greek check's trial in one go (README.md, `greek`): gets the Greek and the Douay-Rheims, checks that
# Sonnet 5.6 finds the known mistake in James 1:13 (about $0.05), and only then reads 300 random items (about $0.80).
#   sh tools/batch/greek_trial.sh            safe to run again: a batch already sent is collected, not sent twice
# GREEK_WORK is where the work files go (default ~/verba-greek). MOCK=1 uses the fake API: no sign-in, no cost.
set -eu
cd "$(dirname "$0")/../.."
W="${GREEK_WORK:-$HOME/verba-greek}"
M="${MOCK:+--mock}"
B="node tools/batch/batch.js"
mkdir -p "$W"
[ -n "$M" ] || [ -d tools/batch/node_modules/@anthropic-ai/sdk ] || (cd tools/batch && npm install)
[ -f "$W/byz/LICENSE" ] || git clone --depth 1 https://github.com/byztxt/byzantine-majority-text "$W/byz"
[ -s "$W/douay/dr.json" ] || sh tools/douay/build.sh "$W/douay"

if [ ! -f "$W/known-ok" ]; then
  echo "== 1. The known mistake (James 1:13, intentator) =="
  git show fc24157c:data.json > "$W/old-data.json"
  node tools/batch/items/greek.js "$W/byz" "$W/douay" "$W/known.json" --refs "Jac 1:13" --data "$W/old-data.json"
  $B plan greek "$W/known.json" --run "$W/known" --model sonnet-5.6
  $B sample "$W/known" --n 20 --yes $M
  if node -e '
    const it = require(process.argv[1] + "/items.json"), p = Object.values(require(process.argv[1] + "/sample-pass1/parsed.json"));
    const x = it.find((i) => i.verses.some((v) => v.form === "intentator")), a = x && p.find((r) => r.id === x.id);
    console.log("intentator:", JSON.stringify(a));
    process.exit(a && a.status === "ok" && (a.pick === 0 || a.wrong.length) ? 0 : 1);
  ' "$W/known"; then touch "$W/known-ok"; else
    echo "Sonnet did not flag intentator, so the trial was not sent. Send Claude $W/known/sample-pass1/report.txt"; exit 1
  fi
fi

echo "== 2. The trial: 300 items =="
R="$W/trial"
if ! grep -q '"id": "msgbatch' "$R/run.json" 2>/dev/null; then
  node tools/batch/items/greek.js "$W/byz" "$W/douay" "$W/trial.json" --sample 300
  $B plan greek "$W/trial.json" --run "$R" --model sonnet-5.6
  $B submit "$R" --pass 1 --yes --max-cost 7 $M
fi
$B collect "$R" --pass 1 --wait $M
$B finish "$R" --out "$R/review.json" $M
echo "Done. Send Claude this file and the billed amount above: $R/review.txt"
