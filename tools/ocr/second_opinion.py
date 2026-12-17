#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Fetch the Internet Archive's own OCR of our pages, as a second opinion.

The Archive ran different OCR software over the same page images. build_words.js
compares it word by word with ours: where both read the same word we can be more
confident, and where they differ a person should look. It is never used as the text
itself; a reading only changes when the Archive's word parses as Latin and is within
two letters of ours, and that change is logged.

Writes <ocr-dir>/ia/<leaf>.json (words with positions scaled to our page images) and
<ocr-dir>/ia/source.json (which Archive file, with its published checksums).
Skips quietly if the source isn't an Internet Archive item with DjVu XML.

usage: python3 tools/ocr/second_opinion.py <manifest.json> <ocr-dir>
"""
import json
import os
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET

from common import http_get, http_get_bytes, load_manifest, save_json
from bulk import ensure_local  # noqa: E402

IA = "https://archive.org"


def main(manifest_path, ocr_dir):
    manifest = load_manifest(manifest_path)
    scan = manifest.get("scan", {})
    if scan.get("repository") != "Internet Archive":
        print("not an Internet Archive source; no second opinion")
        return
    # older manifests name one item; newer ones list them under "items"
    items = [scan] if scan.get("identifier") else scan.get("items", [])
    if len(items) != 1:
        print(f"{len(items)} Archive items; the second opinion reads only single-item scans")
        return
    ident = items[0]["identifier"]
    meta = json.loads(http_get_bytes(f"{IA}/metadata/{ident}"))
    files = {f["name"]: f for f in meta.get("files", [])}
    djvu = next((n for n in files if n.endswith("_djvu.xml")), None)
    if not djvu:
        print("item has no DjVu XML; no second opinion")
        return
    leaves = {p["leaf"] for p in manifest["pages"] if p["role"] == "text"}
    sizes = {}
    for leaf in leaves:
        with open(ensure_local(os.path.join(ocr_dir, f"{leaf:04d}.json")), encoding="utf-8") as f:
            sizes[leaf] = json.load(f)["size"]

    out_dir = os.path.join(ocr_dir, "ia")
    os.makedirs(out_dir, exist_ok=True)
    url = f"{IA}/download/{ident}/{urllib.parse.quote(djvu)}"
    done = 0
    with http_get(url, timeout=600) as resp:
        leaf, words, scale = None, [], (1, 1)
        for event, el in ET.iterparse(resp, events=("start", "end")):
            tag = el.tag.upper()
            if event == "start" and tag == "OBJECT":
                m = re.search(r"_(\d+)\.djvu$", el.get("usemap") or "")
                leaf = int(m.group(1)) if m and int(m.group(1)) in leaves else None
                words = []
                if leaf is not None:
                    w, h = float(el.get("width") or 0), float(el.get("height") or 0)
                    iw, ih = sizes[leaf]
                    scale = (iw / w if w else 1, ih / h if h else 1)
            elif event == "end" and tag == "WORD" and leaf is not None:
                c = [float(v) for v in (el.get("coords") or "").split(",")[:4]]
                if len(c) == 4 and (el.text or "").strip():
                    x0, x1 = sorted((c[0], c[2]))
                    y0, y1 = sorted((c[1], c[3]))
                    words.append([el.text.strip(), round(x0 * scale[0]), round(y0 * scale[1]),
                                  round(x1 * scale[0]), round(y1 * scale[1])])
            elif event == "end" and tag == "OBJECT":
                if leaf is not None:
                    save_json(os.path.join(out_dir, f"{leaf:04d}.json"), {"leaf": leaf, "words": words}, indent=None)
                    done += 1
                el.clear()
    save_json(os.path.join(out_dir, "source.json"), {
        "use": "second opinion only; never the text itself",
        "file": djvu,
        "url": url,
        **{k: files[djvu].get(k) for k in ("md5", "sha1", "size")},
        # the Archive's own OCR engine, as its item metadata states it (e.g. "tesseract 5.3.0-6-g76ae")
        "engine": {k: meta.get("metadata", {}).get(k) for k in ("ocr", "ocr_module_version", "ocr_detected_lang")
                   if meta.get("metadata", {}).get(k)},
    })
    print(f"second opinion for {done} of {len(leaves)} pages")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
