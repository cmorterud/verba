#!/usr/bin/env bash
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
#
# Install the OCR model a source uses into Tesseract's tessdata, checking its sha256, and
# set OCR_LANG (in $GITHUB_ENV on Actions, and printed). The model is sources/<id>/model.json
# when the source has one (the Vulgate does: it needs æ/œ), else tools/ocr/model.json.
#
# usage: tools/ocr/install_model.sh <source>     (needs GH_TOKEN, to download the release)
set -eo pipefail
model_json="sources/$1/model.json"
[ -f "$model_json" ] || model_json=tools/ocr/model.json
[ -f "$model_json" ] || { echo "no trained model adopted: using stock lat"; exit 0; }
echo "model for $1: $model_json"
eval "$(MODEL_JSON=$model_json python3 -c 'import json, os; m = json.load(open(os.environ["MODEL_JSON"])); print("\n".join(f"M_{k.upper()}={v}" for k, v in m.items() if k != "about"))')"
dir=$(mktemp -d)
gh release download "$M_RELEASE_TAG" -p "$M_ASSET" -D "$dir"
echo "$M_SHA256  $dir/$M_ASSET" | sha256sum -c
sudo cp "$dir/$M_ASSET" "$(dirname "$(find /usr/share/tesseract-ocr -name lat.traineddata | head -1)")/"
[ -n "$GITHUB_ENV" ] && echo "OCR_LANG=$M_LANG" >> "$GITHUB_ENV"
echo "OCR_LANG=$M_LANG"
