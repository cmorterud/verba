#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Find which scanned pages of an Internet Archive book hold a given passage.

Reads the manifest's "scan" (an Internet Archive identifier) and "find" (phrases that
mark where the passage starts and where the next one begins). Uses the Archive's own
page text only to locate pages; the text we publish comes from our own OCR.

Fills in the manifest's "scan" details (title, date, the original page-image archive
and its published checksums) and "pages" (title page plus the passage's pages, each
with the URL of the original JP2 image). Does nothing if "pages" is already filled.

Also writes a discovery report with the first words of every page, so a failed
search can be checked by eye.

usage: python3 tools/ocr/discover_ia.py <manifest.json> <report.json>
"""
import json
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET

from common import http_get, http_get_bytes, load_manifest, norm_text, save_json

IA = "https://archive.org"


def item_metadata(identifier):
    return json.loads(http_get_bytes(f"{IA}/metadata/{identifier}"))


def page_texts(identifier, djvu_xml_name):
    """Yield (leaf_number, normalized_text) for each page in the Archive's DjVu XML."""
    url = f"{IA}/download/{identifier}/{urllib.parse.quote(djvu_xml_name)}"
    with http_get(url, timeout=600) as resp:
        words = []
        leaf = None
        index = 0
        for event, el in ET.iterparse(resp, events=("start", "end")):
            tag = el.tag.upper()
            if event == "start" and tag == "OBJECT":
                words = []
                usemap = el.get("usemap") or ""
                m = re.search(r"_(\d+)\.djvu$", usemap)
                leaf = int(m.group(1)) if m else None
            elif event == "end" and tag == "WORD":
                words.append(el.text or "")
            elif event == "end" and tag == "OBJECT":
                yield (leaf if leaf is not None else index), norm_text(" ".join(words))
                index += 1
                el.clear()


def search_candidates():
    q = urllib.parse.urlencode([
        ("q", 'title:("patrologiae cursus completus") AND mediatype:texts'),
        ("fl[]", "identifier"), ("fl[]", "title"), ("fl[]", "volume"), ("fl[]", "date"),
        ("rows", "2000"), ("output", "json"),
    ])
    docs = json.loads(http_get_bytes(f"{IA}/advancedsearch.php?{q}"))["response"]["docs"]
    return [d for d in docs if re.search(r"\b(32|xxxii)\b", f"{d.get('volume','')} {d['identifier']}".lower())
            or "32" in d["identifier"]]


def main(manifest_path, report_path):
    manifest = load_manifest(manifest_path)
    if manifest.get("pages"):
        print("pages already listed; nothing to discover")
        return 0
    scan = manifest["scan"]
    ident = scan["identifier"]
    report = {"identifier": ident}

    meta = item_metadata(ident)
    md = meta.get("metadata", {})
    files = {f["name"]: f for f in meta.get("files", [])}
    report["metadata"] = {k: md.get(k) for k in ("title", "volume", "date", "publisher", "creator",
                                                 "contributor", "sponsor", "scanner", "possible-copyright-status")}
    zip_name = next((n for n in files if n.endswith("_jp2.zip")), None)
    djvu_name = next((n for n in files if n.endswith("_djvu.xml")), None)
    report["files"] = sorted(files)
    if not zip_name or not djvu_name:
        report["error"] = "item has no _jp2.zip or no _djvu.xml"
        save_json(report_path, report)
        print(report["error"])
        return 1

    pages = list(page_texts(ident, djvu_name))
    report["page_count"] = len(pages)
    report["page_starts"] = [[leaf, text[:100]] for leaf, text in pages]

    find = manifest["find"]
    start_phrases = [norm_text(p) for p in find["start"]]
    end_phrases = [norm_text(p) for p in find["end"]]
    title_words = [norm_text(w) for w in find.get("title_page", [])]

    start = next((i for i, (_, t) in enumerate(pages) if any(p in t for p in start_phrases)), None)
    end = None
    if start is not None:
        end = next((i for i in range(start, len(pages)) if any(p in pages[i][1] for p in end_phrases)), None)
    title = next((i for i, (_, t) in enumerate(pages[:30]) if title_words and all(w in t for w in title_words)), None)
    report["found"] = {"start_index": start, "end_index": end, "title_index": title}

    if start is None or end is None or end - start > 60:
        report["error"] = "could not locate the passage; see page_starts"
        try:
            report["candidates"] = search_candidates()
        except Exception as e:  # the search is only a hint
            report["candidates_error"] = str(e)
        save_json(report_path, report)
        print(report["error"])
        return 1

    zip_base = zip_name[: -len(".zip")]

    def page_entry(i, role):
        leaf = pages[i][0]
        member = f"{zip_base}/{ident}_{leaf:04d}.jp2"
        return {
            "leaf": leaf,
            "role": role,
            "file": f"{ident}_{leaf:04d}.jp2",
            "url": f"{IA}/download/{ident}/{urllib.parse.quote(zip_name)}/{urllib.parse.quote(member)}",
            "sha256": None,
        }

    out = []
    if title is not None:
        out.append(page_entry(title, "title"))
    for i in range(start, end + 1):
        out.append(page_entry(i, "text"))

    scan.update({
        "title": md.get("title"),
        "volume": md.get("volume"),
        "date": md.get("date"),
        "digitized_by": md.get("contributor") or md.get("sponsor"),
        "item_url": f"{IA}/details/{ident}",
        "page_images": {
            "file": zip_name,
            "md5": files[zip_name].get("md5"),
            "sha1": files[zip_name].get("sha1"),
            "size": files[zip_name].get("size"),
        },
    })
    manifest["pages"] = out
    save_json(manifest_path, manifest)
    save_json(report_path, report)
    print(f"{ident}: title page leaf {out[0]['leaf'] if title is not None else 'not found'}, "
          f"passage leaves {pages[start][0]}-{pages[end][0]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
