#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Write the OCR of each volume as plain text, one file per volume, for reading and diffing.

Each page starts with a marker line "=== leaf <leaf> (<image file>)". Lines are in
reading order (tools/ocr/reorder_columns.py: column by column). Each line ends with its
block (full, left, right, margin-left, margin-right) and type size (line height in pixels) so Thomas's text (larger type) can be told from Cajetan's
commentary and the editors' notes (smaller type).

usage: python3 tools/aquinas/page_text.py <manifest.json> <ocr-dir>
"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import load_manifest  # noqa: E402


def main(manifest_path, ocr_dir):
    manifest = load_manifest(manifest_path)
    out_dir = os.path.join(ocr_dir, "text")
    os.makedirs(out_dir, exist_ok=True)
    volumes = {}
    for p in manifest["pages"]:
        volumes.setdefault(p.get("volume", 0), []).append(p)
    names = manifest["scan"]["volumes"]
    for k, pages in sorted(volumes.items()):
        missing = 0
        with open(os.path.join(out_dir, f"{k:02d}-{names[k]}.txt"), "w", encoding="utf-8") as out:
            for p in pages:
                path = os.path.join(ocr_dir, f"{p['leaf']:04d}.json")
                if not os.path.exists(path):
                    missing += 1
                    out.write(f"=== leaf {p['leaf']} ({p['file']}): NOT READ\n")
                    continue
                with open(path, encoding="utf-8") as f:
                    page = json.load(f)
                out.write(f"=== leaf {p['leaf']} ({p['file']})\n")
                for line in page["lines"]:
                    if line["words"]:
                        size = line["bbox"][3] - line["bbox"][1]
                        block = line.get("block", "")
                        out.write(" ".join(w[0] for w in line["words"]) + f" [{block} {size}]\n".replace("[ ", "["))
        print(f"volume {k} ({names[k]}): {len(pages)} pages, {missing} not read")


if __name__ == "__main__":
    main(*sys.argv[1:3])
