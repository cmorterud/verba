#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Read again the lines of Thomas's text that the OCR of the Summa contra Gentiles skipped.

Tesseract's page layout sometimes leaves out a whole line: most often the first line of a
chapter, beside the big ornamented initial, and now and then a line in the middle of a
column. Such a place shows as a blank in the column: the space between two of Thomas's
lines (or between a chapter's title and its first line) is a line or more taller than the
type leaves. This finds those places and reads each again from a crop of the page image,
one column wide, with the same OCR model (Tesseract, --psm 6), so the new words keep their
boxes on the page.

  python3 tools/aquinas/scg_reread.py find   -> ocr/aquinas-scg/reread-places.json
  python3 tools/aquinas/scg_reread.py read   -> sources/aquinas-scg/reread.json
        (needs tesseract and the model named in sources/aquinas-scg/model.json in
        $TESSDATA_PREFIX or --tessdata <dir>; fetches the crops from iiif.archive.org)

scg.py adds the lines in reread.json to their pages before anything else, and logs each of
their words with the rule "reread".
"""
import concurrent.futures
import csv
import io
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import scg  # noqa: E402
from summa_layout import line_text  # noqa: E402

PLACES = os.path.join(scg.OCR, "reread-places.json")
OUT = os.path.join(scg.SRC, "reread.json")
WS_LINE = 38      # px (scaled) of blank between two lines that means a line is missing
WS_TITLE = 95     # between a title or heading and the first line under it


def cmd_find():
    os.environ["SCG_NO_REREAD"] = "1"
    cfg = scg.load_config()
    rep = defaultdict(list)
    places = []
    for st in cfg["stretches"]:
        by_page = defaultdict(list)
        scale = {}
        for leaf, line, what, bounds, sc in scg.walk(st, rep):
            if line.get("missed"):
                continue
            by_page[leaf].append((line, what, bounds))
            scale[leaf] = sc
        for leaf, rows in by_page.items():
            bounds = rows[0][2]
            for blk in ("left", "right"):
                if blk not in bounds:
                    continue
                col = [(l, w) for l, w, _ in rows if (l.get("block") == blk or l.get("block") in ("full", None))
                       and (w != "skip" or l["bbox"][2] - l["bbox"][0] > 600)]
                col.sort(key=lambda x: x[0]["bbox"][1])
                for (a, wa), (b, wb) in zip(col, col[1:]):
                    if wb != "thomas" or b.get("block") != blk:
                        continue
                    ws = (b["bbox"][1] - a["bbox"][3]) * scale[leaf]
                    if (wa == "thomas" and ws > WS_LINE) or (wa in ("title", "caput", "heading", "skip") and ws > WS_TITLE):
                        x0, x1 = bounds[blk]
                        places.append({"leaf": leaf, "block": blk, "after": wa,
                                       "box": [int(x0) - 15, a["bbox"][3] + 2, int(x1) + 15, b["bbox"][1] - 2],
                                       "above": line_text(a)[:60], "below": line_text(b)[:60]})
    with open(PLACES, "w", encoding="utf-8") as f:
        json.dump(places, f, ensure_ascii=False, indent=0)
    print(len(places), "places ->", PLACES)


def iiif_url(leaf, box):
    with open(os.path.join(scg.SRC, "scan-manifest.json"), encoding="utf-8") as f:
        items = json.load(f)["scan"]["items"]
    item = items[leaf // 10000]["identifier"]
    x0, y0, x1, y1 = box
    return f"https://iiif.archive.org/iiif/{urllib.parse.quote(item + '$' + str(leaf % 10000))}/" \
           f"{x0},{y0},{x1 - x0},{y1 - y0}/full/0/default.jpg"


def fetch(url, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "verba-ocr/1.0"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except Exception:
            time.sleep(3 * (k + 1))
    return None


def ocr_crop(data, box, tessdata, lang):
    with tempfile.NamedTemporaryFile(suffix=".jpg") as f:
        f.write(data)
        f.flush()
        try:
            out = subprocess.run(["tesseract", f.name, "-", "--psm", "6", "--tessdata-dir", tessdata, "-l", lang,
                                  "-c", "tessedit_create_tsv=1"], capture_output=True, text=True, timeout=120,
                                 env=dict(os.environ, OMP_THREAD_LIMIT="1")).stdout
        except subprocess.TimeoutExpired:
            return []
    lines = defaultdict(list)
    for row in csv.DictReader(io.StringIO(out), delimiter="\t", quoting=csv.QUOTE_NONE):
        if row.get("level") != "5" or not (row.get("text") or "").strip():
            continue
        x0 = box[0] + int(row["left"])
        y0 = box[1] + int(row["top"])
        w = [row["text"], x0, y0, x0 + int(row["width"]), y0 + int(row["height"]), int(float(row["conf"]))]
        lines[(row["block_num"], row["par_num"], row["line_num"])].append(w)
    out = []
    for ws in lines.values():
        out.append({"bbox": [min(w[1] for w in ws), min(w[2] for w in ws), max(w[3] for w in ws), max(w[4] for w in ws)],
                    "words": ws})
    return out


def cmd_read(tessdata):
    with open(PLACES, encoding="utf-8") as f:
        places = json.load(f)
    with open(os.path.join(scg.SRC, "model.json"), encoding="utf-8") as f:
        model = json.load(f)

    def one(p):
        data = fetch(iiif_url(p["leaf"], p["box"]))
        if data is None:
            return p, None
        return p, ocr_crop(data, p["box"], tessdata, model["lang"])

    out = defaultdict(list)
    failed = 0
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        for p, lines in ex.map(one, places):
            if lines is None:
                failed += 1
                continue
            for l in lines:
                # only lines with two confidently read words of three letters or more: not
                # specks, rules, ornaments or numerals
                if sum(1 for w in l["words"] if sum(c.isalpha() for c in w[0]) >= 3 and w[5] >= 75) >= 2:
                    out[str(p["leaf"])].append(l)
    doc = {"about": "Lines of Thomas's text that the OCR of the page skipped, read again from a crop of the "
                    "page image (tools/aquinas/scg_reread.py; Tesseract --psm 6, model " + model["release_tag"] +
                    "). Boxes are in the page's pixels. scg.py adds them to their pages.",
           "pages": dict(sorted(out.items(), key=lambda kv: int(kv[0])))}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print(sum(len(v) for v in out.values()), "lines on", len(out), "pages ->", OUT, "; failed crops:", failed)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if sys.argv[1] == "find":
        cmd_find()
    elif sys.argv[1] == "read":
        td = sys.argv[sys.argv.index("--tessdata") + 1] if "--tessdata" in sys.argv else os.environ.get("TESSDATA_PREFIX", "")
        cmd_read(td)
    else:
        sys.exit(__doc__)
