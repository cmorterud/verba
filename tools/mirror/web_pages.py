#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Make web copies of the scan pages, for the reader to show where a word was read.

Browsers can't show the Archive's JPEG 2000 pages (and the mirror's byte-exact copies
are zstd-packed), so each text page the manifest names also gets a grayscale AVIF (or
WebP) copy at the scan's full size, the size the OCR word positions are measured in. The reader loads a
page once and shows a crop of it around the word. These copies are for reading only; the
evidence is still the original page, whose sha256 is in the manifest.

  python3 tools/mirror/web_pages.py <manifest.json> <scan-dir> <out-dir> [avif|webp] [quality]

AVIF at quality 25 takes about a third of the space of WebP at quality 55 and looks as
sharp around a word (measured on Leonine pages, 2026-12).

Writes <out-dir>/<leaf>.avif (or .webp) for every page (title page included) and
<out-dir>/web-pages.json listing each page's source file, its sha256 and the copy's size.
Upload <out-dir> to <bucket>/web/<source>/ (see mirror.yml).
"""
import json
import os
import sys

from PIL import Image, ImageOps

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ocr"))
from common import load_manifest, save_json  # noqa: E402


# per format: Pillow's name for it, the default quality, and the encoder's other settings
FORMATS = {
    "webp": ("WEBP", 55, {"method": 4}),
    "avif": ("AVIF", 25, {"speed": 6}),
}


def web_copy(src, dest, fmt, quality):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("L")
        name, _, options = FORMATS[fmt]
        im.save(dest, name, quality=quality, **options)
        return im.size


def main(manifest_path, scan_dir, out_dir, fmt="avif", quality=None):
    if fmt not in FORMATS:
        sys.exit(f"unknown format {fmt}: use one of {', '.join(FORMATS)}")
    quality = int(quality or FORMATS[fmt][1])
    manifest = load_manifest(manifest_path)
    os.makedirs(out_dir, exist_ok=True)
    pages = []
    total = 0
    for page in manifest["pages"]:
        if not page.get("file") or page.get("leaf") is None:
            continue
        src = os.path.join(scan_dir, page["file"])
        dest = os.path.join(out_dir, f"{page['leaf']}.{fmt}")
        size = web_copy(src, dest, fmt, quality)
        nbytes = os.path.getsize(dest)
        total += nbytes
        pages.append({"leaf": page["leaf"], "file": page["file"], "sha256": page.get("sha256"),
                      "size": list(size), "web_bytes": nbytes})
    save_json(os.path.join(out_dir, "web-pages.json"), {
        "source": manifest["id"], "format": fmt, "quality": quality, "grayscale": True,
        "pages": pages})
    print(f"{len(pages)} pages, {total / 1e6:.1f} MB ({total / max(1, len(pages)) / 1e3:.0f} kB a page)")


if __name__ == "__main__":
    main(*sys.argv[1:])
