#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Plan an OCR run over one or more sources, split into parallel jobs.

For each source under sources/<id>/ (manifest.json, or scan-manifest.json for older ones):
  - if the manifest lists no pages yet, find them: tools/vulgate/plan.py for a manifest
    with "scan.volumes" (a multi-volume item), otherwise tools/ocr/discover_ia.py;
  - split the pages into shards of about "shard_pages" pages (default 25, at most 24
    shards), so each job downloads and reads only its own pages;
  - write a sample manifest of the pages tune_ocr.py scores, for a source that has no
    ocr/<id>/settings.json yet.

Writes, under <plan-dir>/<id>/: manifest.json, shards.json, sample.json (if tuning is
needed) and discovery.json (if pages were found now). Prints the job matrix as JSON
({"include": [{"source": id, "shard": i}, ...]}), the list of sources, and whether any
source needs its OCR settings picked, for $GITHUB_OUTPUT.

usage: python3 tools/ocr/plan_run.py <plan-dir> <source>...
"""
import contextlib
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "vulgate"))
from common import load_manifest, save_json  # noqa: E402
import tune_ocr  # noqa: E402

MAX_SHARDS = 24
SHARD_PAGES = 25


def manifest_path(source):
    for name in ("manifest.json", "scan-manifest.json"):
        path = os.path.join("sources", source, name)
        if os.path.exists(path):
            return path
    sys.exit(f"sources/{source} has no manifest.json")


def plan_source(source, plan_dir):
    src_path = manifest_path(source)
    out = os.path.join(plan_dir, source)
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, "manifest.json")
    shutil.copy(src_path, path)
    manifest = load_manifest(path)
    if not manifest.get("pages"):
        report = os.path.join(out, "discovery.json")
        if manifest["scan"].get("volumes"):
            import plan as vulgate_plan
            # its progress lines go to the log, not stdout (stdout is $GITHUB_OUTPUT)
            with contextlib.redirect_stdout(sys.stderr):
                vulgate_plan.main(path, os.path.join(out, "unused-shards.json"), report, 1)
        else:
            import discover_ia
            with contextlib.redirect_stdout(sys.stderr):
                found_none = discover_ia.main(path, report)
            if found_none:
                sys.exit(f"{source}: no scan found")
        manifest = load_manifest(path)

    leaves = [p["leaf"] for p in manifest["pages"]]
    per = int(manifest.get("shard_pages", SHARD_PAGES))
    n = max(1, min(MAX_SHARDS, -(-len(leaves) // per)))
    size = -(-len(leaves) // n)
    shards = [leaves[i:i + size] for i in range(0, len(leaves), size)]
    save_json(os.path.join(out, "shards.json"), shards, indent=None)

    if not os.path.exists(os.path.join("ocr", source, "settings.json")):
        text = [p for p in manifest["pages"] if p["role"] == "text"]
        step = max(1, len(text) // tune_ocr.SAMPLE)
        sample = dict(manifest, pages=text[::step][:tune_ocr.SAMPLE])
        save_json(os.path.join(out, "sample.json"), sample)
    print(f"{source}: {len(leaves)} pages in {len(shards)} jobs of up to {size}", file=sys.stderr)
    return [{"source": source, "shard": i} for i in range(len(shards))]


def main(plan_dir, *sources):
    include = []
    for source in sources:
        include += plan_source(source, plan_dir)
    tune = any(os.path.exists(os.path.join(plan_dir, s, "sample.json")) for s in sources)
    print(f"matrix={json.dumps({'include': include})}")
    print(f"tune={'true' if tune else 'false'}")
    print(f"sources={json.dumps(list(sources))}")


if __name__ == "__main__":
    main(*sys.argv[1:])
