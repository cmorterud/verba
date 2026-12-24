#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Place every word of the site's Summa and Contra Gentiles on the other scanned copies too.

The reader's word popup shows where a word was printed: a crop of the main scan (the
exact maps summa.py and scg.py write), then the same spot on every other scanned copy of
that volume. This writes the other copies' maps. Copies of one printing carry the same
text on the same pages, so instead of aligning the text again, each page of the main scan
is paired with its page on the copy (the page pairs of tools/aquinas/compare_copies.py,
kept in sources/aquinas/copy-pairs.json) and an affine map from one page to the other is
fitted on the words printed once on both pages (outliers dropped; as in copy2_words.py).
Each site word's box on the main scan is carried over, and the copy's OCR words that
overlap it are the copy's reading there.

Writes <text>/scan/<copy>/<book>.json in the scan_map.py format (0 where the copy has no
paired page or no word there; [leaf, x0, y0, x1, y1] where it agrees; a sixth item, the
copy's reading, where the letters differ) and adds each copy to <text>/scan/index.json
after the main scan, with its volumes. A copy covers only the volumes it has: tomes with
no second copy have no entry, and the popup leaves the copy out there.

usage: python3 tools/aquinas/copy_maps.py [summa|scg ...]
       (after summa.py / scg.py build, which rewrite index.json; page files come from
       the Releases through tools/ocr/bulk.py)
       python3 tools/aquinas/copy_maps.py pairs <crosscheck.json[.gz]> ...
       (record the page pairs of compare_copies.py runs in sources/aquinas/copy-pairs.json)
"""
import collections
import glob
import gzip
import json
import os
import re
import sys
from multiprocessing import Pool

import numpy as np

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools", "ocr"))
from bulk import fetch as fetch_bulk  # noqa: E402
from common import norm_token, save_json  # noqa: E402
from scan_map import PAGE_URL, page_info, page_numbers  # noqa: E402

PAIRS = os.path.join(ROOT, "sources", "aquinas", "copy-pairs.json")
WORD = re.compile(r"[^\W\d_]+")

# each text: its main scan and the copies to place it on, in the order the popup shows them
TEXTS = {
    "summa": {"primary": "aquinas-st", "copies": ["aquinas-st-copy2", "aquinas-copies-more"]},
    "scg": {"primary": "aquinas-scg", "copies": ["aquinas-copies-more"]},
}


def record_pairs(paths):
    """{primary: {copy: {leaf: copy leaf}}} from compare_copies.py reports."""
    pairs = json.load(open(PAIRS)) if os.path.exists(PAIRS) else {}
    for path in paths:
        rep = json.load(gzip.open(path) if path.endswith(".gz") else open(path))
        a, b = rep["a"]["source"], rep["b"]["source"]
        got = pairs.setdefault(a, {}).setdefault(b, {})
        for v in rep["volumes"]:
            for la, lb, _ in v["pairs"]:
                got[str(la)] = lb
        print(f"{a} -> {b}: {len(got)} page pairs")
    save_json(PAIRS, {k: {c: dict(sorted(p.items(), key=lambda x: int(x[0]))) for c, p in v.items()}
                      for k, v in pairs.items()}, indent=1)


def page_words(source, leaf):
    path = os.path.join(ROOT, "ocr", source, f"{leaf:04d}.json")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        page = json.load(f)
    return [tuple(w[:5]) for line in page["lines"] for w in line["words"]]


def key(w):
    return re.sub(r"[^\w]", "", w).lower()


def fit(A, B):
    """Affine map (3x2) from page A to page B, fitted on words that occur once on each."""
    ca = collections.Counter(key(w[0]) for w in A)
    cb = collections.Counter(key(w[0]) for w in B)
    once_b = {key(w[0]): w for w in B if cb[key(w[0])] == 1}
    P, Q = [], []
    for w in A:
        n = key(w[0])
        if len(n) >= 4 and ca[n] == 1 and n in once_b:
            b = once_b[n]
            P.append(((w[1] + w[3]) / 2, (w[2] + w[4]) / 2))
            Q.append(((b[1] + b[3]) / 2, (b[2] + b[4]) / 2))
    if len(P) < 8:
        return None
    P, Q = np.array(P), np.array(Q)
    X = np.c_[P, np.ones(len(P))]
    keep = np.ones(len(P), bool)
    for _ in range(4):
        M, *_ = np.linalg.lstsq(X[keep], Q[keep], rcond=None)
        r = np.linalg.norm(X @ M - Q, axis=1)
        keep = r < max(15, np.median(r[keep]) * 3)
        if keep.sum() < 8:
            return None
    return M


def place(job):
    """Carry the site words of one main-scan page over to its copy page.
    job: (primary, copy, leaf, copy leaf, [(book, key, i, word, box)]) -> [(book, key, i, entry)]"""
    primary, copy, leaf, leaf_b, items = job
    A, B = page_words(primary, leaf), page_words(copy, leaf_b)
    if not A or not B:
        return []
    M = fit(A, B)
    if M is None:
        return []
    bx = np.array([[(w[1] + w[3]) / 2, (w[2] + w[4]) / 2] for w in B])
    # what the main scan's OCR read in each box: a word broken at the line end is boxed
    # (and so compared) only up to its hyphen
    bx0, bx1 = np.array([w[1] for w in B]), np.array([w[3] for w in B])
    read_a = {(w[1], w[2]): w[0] for w in A}
    out = []
    for book, k, i, word, (x0, y0, x1, y1) in items:
        X0, Y0 = np.array([x0, y0, 1]) @ M
        X1, Y1 = np.array([x1, y1, 1]) @ M
        cy, h = (Y0 + Y1) / 2, max(Y1 - Y0, 1)
        # the copy's words on that line whose middle falls inside the carried-over box (a
        # neighbour that only touches it is left out); failing that, the one overlapping most
        line = [B[j] for j in np.nonzero((np.abs(bx[:, 1] - cy) < h * 0.6) & (bx0 < X1) & (bx1 > X0))[0]
                if norm_token(B[j][0])]
        ws = sorted((w for w in line if X0 <= (w[1] + w[3]) / 2 <= X1), key=lambda w: w[1])
        if not ws and line:
            ws = [max(line, key=lambda w: min(X1, w[3]) - max(X0, w[1]))]
        if not ws:
            continue
        e = [leaf_b, min(w[1] for w in ws), min(w[2] for w in ws), max(w[3] for w in ws), max(w[4] for w in ws)]
        if e[3] - e[1] > 3 * (X1 - X0) + 60:
            continue  # the overlap ran into a neighbouring column or line: not this word
        reading = " ".join(w[0] for w in ws)
        got, want = norm_token(reading), norm_token(word)
        if read_a.get((x0, y0), "").endswith(("-", "¬")) and len(got) >= 2:
            want = want[:len(got)]
        if got != want:
            e.append(re.sub(r"[^\w]+$|^[^\w]+", "", reading))
        out.append((book, k, i, e))
    return out


def site_words(text):
    """{book: {key: [word, ...]}} as the reader shows them (same keys as the scan maps)."""
    out = {}
    if text == "summa":
        idx = json.load(open(os.path.join(ROOT, "summa", "index.json")))
        for p in idx["parts"]:
            for q, *_ in p["qs"]:
                d = json.load(open(os.path.join(ROOT, "summa", p["id"], f"{q}.json")))
                secs = [("i", d["intro"])] if "intro" in d else []
                secs += [(f"a{a['n']}.{k}", t) for a in d["arts"] for k, t in a["secs"]]
                out[f"{p['id']}-{q}"] = {k: WORD.findall(t) for k, t in secs}
    else:
        for path in glob.glob(os.path.join(ROOT, "scg", "[0-9]*", "*.json")):
            d = json.load(open(path))
            out[f"{d['book']}-{d['ch']}"] = {f"p{n}": WORD.findall(t) for n, t in enumerate(d["paras"], 1)}
    return out


def build(text):
    spec = TEXTS[text]
    primary = spec["primary"]
    scan_dir = os.path.join(ROOT, text, "scan")
    pairs = json.load(open(PAIRS)).get(primary, {})
    words = site_words(text)
    maps = {}
    for path in glob.glob(os.path.join(scan_dir, primary, "*.json")):
        m = json.load(open(path))
        maps[m["book"]] = m["words"]
    fetch_bulk(os.path.join(ROOT, "ocr", primary))
    index_path = os.path.join(scan_dir, "index.json")
    index = json.load(open(index_path))
    index["scans"] = [s for s in index["scans"] if s["id"] == primary]
    for copy in spec["copies"]:
        to_copy = {int(a): b for a, b in pairs.get(copy, {}).items()}
        if not to_copy:
            continue
        fetch_bulk(os.path.join(ROOT, "ocr", copy))
        by_leaf = collections.defaultdict(list)
        out = {}
        for book, paras in maps.items():
            for k, entries in paras.items():
                ws = words.get(book, {}).get(k, [])
                for i, e in enumerate(entries):
                    if e and e[0] in to_copy and i < len(ws):
                        by_leaf[e[0]].append((book, k, i, ws[i], e[1:5]))
        jobs = [(primary, copy, leaf, to_copy[leaf], items) for leaf, items in sorted(by_leaf.items())]
        with Pool(os.cpu_count() or 2) as pool:
            placed = [r for rs in pool.map(place, jobs, chunksize=8) for r in rs]
        for book, k, i, e in placed:
            book_out = out.setdefault(book, {kk: [0] * len(v) for kk, v in maps[book].items()})
            book_out[k][i] = e
        old = os.path.join(scan_dir, copy)
        for f in glob.glob(os.path.join(old, "*.json")):
            os.remove(f)
        os.makedirs(old, exist_ok=True)
        for book, paras in out.items():
            save_json(os.path.join(old, f"{book}.json"), {"source": copy, "book": book, "words": paras}, indent=None)
        total = sum(len(v) for book in out for v in maps[book].values())
        agree = sum(1 for _, _, _, e in placed if len(e) == 5)
        print(f"{text} on {copy}: {len(out)} of {len(maps)} chapters, {len(placed)}/{total} words placed, "
              f"{agree} agree, {len(placed) - agree} read differently")
        manifest = json.load(open(os.path.join(ROOT, "sources", copy, "scan-manifest.json")))
        ed = manifest["edition"]
        digitized = {v["identifier"]: v.get("digitized") for v in ed["volumes"]}
        tomus = {v["identifier"]: v["tomus"] for v in ed["volumes"]}
        used = sorted({e[0] for _, _, _, e in placed})
        vols = {}
        for n, item in enumerate(manifest["scan"]["items"]):
            if any(leaf // 10000 == n for leaf in used):
                vols[str(n)] = {"tomus": tomus.get(item["identifier"]), "item": item["identifier"],
                                "item_url": item["item_url"],
                                "digitized_by": digitized.get(item["identifier"]) or item.get("digitized_by"),
                                "page_numbers": page_numbers(item["identifier"])}
        index["scans"].append({
            "id": copy, "role": "cross-check", "cite": index["scans"][0]["cite"],
            "title": ed["title"], "library": manifest["scan"]["repository"],
            "volumes": vols, "leaf_base": 10000,
            "page_url": PAGE_URL,
            "image": f"{copy}/{{leaf}}.avif",
            "pages": {str(leaf): page_info(os.path.join(ROOT, "ocr", copy), leaf) for leaf in used}})
    save_json(index_path, index, indent=None)


if __name__ == "__main__":
    if sys.argv[1:2] == ["pairs"]:
        record_pairs(sys.argv[2:])
    else:
        for t in sys.argv[1:] or list(TEXTS):
            build(t)
