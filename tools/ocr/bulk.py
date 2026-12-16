#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Keep the bulky OCR data out of git, pinned from git by sha256.

Every OCR run writes, for each source, data about every single word: the page files
(ocr/<id>/NNNN.json, each word with its box and confidence), the word list (words.json)
and the cross-check and grammar files built from them. For the Vulgate that is ~100 MB a
run, for Aquinas's opera omnia gigabytes, and git keeps every run forever. GitHub wants
repositories under 1 GB, so these files live as assets of a GitHub Release instead, one
release per source (tag ocr-data-<id>). What git keeps is a small pointer next to where the
file would be, e.g. ocr/vulgate/words.json.ref.json:

  {"file": "words.json", "sha256": "<of the file itself>", "bytes": ...,
   "url": "https://github.com/<repo>/releases/download/ocr-data-vulgate/words-<sha>.json.gz",
   "asset_sha256": "<of the .gz>", "made_by_run": "<Actions run>"}

The page files of a source travel together as one archive, pinned by pages.ref.json with
each page's own sha256. Assets are named by the hash of what they hold, so a new run adds
a new asset and never replaces an old one: every commit's pointers keep working, and a
download is only accepted if its hash matches the pointer. The text (ocr/<id>/text/),
corrections, manifests and reports stay in git.

  bulk.py push  <ocr-dir> ...   upload the bulky files found there, write their pointers
                                (needs GITHUB_TOKEN or GH_TOKEN with contents: write)
  bulk.py fetch <ocr-dir> ...   download what the pointers name and check the hashes;
                                files already there are kept, never overwritten
  bulk.py check <ocr-dir> ...   say, for each pointer, whether the local copy matches
                                (fails only if a local copy differs; missing is fine)

Python tools call ensure_local(path) before opening one of these files, and build_words.js
runs `bulk.py fetch`, so a fresh checkout works without a manual step.
"""
import gzip
import hashlib
import io
import json
import os
import re
import sys
import tarfile
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import USER_AGENT, http_get, save_json, sha256_file  # noqa: E402

# Files that hold data about every word (crosscheck*.json: crosscheck.json,
# crosscheck-words.json, crosscheck-copy2.json, ...). Pointers are "<name>.ref.json".
BULK = re.compile(r"^(words|words-raw|grammar|crosscheck(-[a-z0-9-]+)?)\.json$")
PAGE = re.compile(r"^\d{4,}\.json$")  # ocr/<id>/NNNN.json, one per page read
PAGES_REF = "pages.ref.json"
REPO = os.environ.get("GITHUB_REPOSITORY") or "cmorterud/verba"
API = "https://api.github.com"


def ref_path(path):
    return path + ".ref.json"


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _gzip(data):
    # mtime 0 and no file name, so the same content gives the same bytes
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb", compresslevel=9, mtime=0, filename="") as g:
        g.write(data)
    return buf.getvalue()


def _tar_pages(ocr_dir, names):
    """A deterministic .tar of the page files: sorted, no owners, no times."""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.PAX_FORMAT) as tar:
        for name in names:
            with open(os.path.join(ocr_dir, name), "rb") as f:
                data = f.read()
            info = tarfile.TarInfo(name)
            info.size, info.mtime, info.mode = len(data), 0, 0o644
            tar.addfile(info, io.BytesIO(data))
    return buf.getvalue()


def page_names(ocr_dir):
    return sorted(n for n in os.listdir(ocr_dir) if PAGE.match(n))


def _listing_sha(files):
    """One hash for a set of files: of the sorted "<name> <sha256>" lines."""
    return _sha("".join(f"{n} {files[n]}\n" for n in sorted(files)).encode())


# ---- GitHub Releases ----------------------------------------------------------------------

def _token():
    t = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not t:
        sys.exit("bulk.py push needs GITHUB_TOKEN or GH_TOKEN (contents: write)")
    return t


def _api(method, url, body=None, data=None, content_type=None):
    headers = {"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json",
               "Authorization": f"Bearer {_token()}", "X-GitHub-Api-Version": "2022-11-28"}
    if body is not None:
        data, content_type = json.dumps(body).encode(), "application/json"
    if content_type:
        headers["Content-Type"] = content_type
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read() or b"null")


def _release(source):
    tag = f"ocr-data-{source}"
    try:
        return _api("GET", f"{API}/repos/{REPO}/releases/tags/{tag}")
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
    return _api("POST", f"{API}/repos/{REPO}/releases", body={
        "tag_name": tag, "name": f"OCR data: {source}", "prerelease": True,
        "body": (f"Per-word OCR data for `{source}` (page files, word list, cross-check), kept "
                 f"out of git by tools/ocr/bulk.py. Each asset is named by the hash of what it "
                 f"holds and pinned from git by `ocr/{source}/*.ref.json`. Never delete an asset: "
                 f"old commits point at it."),
    })


def _assets(rel):
    out, page = {}, 1
    while True:
        batch = _api("GET", f"{API}/repos/{REPO}/releases/{rel['id']}/assets?per_page=100&page={page}")
        out.update({a["name"]: a for a in batch})
        if len(batch) < 100:
            return out
        page += 1


def _upload(rel, existing, name, data):
    url = f"https://github.com/{REPO}/releases/download/{rel['tag_name']}/{name}"
    if name in existing:
        print(f"  {name}: already uploaded")
        return url
    up = rel["upload_url"].split("{")[0] + "?" + urllib.parse.urlencode({"name": name})
    _api("POST", up, data=data, content_type="application/octet-stream")
    print(f"  {name}: uploaded ({len(data) / 1e6:.1f} MB)")
    return url


def _run_url():
    if os.environ.get("GITHUB_RUN_ID"):
        server = os.environ.get("GITHUB_SERVER_URL", "https://github.com")
        return f"{server}/{REPO}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
    return None


def push(ocr_dir):
    source = os.path.basename(os.path.normpath(ocr_dir))
    files = sorted(n for n in os.listdir(ocr_dir) if BULK.match(n))
    pages = page_names(ocr_dir)
    if not files and not pages:
        print(f"{ocr_dir}: nothing to push")
        return
    if pages and os.path.exists(os.path.join(ocr_dir, PAGES_REF)):
        _fetch_pages(ocr_dir)  # pages this run didn't read keep their earlier OCR
        pages = page_names(ocr_dir)
    print(f"{ocr_dir}: {len(files)} files, {len(pages)} pages")
    rel = _release(source)
    existing = _assets(rel)
    for name in files:
        path = os.path.join(ocr_dir, name)
        with open(path, "rb") as f:
            data = f.read()
        sha = _sha(data)
        ref = ref_path(path)
        if os.path.exists(ref) and json.load(open(ref)).get("sha256") == sha:
            print(f"  {name}: pointer already current")
            continue
        gz = _gzip(data)
        stem, ext = os.path.splitext(name)
        asset = f"{stem}-{sha[:16]}{ext}.gz"
        url = _upload(rel, existing, asset, gz)
        save_json(ref, {"about": "Kept out of git by tools/ocr/bulk.py: download with "
                                 "`python3 tools/ocr/bulk.py fetch " + ocr_dir + "`.",
                        "file": name, "sha256": sha, "bytes": len(data),
                        "url": url, "asset_sha256": _sha(gz), "asset_bytes": len(gz),
                        "made_by_run": _run_url()})
    if pages:
        hashes = {n: sha256_file(os.path.join(ocr_dir, n)) for n in pages}
        content = _listing_sha(hashes)
        ref = os.path.join(ocr_dir, PAGES_REF)
        if os.path.exists(ref) and json.load(open(ref)).get("sha256") == content:
            print(f"  pages: pointer already current")
            return
        tgz = _gzip(_tar_pages(ocr_dir, pages))
        url = _upload(rel, existing, f"pages-{content[:16]}.tar.gz", tgz)
        save_json(ref, {"about": "The page files (NNNN.json) of this source, kept out of git by "
                                 "tools/ocr/bulk.py: download with `python3 tools/ocr/bulk.py fetch "
                                 + ocr_dir + "`. sha256 is of the sorted \"<name> <sha256>\\n\" lines.",
                        "sha256": content, "count": len(pages),
                        "url": url, "asset_sha256": _sha(tgz), "asset_bytes": len(tgz),
                        "made_by_run": _run_url(), "files": hashes})


# ---- fetching -----------------------------------------------------------------------------

def _download(ref):
    with http_get(ref["url"], timeout=600) as r:
        data = r.read()
    if _sha(data) != ref["asset_sha256"]:
        raise RuntimeError(f"{ref['url']}: sha256 {_sha(data)} != pinned {ref['asset_sha256']}")
    return gzip.decompress(data)


def _fetch_file(ocr_dir, name):
    path = os.path.join(ocr_dir, name)
    ref = json.load(open(ref_path(path)))
    data = _download(ref)
    if _sha(data) != ref["sha256"]:
        raise RuntimeError(f"{path}: content sha256 doesn't match its pointer")
    tmp = path + ".part"
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, path)
    print(f"{path}: fetched ({len(data) / 1e6:.1f} MB), sha256 checked", file=sys.stderr)


def _fetch_pages(ocr_dir, only_missing=True):
    ref = json.load(open(os.path.join(ocr_dir, PAGES_REF)))
    want = ref["files"]
    if only_missing and all(os.path.exists(os.path.join(ocr_dir, n)) for n in want):
        return
    if _listing_sha(want) != ref["sha256"]:
        raise RuntimeError(f"{ocr_dir}/{PAGES_REF}: page list doesn't match its sha256")
    n = 0
    with tarfile.open(fileobj=io.BytesIO(_download(ref)), mode="r:") as tar:
        for m in tar.getmembers():
            if not m.isfile() or m.name not in want or "/" in m.name:
                continue
            path = os.path.join(ocr_dir, m.name)
            if os.path.exists(path):
                continue  # a newer local copy (e.g. this run's OCR) wins
            data = tar.extractfile(m).read()
            if _sha(data) != want[m.name]:
                raise RuntimeError(f"{path}: sha256 doesn't match {PAGES_REF}")
            with open(path, "wb") as f:
                f.write(data)
            n += 1
    print(f"{ocr_dir}: {n} page files fetched, sha256 checked", file=sys.stderr)


def _pointed(ocr_dir):
    """The bulky files that have a pointer here."""
    return sorted(n[:-len(".ref.json")] for n in os.listdir(ocr_dir)
                  if n.endswith(".ref.json") and BULK.match(n[:-len(".ref.json")]))


def fetch(ocr_dir):
    for name in _pointed(ocr_dir):
        if not os.path.exists(os.path.join(ocr_dir, name)):
            _fetch_file(ocr_dir, name)
    if os.path.exists(os.path.join(ocr_dir, PAGES_REF)):
        _fetch_pages(ocr_dir)


def ensure_local(path):
    """Make sure a bulky OCR file is on disk before opening it; returns the path.
    Fetches it (or the page archive it belongs to) if a pointer names it."""
    if os.path.exists(path):
        return path
    d, name = os.path.split(path)
    if os.path.exists(ref_path(path)):
        _fetch_file(d, name)
    elif PAGE.match(name) and os.path.exists(os.path.join(d, PAGES_REF)):
        _fetch_pages(d)
    return path


def check(ocr_dir):
    ok = True
    for name in _pointed(ocr_dir):
        path = os.path.join(ocr_dir, name)
        ref = json.load(open(ref_path(path)))
        state = "missing" if not os.path.exists(path) else (
            "matches" if sha256_file(path) == ref["sha256"] else "DIFFERS (newer local run?)")
        ok &= state != "DIFFERS (newer local run?)"  # missing only means not fetched yet
        print(f"{path}: {state}")
    rp = os.path.join(ocr_dir, PAGES_REF)
    if os.path.exists(rp):
        want = json.load(open(rp))["files"]
        have = {n: sha256_file(os.path.join(ocr_dir, n)) for n in want if os.path.exists(os.path.join(ocr_dir, n))}
        same = sum(have[n] == want[n] for n in have)
        ok &= same == len(have)
        print(f"{ocr_dir}: {same}/{len(want)} pages match, {len(want) - len(have)} missing")
    return ok


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ("push", "fetch", "check"):
        sys.exit(__doc__)
    cmd, dirs = sys.argv[1], sys.argv[2:]
    ok = True
    for d in dirs:
        if not os.path.isdir(d):
            continue
        if cmd == "push":
            push(d)
        elif cmd == "fetch":
            fetch(d)
        else:
            ok &= check(d)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
