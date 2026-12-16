#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Re-split a run's shards to cover only pages with no OCR yet (e.g. after a job that
stalled on downloads was cancelled).

usage: python3 tools/aquinas/missing_shards.py <shards.json> <ocr-dir> <N>
"""
import json
import os
import sys


def main(shards_path, ocr_dir, n):
    # pages read already: on disk, or pinned in pages.ref.json (kept in the GitHub Release)
    ref = os.path.join(ocr_dir, "pages.ref.json")
    pinned = set(json.load(open(ref))["files"]) if os.path.exists(ref) else set()
    leaves = [l for s in json.load(open(shards_path)) for l in s
              if f"{l:04d}.json" not in pinned
              and not os.path.exists(os.path.join(ocr_dir, f"{l:04d}.json"))]
    n = max(1, min(int(n), len(leaves) or 1))
    size = -(-len(leaves) // n) or 1
    shards = [leaves[i:i + size] for i in range(0, len(leaves), size)] or [[]]
    json.dump(shards, open(shards_path, "w"))
    print(f"{len(leaves)} pages still to read, in {len(shards)} shards")


if __name__ == "__main__":
    main(*sys.argv[1:4])
