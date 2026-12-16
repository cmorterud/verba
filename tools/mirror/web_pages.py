#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Make web copies of the scan pages, for the reader to show where a word was read.

Browsers can't show the Archive's JPEG 2000 pages (and the mirror's byte-exact copies
are zstd-packed), so each text page the manifest names also gets a grayscale WebP at the
scan's full size, the size the OCR word positions are measured in. The reader loads a
page once and shows a crop of it around the word. These copies are for reading only; the
evidence is still the original page, whose sha256 is in the manifest.

  python3 tools/mirror/web_pages.py <manifest.json> <scan-dir> <out-dir> [quality]

Writes <out-dir>/<leaf>.webp for every page (title page included) and
<out-dir>/web-pages.json listing each page's source file, its sha256 and the copy's size.
Upload <out-dir> to <bucket>/web/<source>/ (see mirror.yml).
"""
import json
import os
import sys

from PIL import Image, ImageOps

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ocr"))
from common import load_manifest, save_json  # noqa: E402


def web_copy(src, dest, quality):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("L")
        im.save(dest, "WEBP", quality=quality, method=4)
        return im.size


def main(manifest_path, scan_dir, out_dir, quality=55):
    manifest = load_manifest(manifest_path)
    os.makedirs(out_dir, exist_ok=True)
    pages = []
    total = 0
    for page in manifest["pages"]:
        if not page.get("file") or page.get("leaf") is None:
            continue
        src = os.path.join(scan_dir, page["file"])
        dest = os.path.join(out_dir, f"{page['leaf']}.webp")
        size = web_copy(src, dest, int(quality))
        nbytes = os.path.getsize(dest)
        total += nbytes
        pages.append({"leaf": page["leaf"], "file": page["file"], "sha256": page.get("sha256"),
                      "size": list(size), "web_bytes": nbytes})
    save_json(os.path.join(out_dir, "web-pages.json"), {
        "source": manifest["id"], "format": "webp", "quality": int(quality), "grayscale": True,
        "pages": pages})
    print(f"{len(pages)} pages, {total / 1e6:.1f} MB ({total / max(1, len(pages)) / 1e3:.0f} kB a page)")


if __name__ == "__main__":
    main(*sys.argv[1:])
