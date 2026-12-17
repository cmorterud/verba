#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Make review sheets: every doubtful word cropped from its page image, in context.

Takes the words build_words.js flagged, plus the scan words behind every place where
a compare-*.json report in <ocr-dir>, if any, found the scan and the current text
disagree (except text this printing simply doesn't have). Each item shows its line from the page with the word
boxed in red, a number, and what the OCR read. A reviewer reads the image and records
the reading in sources/<id>/corrections.json, copying leaf, bbox and ocr from
<out-dir>/items.json.

Page images are looked up in <image-dir> as the manifest's file name or as
<leaf>.png / <leaf>.jpg (e.g. from the Archive's IIIF image server). Sheets are for
review only and are not committed.

usage: python3 tools/ocr/review_sheets.py <manifest.json> <ocr-dir> <image-dir> <out-dir>
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

from common import load_manifest, save_json
from bulk import ensure_local  # noqa: E402

PER_SHEET = 12
WIDTH = 1300


def find_image(image_dir, page):
    for name in (page["file"], f"{page['leaf']:04d}.png", f"{page['leaf']:04d}.jpg"):
        path = os.path.join(image_dir, name)
        if os.path.exists(path):
            return path
    sys.exit(f"no image for leaf {page['leaf']} in {image_dir}")


def items_to_review(ocr_dir):
    with open(ensure_local(os.path.join(ocr_dir, "words.json")), encoding="utf-8") as f:
        words = json.load(f)["words"]
    key = lambda w: (w["leaf"], tuple(w["bbox"]))
    chosen = {}
    for w in words:
        if w.get("flags"):
            chosen[key(w)] = w
    # words behind disagreements with the current text that nothing flagged
    by_pos = {key(w): w for w in words}
    for name in sorted(os.listdir(ocr_dir)):
        if not (name.startswith("compare-") and name.endswith(".json")):
            continue
        with open(os.path.join(ocr_dir, name), encoding="utf-8") as f:
            for d in json.load(f)["differences"]:
                if d["kind"] == "not in this printing" or d["leaf"] is None:
                    continue
                w = by_pos.get((d["leaf"], tuple(d["bbox"])))
                if w:
                    chosen.setdefault(key(w), w)
    return sorted(chosen.values(), key=lambda w: (w["leaf"], w["bbox"][1], w["bbox"][0]))


def main(manifest_path, ocr_dir, image_dir, out_dir):
    manifest = load_manifest(manifest_path)
    pages = {p["leaf"]: p for p in manifest["pages"]}
    items = items_to_review(ocr_dir)
    os.makedirs(out_dir, exist_ok=True)
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    cache = {}

    def page_image(leaf):
        if leaf not in cache:
            cache.clear()
            cache[leaf] = Image.open(find_image(image_dir, pages[leaf])).convert("RGB")
        return cache[leaf]

    index = []
    for s in range(0, len(items), PER_SHEET):
        rows = []
        for n, w in enumerate(items[s:s + PER_SHEET], start=s + 1):
            img = page_image(w["leaf"])
            x0, y0, x1, y1 = w["bbox"]
            boxes = [w["bbox"]]
            top, bottom = y0, y1
            if w.get("hyphen") and w["hyphen"]["leaf"] == w["leaf"]:
                boxes.append(w["hyphen"]["bbox"])
                bottom = max(bottom, w["hyphen"]["bbox"][3])
            crop_box = (0, max(0, top - 14), img.width, min(img.height, bottom + 14))
            crop = img.crop(crop_box).copy()
            d = ImageDraw.Draw(crop)
            for b in boxes:
                d.rectangle((b[0] - 3, b[1] - crop_box[1] - 3, b[2] + 3, b[3] - crop_box[1] + 3), outline=(220, 0, 0), width=3)
            label = f"#{n}  leaf {w['leaf']}  OCR: {w['ocr']}"
            if w.get("text") is not None and w.get("text") != w["ocr"]:
                label += f"   now: {w['text']}"
            if w.get("ia"):
                label += f"   Archive: {w['ia']}"
            rows.append((label, crop))
            index.append({"n": n, "leaf": w["leaf"], "bbox": w["bbox"], "ocr": w["ocr"],
                          "text": w.get("text", w["ocr"]), "flags": w.get("flags", [])})
        height = sum(30 + c.height + 10 for _, c in rows)
        sheet = Image.new("RGB", (WIDTH, height), "white")
        d = ImageDraw.Draw(sheet)
        y = 0
        for label, crop in rows:
            d.text((8, y + 4), label, fill=(0, 0, 160), font=font)
            y += 30
            scale = min(1.0, (WIDTH - 10) / crop.width)
            c = crop.resize((int(crop.width * scale), int(crop.height * scale))) if scale < 1 else crop
            sheet.paste(c, (5, y))
            y += c.height + 10
        sheet.save(os.path.join(out_dir, f"sheet_{s // PER_SHEET + 1:02d}.png"))
    save_json(os.path.join(out_dir, "items.json"), index)
    print(f"{len(items)} words on {(len(items) + PER_SHEET - 1) // PER_SHEET} sheets in {out_dir}")


if __name__ == "__main__":
    main(*sys.argv[1:5])
