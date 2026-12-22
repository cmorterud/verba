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

Options:
  --max-shards N   split each source into at most N jobs (default: the manifest's
                   "max_shards", else 24; the Aquinas manifests say 48, so each job of
                   their big volumes stays within its time limit)
  --missing        plan only the pages with no OCR yet (on disk, or pinned in
                   ocr/<id>/pages.ref.json), e.g. after jobs that stalled on downloads
  --mirror-only    the run only copies pages to the scan mirror (no OCR): no settings
                   are picked; with --missing, only pages that <mirrored-dir>/<id>.json
                   (the bucket's mirror.json, if downloaded) doesn't list are planned
  --shown          plan only the pages the site shows: those any text's scan/index.json
                   lists for the source (the popup's scan crops)
  --mirrored DIR   where the bucket's mirror indexes were downloaded (for --mirror-only)

Writes, under <plan-dir>/<id>/: manifest.json, shards.json, sample.json (if tuning is
needed) and discovery.json (if pages were found now). Prints the job matrix as JSON
({"include": [{"source": id, "shard": i}, ...]}), the list of sources, and whether any
source needs its OCR settings picked, for $GITHUB_OUTPUT.

usage: python3 tools/ocr/plan_run.py <plan-dir> [options] <source>...
"""
import argparse
import contextlib
import glob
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


def done_leaves(source, mirror_only, mirrored):
    """Leaves that need no job in a --missing run."""
    if mirror_only:
        path = os.path.join(mirrored or "", f"{source}.json")
        if not mirrored or not os.path.exists(path):
            return set()
        return {e["leaf"] for e in json.load(open(path))["files"]}
    ocr_dir = os.path.join("ocr", source)
    ref = os.path.join(ocr_dir, "pages.ref.json")
    pinned = set(json.load(open(ref))["files"]) if os.path.exists(ref) else set()
    on_disk = set(os.listdir(ocr_dir)) if os.path.isdir(ocr_dir) else set()
    return {int(n[:-5]) for n in pinned | on_disk if n[:-5].isdigit() and n.endswith(".json")}


def shown_leaves(source):
    """Leaves of this source that a text's popup shows, from every <text>/scan/index.json."""
    shown = set()
    for path in glob.glob(os.path.join("*", "scan", "index.json")):
        for scan in load_manifest(path)["scans"]:
            if scan["id"] == source:
                shown |= {int(leaf) for leaf in scan["pages"]}
    if not shown:
        sys.exit(f"{source}: no text's scan/index.json shows any of its pages")
    return shown


def plan_source(source, plan_dir, max_shards=None, missing=False, mirror_only=False, mirrored=None,
                shown=False):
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
    if shown:
        want = shown_leaves(source)
        leaves = [leaf for leaf in leaves if leaf in want]
        print(f"{source}: the site shows {len(leaves)} pages", file=sys.stderr)
    if missing:
        done = done_leaves(source, mirror_only, mirrored)
        leaves = [leaf for leaf in leaves if leaf not in done]
        print(f"{source}: {len(leaves)} pages still to {'mirror' if mirror_only else 'read'}", file=sys.stderr)
    per = int(manifest.get("shard_pages", SHARD_PAGES))
    max_shards = max_shards or int(manifest.get("max_shards", MAX_SHARDS))
    n = max(1, min(max_shards, -(-len(leaves) // per)))
    size = -(-len(leaves) // n) or 1
    shards = [leaves[i:i + size] for i in range(0, len(leaves), size)] or [[]]
    save_json(os.path.join(out, "shards.json"), shards, indent=None)

    if not mirror_only and not os.path.exists(os.path.join("ocr", source, "settings.json")):
        text = [p for p in manifest["pages"] if p["role"] == "text"]
        step = max(1, len(text) // tune_ocr.SAMPLE)
        sample = dict(manifest, pages=text[::step][:tune_ocr.SAMPLE])
        save_json(os.path.join(out, "sample.json"), sample)
    print(f"{source}: {len(leaves)} pages in {len(shards)} jobs of up to {size}", file=sys.stderr)
    return [{"source": source, "shard": i} for i in range(len(shards))]


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("plan_dir")
    ap.add_argument("sources", nargs="+")
    ap.add_argument("--max-shards", type=int)
    ap.add_argument("--missing", action="store_true")
    ap.add_argument("--mirror-only", action="store_true")
    ap.add_argument("--mirrored")
    ap.add_argument("--shown", action="store_true")
    a = ap.parse_args(argv)
    plan_dir, sources = a.plan_dir, a.sources
    include = []
    for source in sources:
        include += plan_source(source, plan_dir, a.max_shards, a.missing, a.mirror_only, a.mirrored,
                               a.shown)
    tune = any(os.path.exists(os.path.join(plan_dir, s, "sample.json")) for s in sources)
    print(f"matrix={json.dumps({'include': include})}")
    print(f"tune={'true' if tune else 'false'}")
    print(f"sources={json.dumps(list(sources))}")


if __name__ == "__main__":
    main(sys.argv[1:])
