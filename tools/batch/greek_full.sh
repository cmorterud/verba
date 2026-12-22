#!/bin/sh
# The Greek check of the rest of the New Testament, after greek_trial.sh (README.md, `greek`): Sonnet 5.6 reads
# every item the trial did not, in four parts, one after another (about $15 in all).
#   sh tools/batch/greek_full.sh             safe to run again: finished parts are skipped, a sent part is collected
# No new part is sent once the parts have billed MAX_USD (default 18). MOCK=1 uses the fake API: no cost.
set -eu
cd "$(dirname "$0")/../.."
W="${GREEK_WORK:-$HOME/verba-greek}"
M="${MOCK:+--mock}"
MAX="${MAX_USD:-18}"
B="node tools/batch/batch.js"
[ -f "$W/trial/review.json" ] || { echo "Run tools/batch/greek_trial.sh first."; exit 1; }
# the items are made once, so running this again after a dictionary change cannot mix two sets
for k in 1 2 3 4; do
  [ -s "$W/full$k.json" ] || node tools/batch/items/greek.js "$W/byz" "$W/douay" "$W/full$k.json" --skip "$W/trial.json" --part "$k/4"
done
spent() {
  node -e '
    const fs = require("fs"); let s = 0;
    for (const k of [1, 2, 3, 4]) {
      const f = `${process.argv[1]}/full${k}/run.json`;
      if (fs.existsSync(f)) for (const b of Object.values(JSON.parse(fs.readFileSync(f, "utf8")).batches)) s += b.actualUsd || 0;
    }
    console.log(s.toFixed(2));
    process.exit(s < Number(process.argv[2]) ? 0 : 1);
  ' "$W" "$MAX"
}
for k in 1 2 3 4; do
  R="$W/full$k"
  [ ! -f "$R/done" ] || continue
  echo "== Part $k of 4 =="
  if ! grep -q '"id": "msgbatch' "$R/run.json" 2>/dev/null; then
    S=$(spent) || { echo "Stopped before part $k: $S dollars billed, the limit is $MAX."; break; }
    $B plan greek "$W/full$k.json" --run "$R" --model sonnet-5.6
    $B submit "$R" --pass 1 --yes $M
  fi
  $B collect "$R" --pass 1 --wait $M
  $B finish "$R" --out "$W/full-review.json" $M
  touch "$R/done"
done
echo "Billed for the parts so far: $(spent || true) dollars"
echo "Send Claude this file: $W/full-review.txt"
