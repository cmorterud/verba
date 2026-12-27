#!/bin/sh
# The Vulgate proofread against its page images (README.md, `pages`): a model types each page without seeing our text,
# then Opus 5.6 looks again at every place where that differs from our text.
#   sh tools/batch/pages.sh trial            30 pages read by Sonnet 5.6 and by Opus 5.6, to choose between them (about $2)
#   sh tools/batch/pages.sh sonnet-5.6       all 1,208 pages, read by Sonnet (about $30)
#   sh tools/batch/pages.sh opus             all 1,208 pages, read by Opus (about $55)
# Safe to run again: finished steps are skipped, and a batch already sent is collected, not sent twice.
# Nothing new is sent once a run has billed MAX_USD (default 5 for the trial, 45 or 80 for all). MOCK=1: fake API, no cost.
# PAGES_WORK is where the work files go (default ~/verba-pages, about 1.5 GB for all the pages).
set -eu
cd "$(dirname "$0")/../.."
W="${PAGES_WORK:-$HOME/verba-pages}"
M="${MOCK:+--mock}"
B="node tools/batch/batch.js"
case "${1:-}" in
  trial) RUN=trial; READERS="sonnet-5.6 opus"; PARTS=1; MAX="${MAX_USD:-5}"; SAMPLE="--sample 30" ;;
  sonnet-5.6) RUN=all-sonnet; READERS=sonnet-5.6; PARTS="1 2 3 4"; MAX="${MAX_USD:-45}"; SAMPLE="" ;;
  opus) RUN=all-opus; READERS=opus; PARTS="1 2 3 4"; MAX="${MAX_USD:-80}"; SAMPLE="" ;;
  *) echo "usage: sh tools/batch/pages.sh trial|sonnet-5.6|opus"; exit 1 ;;
esac
D="$W/$RUN"
mkdir -p "$D"
[ -n "$M" ] || [ -d tools/batch/node_modules/@anthropic-ai/sdk ] || (cd tools/batch && npm install)
PY="${PYTHON:-}"
if [ -z "$PY" ]; then
  PY="$W/venv/bin/python"
  "$PY" -c "import PIL" 2>/dev/null || { python3 -m venv "$W/venv" && "$W/venv/bin/pip" install -q "pillow>=11.3"; }
fi
spent() {
  node -e '
    const fs = require("fs"), path = require("path"); let s = 0;
    for (const d of fs.readdirSync(process.argv[1])) {
      const f = path.join(process.argv[1], d, "run.json");
      if (fs.existsSync(f)) for (const b of Object.values(JSON.parse(fs.readFileSync(f, "utf8")).batches)) s += b.actualUsd || 0;
    }
    console.log(s.toFixed(2));
    process.exit(s < Number(process.argv[2]) ? 0 : 1);
  ' "$D" "$MAX"
}
# batch NAME JOB ITEMS MODEL OUT: one batch from start to end, with one more try for the items that failed
batch() {
  R="$D/$1"
  [ ! -f "$R/done" ] || return 0
  echo "== $1 =="
  if ! grep -q '"id": "msgbatch' "$R/run.json" 2>/dev/null; then
    S=$(spent) || { echo "Stopped before $1: $S dollars billed, the limit is $MAX."; exit 1; }
    $B plan "$2" "$3" --run "$R" --model "$4"
    $B submit "$R" --pass 1 --yes $M
  fi
  [ -f "$R/pass1-results.json" ] || $B collect "$R" --pass 1 --wait $M
  $B retry "$R" --yes --wait $M
  $B finish "$R" --out "$5" $M
  touch "$R/done"
}
NAMED=""
for m in $READERS; do
  for k in $PARTS; do
    I="$D/items$k.json"
    [ -s "$I" ] || "$PY" tools/batch/items/pages.py cut "$W" "$I" --part "$k/$(echo $PARTS | wc -w | tr -d ' ')" $SAMPLE
    batch "read-$m-$k" pages "$I" "$m" "$D/reads-$m.json"
  done
  NAMED="$NAMED $m=$D/reads-$m.json"
done
[ -s "$D/spots.json" ] || "$PY" tools/batch/items/pages.py compare "$W" "$D/spots.json" $NAMED
batch judge judge "$D/spots.json" opus "$D/verdicts.json"
"$PY" tools/batch/items/pages.py report "$W" "$D/findings.json" "$D/spots.json" "$D/verdicts.json"
echo "Billed for this run: $(spent || true) dollars"
echo "Send Claude these two files: $D/findings.txt and $D/findings.json"
