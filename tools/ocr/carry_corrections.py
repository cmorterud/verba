#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Carry readings recorded on one scan to another scan of the same printed text.

A reading in sources/<from>/corrections.json belongs to a word's place on a page of the
<from> scan. crosscheck.py lines the two scans' OCR up word for word and writes the pairs
(crosscheck-words.json); for each reading, this finds the word it was recorded on and the
word at the same place in the <to> scan, and writes the reading there, in
sources/<to>/corrections.json, keeping who made it and adding where it came from:

  "carried_from": {"source", "leaf", "bbox", "ocr"}   the original place on the <from> scan
  "carried_by":   this tool and the cross-check it used

A reading is carried only where it plainly applies to the other scan's word:
  - the other scan's OCR read the word the same way (the same fix applies), or
  - it already reads what the reading says (kept as a check by a person), or
  - the reading is one word and the other scan's OCR is a different misreading of it
    (close in spelling), at the place where the first scan had the word the reading fixed.
Others, such as words run together on one scan and read apart on the other, are listed
for review, not guessed.

Only for scans of the same text with the same words (two copies of an edition, or two
printings from the same plates), where a reading of one page is a reading of the other.
Readings already in <to>'s file are kept; a reading is not carried twice. Readings whose
word has no partner (the two OCR passes disagree about the words around it) are listed,
not guessed.

usage: python3 tools/ocr/carry_corrections.py <from-id> <to-id> <crosscheck-words.json>
"""
import difflib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from common import norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402


def overlap(a, b):
    """Intersection over the smaller box: 1 when one box holds the other."""
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0.0
    small = min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
    return w * h / max(1, small)


def main(src, dst, pairs_path):
    with open(ensure_local(pairs_path), encoding="utf-8") as f:
        data = json.load(f)
    if data.get("first") != src or data.get("second") != dst:
        sys.exit(f"{pairs_path} pairs {data.get('first')} -> {data.get('second')}, not {src} -> {dst}")
    by_leaf = {}
    for leaf_a, box_a, text_a, leaf_b, box_b, text_b in data["pairs"]:
        by_leaf.setdefault(leaf_a, []).append((box_a, text_a, leaf_b, box_b, text_b))

    with open(os.path.join("sources", src, "corrections.json"), encoding="utf-8") as f:
        readings = json.load(f)
    out_path = os.path.join("sources", dst, "corrections.json")
    existing = []
    if os.path.exists(out_path):
        with open(out_path, encoding="utf-8") as f:
            existing = json.load(f)
    seen = {(c["carried_from"]["leaf"], tuple(c["carried_from"]["bbox"])) for c in existing if c.get("carried_from")}

    carried, unmatched = {}, []
    for k, r in enumerate(readings):
        if (r["leaf"], tuple(r["bbox"])) in seen:
            continue
        best = max(by_leaf.get(r["leaf"], []), key=lambda p: overlap(r["bbox"], p[0]), default=None)
        if best is None or overlap(r["bbox"], best[0]) < 0.5:
            unmatched.append(r)
            continue
        _, text_a, leaf_b, box_b, text_b = best
        nb, nr, no = norm_token(text_b), norm_token(r["reading"]), norm_token(r["ocr"])
        same_misreading = nb == no
        already_right = nb == nr
        close = (nr and " " not in r["reading"].strip() and norm_token(text_a) == no
                 and difflib.SequenceMatcher(None, nb, nr).ratio() >= 0.75)
        if not (same_misreading or already_right or close):
            unmatched.append(r)
            continue
        c = {"leaf": leaf_b, "bbox": box_b, "ocr": text_b, "reading": r["reading"]}
        if r.get("note"):
            c["note"] = r["note"]
        c["by"] = r["by"]
        c["carried_from"] = {"source": src, "leaf": r["leaf"], "bbox": r["bbox"], "ocr": r["ocr"]}
        if r.get("supplied"):
            # not visible on the first scan; this scan has its own image of the word, so a
            # person should confirm it here before it counts as read from this page
            c["carried_from"]["supplied"] = True
            c["supplied"] = True
        c["carried_by"] = (f"tools/ocr/carry_corrections.py, from the word-by-word cross-check of {src} "
                           f"and {dst} (same text, same words)")
        carried[k] = c

    # a word split across two lines is fixed by two readings: the first half gets the whole
    # word, the second half "". Carry both or neither, or the other scan gets half a fix.
    for k, r in enumerate(readings):
        if r["reading"] == "" and k > 0 and (k in carried) != (k - 1 in carried):
            for j in (k - 1, k):
                if j in carried:
                    unmatched.append(readings[j])
                    del carried[j]
    carried = [carried[k] for k in sorted(carried)]
    save_json(out_path, existing + carried)
    print(f"carried {len(carried)} of {len(readings)} readings from {src} to {dst}; "
          f"{len(unmatched)} not carried (no partner word, or the two scans' OCR differ there in a way "
          f"that needs a person):")
    for r in unmatched:
        print(f"  leaf {r['leaf']} {r['bbox']}: {r['ocr']!r} -> {r['reading']!r}")
    return unmatched


if __name__ == "__main__":
    main(*sys.argv[1:4])
