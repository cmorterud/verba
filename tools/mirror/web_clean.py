#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Say which of a source's WebP web copies can go, now that the site shows AVIF.

Refuses (exit 1, nothing listed) unless all of this holds:
  - the site shows the source, and no text's scan/index.json names its WebP copies;
  - every page the site shows has an AVIF copy in the bucket;
  - every page with a WebP copy has its original in the mirror (<source>/mirror.json, and
    the object itself, at its recorded size), so a copy can always be made again.

usage: python3 tools/mirror/web_clean.py <source> <web.txt> <originals.txt> <mirror.json> <out.txt>
  web.txt and originals.txt are `aws s3 ls` of web/<source>/ and <source>/ in the bucket.
Writes the names of the WebP copies to delete, one per line. web-clean.yml deletes them.
"""
import glob
import json
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))


def listing(path):
    """{name: size} from `aws s3 ls` (date, time, size, name); folders are left out."""
    rows = (line.split(None, 3) for line in open(path, encoding="utf-8"))
    return {r[3].strip(): int(r[2]) for r in rows if len(r) == 4}


def main(source, web_path, originals_path, mirror_path, out):
    web, originals = listing(web_path), listing(originals_path)
    shown = set()
    for path in glob.glob(os.path.join(ROOT, "*", "scan", "index.json")):
        with open(path, encoding="utf-8") as f:
            scans = json.load(f)["scans"]
        for scan in scans:
            if scan["id"] == source:
                if not scan["image"].endswith(".avif"):
                    sys.exit(f"{path} still shows {scan['image']}")
                shown |= set(scan["pages"])
    if not shown:
        sys.exit(f"no text shows {source}")
    lacking = [leaf for leaf in shown if not web.get(f"{leaf}.avif")]
    if lacking:
        sys.exit(f"{source}: {len(lacking)} pages the site shows have no AVIF copy, such as {sorted(lacking)[:5]}")

    with open(mirror_path, encoding="utf-8") as f:
        kept = {str(e["leaf"]) for e in json.load(f)["files"] if originals.get(e["stored"]) == e["stored_bytes"]}
    webp = [n for n in web if n.endswith(".webp") and n[:-5].isdigit()]
    lost = [n for n in webp if n[:-5] not in kept]
    if lost:
        sys.exit(f"{source}: {len(lost)} WebP copies have no original in the mirror, such as {sorted(lost)[:5]}")
    with open(out, "w", encoding="utf-8") as f:
        f.writelines(n + "\n" for n in sorted(webp))
    print(f"{source}: {len(webp)} WebP copies to delete, {sum(web[n] for n in webp) / 1e6:.0f} MB; "
          f"{len(shown)} pages shown, all with AVIF copies; every original is in the mirror")


if __name__ == "__main__":
    main(*sys.argv[1:6])
