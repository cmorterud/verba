#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""OCR the text pages a manifest lists with Tesseract's Latin model.

For each page, writes <out-dir>/<leaf>.json: the sha256 of the image it read, and the
recognized lines and words with their positions in the original image (pixels) and
Tesseract's confidence. Uses the settings in <out-dir>/settings.json (from tune_ocr.py) if present.
Also writes <out-dir>/run.json recording the settings, the Tesseract version,
the sha256 of the Latin model file and, on GitHub Actions, a link to the run, so the
step from image to text can be repeated and checked.

usage: python3 tools/ocr/ocr_pages.py <manifest.json> <scan-dir> <out-dir>
"""
import datetime
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser

from PIL import Image

from common import load_manifest, save_json, sha256_file

# the Latin model: stock "lat", or a trained one named in tools/ocr/model.json (see ocr.yml)
LANG = os.environ.get("OCR_LANG", "lat")
# Defaults; tune_ocr.py picks better ones per source and saves them in <out-dir>/settings.json
DEFAULT_SETTINGS = {
    "psm": "3",                 # page segmentation: 3 = automatic (finds columns)
    "min_width": 2400,          # narrower scans are enlarged before OCR; coordinates scaled back
    "thresholding_method": "0", # 0 = Otsu, 1 = Leptonica Otsu, 2 = Sauvola
}


class HocrParser(HTMLParser):
    """Collect ocr_line / ocrx_word elements from Tesseract's hOCR output."""

    def __init__(self):
        super().__init__()
        self.lines = []
        self.word = None
        self.stack = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class", "")
        title = a.get("title", "")
        self.stack.append(cls)
        if cls in ("ocr_line", "ocr_caption", "ocr_header", "ocr_textfloat"):
            self.lines.append({"bbox": bbox(title), "words": []})
        elif cls == "ocrx_word":
            m = re.search(r"x_wconf (\d+)", title)
            self.word = {"bbox": bbox(title), "conf": int(m.group(1)) if m else None, "text": ""}

    def handle_endtag(self, tag):
        cls = self.stack.pop() if self.stack else ""
        if cls == "ocrx_word" and self.word is not None:
            if self.word["text"].strip() and self.lines:
                self.lines[-1]["words"].append(self.word)
            self.word = None

    def handle_data(self, data):
        if self.word is not None:
            self.word["text"] += data


def bbox(title):
    m = re.search(r"bbox (\d+) (\d+) (\d+) (\d+)", title)
    return [int(v) for v in m.groups()] if m else None


def load_settings(out_dir):
    path = os.path.join(out_dir, "settings.json")
    settings = dict(DEFAULT_SETTINGS)
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            settings.update(json.load(f)["settings"])
    return settings


def tesseract_info():
    version = subprocess.run(["tesseract", "--version"], capture_output=True, text=True).stdout.splitlines()[0]
    out = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True)
    tessdata = re.search(r'"(.+?)"', out.stdout + out.stderr)
    model = os.path.join(tessdata.group(1), f"{LANG}.traineddata") if tessdata else None
    return {
        "engine": version.strip(),
        "language_model": f"{LANG}.traineddata",
        "language_model_sha256": sha256_file(model) if model and os.path.exists(model) else None,
    }


def ocr_page(image_path, settings=DEFAULT_SETTINGS):
    img = Image.open(image_path).convert("L")
    scale = 1.0
    min_width = int(settings["min_width"])
    if min_width and img.width < min_width:
        scale = min_width / img.width
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, "page.png")
        img.save(png)
        base = os.path.join(tmp, "out")
        # one thread per Tesseract: pages run in parallel instead, which is much faster
        env = dict(os.environ, OMP_THREAD_LIMIT="1")
        subprocess.run(["tesseract", png, base, "-l", LANG, "--psm", str(settings["psm"]),
                        "-c", f"thresholding_method={settings['thresholding_method']}", "hocr"],
                       check=True, capture_output=True, env=env)
        with open(base + ".hocr", encoding="utf-8") as f:
            parser = HocrParser()
            parser.feed(f.read())

    def unscale(b):
        return [round(v / scale) for v in b] if b else b

    lines = []
    for line in parser.lines:
        if not line["words"]:
            continue
        lines.append({
            "bbox": unscale(line["bbox"]),
            "words": [[w["text"], *unscale(w["bbox"]), w["conf"]] for w in line["words"]],
        })
    w, h = Image.open(image_path).size
    return {"size": [w, h], "lines": lines}


def main(manifest_path, scan_dir, out_dir):
    manifest = load_manifest(manifest_path)
    os.makedirs(out_dir, exist_ok=True)
    info = tesseract_info()
    settings = load_settings(out_dir)

    def ocr_one(page):
        return page, ocr_page(os.path.join(scan_dir, page["file"]), settings)

    # text pages, and the title page for the record
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as pool:
        results = list(pool.map(ocr_one, manifest["pages"]))
    for page, result in results:
        path = os.path.join(scan_dir, page["file"])
        words = sum(len(l["words"]) for l in result["lines"])
        save_json(os.path.join(out_dir, f"{page['leaf']:04d}.json"), {
            "leaf": page["leaf"],
            "role": page["role"],
            "image": page["file"],
            "image_sha256": sha256_file(path),
            "size": result["size"],
            "word_format": ["text", "x0", "y0", "x1", "y1", "confidence"],
            "lines": result["lines"],
        }, indent=None)
        print(f"leaf {page['leaf']}: {len(result['lines'])} lines, {words} words")

    run = dict(info)
    run["settings"] = settings
    run["source"] = manifest["id"]
    run["date"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if os.environ.get("GITHUB_RUN_ID"):
        run["github_run"] = (f"{os.environ['GITHUB_SERVER_URL']}/{os.environ['GITHUB_REPOSITORY']}"
                             f"/actions/runs/{os.environ['GITHUB_RUN_ID']}")
        run["commit"] = os.environ.get("GITHUB_SHA")
    save_json(os.path.join(out_dir, "run.json"), run)


if __name__ == "__main__":
    main(*sys.argv[1:4])
