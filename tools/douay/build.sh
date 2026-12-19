#!/bin/sh
# Rebuilds the Douay-Rheims check's work files, from nothing but the internet and this repository.
#   sh tools/douay/build.sh [workdir]            (default /tmp/douay-work)
# Gets the Project Gutenberg #8300 text (public domain) from the Internet Archive copy, splits it into
# verses (dr.json), reads every Vulgate word beside the English of its verse (aligned.json) and scores each
# entry's meanings (sense-stats.json, cands1.json). tools/batch/items/senses.js reads aligned.json.
set -eu
W="${1:-/tmp/douay-work}"
D="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$W"
[ -s "$W/dr.txt" ] || curl -fsSL -o "$W/dr.txt" https://archive.org/download/thebibledouayrhe08300gut/8300.txt
python3 "$D/parse_dr.py" "$W/dr.txt" "$W/dr.json"
node "$D/extract.js" "$W"
python3 "$D/analyze.py" "$W" > "$W/analyze.log"
echo "done: $W/aligned.json $W/sense-stats.json $W/cands1.json"
