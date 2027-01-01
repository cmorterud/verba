#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Read the prayers, and Aquinas's talks on them, off their scans: OCR of each one's own part of
each page.

sources/<source>/regions.json names, for each prayer, the boxes on the pages that hold it, in
reading order: "la" (Latin) and, in the book the site's text comes from, "en" (its English
column). Each box is read by itself, so two columns never run together.

The page images are fetched first (they are not kept in git):
  python3 tools/ocr/fetch_scans.py sources/prayers/manifest.json scans/prayers

usage: python3 tools/prayers/read.py <source> <scan-dir> <tessdata-dir>
Writes ocr/<source>/words.json: for each prayer and language, every word with its place:
[word, leaf, x0, y0, x1, y1]; a word broken at a line end is two entries, the first ending
in a hyphen. tools/prayers/build.py or tools/talks/build.py makes the site's files from it.
"""
import csv
import io
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MODEL = {"la": "lat_verba", "en": "eng"}  # sources/vulgate/model.json's model, which knows æ and œ


def read_box(page, box, lang, tessdata):
    leaf, x0, y0, x1, y1 = box
    crop = Image.new("L", (x1 - x0 + 80, y1 - y0 + 80), 255 if page.getpixel((x0, y0)) > 200 else page.getpixel((x0, y0)))
    crop.paste(page.crop((x0, y0, x1, y1)), (40, 40))
    png = io.BytesIO()
    crop.save(png, "PNG")
    out = subprocess.run(["tesseract", "-", "-", "--tessdata-dir", tessdata, "-l", MODEL[lang], "--psm", "6", "--dpi", "400", "tsv"],
                         input=png.getvalue(), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True,
                         env={**os.environ, "OMP_THREAD_LIMIT": "1"}).stdout.decode()
    words = []
    for r in csv.DictReader(io.StringIO(out), delimiter="\t", quoting=csv.QUOTE_NONE):
        if r["level"] != "5" or not any(c.isalpha() for c in r["text"]):
            continue
        x, y = int(r["left"]) + x0 - 40, int(r["top"]) + y0 - 40
        words.append([r["text"], leaf, max(0, x), max(0, y), x + int(r["width"]), y + int(r["height"])])
    return words


def main(source, scans, tessdata):
    src = os.path.join(ROOT, "sources", source)
    with open(os.path.join(src, "manifest.json"), encoding="utf-8") as f:
        files = {p["leaf"]: p["file"] for p in json.load(f)["pages"]}
    with open(os.path.join(src, "regions.json"), encoding="utf-8") as f:
        regions = json.load(f)
    kind = "talks" if "talks" in regions else "prayers"
    regions = regions[kind]
    pages = {leaf: Image.open(os.path.join(scans, files[leaf])).convert("L")
             for leaf in sorted({b[0] for p in regions.values() for boxes in p.values() for b in boxes})}
    jobs = [(pid, lang, b) for pid, p in regions.items() for lang, boxes in p.items() for b in boxes]
    with ThreadPoolExecutor(4) as pool:
        read = list(pool.map(lambda j: read_box(pages[j[2][0]], j[2], j[1], tessdata), jobs))
    out = {}
    for (pid, lang, _), words in zip(jobs, read):
        out.setdefault(pid, {}).setdefault(lang, []).extend(words)
    os.makedirs(os.path.join(ROOT, "ocr", source), exist_ok=True)
    with open(os.path.join(ROOT, "ocr", source, "words.json"), "w", encoding="utf-8") as f:
        f.write('{\n"about": "Made by tools/prayers/read.py: [word, leaf, x0, y0, x1, y1]",\n"sizes": ' + json.dumps({k: list(v.size) for k, v in pages.items()}) + f',\n"{kind}": {{\n')
        f.write(",\n".join(f'"{pid}": {{\n' + ",\n".join(f'"{lang}": {json.dumps(w, ensure_ascii=False)}' for lang, w in p.items()) + "}" for pid, p in out.items()))
        f.write("\n}}\n")
    print(f"{source}: {len(jobs)} boxes, {sum(len(w) for w in read)} words")


if __name__ == "__main__":
    main(*sys.argv[1:4])
