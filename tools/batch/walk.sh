#!/bin/sh
# Written walk-throughs for the Gospels (README.md, `walk`): Sonnet 5.6 writes one per verse, then Opus 5.6 checks it.
#   sh tools/batch/walk.sh trial        40 verses first
#   sh tools/batch/walk.sh              the rest, one Gospel at a time: John, Luke, Matthew, Mark
#   sh tools/batch/walk.sh missing      after a full run: verses whose stored answer was refused before the rules changed.
#                                       Reading the answers again is free; only the check is paid for (at most $5)
# Safe to run again: a batch already sent is collected, not sent twice. No batch is sent if what has been billed plus
# 1.5 times its estimate passes MAX_USD (default 60), so a run that reaches the limit stops after a whole Gospel.
# MOCK=1 uses the fake API: no cost.
set -eu
cd "$(dirname "$0")/../.."
W="${WALK_WORK:-$HOME/verba-walk}"
M="${MOCK:+--mock}"
MAX="${MAX_USD:-60}"
O="node tools/batch/overnight.js"
I="node tools/batch/items/walk.js"
case "${1:-all}" in trial) PARTS=trial ;; all) PARTS="jo lc mt mc" ;; missing) PARTS="" ;; *) echo "usage: sh tools/batch/walk.sh [trial|missing]"; exit 1 ;; esac
mkdir -p "$W"
[ -n "$M" ] || [ -d tools/batch/node_modules/@anthropic-ai/sdk ] || (cd tools/batch && npm install)
[ -s "$W/trial.json" ] || $I make "$W"
left() {
  node -e '
    const fs = require("fs"), path = require("path"); let s = 0;
    const [w, max] = process.argv.slice(1);
    for (const r of fs.readdirSync(w).filter((d) => d.startsWith("run-")))
      for (const c of fs.readdirSync(path.join(w, r)).filter((d) => d.startsWith("chunk-"))) {
        const f = path.join(w, r, c, "run.json");
        if (fs.existsSync(f)) for (const b of Object.values(JSON.parse(fs.readFileSync(f, "utf8")).batches)) s += b.actualUsd || 0;
      }
    console.log((max - s).toFixed(2));
  ' "$W" "$MAX"
}
# one pass of one part: $1 job, $2 items, $3 run directory, $4 model, $5 answers
pass() {
  [ ! -s "$5" ] || return 0   # finished: running again would pay to retry what was refused
  [ -f "$3/overnight.json" ] || $O plan "$1" "$2" --run "$3" --model "$4"
  # a batch already sent is not sent again
  grep -q '"id": "msgbatch' "$3/chunk-01/run.json" || $O submit "$3" --pass 1 --max-cost "${CAP:-$(left)}" --yes $M
  $O collect "$3" --pass 1 --wait $M
  $O retry "$3" --yes --wait $M
  node tools/batch/batch.js finish "$3/chunk-01" --out "$5" $M
}
for p in $PARTS; do
  items="$W/$p.json"
  [ "$p" = trial ] || node -e 'const fs=require("fs");const [f,o,b]=process.argv.slice(1);fs.writeFileSync(o,JSON.stringify(JSON.parse(fs.readFileSync(f)).filter((x)=>x.book===b)))' "$W/rest.json" "$items" "$p"
  echo "== $p: writing =="
  pass walk "$items" "$W/run-$p-write" sonnet-5.6 "$W/drafts-$p.json"
  $I check "$items" "$W/drafts-$p.json" "$W/check-$p.json"
  echo "== $p: checking =="
  pass walkcheck "$W/check-$p.json" "$W/run-$p-check" opus "$W/walk-$p.json"
  gzip -kf "$W/walk-$p.json"
  echo "Send Claude this file: $W/walk-$p.json.gz"
done
if [ "${1:-all}" = missing ]; then
  for p in trial jo lc mt mc; do
    [ -f "$W/run-$p-write/chunk-01/run.json" ] || continue
    [ -s "$W/again-$p.json" ] && continue
    node tools/batch/batch.js collect "$W/run-$p-write/chunk-01" --pass 1 $M
    node tools/batch/batch.js finish "$W/run-$p-write/chunk-01" --out "$W/again-$p.json" $M
  done
  [ -s "$W/check-missing.json" ] || $I missing "$W" "$W/check-missing.json"
  CAP=5 pass walkcheck "$W/check-missing.json" "$W/run-missing-check" opus "$W/walk-missing.json"
  gzip -kf "$W/walk-missing.json"
  echo "Send Claude this file: $W/walk-missing.json.gz"
  exit 0
fi
echo "Left of the limit: $(left) dollars"
