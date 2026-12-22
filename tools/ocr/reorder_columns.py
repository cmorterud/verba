#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Put the OCR of two-column pages back into reading order.

Tesseract's automatic layout sometimes reads a two-column page straight across, so one
"line" holds the end of a left-column line and the start of the right-column line beside
it (seen on the Leonine Summa, where a printed rule between the columns comes out as "|").
This works on the OCR page files only (word boxes), so it can be run again at any time
without reading the images again:

  1. Find the gutter: the x between 35% and 65% of the page width that the fewest words
     cover (counting every word on the page; a lone "|" from the printed rule is ignored).
  2. Split every line at the gutter. A line with a word that straddles the gutter, or
     whose words run across it with no more than a word space between them and no printed
     rule, is a full-width line (a heading, a title); its words stay together.
  3. Words in the outer margins (left of the left column's text, right of the right
     column's), with a clear gap before the column text, are marginal notes: they become
     lines of their own, marked "margin-left" / "margin-right".
  4. Reading order: top to bottom, a full-width line or a blank band across both columns
     (as above the editors' notes at the foot of the page) ends a section; within a
     section, all of the left column (with its margin notes) comes before all of the right.

Each line gets "block": "full", "left", "right", "margin-left" or "margin-right", and the
page gets "layout": {"gutter": x, "by": "tools/ocr/reorder_columns.py"}. A page with no
gutter (one column) is left as it is, with "layout": {"gutter": null}. Pages already done
are skipped unless --force (running it again on its own output gives the same order).
The "|" words of the printed rule are dropped (they are not text).

usage: python3 tools/ocr/reorder_columns.py <ocr-dir> [--force]
"""
import glob
import json
import os
import sys

RULE_CHARS = set("|!l1I[]")


def is_rule(w, gutter, tol):
    return w[0] and set(w[0]) <= RULE_CHARS and len(w[0]) <= 2 and abs((w[1] + w[3]) / 2 - gutter) < tol


def find_gutter(page):
    width = page["size"][0]
    cover = [0] * (width + 1)
    words = [w for line in page["lines"] for w in line["words"]]
    if len(words) < 80:
        return None
    for w in words:
        if set(w[0]) <= RULE_CHARS and len(w[0]) <= 2:
            continue
        for x in range(max(0, w[1]), min(width, w[3])):
            cover[x] += 1
    lo, hi = int(width * 0.35), int(width * 0.65)
    step = max(1, width // 400)
    best = min(range(lo, hi, step), key=lambda x: sum(cover[x - step:x + step + 1]))
    # require a real valley: far fewer words cross it than cross the columns' middles
    left_mid = max(cover[int(width * 0.2):int(width * 0.3)] or [0])
    right_mid = max(cover[int(width * 0.7):int(width * 0.8)] or [0])
    if min(left_mid, right_mid) < 10 or cover[best] > 0.15 * min(left_mid, right_mid):
        return None
    return best


def line_of(words, block):
    return {"bbox": [min(w[1] for w in words), min(w[2] for w in words),
                     max(w[3] for w in words), max(w[4] for w in words)],
            "words": words, "block": block}


def reorder(page, gutter=None, is_full=None, bands=True):
    """Put the page's lines in reading order (in place). gutter: the x between the columns,
    when the caller knows it better than find_gutter (which wants a clear valley, and
    finds none on some pages where a wide heading or an initial crosses the gutter).
    is_full(words): whether a line that runs across the gutter really is set across the
    page (a heading); if it says no, the line is split at the gutter like any other.
    bands: whether a blank band across the page ends the section above it (not so in a book
    whose headings are set within the columns: there two gaps only happen to be level)."""
    g = gutter if gutter is not None else find_gutter(page)
    if g is None:
        page["layout"] = {"gutter": None, "by": "tools/ocr/reorder_columns.py"}
        return page
    tol = page["size"][0] * 0.02
    parts = []  # (y, block, words)
    word_gap = page["size"][0] * 0.012
    for line in page["lines"]:
        ruled = any(is_rule(w, g, tol) for w in line["words"])
        words = [w for w in line["words"] if not is_rule(w, g, tol)]
        if not words:
            continue
        if any(w[1] < g - tol / 2 and w[3] > g + tol / 2 for w in words) and (is_full is None or is_full(words)):
            parts.append(("full", words))
            continue
        left = [w for w in words if (w[1] + w[3]) / 2 < g]
        right = [w for w in words if (w[1] + w[3]) / 2 >= g]
        if left and right and not ruled and min(w[1] for w in right) - max(w[3] for w in left) < word_gap \
                and (is_full is None or is_full(words)):
            parts.append(("full", words))  # e.g. a centered heading with a word space at the gutter
            continue
        if left:
            parts.append(("left", left))
        if right:
            parts.append(("right", right))
    # column text edges: where most column lines start (left) and end (right)
    lefts = sorted(min(w[1] for w in ws) for b, ws in parts if b == "left")
    rights = sorted(max(w[3] for w in ws) for b, ws in parts if b == "right")
    gap = page["size"][0] * 0.012
    out = []
    for block, words in parts:
        if block == "left" and len(lefts) >= 5:
            edge = lefts[len(lefts) // 4]
            m = [w for w in words if w[3] < edge - gap]
            if m:
                out.append(("margin-left", m))
                words = [w for w in words if w not in m]
        if block == "right" and len(rights) >= 5:
            edge = rights[len(rights) * 3 // 4]
            m = [w for w in words if w[1] > edge + gap]
            if m:
                out.append(("margin-right", m))
                words = [w for w in words if w not in m]
        if words:
            out.append((block, words))
    # reading order: sections split by full-width lines; left column, then right column
    out.sort(key=lambda p: min(w[2] for w in p[1]))
    heights = sorted(max(w[4] for w in ws) - min(w[2] for w in ws) for _, ws in out)
    blank = 0.6 * heights[len(heights) // 2] if heights else 0
    order = {"left": 0, "margin-left": 1, "right": 2, "margin-right": 3}
    lines, section = [], []

    def flush():
        section.sort(key=lambda p: (order[p[0]], min(w[2] for w in p[1])))
        lines.extend(line_of(sorted(ws, key=lambda w: w[1]), b) for b, ws in section)
        section.clear()

    bottom = None
    for block, words in out:
        top = min(w[2] for w in words)
        if bands and bottom is not None and top - bottom > blank:
            flush()  # a blank band across the page
        bottom = max(bottom or 0, max(w[4] for w in words))
        if block == "full":
            flush()
            lines.append(line_of(sorted(words, key=lambda w: w[1]), "full"))
        else:
            section.append((block, words))
    flush()
    page["lines"] = lines
    page["layout"] = {"gutter": g, "by": "tools/ocr/reorder_columns.py"}
    return page


def main(ocr_dir, force=False):
    done = two = 0
    for path in sorted(glob.glob(os.path.join(ocr_dir, "[0-9]*.json"))):
        with open(path, encoding="utf-8") as f:
            page = json.load(f)
        if "layout" in page and not force:
            continue
        reorder(page)
        done += 1
        two += page["layout"]["gutter"] is not None
        with open(path, "w", encoding="utf-8") as f:
            json.dump(page, f, ensure_ascii=False)
            f.write("\n")
    print(f"{done} pages put in reading order ({two} with two columns)")


if __name__ == "__main__":
    main(sys.argv[1], "--force" in sys.argv[2:])
