#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Plan the Vulgate OCR run: list every text page of the scan and split them into shards.

The manifest names one or more Internet Archive items ("scan.volumes", in Bible order).
For each, reads the Archive's own page text only to (a) check the scan really is the
edition named, from its title page ("find.title_page": words that must all appear on one
of the first leaves; or a list of such word lists, one per volume, e.g. to check each
volume's own "tomus quartus"), and (b) find the first and last pages of the text ("find.start",
"find.end"; the end phrase is searched from the end of the volume). Without "find.start"
the whole volume is read, from its first leaf to its last. The text we publish
comes from our own OCR of the page images, never from the Archive's OCR.

Fills in the manifest's "pages" (title page(s) and every page from start to end, with the
URL of the original JP2 image; leaf numbers of volume k are offset by k*10000 so they stay
unique) and writes <shards.json>: a list of N lists of leaves, for the matrix of OCR jobs.
Does nothing to "pages" if it is already filled; it still writes the shards.

usage: python3 tools/vulgate/plan.py <manifest.json> <shards.json> <report.json> <N>
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import load_manifest, norm_text, save_json  # noqa: E402
from discover_ia import archive_members, djvu_pages, download_url, item_metadata, IA  # noqa: E402

CACHE = os.environ.get("PLAN_CACHE", "/tmp/plan-cache")


def fetch_djvu(ident):
    """Download a volume's DjVu XML to the cache (resuming a dropped connection) and return
    its path. Streaming a large file straight into the parser timed out on the Archive."""
    from fetch_scans import download  # imported here: it needs Pillow, which only this step uses
    meta = item_metadata(ident)
    djvu = next(f["name"] for f in meta["files"] if f["name"].endswith("_djvu.xml"))
    os.makedirs(CACHE, exist_ok=True)
    dest = os.path.join(CACHE, djvu)
    if not os.path.exists(dest):
        download(download_url(ident, djvu), dest)
    return dest

OFFSET = 10000


def plan_volume(k, ident, find, report):
    info = {"identifier": ident}
    report["volumes"].append(info)
    meta = item_metadata(ident)
    md = meta.get("metadata", {})
    files = {f["name"]: f for f in meta["files"]}
    info["metadata"] = {x: md.get(x) for x in ("title", "volume", "date", "publisher", "contributor",
                                              "sponsor", "possible-copyright-status")}
    archive = next(n for n in files if n.endswith(("_jp2.zip", "_jp2.tar")))
    djvu = next(n for n in files if n.endswith("_djvu.xml"))
    pages = djvu_pages(ident, djvu, fetch_djvu(ident))
    members = archive_members(ident, archive)
    by_leaf = {}
    for m in members:
        leaf = int(m.rsplit("_", 1)[-1].split(".")[0])
        by_leaf[leaf] = m
    if any(leaf is None for leaf, _ in pages):
        # no leaf numbers in the page text: pages and images must line up one to one
        if len(members) != len(pages):
            raise SystemExit(f"{ident}: page text and images don't line up")
        pages = [(int(m.rsplit("_", 1)[-1].split(".")[0]), t) for m, (_, t) in zip(members, pages)]
    texts = [t for _, t in pages]
    info["page_count"] = len(pages)
    info["page_starts"] = [f"{leaf}: {t[:100]}" for leaf, t in pages]

    words = find["title_page"]
    if words and isinstance(words[0], list):  # one list of title words per volume
        words = words[k]
    title_words = [norm_text(w) for w in words]
    # all title words on one page, as whole words
    title = [i for i, t in enumerate(texts[:30]) if all(f" {w} " in f" {t} " for w in title_words)]
    if find.get("start"):
        start_phrases = [norm_text(p) for p in find["start"][k]]
        end_phrases = [norm_text(p) for p in find["end"][k]]
        start = next((i for i, t in enumerate(texts) if any(p in t for p in start_phrases)), None)
        end = next((i for i in range(len(texts) - 1, -1, -1) if any(p in texts[i] for p in end_phrases)), None)
    else:  # the whole volume
        start, end = 0, len(texts) - 1
    info["found"] = {"title": [pages[i][0] for i in title], "start": start and pages[start][0],
                     "end": end and pages[end][0]}
    print(f"{ident}: {len(pages)} pages; title page leaves {info['found']['title']}; "
          f"text leaves {info['found']['start']}-{info['found']['end']}")
    if not title:
        raise SystemExit(f"{ident}: no title page with all of {title_words}; is this the right edition?")
    if start is None or end is None or end < start:
        raise SystemExit(f"{ident}: start/end of the text not found")

    def entry(i, role):
        leaf = pages[i][0]
        member = by_leaf[leaf]
        return {"leaf": k * OFFSET + leaf, "role": role, "volume": k, "file": member.rsplit("/", 1)[-1],
                "url": download_url(ident, archive, member), "sha256": None}

    scan = {"identifier": ident, "item_url": f"{IA}/details/{ident}", "title": md.get("title"),
            "volume": md.get("volume"), "date": md.get("date"),
            "digitized_by": md.get("contributor") or md.get("sponsor"),
            "page_images": {"file": archive} | {x: files[archive].get(x) for x in ("md5", "sha1", "size")}}
    title_entries = [entry(i, "title") for i in title[:1] if not start <= i <= end]
    return scan, title_entries + [entry(i, "title" if i in title[:1] else "text") for i in range(start, end + 1)]


def main(manifest_path, shards_path, report_path, n):
    manifest = load_manifest(manifest_path)
    if not manifest.get("pages"):
        report = {"volumes": []}
        try:
            scans, pages = [], []
            with ThreadPoolExecutor(4) as pool:  # fetch all volumes' page text at once
                list(pool.map(fetch_djvu, manifest["scan"]["volumes"]))
            for k, ident in enumerate(manifest["scan"]["volumes"]):
                s, p = plan_volume(k, ident, manifest["find"], report)
                scans.append(s)
                pages += p
        finally:
            save_json(report_path, report)
        manifest["scan"]["items"] = scans
        manifest["pages"] = pages
        save_json(manifest_path, manifest)
    leaves = [p["leaf"] for p in manifest["pages"]]
    n = max(1, min(int(n), len(leaves)))
    size = -(-len(leaves) // n)
    shards = [leaves[i:i + size] for i in range(0, len(leaves), size)]
    save_json(shards_path, shards, indent=None)
    print(f"{len(leaves)} pages in {len(shards)} shards of up to {size}")


if __name__ == "__main__":
    main(*sys.argv[1:5])
