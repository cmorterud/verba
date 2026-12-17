#!/usr/bin/env python3
"""Cut training lines for Tesseract out of the scans, with their checked text.

A line is used only when we trust every word on it:
  - no word on it is still flagged for review,
  - it is not a running head or chapter number,
  - no word on it was supplied from outside the image (letters cut off at the scan's
    edge, or a hyphenated word whose reading was changed), because the model must learn
    to read what is printed, not to guess.

Each line is written as <out>/<set>/<leaf>_<n>.png with its text in <leaf>_<n>.gt.txt,
where <set> is "eval" for the held-out leaves and "train" for the rest. lines.json lists
every line with its page, position and text, so the training data can be traced back
to the scan and to corrections.json.

usage: python3 tools/ocr/training_lines.py <manifest.json> <ocr-dir> <scans-dir> <out-dir>
           [--holdout 30,37,43] [--leaves 25-69,101,...]

A reviewed reading is trusted only when it is what the word's own box shows: readings that
add a word the OCR missed ("the OCR missed the next word"), or that put several printed
words on one OCR box, are not used, and neither is any line holding them.
"""
import argparse
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load_manifest, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

PAD = 6  # pixels around the line, in the original image


def image_for(scans_dir, page):
    for name in (page.get("file"), f"{page['leaf']:04d}.png", f"{page['leaf']:04d}.jpg"):
        if name and os.path.exists(os.path.join(scans_dir, name)):
            return os.path.join(scans_dir, name)
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("manifest")
    ap.add_argument("ocr_dir")
    ap.add_argument("scans_dir")
    ap.add_argument("out_dir")
    ap.add_argument("--holdout", default="30,37,43")
    ap.add_argument("--leaves", default="", help="only these leaves: 25-69,101,...")
    a = ap.parse_args()
    holdout = {int(x) for x in a.holdout.split(",") if x}
    only = set()
    for part in filter(None, a.leaves.split(",")):
        lo, _, hi = part.partition("-")
        only.update(range(int(lo), int(hi or lo) + 1))

    manifest = load_manifest(a.manifest)
    words = json.load(open(ensure_local(os.path.join(a.ocr_dir, "words.json"))))["words"]
    settings = {"min_width": 2400}
    sp = os.path.join(a.ocr_dir, "settings.json")
    if os.path.exists(sp):
        settings.update(json.load(open(sp))["settings"])

    # which words.json entry each OCR token belongs to
    first, second = {}, {}
    for i, w in enumerate(words):
        first[(w["leaf"], tuple(w["bbox"]))] = i
        if "hyphen" in w:
            second[(w["hyphen"]["leaf"], tuple(w["hyphen"]["bbox"]))] = i

    # words whose reading adds letters that are not on the image
    untrusted = set()
    for i, w in enumerate(words):
        note = (w.get("review") or {}).get("note", "")
        if "cut off" in note or "missed the next" in note:
            untrusted.add(i)
        if w.get("rule") == "review" and " " in (w.get("text") or "").strip():
            untrusted.add(i)  # several printed words read onto one OCR box
        if w.get("rule") == "review" and w.get("text") == "":
            untrusted.add(i)  # second half of a word hyphenated across lines
            j = i - 1         # ... and the word that was completed with it
            while j >= 0 and not (words[j].get("rule") == "review" and words[j].get("text")):
                j -= 1
            if j >= 0:
                untrusted.add(j)

    os.makedirs(os.path.join(a.out_dir, "train"), exist_ok=True)
    os.makedirs(os.path.join(a.out_dir, "eval"), exist_ok=True)
    kept, dropped = [], {}

    def drop(why):
        dropped[why] = dropped.get(why, 0) + 1

    for page in manifest["pages"]:
        if page.get("role") != "text" or (only and page["leaf"] not in only):
            continue
        leaf = page["leaf"]
        data = json.load(open(ensure_local(os.path.join(a.ocr_dir, f"{leaf:04d}.json"))))
        path = image_for(a.scans_dir, page)
        if not path:
            print(f"leaf {leaf}: no image, skipped")
            continue
        img = Image.open(path).convert("L")
        W, H = img.size
        scale = settings["min_width"] / W if settings.get("min_width") and W < settings["min_width"] else 1.0
        for n, line in enumerate(data["lines"]):
            toks, why = [], None
            for t in line["words"]:
                key = (leaf, tuple(t[1:5]))
                if key in first:
                    i, part = first[key], 1
                elif key in second:
                    i, part = second[key], 2
                else:
                    why = "token not in word list"
                    break
                w = words[i]
                if w.get("heading"):
                    why = "heading"
                elif w.get("flags"):
                    why = "flagged word"
                elif i in untrusted:
                    why = "reading not fully on the image"
                elif "hyphen" in w and "text" in w:
                    why = "changed hyphenated word"
                if why:
                    break
                if "hyphen" in w or "text" not in w:
                    toks.append(t[0])  # printed as OCR read it
                elif w["text"]:
                    toks.append(w["text"])
            if why:
                drop(why)
                continue
            text = " ".join(toks).strip()
            if len(text) < 3:
                drop("too short")
                continue
            x0, y0, x1, y1 = line["bbox"]
            box = (max(0, x0 - PAD), max(0, y0 - PAD), min(W, x1 + PAD), min(H, y1 + PAD))
            crop = img.crop(box)
            if scale != 1.0:
                crop = crop.resize((round(crop.width * scale), round(crop.height * scale)), Image.LANCZOS)
            subset = "eval" if leaf in holdout else "train"
            name = f"{leaf:04d}_{n:02d}"
            crop.save(os.path.join(a.out_dir, subset, name + ".png"))
            with open(os.path.join(a.out_dir, subset, name + ".gt.txt"), "w", encoding="utf-8") as f:
                f.write(text + "\n")
            kept.append({"name": name, "set": subset, "leaf": leaf, "bbox": line["bbox"], "text": text})

    save_json(os.path.join(a.out_dir, "lines.json"), {
        "holdout_leaves": sorted(holdout),
        "scale": scale,
        "kept": len(kept),
        "train": sum(1 for k in kept if k["set"] == "train"),
        "eval": sum(1 for k in kept if k["set"] == "eval"),
        "dropped": dropped,
        "lines": kept,
    })
    print(json.dumps({"train": sum(1 for k in kept if k["set"] == "train"),
                      "eval": sum(1 for k in kept if k["set"] == "eval"), "dropped": dropped}))


if __name__ == "__main__":
    main()
