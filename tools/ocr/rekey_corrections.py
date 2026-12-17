#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Move the readings in sources/<id>/corrections.json onto a new OCR pass of the same scan.

A reading belongs to a place on a page. A new OCR model reads the same pages, but it draws
its word boxes a little differently, and it can split or join words differently.
build_words.js matches a reading to a word by its box, so after a new model
some readings no longer find their word, and a small box can be matched to a large word
that only contains it. This tool finds, for each reading, the words of the new pass
(ocr/<id>/words.json) at its place and records the reading on them:

  - one new word covers the old box: the reading moves to it;
  - several new words lie in the old box: a reading of as many words as boxes is
    split across them in order; a reading of one word goes on the word that reads
    most like it, and the others get "" (part of it, or a margin note) ;
  - a "" reading (not Scripture text) goes on every new word that lies in the old box.

Each moved reading keeps who read it and its note, and records where it was first read:
  "rekeyed_from": {"bbox", "ocr"}
Readings with no new word at their place are dropped and listed in
ocr/<id>/rekeyed-corrections.md: the new pass no longer has a word there (often a
speck or a footnote letter the new model no longer reads), so there is nothing to correct.

usage: python3 tools/ocr/rekey_corrections.py <id>     (after the new pass's words.json)
"""
import collections
import difflib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bulk import ensure_local  # noqa: E402


def area(b):
    return max(1, (b[2] - b[0]) * (b[3] - b[1]))


def inter(a, b):
    ix = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    return ix * iy


def letters(s):
    return re.sub(r"[^\w]", "", s.lower())


def main():
    sid = sys.argv[1]
    cpath = f"sources/{sid}/corrections.json"
    corr = json.load(open(cpath))
    words = json.load(open(ensure_local(f"ocr/{sid}/words.json")))["words"]
    by_leaf = collections.defaultdict(list)
    for w in words:
        if not w.get("merged"):
            by_leaf[w["leaf"]].append(w)
    exact = {(w["leaf"], tuple(w["bbox"]), w["ocr"]) for w in words}

    out, dropped, moved = {}, [], 0
    def put(w, k, reading):
        prev = out.get((w["leaf"], tuple(w["bbox"])))
        if prev and prev["reading"] and not reading:
            return  # a reading of the word wins over striking part of it out
        e = {"leaf": w["leaf"], "bbox": w["bbox"], "ocr": w["ocr"], "reading": reading}
        for f in ("by", "note", "dispute", "carried_from", "carried_by"):
            if f in k:
                e[f] = k[f]
        e["rekeyed_from"] = k.get("rekeyed_from") or {"bbox": k["bbox"], "ocr": k["ocr"]}
        out[(w["leaf"], tuple(w["bbox"]))] = e

    for k in corr:
        key = (k["leaf"], tuple(k["bbox"]), k["ocr"])
        if key in exact:  # the new pass has the same word in the same box
            out[(k["leaf"], tuple(k["bbox"]))] = k
            continue
        old = k["bbox"]
        near = [w for w in by_leaf[k["leaf"]] if inter(old, w["bbox"]) > 0]
        # new words that lie mostly in the old box, and the one that covers it best
        inside = [w for w in near if inter(old, w["bbox"]) / area(w["bbox"]) >= 0.6]
        cover = [w for w in near if inter(old, w["bbox"]) / area(old) >= 0.6]
        if not inside and cover:
            w = max(cover, key=lambda w: inter(old, w["bbox"]) / area(w["bbox"]))
            if inter(old, w["bbox"]) / area(w["bbox"]) >= 0.3:
                inside = [w]
        inside.sort(key=lambda w: (w["bbox"][1] // 40, w["bbox"][0]))
        if not inside:
            dropped.append(k)
            continue
        moved += 1
        r = k["reading"]
        toks = r.split()
        if r == "":
            # only words no bigger than what was struck out: a new word that also holds
            # letters next to it (a word the old pass read in two) is not struck out
            inside = [w for w in inside if area(w["bbox"]) <= 1.3 * area(old)]
            if not inside:
                moved -= 1
                dropped.append(k)
            for w in inside:
                put(w, k, "")
        elif len(inside) == 1:
            put(inside[0], k, r)
        elif len(toks) == len(inside):
            for w, t in zip(inside, toks):
                put(w, k, t)
        else:
            best = max(inside, key=lambda w: difflib.SequenceMatcher(None, letters(w["ocr"]), letters(r)).ratio())
            for w in inside:
                put(w, k, r if w is best else "")

    new = sorted(out.values(), key=lambda e: (e["leaf"], e["bbox"][1], e["bbox"][0]))
    with open(cpath, "w", encoding="utf-8") as f:
        f.write(json.dumps(new, ensure_ascii=False, indent=1) + "\n")
    rep = [f"# Readings moved to a new OCR pass ({sid})", "",
           f"- Readings before: {len(corr)}; after: {len(new)}",
           f"- Moved onto new word boxes: {moved}",
           f"- Dropped, no word of the new pass at their place: {len(dropped)}", "",
           "| Leaf | Box | OCR then | Reading | By |", "| ---: | --- | --- | --- | --- |"]
    for k in dropped:
        rep.append(f"| {k['leaf']} | {k['bbox']} | `{k['ocr']}` | `{k['reading']}` | {k.get('by', '')} |")
    with open(f"ocr/{sid}/rekeyed-corrections.md", "w", encoding="utf-8") as f:
        f.write("\n".join(rep) + "\n")
    print(json.dumps({"before": len(corr), "after": len(new), "moved": moved, "dropped": len(dropped)}))


if __name__ == "__main__":
    main()
