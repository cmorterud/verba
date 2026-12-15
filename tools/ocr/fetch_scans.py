#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Download the page images a manifest lists and check each against its sha256.

Images go to a local folder that git ignores; only the manifest (URLs and hashes) is
committed. A page is fetched from its "url", or from "mirror_base" + "file" if the
original source fails. A page whose image no longer matches its recorded hash stops
the run.

With --pin, pages that have no hash yet get the hash of the image just downloaded,
and the manifest is rewritten. Pin once, then every later run must match.

usage: python3 tools/ocr/fetch_scans.py <manifest.json> <scan-dir> [--pin]
"""
import os
import sys

from common import http_get, load_manifest, save_json, sha256_file


def download(url, dest):
    tmp = dest + ".part"
    with http_get(url, timeout=300) as r, open(tmp, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    os.replace(tmp, dest)


def main(manifest_path, scan_dir, pin):
    manifest = load_manifest(manifest_path)
    os.makedirs(scan_dir, exist_ok=True)
    mirror = manifest.get("mirror_base")
    pinned = 0
    for page in manifest["pages"]:
        dest = os.path.join(scan_dir, page["file"])
        want = page.get("sha256")
        if os.path.exists(dest) and want and sha256_file(dest) == want:
            continue
        sources = [page["url"]] + ([mirror.rstrip("/") + "/" + page["file"]] if mirror else [])
        for i, url in enumerate(sources):
            try:
                download(url, dest)
                break
            except Exception as e:
                print(f"leaf {page['leaf']}: {url} failed: {e}", file=sys.stderr)
                if i == len(sources) - 1:
                    raise
        got = sha256_file(dest)
        if want and got != want:
            sys.exit(f"leaf {page['leaf']}: image changed! expected sha256 {want}, got {got}")
        if not want:
            if not pin:
                sys.exit(f"leaf {page['leaf']}: no sha256 recorded; rerun with --pin")
            page["sha256"] = got
            pinned += 1
        print(f"leaf {page['leaf']}: ok {got[:12]}")
    if pinned:
        save_json(manifest_path, manifest)
        print(f"pinned {pinned} page hashes in {manifest_path}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--pin"]
    main(args[0], args[1], "--pin" in sys.argv)
