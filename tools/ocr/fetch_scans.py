#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Download the page images a manifest lists and check each against its sha256.

Images go to a local folder that git ignores; only the manifest (URLs and hashes) is
committed. A page is fetched from its "url", or from "mirror_base" + "file" if the
original source fails. A page whose image no longer matches its recorded hash stops
the run.

A page can also come from a page of the scan's PDF ("pdf_page"), when the library
offers no separate page images. The PDF is downloaded once and checked against the
checksums the library publishes for it; the page's embedded image is then copied out
unchanged with pdfimages (poppler-utils) and hashed like any other image.

With --pin, pages that have no hash yet get the hash of the image just downloaded,
and the manifest is rewritten. Pin once, then every later run must match.

usage: python3 tools/ocr/fetch_scans.py <manifest.json> <scan-dir> [--pin]
"""
import glob
import hashlib
import shutil
import tarfile
import http.client
import os
import subprocess
import sys
import tempfile
import time

from PIL import Image

from common import http_get, load_manifest, save_json, sha256_file


def download(url, dest, tries=6):
    """Download to dest. A dropped connection resumes where it stopped (HTTP Range), so a
    large file is never fetched twice; the partial file is kept between tries."""
    tmp = dest + ".part"
    for attempt in range(1, tries + 1):
        have = os.path.getsize(tmp) if os.path.exists(tmp) else 0
        try:
            with http_get(url, timeout=300, headers={"Range": f"bytes={have}-"} if have else None) as r:
                mode = "ab" if have and r.status == 206 else "wb"
                with open(tmp, mode) as f:
                    while chunk := r.read(1 << 20):
                        f.write(chunk)
            os.replace(tmp, dest)
            return
        except (http.client.IncompleteRead, ConnectionError, TimeoutError, OSError) as e:
            if attempt == tries:
                raise
            print(f"  retrying {url} after: {e!r}", file=sys.stderr)
            time.sleep(2 ** attempt)


def fetch_originals(manifest, scan_dir):
    """Download the originals' tar once, check it against the published sha1/md5, and
    take out the pages the manifest needs. One download is much faster than asking the
    Archive for each page inside the tar."""
    info = manifest["scan"].get("original_images") or {}
    need = [p["original"] for p in manifest["pages"] if p.get("original")
            and not (os.path.exists(os.path.join(scan_dir, p["original"]["file"]))
                     and p["original"].get("sha256") == sha256_file(os.path.join(scan_dir, p["original"]["file"])))]
    if not need or not info.get("name"):
        return
    ident = manifest["scan"]["identifier"]
    tar_path = os.path.join(scan_dir, info["name"])
    if not os.path.exists(tar_path):  # kept in the scan cache, so it's downloaded only once
        download(f"https://archive.org/download/{ident}/{info['name']}", tar_path)
    fetch_pdf({"file": info["name"], "url": None, "sha1": info.get("sha1"), "md5": info.get("md5")}, scan_dir)
    wanted = {o["file"] for o in need}
    with tarfile.open(tar_path) as tar:
        for m in tar:
            name = os.path.basename(m.name)
            if m.isfile() and name in wanted:
                with tar.extractfile(m) as src, open(os.path.join(scan_dir, name), "wb") as dst:
                    shutil.copyfileobj(src, dst)
    print(f"took {len(wanted)} original pages from {info['name']}")


def fetch_pdf(pdf, scan_dir):
    """Download the scan's PDF (once) and check it against the published md5/sha1."""
    dest = os.path.join(scan_dir, pdf["file"])
    if not os.path.exists(dest):
        download(pdf["url"], dest)
    for algo in ("sha1", "md5"):
        if pdf.get(algo):
            h = hashlib.new(algo)
            with open(dest, "rb") as f:
                for chunk in iter(lambda: f.read(1 << 20), b""):
                    h.update(chunk)
            if h.hexdigest() != pdf[algo]:
                os.remove(dest)
                sys.exit(f"{pdf['file']}: {algo} {h.hexdigest()} doesn't match the published {pdf[algo]}")
    return dest


def extract_pdf_page(pdf_path, page_num, scan_dir, stem):
    """Copy the largest image embedded in one PDF page out unchanged. Returns its file name."""
    with tempfile.TemporaryDirectory() as tmp:
        prefix = os.path.join(tmp, "img")
        subprocess.run(["pdfimages", "-f", str(page_num), "-l", str(page_num), "-all", pdf_path, prefix],
                       check=True)
        imgs = [p for p in glob.glob(prefix + "*") if p.rsplit(".", 1)[-1] in ("jpg", "jp2", "png", "tif")]
        if not imgs:  # e.g. JBIG2 or CCITT: write the pixels as PNG instead
            subprocess.run(["pdfimages", "-f", str(page_num), "-l", str(page_num), "-png", pdf_path, prefix],
                           check=True)
            imgs = glob.glob(prefix + "*.png")
        if not imgs:
            sys.exit(f"PDF page {page_num}: no image found")
        best = max(imgs, key=lambda p: Image.open(p).size[0] * Image.open(p).size[1])
        name = f"{stem}_p{page_num:04d}.{best.rsplit('.', 1)[-1]}"
        os.replace(best, os.path.join(scan_dir, name))
    return name


_pdf_cache = {}


def fetch_page(page, scan_dir, pin, mirror, pdf, ident):
    """Fetch one page (and its original) and check its hashes; returns how many it pinned."""
    pinned = 0
    orig = page.get("original")
    if orig:  # the camera's original image (add_originals.py), checked the same way
        odest = os.path.join(scan_dir, orig["file"])
        if not (os.path.exists(odest) and orig.get("sha256") and sha256_file(odest) == orig["sha256"]):
            download(orig["url"], odest)
            got = sha256_file(odest)
            if orig.get("sha256") and got != orig["sha256"]:
                sys.exit(f"leaf {page['leaf']}: original image changed! expected sha256 {orig['sha256']}, got {got}")
            if not orig.get("sha256"):
                if not pin:
                    sys.exit(f"leaf {page['leaf']}: no sha256 recorded for the original; rerun with --pin")
                orig["sha256"] = got
                pinned += 1
            print(f"leaf {page['leaf']}: original ok {got[:12]}")
    want = page.get("sha256")
    dest = os.path.join(scan_dir, page["file"]) if page.get("file") else None
    if dest and os.path.exists(dest) and want and sha256_file(dest) == want:
        return pinned
    if page.get("pdf_page"):
        pdf_path = _pdf_cache.setdefault("path", None) or fetch_pdf(pdf, scan_dir)
        _pdf_cache["path"] = pdf_path
        name = extract_pdf_page(pdf_path, page["pdf_page"], scan_dir, ident)
        if page.get("file") and page["file"] != name:
            sys.exit(f"leaf {page['leaf']}: expected {page['file']}, PDF gave {name}")
        page["file"] = name
        dest = os.path.join(scan_dir, name)
        got = sha256_file(dest)
        if want and got != want:
            sys.exit(f"leaf {page['leaf']}: image changed! expected sha256 {want}, got {got}")
        if not want:
            if not pin:
                sys.exit(f"leaf {page['leaf']}: no sha256 recorded; rerun with --pin")
            page["sha256"] = got
            pinned += 1
        print(f"leaf {page['leaf']}: PDF page {page['pdf_page']} ok {got[:12]}")
        return pinned
    sources = [page["url"]] + ([mirror.rstrip("/") + "/" + page["file"]] if mirror else [])
    for i, url in enumerate(sources):
        try:
            download(url, dest)
            break
        except Exception as e:
            print(f"leaf {page['leaf']}: {url} failed: {e}", file=sys.stderr)
            if i == len(sources) - 1:
                raise
    got = sha256_file(dest)
    if want and got != want:
        sys.exit(f"leaf {page['leaf']}: image changed! expected sha256 {want}, got {got}")
    if not want:
        if not pin:
            sys.exit(f"leaf {page['leaf']}: no sha256 recorded; rerun with --pin")
        page["sha256"] = got
        pinned += 1
    print(f"leaf {page['leaf']}: ok {got[:12]}")
    return pinned


def main(manifest_path, scan_dir, pin):
    manifest = load_manifest(manifest_path)
    os.makedirs(scan_dir, exist_ok=True)
    mirror = manifest.get("mirror_base")
    pdf = manifest.get("scan", {}).get("pdf")
    pinned = 0
    failed = []
    try:
        fetch_originals(manifest, scan_dir)
    except Exception as e:  # pages can still fetch their originals one by one
        print(f"originals archive failed: {e!r}", file=sys.stderr)
    for page in manifest["pages"]:
        try:
            pinned += fetch_page(page, scan_dir, pin, mirror, pdf, manifest.get("scan", {}).get("identifier"))
        except (Exception, SystemExit) as e:  # keep what downloaded; report every failure at the end
            print(f"leaf {page['leaf']}: FAILED {e!r}", file=sys.stderr)
            failed.append(page["leaf"])
    if pinned:
        save_json(manifest_path, manifest)
        print(f"pinned {pinned} page hashes in {manifest_path}")
    if failed:
        sys.exit(f"{len(failed)} pages failed: {failed}; the rest are kept, rerun to fetch these")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--pin"]
    main(args[0], args[1], "--pin" in sys.argv)
