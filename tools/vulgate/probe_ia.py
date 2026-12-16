#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""List Internet Archive candidates for a public domain Vulgate scan.

For each candidate prints the Archive's metadata and the first words of the
scan's own OCR text (title page region), since catalog data is unreliable.
Writes the findings to sources/vulgate/candidates.json.

usage: python3 tools/vulgate/probe_ia.py <out.json>
"""
import json
import sys
import urllib.parse

sys.path.insert(0, "tools/ocr")
from common import http_get_bytes, save_json  # noqa: E402

IA = "https://archive.org"
TRY = ["cu31924092341787"]
QUERIES = [
    'title:(biblia sacra) AND (hetzenauer)',
    'title:(biblia sacra) AND (vercellone)',
    'title:(biblia sacra vulgatae editionis) AND date:[1840 TO 1925]',
    'title:(biblia sacra juxta vulgatam) AND date:[1840 TO 1925]',
    'title:(biblia sacra) AND mediatype:texts AND date:[1850 TO 1925] AND language:(lat OR latin)',
]


def search(q, rows=50):
    qs = urllib.parse.urlencode([("q", q + " AND mediatype:texts")] +
                                [("fl[]", f) for f in ("identifier", "title", "date", "volume", "publisher",
                                                        "imagecount", "contributor", "language")] +
                                [("rows", str(rows)), ("output", "json")])
    return json.loads(http_get_bytes(f"{IA}/advancedsearch.php?{qs}"))["response"]["docs"]


def first_text(ident, nchars=2500):
    meta = json.loads(http_get_bytes(f"{IA}/metadata/{ident}"))
    files = [f["name"] for f in meta.get("files", [])]
    txt = next((n for n in files if n.endswith("_djvu.txt")), None)
    out = {"files": [n for n in files if n.endswith(("_jp2.zip", "_jp2.tar", ".pdf", "_djvu.xml", "_djvu.txt"))],
           "possible_copyright_status": meta.get("metadata", {}).get("possible-copyright-status")}
    if txt:
        url = f"{IA}/download/{ident}/{urllib.parse.quote(txt)}"
        body = http_get_bytes(url, timeout=600).decode("utf-8", "replace")
        out["text_len"] = len(body)
        out["start"] = " ".join(body[:nchars].split())
        # also find where Genesis starts, as a sanity check of contents
        low = body.lower()
        for phrase in ("in principio creavit", "in principio erat verbum", "apocalypsis"):
            i = low.find(phrase)
            out[phrase] = i
    return out


def main(out_path):
    seen, cands = set(), [{"identifier": i} for i in TRY]
    seen.update(TRY)
    for q in QUERIES:
        try:
            docs = search(q)
        except Exception as e:
            print("search failed", q, e)
            continue
        print(f"## {q}: {len(docs)} hits")
        for d in docs:
            if d["identifier"] in seen:
                continue
            seen.add(d["identifier"])
            cands.append(d)
            print(json.dumps(d, ensure_ascii=False))
    for d in cands[:60]:
        try:
            d |= first_text(d["identifier"])
        except Exception as e:
            d["error"] = str(e)
        print("\n====", d["identifier"], d.get("date"), d.get("title"), d.get("volume"), d.get("imagecount"))
        print({k: d.get(k) for k in ("in principio creavit", "in principio erat verbum", "apocalypsis", "text_len", "files")})
        print((d.get("start") or "")[:1500])
    save_json(out_path, cands)


if __name__ == "__main__":
    main(sys.argv[1])
