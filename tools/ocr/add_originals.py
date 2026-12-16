#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Add the camera's original page images to a manifest, where the Archive keeps them.

Internet Archive items scanned on its own stations keep the original, uncropped camera
images in "<id>_orig_jp2.tar" beside the processed pages. This finds, for each page in
the manifest, its original (by the leaf's entry in the item's scandata.xml, or else by
the leaf number in the file name) and records it as page["original"] = {file, url}.
fetch_scans.py then downloads it and pins its sha256, and prepare_pages.py reads it.

Does nothing if the manifest already lists originals or the item has none.

usage: python3 tools/ocr/add_originals.py <manifest.json>
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import http_get_bytes, load_manifest, save_json  # noqa: E402
from discover_ia import IA, archive_members, download_url  # noqa: E402


def scandata_names(identifier, files):
    """{leaf: original file name} from scandata.xml, where it says."""
    name = f"{identifier}_scandata.xml"
    if name not in files:
        return {}
    root = ET.fromstring(http_get_bytes(download_url(identifier, name), timeout=300))
    out = {}
    for page in root.iter("page"):
        leaf = page.get("leafNum")
        orig = page.findtext("origFileName") or page.findtext("origFilename")
        if leaf is not None and orig:
            out[int(leaf)] = os.path.basename(orig)
    return out


def main(manifest_path):
    manifest = load_manifest(manifest_path)
    pages = manifest["pages"]
    if all(p.get("original") for p in pages):
        print("originals already listed")
        return
    ident = manifest["scan"]["identifier"]
    meta = json.loads(http_get_bytes(f"{IA}/metadata/{ident}"))
    files = {f["name"]: f for f in meta.get("files", [])}
    tar = f"{ident}_orig_jp2.tar"
    if tar not in files:
        print(f"{ident} has no original images; pages will only be straightened")
        return
    members = archive_members(ident, tar)
    by_name = {os.path.basename(m): m for m in members}
    by_number = {}
    for m in members:
        n = re.search(r"(\d+)\.jp2$", m)
        if n:
            by_number.setdefault(int(n.group(1)), m)
    named = scandata_names(ident, files)
    found = 0
    for p in pages:
        member = by_name.get(named.get(p["leaf"], "")) or by_number.get(p["leaf"])
        if not member:
            print(f"leaf {p['leaf']}: no original found")
            continue
        p["original"] = {"file": os.path.basename(member), "url": download_url(ident, tar, member),
                         "how_matched": "scandata.xml" if p["leaf"] in named else "leaf number in file name"}
        found += 1
    manifest["scan"]["original_images"] = {k: files[tar].get(k) for k in ("name", "md5", "sha1", "size")}
    save_json(manifest_path, manifest)
    print(f"originals for {found} of {len(pages)} pages ({len(members)} in {tar})")


if __name__ == "__main__":
    main(sys.argv[1])
