#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Find which scanned pages of an Internet Archive book hold a given passage.

Tries the Internet Archive items in the manifest's "scan.try" list, then those the
Archive's search finds for "scan.search", preferring a library's own scan to a
Google-digitized copy. Item metadata is often wrong (a "volume 32" can hold another
volume entirely), so an item is only used if its own page text contains the passage. Uses "find" (phrases that mark where the passage starts and
where the next one begins) to locate the pages. Uses the Archive's own
page text only to locate pages; the text we publish comes from our own OCR.

Fills in the manifest's "scan" details (title, date, the original page-image archive
and its published checksums) and "pages" (title page plus the passage's pages, each
with the URL of the original JP2 image). Does nothing if "pages" is already filled.

Also writes a discovery report: every item tried, why it was or wasn't usable, and
the first words of each page, so a failed search can be checked by eye.

usage: python3 tools/ocr/discover_ia.py <manifest.json> <report.json>
"""
import gzip
import json
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET

from common import http_get, http_get_bytes, load_manifest, norm_text, save_json

IA = "https://archive.org"


def item_metadata(identifier):
    return json.loads(http_get_bytes(f"{IA}/metadata/{identifier}"))


def download_url(identifier, *parts):
    return f"{IA}/download/{identifier}/" + "/".join(urllib.parse.quote(p) for p in parts)


def djvu_pages(identifier, name, path=None):
    """[(leaf, text)] from the Archive's DjVu XML (older items). With path, reads a copy
    already downloaded there instead of streaming it from the Archive."""
    pages = []
    with (open(path, "rb") if path else http_get(download_url(identifier, name), timeout=600)) as resp:
        words, leaf = [], None
        for event, el in ET.iterparse(resp, events=("start", "end")):
            tag = el.tag.upper()
            if event == "start" and tag == "OBJECT":
                words = []
                m = re.search(r"_(\d+)\.djvu$", el.get("usemap") or "")
                leaf = int(m.group(1)) if m else None
            elif event == "end" and tag == "WORD":
                words.append(el.text or "")
            elif event == "end" and tag == "OBJECT":
                pages.append((leaf, norm_text(" ".join(words))))
                el.clear()
    return pages


def hocr_pages(identifier, searchtext, pageindex):
    """[(None, text)] from the Archive's hOCR search text and page index (newer items)."""
    text = gzip.decompress(http_get_bytes(download_url(identifier, searchtext), timeout=600)).decode("utf-8")
    index = json.loads(gzip.decompress(http_get_bytes(download_url(identifier, pageindex))))
    return [(None, norm_text(text[entry[0]:entry[1]])) for entry in index]


def archive_members(identifier, archive):
    """Sorted .jp2 file names inside the item's page-image zip or tar."""
    html = http_get_bytes(download_url(identifier, archive) + "/", timeout=300).decode("utf-8", "replace")
    names = set()
    for href in re.findall(r'href="([^"]+\.jp2)"', html):
        member = urllib.parse.unquote(href.split(archive + "/", 1)[-1])
        names.add(member)
    return sorted(names)


def search_candidates(query, rows=60):
    """Internet Archive items matching the manifest's search, best candidates first:
    a library's own scan before a Google-digitized copy, then shorter books first
    (an edition of the work alone is easier to OCR than a volume of collected works)."""
    q = urllib.parse.urlencode([
        ("q", query),
        ("fl[]", "identifier"), ("fl[]", "imagecount"), ("fl[]", "date"),
        ("rows", str(rows)), ("output", "json"),
    ])
    docs = json.loads(http_get_bytes(f"{IA}/advancedsearch.php?{q}"))["response"]["docs"]

    def key(d):
        return (d["identifier"].endswith("goog"), int(d.get("imagecount") or 10**6))
    return [d["identifier"] for d in sorted(docs, key=key)]


def try_item(ident, find, report):
    """Locate the passage in one item. Returns (scan_details, pages) or None."""
    info = {"identifier": ident}
    report["candidates"].append(info)
    meta = item_metadata(ident)
    if not meta.get("files"):
        info["result"] = "no such item"
        return None
    md = meta.get("metadata", {})
    files = {f["name"]: f for f in meta["files"]}
    info["metadata"] = {k: md.get(k) for k in ("title", "volume", "date", "publisher", "contributor",
                                               "sponsor", "scanner", "possible-copyright-status")}
    info["files"] = sorted(files)

    archive = next((n for n in files if re.search(r"_jp2\.(zip|tar)$", n)), None)
    # Without original page images, fall back to the page images inside the scan's PDF.
    pdf = None if archive else next((n for n in files if n == f"{ident}.pdf"), None)
    if not archive and not pdf:
        info["result"] = "no page images (_jp2.zip, _jp2.tar or PDF)"
        return None
    djvu = next((n for n in files if n.endswith("_djvu.xml")), None)
    searchtext = next((n for n in files if n.endswith("_hocr_searchtext.txt.gz")), None)
    pageindex = next((n for n in files if n.endswith("_hocr_pageindex.json.gz")), None)
    if djvu:
        pages = djvu_pages(ident, djvu)
    elif searchtext and pageindex:
        pages = hocr_pages(ident, searchtext, pageindex)
    else:
        info["result"] = "no page text to search (_djvu.xml or _hocr_searchtext)"
        return None
    info["page_count"] = len(pages)
    info["page_starts"] = [text[:80] for _, text in pages]
    if archive:
        members = archive_members(ident, archive)
        info["image_count"] = len(members)
        by_leaf = {}
        for m in members:
            n = re.search(r"_(\d+)\.jp2$", m)
            if n:
                by_leaf[int(n.group(1))] = m
        if all(leaf is not None and leaf in by_leaf for leaf, _ in pages):
            # The page text skips leaves such as covers and color charts; the DjVu
            # XML names each page's leaf, so match images by leaf number.
            members = [by_leaf[leaf] for leaf, _ in pages]
        elif len(members) != len(pages):
            info["result"] = "page text and page images don't line up"
            return None
    else:
        info["image_count"] = int(md.get("imagecount") or 0) or None
        if info["image_count"] and info["image_count"] != len(pages):
            info["result"] = "page text and PDF pages don't line up"
            return None

    start_phrases = [norm_text(p) for p in find["start"]]
    end_phrases = [norm_text(p) for p in find["end"]]
    title_words = [norm_text(w) for w in find.get("title_page", [])]
    texts = [t for _, t in pages]
    start = next((i for i, t in enumerate(texts) if any(p in t for p in start_phrases)), None)
    end = None if start is None else next(
        (i for i in range(start, len(texts)) if any(p in texts[i] for p in end_phrases)), None)
    title = next((i for i, t in enumerate(texts[:40]) if title_words and all(w in t for w in title_words)), None)
    info["found"] = {"start": start, "end": end, "title": title}
    if start is None or end is None or end - start > 60:
        info["result"] = "passage not found in the page text"
        return None
    info["result"] = "ok"

    def entry(i, role):
        if archive:
            member = members[i]
            leaf = pages[i][0] if pages[i][0] is not None else i
            return {"leaf": leaf, "role": role, "file": member.rsplit("/", 1)[-1],
                    "url": download_url(ident, archive, member), "sha256": None}
        # PDF page i + 1; fetch_scans.py extracts its image and names the file
        return {"leaf": i, "role": role, "pdf_page": i + 1, "file": None, "sha256": None}

    out = ([entry(title, "title")] if title is not None else []) + [entry(i, "text") for i in range(start, end + 1)]
    scan = {
        "repository": "Internet Archive",
        "identifier": ident,
        "item_url": f"{IA}/details/{ident}",
        "title": md.get("title"),
        "volume": md.get("volume"),
        "date": md.get("date"),
        "digitized_by": md.get("contributor") or md.get("sponsor"),
    }
    source = archive or pdf
    published = {k: files[source].get(k) for k in ("md5", "sha1", "size")}
    if archive:
        scan["page_images"] = {"file": archive} | published
    else:
        scan["pdf"] = {"file": pdf, "url": download_url(ident, pdf)} | published
    return scan, out


def main(manifest_path, report_path):
    manifest = load_manifest(manifest_path)
    if manifest.get("pages"):
        print("pages already listed; nothing to discover")
        return 0
    scan = manifest["scan"]
    report = {"candidates": []}
    tried = []
    idents = list(scan.get("try", []))
    if scan.get("search"):
        try:
            idents += [i for i in search_candidates(scan["search"]) if i not in idents]
        except Exception as e:  # the search only adds candidates
            report["search_error"] = str(e)
    for ident in idents[: scan.get("max_tries", 15)]:
        tried.append(ident)
        try:
            found = try_item(ident, manifest["find"], report)
        except Exception as e:
            report["candidates"][-1]["result"] = f"error: {e}"
            found = None
        print(f"{ident}: {report['candidates'][-1]['result']}")
        if found:
            manifest["scan"], manifest["pages"] = found[0], found[1]
            save_json(manifest_path, manifest)
            save_json(report_path, report)
            leaves = [p["leaf"] for p in found[1] if p["role"] == "text"]
            print(f"using {ident}: text leaves {leaves[0]}-{leaves[-1]}")
            return 0
    save_json(report_path, report)
    print("no usable scan found among: " + ", ".join(tried))
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
