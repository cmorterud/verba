#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Cut training lines listed in a lines.json (from tools/ocr/training_lines.py) out of
the scans again, so a new model can be trained on the same checked lines as before
(ocr-train.yml's also_train_on: another book's lines, so the new model keeps reading it).

usage: python3 tools/ocr/cut_lines.py <manifest> <lines.json> <scans-dir> <out-dir>
"""
import json
import os
import sys

from PIL import Image

PAD = 6


def main(manifest_path, lines_path, scans_dir, out_dir):
    manifest = json.load(open(manifest_path, encoding="utf-8"))
    files = {p["leaf"]: p["file"] for p in manifest["pages"]}
    data = json.load(open(lines_path, encoding="utf-8"))
    scale = data.get("scale", 1.0)
    cache, n = {}, 0
    for line in data["lines"]:
        leaf = line["leaf"]
        if leaf not in cache:
            cache = {leaf: Image.open(os.path.join(scans_dir, files[leaf])).convert("L")}
        img = cache[leaf]
        W, H = img.size
        x0, y0, x1, y1 = line["bbox"]
        crop = img.crop((max(0, x0 - PAD), max(0, y0 - PAD), min(W, x1 + PAD), min(H, y1 + PAD)))
        if scale != 1.0:
            crop = crop.resize((round(crop.width * scale), round(crop.height * scale)), Image.LANCZOS)
        d = os.path.join(out_dir, line["set"])
        os.makedirs(d, exist_ok=True)
        crop.save(os.path.join(d, "c" + line["name"] + ".png"))
        with open(os.path.join(d, "c" + line["name"] + ".gt.txt"), "w", encoding="utf-8") as f:
            f.write(line["text"] + "\n")
        n += 1
    print(f"{n} lines cut")


if __name__ == "__main__":
    main(*sys.argv[1:5])
