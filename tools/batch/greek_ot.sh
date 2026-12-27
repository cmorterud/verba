#!/bin/sh
# The Greek check of the rest of the Old Testament, after greek_wisdom.sh (README.md, `greek`): Sonnet 5.6 reads every
# word form that the earlier runs did not show it, against the Douay-Rheims and Swete's Septuagint.
#   sh tools/batch/greek_ot.sh trial         200 random items first (about $0.55)
#   sh tools/batch/greek_ot.sh               the rest, in four parts (about $22)
# Safe to run again: finished parts are skipped, and a part already sent is collected, not sent twice.
# No new part is sent once this script's parts have billed MAX_USD (default 28). MOCK=1 uses the fake API: no cost.
set -eu
cd "$(dirname "$0")/../.."
W="${GREEK_WORK:-$HOME/verba-greek}"
M="${MOCK:+--mock}"
MAX="${MAX_USD:-28}"
B="node tools/batch/batch.js"
I="node tools/batch/items/greek.js"
BOOKS=Gn,Ex,Lv,Nm,Dt,Jos,Jdc,Rt,1Rg,2Rg,3Rg,4Rg,1Par,2Par,Esr,Neh,Tob,Jdt,Est,Is,Jr,Lam,Bar,Ez,Dn,Os,Joel,Am,Abd,Jon,Mch,Nah,Hab,Soph,Agg,Zach,Mal,1Mcc,2Mcc
case "${1:-all}" in trial) PARTS=ot-trial ;; all) PARTS="ot1 ot2 ot3 ot4" ;; *) echo "usage: sh tools/batch/greek_ot.sh [trial]"; exit 1 ;; esac
mkdir -p "$W"
[ -n "$M" ] || [ -d tools/batch/node_modules/@anthropic-ai/sdk ] || (cd tools/batch && npm install)
[ -f "$W/swete/LICENSE" ] || git clone --depth 1 https://github.com/eliranwong/LXX-Swete-1930 "$W/swete"
[ -s "$W/douay/dr.json" ] || sh tools/douay/build.sh "$W/douay"
# the items are made once, so running this again after a dictionary change cannot mix two sets. The four parts are made
# when the full run starts, so they use the sentence parses and fixes that came after the trial.
SEEN=""
if [ ! -s "$W/ot-trial.json" ] || { [ "${1:-all}" = all ] && [ ! -f "$W/ot-parts" ]; }; then
  for f in trial full1 full2 full3 full4 wisdom1 wisdom2 wisdom3 wisdom4; do
    if [ -s "$W/$f.json" ]; then SEEN="$SEEN $W/$f.json"; else echo "Note: $W/$f.json is missing, so words from that run may be read again."; fi
  done
fi
[ -s "$W/ot-trial.json" ] || $I "$W/swete" "$W/douay" "$W/ot-trial.json" --books "$BOOKS" --seen "$SEEN" --sample 200
if [ "${1:-all}" = all ] && [ ! -f "$W/ot-parts" ]; then
  for k in 1 2 3 4; do $I "$W/swete" "$W/douay" "$W/ot$k.json" --books "$BOOKS" --seen "$SEEN" --skip "$W/ot-trial.json" --part "$k/4"; done
  touch "$W/ot-parts"
fi
spent() {
  node -e '
    const fs = require("fs"); let s = 0;
    for (const k of ["ot-trial", "ot1", "ot2", "ot3", "ot4"]) {
      const f = `${process.argv[1]}/${k}/run.json`;
      if (fs.existsSync(f)) for (const b of Object.values(JSON.parse(fs.readFileSync(f, "utf8")).batches)) s += b.actualUsd || 0;
    }
    console.log(s.toFixed(2));
    process.exit(s < Number(process.argv[2]) ? 0 : 1);
  ' "$W" "$MAX"
}
for k in $PARTS; do
  R="$W/$k"
  [ ! -f "$R/done" ] || continue
  echo "== $k =="
  if ! grep -q '"id": "msgbatch' "$R/run.json" 2>/dev/null; then
    S=$(spent) || { echo "Stopped before $k: $S dollars billed, the limit is $MAX."; break; }
    $B plan greek "$W/$k.json" --run "$R" --model sonnet-5.6
    $B submit "$R" --pass 1 --yes $M
  fi
  $B collect "$R" --pass 1 --wait $M
  $B finish "$R" --out "$W/ot-review.json" $M
  touch "$R/done"
done
echo "Billed so far: $(spent || true) dollars"
echo "Send Claude this file: $W/ot-review.txt"
