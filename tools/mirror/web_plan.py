#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Plan which pages web-pages.yml makes web copies of, split into shards.

The reader's popup shows only the pages its word maps use: <text>/scan/index.json lists
them under each scan's "pages". With a text, only those pages of the source are planned;
without one, every page the manifest names. Pages already copied in the format asked for
(avif unless given) and in the bucket (one file name per
line in <existing>, as `aws s3 ls` prints them) are left out, so a rerun only fills gaps.

usage: python3 tools/mirror/web_plan.py <manifest> <source> <text or ""> <existing.txt> <shards> <out.json> [avif|webp]
Writes <out.json> (a list of leaf lists, one per shard, as tools/ocr/shard.py split reads)
and prints the shard numbers as a JSON list for the workflow's matrix.
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ocr"))
from common import load_manifest, save_json  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))


def main(manifest_path, source, text, existing_path, shards, out, fmt="avif"):
    leaves = [p["leaf"] for p in load_manifest(manifest_path)["pages"] if p.get("file")]
    if text:
        index = load_manifest(os.path.join(ROOT, text, "scan", "index.json"))
        want = {int(k) for s in index["scans"] if s["id"] == source for k in s["pages"]}
        if not want:
            sys.exit(f"{text}/scan/index.json has no pages of {source}")
        leaves = [leaf for leaf in leaves if leaf in want]
    have = set()
    if existing_path and os.path.exists(existing_path):
        for line in open(existing_path, encoding="utf-8"):
            name = line.split()[-1] if line.split() else ""
            if name.endswith("." + fmt) and name[:-len(fmt) - 1].isdigit():
                have.add(int(name[:-len(fmt) - 1]))
    todo = [leaf for leaf in leaves if leaf not in have]
    n = max(1, min(int(shards), len(todo)))
    # contiguous runs, so a shard reads one volume's pages in order
    size = -(-len(todo) // n) if todo else 0
    plan = [todo[i * size:(i + 1) * size] for i in range(n)] if todo else []
    save_json(out, plan, indent=None)
    print(f"{source}: {len(leaves)} pages wanted, {len(have & set(leaves))} already in the bucket, "
          f"{len(todo)} to make in {len(plan)} shards", file=sys.stderr)
    print(json.dumps(list(range(len(plan)))))


if __name__ == "__main__":
    main(*sys.argv[1:8])
