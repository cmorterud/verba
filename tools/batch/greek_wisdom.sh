#!/bin/sh
# The Greek check of the wisdom books, after greek_full.sh (README.md, `greek`): Sonnet 5.6 reads every word form
# that the New Testament run did not already show it, against Swete's Septuagint, in four parts (about $12 in all).
# Psalms, Wisdom and Sirach come first (parts 1 to 3), because their Latin was made from the Greek. Job, Proverbs,
# Ecclesiastes and the Song of Songs (part 4) were made from the Hebrew, so the Greek is only a second witness.
#   sh tools/batch/greek_wisdom.sh           safe to run again: finished parts are skipped, a sent part is collected
# No new part is sent once the parts have billed MAX_USD (default 13). MOCK=1 uses the fake API: no cost.
set -eu
cd "$(dirname "$0")/../.."
W="${GREEK_WORK:-$HOME/verba-greek}"
M="${MOCK:+--mock}"
MAX="${MAX_USD:-13}"
B="node tools/batch/batch.js"
I="node tools/batch/items/greek.js"
[ -s "$W/full4.json" ] || { echo "Run tools/batch/greek_full.sh first."; exit 1; }
[ -f "$W/swete/LICENSE" ] || git clone --depth 1 https://github.com/eliranwong/LXX-Swete-1930 "$W/swete"
NT="$W/trial.json $W/full1.json $W/full2.json $W/full3.json $W/full4.json"
# the items are made once, so running this again after a dictionary change cannot mix two sets
if [ ! -f "$W/wisdom-items" ]; then
  for k in 1 2 3; do $I "$W/swete" "$W/douay" "$W/wisdom$k.json" --books Ps,Sap,Sir --seen "$NT" --part "$k/3"; done
  $I "$W/swete" "$W/douay" "$W/wisdom4.json" --books Job,Pr,Ecl,Ct --seen "$NT $W/wisdom1.json $W/wisdom2.json $W/wisdom3.json"
  touch "$W/wisdom-items"
fi
spent() {
  node -e '
    const fs = require("fs"); let s = 0;
    for (const k of [1, 2, 3, 4]) {
      const f = `${process.argv[1]}/wisdom${k}/run.json`;
      if (fs.existsSync(f)) for (const b of Object.values(JSON.parse(fs.readFileSync(f, "utf8")).batches)) s += b.actualUsd || 0;
    }
    console.log(s.toFixed(2));
    process.exit(s < Number(process.argv[2]) ? 0 : 1);
  ' "$W" "$MAX"
}
for k in 1 2 3 4; do
  R="$W/wisdom$k"
  [ ! -f "$R/done" ] || continue
  echo "== Part $k of 4 =="
  if ! grep -q '"id": "msgbatch' "$R/run.json" 2>/dev/null; then
    S=$(spent) || { echo "Stopped before part $k: $S dollars billed, the limit is $MAX."; break; }
    $B plan greek "$W/wisdom$k.json" --run "$R" --model sonnet-5.6
    $B submit "$R" --pass 1 --yes $M
  fi
  $B collect "$R" --pass 1 --wait $M
  $B finish "$R" --out "$W/wisdom-review.json" $M
  touch "$R/done"
done
echo "Billed for the parts so far: $(spent || true) dollars"
echo "Send Claude this file: $W/wisdom-review.txt"
