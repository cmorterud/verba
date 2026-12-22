#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Find full stops the OCR read where the page has none, and settle them against the page.

The OCR took specks and the ghost of the type on the back of the leaf for points: "sed statim.
potest", "dicit..", "ex.parte". Three kinds of place are looked at: a point before a small letter
after a word that seldom has one there (so not after "cap." or "Ethic."), two marks in a row, and
a point inside a word. For each, two independent things are asked:

  the page image  what is printed between the word and the next one, by the size, darkness and
                  height on the line of the ink (nothing, a point, a comma, a colon ...)
  the second scan what its OCR has after the same word, where a second copy of the page exists

Both must agree, or the page image alone must be clear where there is no second scan. The answer
goes into sources/<text>/points.json, which summa.py and scg.py apply when they build:
"<leaf>:<x0>:<y0>" of the word -> [as the build has it, as printed, how that is known]:
  "both"  the page image and the second scan      "page"  the page image alone
  "read"  neither settled it, and it was read by eye on the page image (Claude Opus 5.6)
The marks were never chosen from the Latin or from another edition. Tried on 800
places the OCR had right (points, commas, colons, semicolons, and nothing printed), the page
image gave the printed mark at 604, could not tell at 177, and gave another at 19. It never saw a
mark where nothing is printed, and missed a printed one at 7.

usage: python3 tools/aquinas/points.py <summa|scg> [--write]
       lists what the build still has that can be settled; --write adds what is settled to points.json (then run
       tools/rebuild.py). The rest, to be read by eye, goes to /tmp/points-<text>.json.
"""
import collections
import io
import json
import os
import re
import sys
import urllib.request
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import copy_maps  # noqa: E402
import summa  # noqa: E402
from scan_map import IMAGE_BASE  # noqa: E402

ROOT = copy_maps.ROOT
SMALL = re.compile("[a-zæœ]")
END = re.compile(r"([^\W\d_]+)([^\w\s]*)$")
GLUED = re.compile(r"(?<=[^\W\d_]{2})[.,;:]+(?=[^\W\d_]{2})")


def built_parts(text):
    """Every section as the build makes it: [part, leaf, x0, y0, x1, y1], points.json applied.
    The files of the build are put back as they were."""
    sections, settle = [], summa.settle_points

    def note(parts, at):
        settle(parts, at)
        sections.append([[p, t["leaf"], *t["bbox"]] for p, t in zip(parts, at)])
        return parts

    summa.settle_points = note
    if text == "summa":
        cfg = summa.load_config()
        summa.load_fixes()
        book = summa.build_book(cfg)
        for q in book.questions:
            for toks in [q["intro"]] + [t for a in q["arts"] for _, t in a["secs"]]:
                summa.tokens_text(toks)
    else:
        import scg
        cfg = scg.load_config()
        scg.load_reviewed()
        for c in scg.build_book(cfg).chapters:
            for toks in c["paras"]:
                summa.tokens_text(toks)
    return sections


def stops(sections):
    """For each word: how often it is there, and how often with a point before a small letter."""
    seen, stopped = collections.Counter(), collections.Counter()
    for parts in sections:
        for a, b in zip(parts, parts[1:] + [None]):
            seen.update(w.lower() for w in re.findall(r"[^\W\d_]+", a[0]))
            m = re.search(r"([^\W\d_]+)\.+$", a[0])
            if m and b and SMALL.match(b[0]):
                stopped[m[1].lower()] += 1
    return seen, stopped


def candidates(sections):
    seen, stopped = stops(sections)
    for parts in sections:
        for a, b in zip(parts, parts[1:] + [None]):
            m = END.search(a[0])
            if not m:
                continue
            word, marks = m[1].lower(), m[2]
            abbreviated = stopped[word] >= 0.1 * seen[word]
            if b and SMALL.match(b[0]) and marks.strip("»)") == "." and len(word) > 1 and not abbreviated:
                kind = "stop"
            elif re.fullmatch(r"[.,;:]{2}[»)]*", marks) and not (abbreviated and marks[0] == "."):
                kind = "double"
            elif GLUED.search(a[0]):
                kind = "glued"
            else:
                continue
            same_line = b and a[1] == b[1] and abs(a[3] - b[3]) < 30 and b[2] > a[4] - 5
            yield {"kind": kind, "part": a[0], "next": b[0] if b else "", "leaf": a[1], "bbox": a[2:],
                   "next_x": b[2] if same_line else 0}


def pieces(dark):
    """The connected pieces of a black-and-white crop: [x0, y0, x1, y1, pixels]."""
    left, out = set(zip(*(v.tolist() for v in np.nonzero(dark)))), []
    while left:
        todo = [left.pop()]
        got = []
        while todo:
            y, x = todo.pop()
            got.append((y, x))
            for n in [(y + i, x + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]:
                if n in left:
                    left.discard(n)
                    todo.append(n)
        ys, xs = zip(*got)
        out.append((min(xs), min(ys), max(xs) + 1, max(ys) + 1, len(got)))
    return out


def ink(page, bbox, next_x, share):
    """The marks after a word, left to right: (distance from its last letter, top above the
    line, width, height, pixels, darkness). None: the word itself isn't found."""
    x0, y0, x1, y1 = bbox
    left = max(0, x0)
    right = min(next_x + 4, x1 + 110) if next_x else x1 + 34
    crop = page[max(0, y0 - 6):y1 + 14, left:right]
    if crop.size < 50:
        return None
    paper, black = np.percentile(crop, 85), np.percentile(crop, 3)
    if paper - black < 50:
        return None
    found = pieces(crop < paper - share * (paper - black))
    letters = [p for p in found if p[3] - p[1] >= 15 and p[2] - p[0] >= 4 and p[0] + left < x1 - 2]
    if not letters:
        return None
    line = float(np.median([p[3] for p in letters]))
    tall = [p for p in found if p[1] < line - 13 and p[3] > line - 6 and p[3] - p[1] >= 15]
    word = [p for p in tall if p[2] + left <= x1 + 3 and p[2] - p[0] >= 4]
    if not word:
        return None
    last = max(p[2] for p in word)
    until = min([p[0] for p in tall if p[0] >= last] + [crop.shape[1]])
    return sorted((p[0] - last, round(p[1] - line), p[2] - p[0], p[3] - p[1], p[4],
                   float((paper - crop[p[1]:p[3], p[0]:p[2]].min()) / (paper - black)))
                  for p in found
                  if p not in word and last - 2 <= p[0] and p[2] <= until + 1 and p[4] >= 8
                  and not (next_x and p[0] + left >= next_x - 3))


def mark(found):
    """"" nothing printed, the mark printed, or "?"."""
    if found is None:
        return "?"
    dark = [m for m in found if m[5] >= .8]
    dots = [m for m in dark if -12 <= m[1] <= -3 and m[1] + m[3] <= (2 if m[3] < 10 else 1)
            and 5 <= m[2] <= 11 and 5 <= m[3] <= 11 and m[4] >= 24]
    commas = [m for m in dark if -12 <= m[1] <= -1 and m[1] + m[3] >= 2 and 10 <= m[3] <= 20
              and 4 <= m[2] <= 12 and m[4] >= 30]
    low = dots or commas
    if len(dots + commas) > 1:
        return "?"  # two marks: "etc.,"
    if low:
        over = any(-30 <= m[1] <= -14 and 5 <= m[2] <= 11 and 5 <= m[3] <= 11 and m[4] >= 24
                   and m[1] + m[3] <= -8 and abs(m[0] - low[0][0]) <= 6 for m in dark)
        return (":" if over else ".") if dots else (";" if over else ",")
    return "?" if any(m[4] >= 20 and -14 <= m[1] <= 6 for m in dark) else ""


def printed(page, c):
    """The mark on the page image: the same with a light and a strict idea of what is black."""
    light, strict = (mark(ink(page, c["bbox"], c["next_x"], share)) for share in (.42, .65))
    return light if light == strict or light not in ("", "?") and not strict else "?"


def look(job):
    """Both answers for the candidates of one page: [(number, page image, second scan)]."""
    source, leaf, items, copies = job
    url = f"{IMAGE_BASE}{source}/{leaf}.avif"
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=40) as r:
            page = np.asarray(Image.open(io.BytesIO(r.read())).convert("L")).astype(int)
    except OSError:
        page = None
    maps = []
    for copy, leaf_b in copies:
        A, B = copy_maps.page_words(source, leaf), copy_maps.page_words(copy, leaf_b)
        M = copy_maps.fit(A, B) if A and B else None
        if M is not None:
            maps.append((B, M))
    return [(n, "?" if page is None else printed(page, c),
             next((r for r in (second(c, B, M) for B, M in maps) if r is not None), None)) for n, c in items]


def second(c, words, M):
    """The marks the second scan's OCR has after the word; None where it has another word."""
    x0, y0, x1, y1 = c["bbox"]
    X0, Y0 = np.array([x0, y0, 1]) @ M
    X1, Y1 = np.array([x1, y1, 1]) @ M
    height = max(Y1 - Y0, 1)
    line = sorted((w for w in words if abs((w[2] + w[4]) / 2 - (Y0 + Y1) / 2) < height * .55), key=lambda w: w[1])
    over = [i for i, w in enumerate(line) if copy_maps.key(w[0]) and w[1] < X1 and w[3] > X0]
    if not over:
        return None
    i = max(over, key=lambda i: min(X1, line[i][3]) - max(X0, line[i][1]))
    got, end = line[i][0], copy_maps.key(END.search(c["part"])[1])[-3:]
    if end not in copy_maps.key(got):
        return None
    while i + 1 < len(line) and not re.search(r"\w", line[i + 1][0]) and line[i + 1][1] - line[i][3] < 1.2 * height:
        i += 1
        got += line[i][0]
    return re.sub(r"[^.,;:?!—-]", "", re.search(r"\W*$", got)[0])


def settle(c, page, copy):
    """[as printed, how that is known], or None."""
    m = END.search(c["part"])
    marks = re.sub("[»)]", "", m[2])
    if c["kind"] == "glued" or page == "?" or copy not in (None, page):
        return None
    if c["kind"] == "double" and page not in marks or c["kind"] == "double" and not page:
        return None
    if page == marks:
        return None
    closing = "".join(ch for ch in m[2] if ch in "»)")
    return [c["part"][:m.start(2)] + page + closing, "page" if copy is None else "both"]


def main():
    text = sys.argv[1]
    source = copy_maps.TEXTS[text]["primary"]
    for s in [source, *copy_maps.TEXTS[text]["copies"]]:
        copy_maps.fetch_bulk(os.path.join(ROOT, "ocr", s))
    with open(copy_maps.PAIRS, encoding="utf-8") as f:
        pairs = json.load(f)[source]
    found = list(candidates(built_parts(text)))
    pages = collections.defaultdict(list)
    for n, c in enumerate(found):
        pages[c["leaf"]].append((n, c))
    jobs = [(source, leaf, items, [(copy, p[str(leaf)]) for copy, p in pairs.items() if str(leaf) in p])
            for leaf, items in pages.items()]
    settled, left = {}, []
    with ProcessPoolExecutor() as pool:
        for answers in pool.map(look, jobs, chunksize=4):
            for n, page, copy in answers:
                c = found[n]
                fix = settle(c, page, copy)
                if fix:
                    settled[f"{c['leaf']}:{c['bbox'][0]}:{c['bbox'][1]}"] = [c["part"], *fix]
                else:
                    left.append({**c, "page": page, "second": copy})
    print(f"{text}: {len(found)} places, {len(settled)} settled, {len(left)} left")
    with open(f"/tmp/points-{text}.json", "w", encoding="utf-8") as f:
        json.dump(left, f, ensure_ascii=False, indent=1)
    for k, v in settled.items():
        print(k, *v, sep="\t")
    if "--write" in sys.argv:
        points = {**summa.POINTS, **settled}
        rows = [f'"{k}": ' + json.dumps(points[k], ensure_ascii=False)
                for k in sorted(points, key=lambda k: [int(v) for v in k.split(":")])]
        with open(os.path.join(ROOT, "sources", source, "points.json"), "w", encoding="utf-8") as f:
            f.write("{\n" + ",\n".join(rows) + "\n}\n")


if __name__ == "__main__":
    main()
