#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Copy what only GitHub holds to a second place, and prove that the copy can be used.

Two things can't be made again if the GitHub repository is lost: git itself (the texts, every
logged correction, the code and its history) and the OCR data of every word, which is in GitHub
Releases (tools/ocr/bulk.py). backup.yml runs this every week. The scans are not included: the
same bucket holds them already (tools/mirror/), and the Internet Archive has them.

  backup.py <store> [--repo DIR] [--keep N]

<store> is s3://<bucket>/<folder> (through the aws command) or a folder on this machine, laid out as

  git/verba-<date>.bundle       every branch and tag with its history; the newest N are kept (8)
  releases/<tag>/<asset>        each release's files; a file is added once and never deleted here
  manifest.json                 what the backup holds, with every size and sha256

A run fails unless, read back from the store: the bundle clones into a repository whose branches
stand where GitHub's do; every release file has the hash GitHub gives for it; and every file git
pins (ocr/*/*.ref.json) is among them. Older bundles are deleted only after that.
To restore: tools/backup/README.md.
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request

REPO = os.environ.get("GITHUB_REPOSITORY") or "cmorterud/verba"
BUNDLE = re.compile(r"^git/verba-\d{4}-\d\d-\d\d\.bundle$")


def run(*cmd, **kw):
    return subprocess.run(cmd, check=True, stdout=subprocess.PIPE, text=True, **kw).stdout


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


class Folder:
    """A store in a folder on this machine."""
    def __init__(self, root):
        self.root = root

    def sizes(self):
        out = {}
        for d, _, names in os.walk(self.root):
            for n in names:
                p = os.path.join(d, n)
                out[os.path.relpath(p, self.root)] = os.path.getsize(p)
        return out

    def put(self, path, key):
        to = os.path.join(self.root, key)
        os.makedirs(os.path.dirname(to), exist_ok=True)
        shutil.copyfile(path, to)

    def get(self, key, path):
        shutil.copyfile(os.path.join(self.root, key), path)

    def delete(self, key):
        os.remove(os.path.join(self.root, key))


class Bucket:
    """A store in S3 or R2. The aws command reads its keys and address from the environment."""
    def __init__(self, url):
        self.url = url.rstrip("/")
        self.bucket, _, self.folder = self.url[len("s3://"):].partition("/")
        if not self.folder:
            sys.exit("name a folder in the bucket, so the backup stays apart from the scans")

    def sizes(self):
        out = json.loads(run("aws", "s3api", "list-objects-v2", "--bucket", self.bucket,
                             "--prefix", self.folder + "/", "--output", "json") or "{}")
        return {o["Key"][len(self.folder) + 1:]: o["Size"] for o in out.get("Contents") or []}

    def put(self, path, key):
        run("aws", "s3", "cp", "--only-show-errors", path, f"{self.url}/{key}")

    def get(self, key, path):
        run("aws", "s3", "cp", "--only-show-errors", f"{self.url}/{key}", path)

    def delete(self, key):
        run("aws", "s3", "rm", "--only-show-errors", f"{self.url}/{key}")


def fetch(url, accept, token=True):
    headers = {"Accept": accept, "User-Agent": "verba-backup"}
    if token and os.environ.get("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=120)


def releases():
    out = []
    while True:
        page = len(out) // 100 + 1
        with fetch(f"https://api.github.com/repos/{REPO}/releases?per_page=100&page={page}", "application/vnd.github+json") as r:
            got = json.load(r)
        out += got
        if len(got) < 100:
            return out


def heads(repo):
    lines = run("git", "-C", repo, "for-each-ref", "--format=%(refname) %(objectname)", "refs/heads", "refs/tags").split("\n")
    return dict(line.split(" ") for line in lines if line)


def pins(repo):
    """The release files the main branch names: {(tag, asset): sha256}."""
    out = {}
    names = run("git", "-C", repo, "ls-tree", "-r", "--name-only", "main", "ocr", "sources").split("\n")
    for name in names:
        if name.endswith(".ref.json"):
            ref = json.loads(run("git", "-C", repo, "show", f"main:{name}"))
            tag, asset = ref["url"].split("/releases/download/")[1].split("/")
            out[(tag, asset)] = ref["asset_sha256"]
    return out


def save_assets(store, have, tmp):
    listed = []
    for rel in releases():
        for a in rel["assets"]:
            key = f"releases/{rel['tag_name']}/{a['name']}"
            digest = (a.get("digest") or "").replace("sha256:", "")
            if have.get(key) != a["size"]:
                path = os.path.join(tmp, "asset")
                with fetch(a["browser_download_url"], "application/octet-stream", token=False) as r, open(path, "wb") as f:
                    shutil.copyfileobj(r, f, 1 << 20)
                got = sha256(path)
                if os.path.getsize(path) != a["size"] or (digest and got != digest):
                    sys.exit(f"{key}: the download isn't the file GitHub describes")
                digest = got
                store.put(path, key)
                print(f"added {key} ({a['size'] / 1e6:.1f} MB)")
            listed.append({"key": key, "tag": rel["tag_name"], "name": a["name"], "bytes": a["size"], "sha256": digest})
    if not listed:
        sys.exit("GitHub lists no release files")
    return listed


def check_assets(store, listed, pinned, tmp):
    held = {}
    for a in listed:
        path = os.path.join(tmp, "asset")
        store.get(a["key"], path)
        got = sha256(path)
        if a["sha256"] and got != a["sha256"]:
            sys.exit(f"{a['key']}: the stored copy differs from GitHub's")
        a["sha256"] = got
        held[(a["tag"], a["name"])] = got
    os.remove(path)
    wrong = [f"{tag}/{name}" for (tag, name), sha in pinned.items() if held.get((tag, name)) != sha]
    if wrong:
        sys.exit(f"git pins files the backup doesn't have, or has differently: {', '.join(wrong)}")
    print(f"{len(listed)} release files read back and right, {len(pinned)} of them pinned by git")


def check_bundle(store, key, sha, want, tmp):
    path = os.path.join(tmp, "back.bundle")
    store.get(key, path)
    if sha256(path) != sha:
        sys.exit(f"{key}: the stored copy differs from the one made")
    clone = os.path.join(tmp, "clone.git")
    run("git", "clone", "--quiet", "--mirror", path, clone)
    if heads(clone) != want:
        sys.exit(f"{key}: a clone from it isn't the repository it was made from")
    run("git", "-C", clone, "fsck", "--connectivity-only", "--no-dangling")
    print(f"{key}: read back and cloned, {len(want)} branches and tags as on GitHub")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("store")
    ap.add_argument("--repo", help="a clone of the repository with every branch (default: clone it from GitHub)")
    ap.add_argument("--keep", type=int, default=8, help="bundles to keep")
    args = ap.parse_args()
    if args.keep < 1:
        sys.exit("--keep must be 1 or more")
    store = Bucket(args.store) if args.store.startswith("s3://") else Folder(args.store)
    with tempfile.TemporaryDirectory() as tmp:
        repo = args.repo
        if not repo:
            # --bare: branches and tags, not the refs GitHub keeps for old pull requests
            repo = os.path.join(tmp, "repo.git")
            run("git", "clone", "--quiet", "--bare", f"https://github.com/{REPO}.git", repo)
        want = heads(repo)
        have = store.sizes()

        today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
        key, path = f"git/verba-{today}.bundle", os.path.join(tmp, "verba.bundle")
        run("git", "-C", repo, "bundle", "create", "--quiet", path, "HEAD", "--branches", "--tags")
        bundle = {"key": key, "bytes": os.path.getsize(path), "sha256": sha256(path)}
        store.put(path, key)
        os.remove(path)
        print(f"added {key} ({bundle['bytes'] / 1e6:.0f} MB)")
        listed = save_assets(store, have, tmp)

        check_bundle(store, key, bundle["sha256"], want, tmp)
        check_assets(store, listed, pins(repo), tmp)

        path = os.path.join(tmp, "manifest.json")
        with open(path, "w") as f:
            json.dump({"repository": REPO, "made": today, "git": bundle, "refs": want, "releases": listed}, f, indent=1)
        store.put(path, "manifest.json")

        for old in sorted(k for k in store.sizes() if BUNDLE.match(k))[:-args.keep]:
            store.delete(old)
            print(f"deleted {old}, older than the {args.keep} kept")
        total = store.sizes()
        print(f"the backup: {len(total)} files, {sum(total.values()) / 1e9:.2f} GB")


if __name__ == "__main__":
    main()
