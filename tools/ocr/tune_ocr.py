#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Pick OCR settings for a source, scored by the Verba engine.

There is no hand-checked text to measure OCR against, but the engine can tell whether
a word is Latin. So each combination of settings (image size, page layout mode,
thresholding) is run on a sample of pages, and the one that yields the most words the
engine parses wins. Writes <ocr-dir>/settings.json with every score, so the choice can
be checked; ocr_pages.py then uses it. Does nothing if settings.json exists, unless
--force is given.

usage: python3 tools/ocr/tune_ocr.py <manifest.json> <scan-dir> <ocr-dir> [--force]
"""
import itertools
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from common import load_manifest, save_json
from ocr_pages import DEFAULT_SETTINGS, ocr_page

GRID = {
    "min_width": [0, 2400],
    "psm": ["3", "6"],
    "thresholding_method": ["0", "2"],
}
SAMPLE = 3
HERE = os.path.dirname(os.path.abspath(__file__))


def score(manifest, pages, scan_dir, settings):
    with tempfile.TemporaryDirectory() as tmp:
        def run(page):
            result = ocr_page(os.path.join(scan_dir, page["file"]), settings)
            with open(os.path.join(tmp, f"{page['leaf']:04d}.json"), "w", encoding="utf-8") as f:
                json.dump({"leaf": page["leaf"], "lines": result["lines"]}, f)
        with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as pool:
            list(pool.map(run, pages))
        m = {"id": manifest["id"], "pages": pages}
        mpath = os.path.join(tmp, "manifest.json")
        with open(mpath, "w", encoding="utf-8") as f:
            json.dump(m, f)
        out = subprocess.run(["node", os.path.join(HERE, "build_words.js"), mpath, tmp, "--raw"],
                             check=True, capture_output=True, text=True).stdout
        r = json.loads(out.strip().splitlines()[-1])
        return r["parsed"], r["words"]


def main(manifest_path, scan_dir, ocr_dir, force):
    out = os.path.join(ocr_dir, "settings.json")
    if os.path.exists(out) and not force:
        print(f"{out} exists; keeping it (use --force to retune)")
        return
    manifest = load_manifest(manifest_path)
    text = [p for p in manifest["pages"] if p["role"] == "text"]
    step = max(1, len(text) // SAMPLE)
    sample = text[::step][:SAMPLE]
    results = []
    keys = list(GRID)
    for values in itertools.product(*(GRID[k] for k in keys)):
        settings = dict(DEFAULT_SETTINGS, **dict(zip(keys, values)))
        parsed, words = score(manifest, sample, scan_dir, settings)
        results.append({"settings": settings, "parsed_words": parsed, "words": words})
        print(f"{settings}: {parsed} of {words} words parse", flush=True)
    default = next(r for r in results if r["settings"] == DEFAULT_SETTINGS) if DEFAULT_SETTINGS in [r["settings"] for r in results] else None
    # on a tie, keep the defaults
    best = max(results, key=lambda r: (r["parsed_words"], r["settings"] == DEFAULT_SETTINGS))
    os.makedirs(ocr_dir, exist_ok=True)
    save_json(out, {
        "settings": best["settings"],
        "metric": "words the Verba engine parses, raw OCR (no automatic fixes), on the sample pages",
        "sample_leaves": [p["leaf"] for p in sample],
        "default_score": default["parsed_words"] if default else None,
        "best_score": best["parsed_words"],
        "all": sorted(results, key=lambda r: -r["parsed_words"]),
    })
    print(f"best: {best['settings']} ({best['parsed_words']} words)")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--force"]
    main(args[0], args[1], args[2], "--force" in sys.argv)
