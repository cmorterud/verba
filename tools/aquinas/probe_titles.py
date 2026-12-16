#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Say what each candidate Internet Archive scan of Aquinas really is, from the scan itself.

The Archive's catalog data is unreliable (every Leonine volume is dated 1882, the year the
series began), so for each item this records the catalog data next to the Archive's own
page text of its first leaves, where the title page says which tomus it is, what it holds
and when it was printed. Also lists further items the Archive's search finds, so second
copies of each volume can be found.

usage: python3 tools/aquinas/probe_titles.py <ids.txt> <out.json>
"""
import json
import os
import re
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import http_get_bytes, save_json  # noqa: E402
from discover_ia import djvu_pages, hocr_pages, item_metadata, IA  # noqa: E402

QUERIES = [
    '(thomae OR aquinatis OR thomas) AND (leonis OR leonina OR "typographia polyglotta" OR polyglotta) AND date:[1880 TO 1930]',
    '(thomae OR aquinatis) AND title:(opera omnia) AND date:[1850 TO 1930]',
    'title:(summa theologica OR summa theologiae) AND (leonis OR leonina OR caietani OR cajetani)',
    'title:(summa contra gentiles) AND date:[1915 TO 1930]',
    'identifier:thomaeaquinatis00*',
    '(aquinatis OR thomae) AND (tomus decimus quartus OR "t.14" OR "tomus xiv") AND (leonis OR gentiles)',
    '(thomae OR aquinatis) AND (summae theologiae) AND (caietani OR cajetani)',
]
ROMAN = r"\bm{0,2}d?c{0,4}l?x{0,4}v?i{0,4}\b"


def search(q):
    qs = urllib.parse.urlencode([("q", q + " AND mediatype:texts")] +
                                [("fl[]", f) for f in ("identifier", "title", "date", "volume", "imagecount", "contributor")] +
                                [("rows", "300"), ("output", "json")])
    return json.loads(http_get_bytes(f"{IA}/advancedsearch.php?{qs}"))["response"]["docs"]


def probe(ident):
    out = {"identifier": ident, "item_url": f"{IA}/details/{ident}"}
    try:
        meta = item_metadata(ident)
        md = meta.get("metadata", {})
        out["catalog"] = {k: md.get(k) for k in ("title", "volume", "date", "publisher", "contributor", "sponsor",
                                                  "imagecount", "possible-copyright-status")}
        files = {f["name"]: f for f in meta.get("files", [])}
        out["page_images"] = next((n for n in files if n.endswith(("_jp2.zip", "_jp2.tar"))), None)
        djvu = next((n for n in files if n.endswith("_djvu.xml")), None)
        search_text = next((n for n in files if n.endswith("_hocr_searchtext.txt.gz")), None)
        page_index = next((n for n in files if n.endswith("_hocr_pageindex.json.gz")), None)
        if djvu:
            pages = djvu_pages(ident, djvu)
        elif search_text and page_index:
            pages = hocr_pages(ident, search_text, page_index)
        else:
            out["error"] = "no page text"
            return out
        out["page_count"] = len(pages)
        first = [(leaf, t) for leaf, t in pages[:30]]
        out["title_leaves"] = [{"leaf": leaf, "index": i, "text": t[:600]} for i, (leaf, t) in enumerate(first)
                               if re.search(r"\btomus\b|\bopera omnia\b|\bleonis\b|\bsumm", t)]
        out["first_text_page"] = next((t[:300] for _, t in pages[30:60] if len(t) > 1000), None)
        if os.environ.get("PROBE_PAGE_STARTS"):  # the start of every page, to see which works a volume holds
            out["page_starts"] = [[leaf, t[:160]] for leaf, t in pages]
    except Exception as e:  # keep going; record the failure
        out["error"] = repr(e)
    return out


def main(ids_path, out_path):
    ids = [l.split("#")[0].strip() for l in open(ids_path) if l.split("#")[0].strip()]
    found = {}
    for q in QUERIES:
        try:
            for d in search(q):
                found.setdefault(d["identifier"], d)
        except Exception as e:
            print("search failed:", q, e)
    if os.environ.get("PROBE_NO_SEARCH"):
        found = {}
    with ThreadPoolExecutor(6) as ex:
        results = list(ex.map(probe, ids))
    for r in results:
        print("====", r["identifier"], (r.get("catalog") or {}).get("volume"), (r.get("catalog") or {}).get("date"),
              r.get("page_count"), r.get("error", ""))
        for t in r.get("title_leaves", [])[:3]:
            print("   ", t["leaf"], t["text"][:300])
    save_json(out_path, {"probed": results,
                         "search_hits_not_probed": [d for k, d in sorted(found.items()) if k not in ids]})


if __name__ == "__main__":
    main(*sys.argv[1:3])
