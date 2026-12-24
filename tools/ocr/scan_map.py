#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Map every word of the site's text to the place on each scan it was read from.

The reader's word popup uses these maps to show the printed word: a crop of the scan
page around it, with the word boxed, and a link to the whole page at the library.

For each text (today the Confessions) and each scan of it, this lines up the site's
words with the OCR words (ignoring case, punctuation, i/j, u/v and ligatures) and writes:

  <text-dir>/scan/index.json        the scans, primary first: edition, library item,
                                    where the web copies of the pages are, and for each
                                    page its size and text column (for cropping)
  <text-dir>/scan/<source>/<book>.json
                                    for each paragraph of the book, one entry per word,
                                    in the order the reader shows the words:
                                      0                                 not found on this scan
                                      [leaf, x0, y0, x1, y1]            found, and it agrees
                                      [leaf, x0, y0, x1, y1, reading]   the scan reads it differently
                                      [..., reading or 0, [ocr, rule]]  Tesseract read `ocr`, and
                                                                         the logged `rule` fixed it
Paragraph keys match the reader: "sum" (book summary), "t<chapter>" (chapter title),
and "<section>" for each numbered section.

When the site's text is built from a scan's OCR (tools/ocr/site_text.py, marked "exact" in
TEXTS), site_text.py writes that scan's files with every word on its own place, and this
script keeps them as they are; only the other scans are lined up here. The Vulgate and
other texts add a TEXTS entry.

usage: python3 tools/ocr/scan_map.py [text ...]      (default: every text in TEXTS)
"""
import difflib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))

# Where the bucket's web/ folder is served (a public R2 URL or a custom domain, no
# trailing slash after "web/"). Until it is set, the reader links to the pages at the
# library instead of showing them.
IMAGE_BASE = "https://scans.verbalatin.org/web/"

# A page in the Internet Archive's book reader. "leaf" counts as the page image files do; the
# reader's own "n" numbers skip leaves it doesn't show (often leaf 0), so they come out a page or
# more late. The page goes after a "#": from /details/<item>/page/... the reader drops it for some
# items (the 1914 Vulgate) and opens the book at its cover.
PAGE_URL = "https://archive.org/details/{item}#page/leaf{leaf}/mode/1up"


def page_numbers(item):
    """The page numbers printed in an Archive item, as sources/page-numbers.json has them."""
    with open(os.path.join(ROOT, "sources", "page-numbers.json"), encoding="utf-8") as f:
        return json.load(f)["items"].get(item, [])


# Each text: its folder on the site, and its scans, primary (the printing the site's text
# is checked against) first. "manifest" is relative to sources/<id>/.
TEXTS = {
    "confessions": {
        "dir": "confessions",
        "scans": [
            {"id": "confessions-1837", "role": "primary", "manifest": "manifest.json", "exact": True},
            {"id": "confessions", "role": "cross-check", "manifest": "manifest.json"},
        ],
    },
    # the Vulgate's text is built from the first scan (tools/ocr/bible_text.py); the second
    # copy has the same pages two leaves earlier
    "bible": {
        "dir": "bible",
        "scans": [
            {"id": "vulgate", "role": "primary", "manifest": "scan-manifest.json", "exact": True},
            {"id": "vulgate-1914b", "role": "cross-check", "manifest": "manifest.json", "leaf_offset": -2},
        ],
    },
}

# The reader's tokenizer (index.html, verseHTML): labels in <...> are not words, and a
# word is a run of letters. Python's [^\W\d_] is the same set as JavaScript's \p{L}.
TAG = re.compile(r"<[^>]+>")
WORD = re.compile(r"[^\W\d_]+")


def site_words(text):
    return WORD.findall(TAG.sub(" ", text or ""))


def book_paragraphs(book):
    """(key, words) in reading order, keyed the way the reader keys its paragraphs: verses
    as "chapter:verse" in the Vulgate."""
    if "ch" in book:
        return [(f"{c}:{v}", site_words(t)) for c, vs in enumerate(book["ch"], 1) for v, t in vs]
    out = [("sum", site_words(book.get("summary", "")))]
    for cap in book["caps"]:
        out.append((f"t{cap['n']}", site_words(cap.get("title", ""))))
        for num, text in cap["secs"]:
            out.append((str(num), site_words(text)))
    return out


def ocr_words(ocr_dir, leaves):
    """Words read from the scan in reading order: (normalized, reading, word record)."""
    with open(ensure_local(os.path.join(ocr_dir, "words.json")), encoding="utf-8") as f:
        data = json.load(f)
    out = []
    for w in data["words"]:
        if w.get("heading") or not leaves[0] <= w["leaf"] <= leaves[1]:
            continue
        for part in w.get("text", w["ocr"]).split():
            n = norm_token(part)
            if n:
                out.append((n, part, w))
    return out


def entry(rec, reading=None):
    e = [rec["leaf"], *rec["bbox"]]
    fix = [rec["ocr"], rec["rule"]] if rec.get("rule") else None
    if reading is not None or fix:
        e.append(re.sub(r"[^\w]+$|^[^\w]+", "", reading) if reading is not None else 0)
    if fix:
        e.append(fix)
    return e


def map_book(paragraphs, ocr):
    flat = [(key, i, norm_token(w)) for key, words in paragraphs for i, w in enumerate(words)]
    out = {key: [0] * len(words) for key, words in paragraphs}
    sm = difflib.SequenceMatcher(None, [t[2] for t in flat], [t[0] for t in ocr], autojunk=False)
    found = 0
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                key, i, _ = flat[i1 + k]
                out[key][i] = entry(ocr[j1 + k][2])
                found += 1
        elif op == "replace" and i2 - i1 == j2 - j1:
            # word for word, but the scan reads them differently: show the scan's reading
            for k in range(i2 - i1):
                key, i, _ = flat[i1 + k]
                out[key][i] = entry(ocr[j1 + k][2], ocr[j1 + k][1])
                found += 1
    return out, found, len(flat)


def page_info(ocr_dir, leaf):
    """Page size and the text column's left and right edge, for cropping around a word."""
    with open(ensure_local(os.path.join(ocr_dir, f"{leaf:04d}.json")), encoding="utf-8") as f:
        page = json.load(f)
    xs = sorted(b for line in page["lines"] for b in (line["bbox"][0], line["bbox"][2]))
    # the middle 90% of line edges, so a stray mark at the margin doesn't widen the crop
    lo = xs[len(xs) // 20] if xs else 0
    hi = xs[-1 - len(xs) // 20] if xs else page["size"][0]
    return [*page["size"], lo, hi]


def build(text_id):
    spec = TEXTS[text_id]
    text_dir = os.path.join(ROOT, spec["dir"])
    with open(os.path.join(text_dir, "books.json"), encoding="utf-8") as f:
        books = [b["id"] for b in json.load(f)]
    index = {"text": text_id, "image_base": IMAGE_BASE, "scans": []}
    for scan in spec["scans"]:
        sid = scan["id"]
        with open(os.path.join(ROOT, "sources", sid, scan["manifest"]), encoding="utf-8") as f:
            manifest = json.load(f)
        ocr_dir = os.path.join(ROOT, "ocr", sid)
        ranges = {c["text"]: c["leaves"] for c in manifest.get("compare", [])}
        used = set()
        stats = {}
        for bid in books:
            rel = f"{spec['dir']}/{bid}.json"
            if rel not in ranges and "leaf_offset" in scan:
                # the pages of the book on the primary scan, moved to this copy's leaves
                prim = os.path.join(text_dir, "scan", spec["scans"][0]["id"], f"{bid}.json")
                with open(prim, encoding="utf-8") as f:
                    leaves = [e[0] for v in json.load(f)["words"].values() for e in v if e]
                if leaves:
                    ranges[rel] = [min(leaves) + scan["leaf_offset"] - 1, max(leaves) + scan["leaf_offset"] + 1]
            if rel not in ranges and not scan.get("exact"):
                continue
            with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
                book = json.load(f)
            out = os.path.join(text_dir, "scan", sid, f"{bid}.json")
            if scan.get("exact"):
                # written by site_text.py from the same OCR the text was built from
                with open(out, encoding="utf-8") as f:
                    paras = json.load(f)["words"]
                total = sum(len(v) for v in paras.values())
                found = sum(1 for v in paras.values() for e in v if e)
            else:
                ocr = ocr_words(ocr_dir, ranges[rel])
                paras, found, total = map_book(book_paragraphs(book), ocr)
                os.makedirs(os.path.join(text_dir, "scan", sid), exist_ok=True)
                save_json(out, {"source": sid, "book": bid, "words": paras}, indent=None)
            used.update(e[0] for words in paras.values() for e in words if e)
            stats[bid] = round(found / total, 4) if total else 0
            print(f"{sid} book {bid}: {found}/{total} words placed ({stats[bid]:.1%})")
        ed, sc = manifest["edition"], manifest["scan"]
        if "items" in sc:  # a manifest of the shape the Vulgate's have
            sc = {"repository": sc["repository"], **sc["items"][0]}
        files = {p["leaf"]: p["file"] for p in manifest["pages"]}
        index["scans"].append({
            "id": sid,
            "role": scan["role"],
            "cite": f"{ed['place'].replace(' (', ': ').rstrip(')')}, {ed['year']}",
            "title": ed["title"],
            "library": sc["repository"],
            "item": sc["identifier"],
            "item_url": sc["item_url"],
            "digitized_by": sc.get("digitized_by"),
            "page_url": PAGE_URL,
            "page_numbers": page_numbers(sc["identifier"]),
            # web copies of the page images in the R2 bucket (tools/mirror/web_pages.py)
            "image": f"{sid}/{{leaf}}.avif",
            "placed": stats,
            "pages": {str(leaf): page_info(ocr_dir, leaf) for leaf in sorted(used) if leaf in files},
        })
    save_json(os.path.join(text_dir, "scan", "index.json"), index, indent=None)


if __name__ == "__main__":
    for t in sys.argv[1:] or list(TEXTS):
        build(t)
