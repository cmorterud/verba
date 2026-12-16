#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Pack the page images a manifest names for a compact mirror (Cloudflare R2), and
restore them from it byte for byte.

Only the pages the pipeline reads are mirrored: each page's image and, where the
manifest lists one, the camera's original. Whole-book bundles (the Archive's zip or tar,
a scan's PDF) are never mirrored.

Each image is stored in the smallest form that rebuilds the original bytes exactly:

  jxl-jpeg  A JPEG is repacked with JPEG XL's lossless JPEG transcoding (cjxl). djxl
            rebuilds the identical JPEG file, so the manifest's sha256 still checks out.
            The repack is decoded and checked before it is kept.
  zstd      Anything else (JPEG 2000, PNG, TIFF) is compressed with zstd -19 when that
            saves at least 3%. JPEG 2000 has no byte-exact JPEG XL transcoding, and
            decoding it to pixels for lossless JPEG XL makes it about 6 times bigger, but
            zstd still takes about 13% off the Archive's JPEG 2000 pages.
  copy      Stored as it is, when neither of the above helps.

  pack    <manifest.json> <scan-dir> <out-dir> <mirror.json> [--measure]
          Writes the objects to upload into out-dir and an index of them to mirror.json:
          for every file, the original's sha256 and size and the stored object's name,
          codec, sha256 and size. --measure also reports, for files that aren't JPEGs, what
          pixel-lossless JPEG XL would have made of them (for comparison only).

  restore <mirror.json> <base> <scan-dir>
          Fetches each object from base (an https URL or a local folder), checks the
          stored sha256, decodes it, and checks the original sha256. This is the hook for
          tools/ocr/fetch_scans.py to fall back on when the source library is down.

  merge   <mirror.json> <part.json>...
          Combines indexes (from parallel OCR jobs, each packing its own pages, and the
          index already in the bucket, if any) into one. A later part wins for the same file.

Needs cjxl and djxl (Ubuntu: libjxl-tools) for JPEGs, and zstd.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ocr"))
from common import http_get, load_manifest, save_json, sha256_file  # noqa: E402

JPEG_MAGIC = b"\xff\xd8\xff"


def manifest_files(manifest):
    """(file name, sha256, leaf) for every image the manifest's pages name."""
    for page in manifest["pages"]:
        if page.get("file"):
            yield page["file"], page.get("sha256"), page.get("leaf")
        orig = page.get("original")
        if orig and orig.get("file"):
            yield orig["file"], orig.get("sha256"), page.get("leaf")


def is_jpeg(path):
    with open(path, "rb") as f:
        return f.read(3) == JPEG_MAGIC


def jxl_repack(src, dest):
    """Losslessly transcode a JPEG to JPEG XL and prove djxl rebuilds it exactly.
    Returns True if dest holds a verified repack."""
    with tempfile.TemporaryDirectory() as tmp:
        jxl = os.path.join(tmp, "p.jxl")
        back = os.path.join(tmp, "back.jpg")
        r = subprocess.run(["cjxl", src, jxl, "--lossless_jpeg=1", "-e", "7", "--quiet"],
                           capture_output=True)
        if r.returncode != 0:
            print(f"  cjxl refused {os.path.basename(src)}: {r.stderr.decode()[-200:]}", file=sys.stderr)
            return False
        subprocess.run(["djxl", jxl, back, "--quiet"], check=True, capture_output=True)
        if sha256_file(back) != sha256_file(src):
            print(f"  {os.path.basename(src)}: djxl didn't rebuild the same bytes; storing a copy",
                  file=sys.stderr)
            return False
        shutil.move(jxl, dest)
    return True


def zstd_pack(src, dest, min_saving=0.03):
    """zstd -19, kept only if it saves at least min_saving and decompresses to the same
    bytes. Returns True if dest holds a verified pack."""
    with tempfile.TemporaryDirectory() as tmp:
        z = os.path.join(tmp, "p.zst")
        back = os.path.join(tmp, "back")
        subprocess.run(["zstd", "-q", "-19", "--no-progress", src, "-o", z], check=True)
        if os.path.getsize(z) > os.path.getsize(src) * (1 - min_saving):
            return False
        subprocess.run(["zstd", "-q", "-d", z, "-o", back], check=True)
        if sha256_file(back) != sha256_file(src):
            return False
        shutil.move(z, dest)
    return True


def measure_alternatives(src):
    """Size pixel-lossless JPEG XL would give, for the report only."""
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        if shutil.which("cjxl"):
            from PIL import Image
            png = os.path.join(tmp, "f.png")
            Image.open(src).save(png)
            jxl = os.path.join(tmp, "f.jxl")
            r = subprocess.run(["cjxl", png, jxl, "-d", "0", "-e", "7", "--quiet"], capture_output=True)
            if r.returncode == 0:
                out["jxl_pixel_lossless_bytes"] = os.path.getsize(jxl)
    return out


def pack(manifest_path, scan_dir, out_dir, index_path, measure=False):
    manifest = load_manifest(manifest_path)
    os.makedirs(out_dir, exist_ok=True)
    files, seen = [], set()
    for name, want, leaf in manifest_files(manifest):
        if name in seen:
            continue
        seen.add(name)
        src = os.path.join(scan_dir, name)
        got = sha256_file(src)
        if want and got != want:
            sys.exit(f"{name}: sha256 {got} doesn't match the manifest's {want}; not mirroring it")
        entry = {"file": name, "leaf": leaf, "sha256": got, "bytes": os.path.getsize(src)}
        stored = name + ".jxl"
        if is_jpeg(src) and jxl_repack(src, os.path.join(out_dir, stored)):
            entry["codec"] = "jxl-jpeg"
        elif not is_jpeg(src) and zstd_pack(src, os.path.join(out_dir, name + ".zst")):
            stored = name + ".zst"
            entry["codec"] = "zstd"
        else:
            stored = name
            shutil.copyfile(src, os.path.join(out_dir, stored))
            entry["codec"] = "copy"
        dest = os.path.join(out_dir, stored)
        entry.update(stored=stored, stored_sha256=sha256_file(dest), stored_bytes=os.path.getsize(dest))
        if measure and entry["codec"] != "jxl-jpeg":
            entry["alternatives"] = measure_alternatives(src)
        files.append(entry)
        print(f"{name}: {entry['codec']} {entry['bytes']:,} -> {entry['stored_bytes']:,} bytes")
    orig = sum(f["bytes"] for f in files)
    stored = sum(f["stored_bytes"] for f in files)
    index = {
        "source": manifest.get("id"),
        "about": "Objects in the scan mirror, by tools/mirror/mirror_scans.py. Each rebuilds "
                 "the file named in the manifest byte for byte; sha256 is the original's.",
        "files": files,
        "totals": {"files": len(files), "original_bytes": orig, "stored_bytes": stored},
    }
    bundles = [b for b in (manifest.get("scan", {}).get(k) for k in ("page_images", "original_images", "pdf"))
               if b and b.get("size")]
    if bundles:
        index["totals"]["whole_bundle_bytes"] = sum(int(b["size"]) for b in bundles)
    save_json(index_path, index)
    print(f"{len(files)} files: {orig:,} bytes as fetched, {stored:,} bytes stored"
          + (f" ({100 * (1 - stored / orig):.1f}% smaller)" if orig else ""))
    if bundles:
        print(f"the whole bundles these come from: {index['totals']['whole_bundle_bytes']:,} bytes")
    if measure:
        alt = [f for f in files if f.get("alternatives")]
        for key in ("jxl_pixel_lossless_bytes",):
            have = [f for f in alt if key in f["alternatives"]]
            if have:
                a = sum(f["alternatives"][key] for f in have)
                b = sum(f["bytes"] for f in have)
                print(f"for comparison, {key} on the {len(have)} non-JPEG files: {b:,} -> {a:,} bytes")


def fetch_object(base, name, dest):
    if base.startswith(("https://", "http://")):
        with http_get(base.rstrip("/") + "/" + name, timeout=300) as r, open(dest, "wb") as f:
            shutil.copyfileobj(r, f)
    else:
        shutil.copyfile(os.path.join(base, name), dest)


def restore(index_path, base, scan_dir, only=None):
    """Rebuild the originals from the mirror. Returns the names restored."""
    with open(index_path, encoding="utf-8") as f:
        index = json.load(f)
    os.makedirs(scan_dir, exist_ok=True)
    done = []
    for e in index["files"]:
        if only is not None and e["file"] not in only:
            continue
        dest = os.path.join(scan_dir, e["file"])
        if os.path.exists(dest) and sha256_file(dest) == e["sha256"]:
            continue
        with tempfile.TemporaryDirectory() as tmp:
            obj = os.path.join(tmp, "obj")
            fetch_object(base, e["stored"], obj)
            if sha256_file(obj) != e["stored_sha256"]:
                sys.exit(f"{e['stored']}: mirror object doesn't match its recorded sha256")
            if e["codec"] == "jxl-jpeg":
                out = os.path.join(tmp, "out.jpg")
                subprocess.run(["djxl", obj, out, "--quiet"], check=True, capture_output=True)
            elif e["codec"] == "zstd":
                out = os.path.join(tmp, "out")
                subprocess.run(["zstd", "-q", "-d", obj, "-o", out], check=True)
            elif e["codec"] == "copy":
                out = obj
            else:
                sys.exit(f"{e['stored']}: unknown codec {e['codec']}")
            if sha256_file(out) != e["sha256"]:
                sys.exit(f"{e['file']}: rebuilt file doesn't match the original sha256")
            shutil.move(out, dest)
        done.append(e["file"])
        print(f"{e['file']}: restored from mirror ({e['codec']}), sha256 ok")
    return done


def merge(index_path, *parts):
    """Combine indexes into one, keyed by file; a later part wins."""
    by_file, source, whole = {}, None, None
    for part in parts:
        if not os.path.exists(part):
            continue
        with open(part, encoding="utf-8") as f:
            index = json.load(f)
        source = index.get("source") or source
        whole = index.get("totals", {}).get("whole_bundle_bytes") or whole
        for e in index["files"]:
            by_file[e["file"]] = e
    files = sorted(by_file.values(), key=lambda e: (e.get("leaf") is None, e.get("leaf") or 0, e["file"]))
    totals = {"files": len(files), "original_bytes": sum(e["bytes"] for e in files),
              "stored_bytes": sum(e["stored_bytes"] for e in files)}
    if whole:
        totals["whole_bundle_bytes"] = whole
    save_json(index_path, {
        "source": source,
        "about": "Objects in the scan mirror, by tools/mirror/mirror_scans.py. Each rebuilds "
                 "the file named in the manifest byte for byte; sha256 is the original's.",
        "files": files, "totals": totals})
    print(f"mirror index: {totals['files']} files, {totals['original_bytes']:,} bytes as fetched, "
          f"{totals['stored_bytes']:,} stored")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) >= 2 and args[0] == "merge":
        merge(*args[1:])
    elif len(args) == 5 and args[0] == "pack":
        pack(*args[1:], measure="--measure" in sys.argv)
    elif len(args) == 4 and args[0] == "restore":
        restore(*args[1:])
    else:
        sys.exit(__doc__)
