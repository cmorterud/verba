#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Build the site's texts again from the scan data in this repository.

  python3 tools/rebuild.py [bible|confessions|prayers|talks|summa|scg ...]
        builds the texts named (all of them if none) and says which files changed
  python3 tools/rebuild.py --check [text ...]
        builds them, compares with the files here, puts the files back, and fails if any
        word, verse or place on a page would change (.github/workflows/rebuild.yml)

The texts depend on the OCR (fetched by tools/ocr/bulk.py), the logged corrections and the
lists of automatic fixes under sources/, and the build scripts. They must not depend on the
dictionary: the check runs when data.json or engine.js change too.

After a build that changed words, tools/carry.js moves the context tags, parses, breakdowns and
the other copies' scan maps, which find a word by its number in its paragraph, to its new place.

A file whose contents are the same is left as it was, byte for byte. In <text>/scan/index.json
a build knows only the scan it reads; the entries of the other copies are kept.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def words_of(source, manifest):
    return [["python3", "tools/ocr/bulk.py", "fetch", f"ocr/{source}"],
            ["node", "tools/ocr/build_words.js", f"sources/{source}/{manifest}", f"ocr/{source}", "--text-only"]]


# text -> (the scan it is read from, the commands that build it)
TEXTS = {
    "bible": ("vulgate", words_of("vulgate", "scan-manifest.json")
              + [["python3", "tools/ocr/bible_text.py", "build"]]),
    "confessions": ("confessions-1837", words_of("confessions-1837", "manifest.json")
                    + [["python3", "tools/ocr/site_text.py", "build", "confessions"]]),
    "prayers": ("prayers", [["python3", "tools/prayers/build.py"]]),
    "talks": ("talks", [["python3", "tools/talks/build.py"]]),
    "summa": ("aquinas-st", [["python3", "tools/ocr/bulk.py", "fetch", "ocr/aquinas-st"],
                             ["python3", "tools/aquinas/summa.py", "build"]]),
    "scg": ("aquinas-scg", [["python3", "tools/ocr/bulk.py", "fetch", "ocr/aquinas-scg"],
                            ["python3", "tools/aquinas/scg.py", "build"]]),
}
REPORTS = {"summa": "ocr/aquinas-st/summa-report.md", "scg": "ocr/aquinas-scg/scg-report.md"}


def outputs(text, source):
    """The files a build of the text writes."""
    out = []
    for pattern in ("*.json", "*/*.json", f"scan/{source}/*.json"):
        out += glob.glob(os.path.join(ROOT, text, pattern))
    # folders made by other tools (context tags, parses, breakdowns, the English)
    made_elsewhere = {"tags", "parse", "breakdown", "en"}
    out = [p for p in out if os.path.relpath(p, os.path.join(ROOT, text)).split(os.sep)[0] not in made_elsewhere]
    if text in REPORTS:
        out.append(os.path.join(ROOT, REPORTS[text]))
    return set(out)


def read(paths):
    data = {}
    for p in paths:
        with open(p, "rb") as f:
            data[p] = f.read()
    return data


def restore(before, now):
    for p in now - set(before):
        os.remove(p)
    for p, data in before.items():
        with open(p, "wb") as f:
            f.write(data)


def carry(text, old):
    """Move what hangs on the text's words, given the changed files as they were."""
    with tempfile.TemporaryDirectory() as tmp:
        for p, data in old.items():
            if p.startswith(os.path.join(text, "scan") + os.sep):
                continue
            os.makedirs(os.path.dirname(os.path.join(tmp, p)), exist_ok=True)
            with open(os.path.join(tmp, p), "wb") as f:
                f.write(data)
        if subprocess.run(["node", "tools/carry.js", text, "--from-dir", tmp], cwd=ROOT).returncode:
            sys.exit(f"{text}: built, but not everything could be carried over (above)")


def rebuild(text, check):
    source, steps = TEXTS[text]
    before = read(outputs(text, source))
    try:
        for step in steps:
            r = subprocess.run(step, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            if r.returncode:
                sys.exit(f"{text}: {' '.join(step)} failed\n{r.stdout[-3000:]}")
        now = outputs(text, source)
        after = read(now)
        index = os.path.join(ROOT, text, "scan", "index.json")
        if index in before and index in after:
            old, new = json.loads(before[index]), json.loads(after[index])
            new["scans"] = new["scans"][:1] + [s for s in old["scans"] if s["id"] != new["scans"][0]["id"]]
            after[index] = json.dumps(new, ensure_ascii=False).encode() + b"\n"
        changed = []
        for p in sorted(set(before) | set(after)):
            if p in before and p in after:
                same = before[p] == after[p] or (p.endswith(".json") and json.loads(before[p]) == json.loads(after[p]))
                if same:
                    after[p] = before[p]
                    continue
            if p.endswith(".json"):  # a report may count differently without the text changing
                changed.append(os.path.relpath(p, ROOT))
        if not check:
            restore(after, now)
    finally:
        if check:
            restore(before, outputs(text, source))
    if changed and not check:
        carry(text, {p: before[os.path.join(ROOT, p)] for p in changed if os.path.join(ROOT, p) in before})
    print(f"{text}: {len(changed)} files change" + (": " + ", ".join(changed[:12]) + (" ..." if len(changed) > 12 else "") if changed else ""))
    return changed


def main():
    check = "--check" in sys.argv
    names = [a for a in sys.argv[1:] if a != "--check"] or list(TEXTS)
    unknown = [n for n in names if n not in TEXTS]
    if unknown:
        sys.exit(f"no such text: {', '.join(unknown)} (one of {', '.join(TEXTS)})")
    changed = [n for n in names if rebuild(n, check)]
    if check and changed:
        sys.exit(f"The files of {', '.join(changed)} are not what the scan data builds. If the change is meant, run "
                 f"`python3 tools/rebuild.py {' '.join(changed)}` and commit the result; if not, a build script or its data "
                 "changed the text.")


if __name__ == "__main__":
    main()
