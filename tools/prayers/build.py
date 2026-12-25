#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Build the site's prayers from the scan, and check every word against the page.

sources/prayers/text.json has the prayers as read from the page images. This lines each word up
with the OCR of its own page (ocr/<source>/words.json, tools/prayers/read.py). Where the two
differ, the reading must be logged in sources/<source>/corrections.json, with who read it; the
build fails on a word that is not. So no word gets in that the page doesn't print.

Three older books that print the same prayers are lined up the same way (SECOND): there a logged
reading says what that book prints, and where it is another word the popup says so.

usage: python3 tools/prayers/build.py          build prayers/ (tools/rebuild.py prayers does this)
       python3 tools/prayers/build.py --open   list the differences that are not logged yet, as JSON
"""
import difflib
import json
import os
import re
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools", "ocr"))
from common import norm_token  # noqa: E402
from scan_map import IMAGE_BASE, PAGE_URL, page_numbers  # noqa: E402

PRIMARY = "prayers"
SECOND = ["prayers-breviary", "prayers-missal", "prayers-raccolta"]
CITE = {
    "prayers": "A Manual of Prayers, New York, 1896",
    "prayers-breviary": "Roman Breviary, Ratisbon: Pustet, 1888",
    "prayers-missal": "Roman Missal, Tournai: Desclée, 1889",
    "prayers-raccolta": "The Raccolta, Woodstock, Maryland, 1878",
}


def load(*path):
    with open(os.path.join(ROOT, *path), encoding="utf-8") as f:
        return json.load(f)


def save(data, *path, indent=None):
    path = os.path.join(ROOT, *path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=indent)
        f.write("\n")


def words(text):
    """The tappable words of a line, as site.js draws them (labels and digits are not words)."""
    return re.findall(r"[^\W\d_]+", re.sub(r"<[^>]*>", " ", text))


def plain(word):
    return re.sub(r"[^\w]|[\d_]", "", norm_token(word))


def join(ocr):
    """Words broken at a line end put together, in the place of their first half."""
    out = []
    for text, *place in ocr:
        if out and out[-1][0].endswith("-") and plain(out[-1][0]):
            out[-1] = (out[-1][0][:-1] + text, out[-1][1])
        else:
            out.append((text, place))
    # "God's" and "white-robed" are two words each, as words() counts them
    return [(part, p) for t, p in out for part in re.split(r"[^\w]+", t) if plain(part)]


def align(want, ocr):
    """For each word wanted: (what the OCR read there, its place or None). Lined up letter by
    letter, so two words the OCR ran together, or one it cut in two, still find each other."""
    a = [(c, i) for i, w in enumerate(want) for c in plain(w)]
    b = [(c, j) for j, (t, _) in enumerate(ocr) for c in plain(t)]
    hits = [{} for _ in want]
    sm = difflib.SequenceMatcher(None, [c for c, _ in a], [c for c, _ in b], autojunk=False)
    for m in sm.get_matching_blocks():
        for k in range(m.size):
            j = b[m.b + k][1]
            hits[a[m.a + k][1]][j] = hits[a[m.a + k][1]].get(j, 0) + 1
    # an OCR word belongs to the wanted word that shares most of its letters
    owner = {}
    for i, h in enumerate(hits):
        for j, n in h.items():
            if n > owner.get(j, (0, 0))[0]:
                owner[j] = (n, i)
    out = []
    for i, h in enumerate(hits):
        own = sorted(j for j in h if owner[j][1] == i)
        shared = sorted(h, key=lambda j: -h[j])[:1]
        js = own or ([shared[0]] if shared and h[shared[0]] * 2 >= len(plain(want[i])) else [])
        out.append((" ".join(ocr[j][0] for j in js), ocr[js[0]][1] if js else None))
    return out


def agrees(found, k, flat):
    """Whether the OCR has the word: the same letters, or the word and its neighbors run together
    ("factasunt" for "facta sunt")."""
    read, at = found[k]
    if plain(read) == plain(flat[k][2]):
        return True
    same = [i for i, f in enumerate(found) if at and f == (read, at)]
    return len(same) > 1 and plain(read) == "".join(plain(flat[i][2]) for i in same)


class Source:
    def __init__(self, sid):
        self.id = sid
        self.ocr = load("ocr", sid, "words.json")
        path = os.path.join(ROOT, "sources", sid, "corrections.json")
        self.log = load("sources", sid, "corrections.json")["corrections"] if os.path.exists(path) else []
        self.logged = {(c["prayer"], c.get("lang", "la"), c["line"], c["word"], c["ocr"]): c for c in self.log}
        self.not_here = load("sources", sid, "regions.json").get("not_here", {})
        self.used, self.open = set(), []

    def place(self, pid, lang, lines):
        """{line: [(word, what the OCR read, its place, the correction logged or None), ...]}, or None
        where this book doesn't have the prayer. Lines it leaves out ("not_here" in regions.json) are skipped."""
        ocr = self.ocr["prayers"].get(pid, {}).get(lang)
        if not ocr:
            return None
        gone = self.not_here.get(pid, [])
        lines = [(n, t) for n, t in lines if n not in gone]
        flat = [(n, i, w) for n, t in lines for i, w in enumerate(words(t))]
        out = {n: [] for n, _ in lines}
        found = align([w for _, _, w in flat], join(ocr))
        for k, ((n, i, w), (read, at)) in enumerate(zip(flat, found)):
            fix = None
            if not agrees(found, k, flat):
                key = (pid, lang, n, i, read)
                fix = self.logged.get(key)
                if fix:
                    self.used.add(key)
                else:
                    self.open.append({"prayer": pid, **({"lang": lang} if lang != "la" else {}), "line": n, "word": i,
                                      "ocr": read, "reading": w, **({"leaf": at[0], "bbox": at[1:]} if at else {})})
            out[n].append((w, read, at, fix))
        return out


def entry(w, read, at, fix):
    """A word's place for the popup (tools/ocr/scan_map.py says what the parts are)."""
    if fix and fix.get("bbox"):
        at = [fix["leaf"], *fix["bbox"]]
    if not at:
        return 0
    if not fix:
        return at
    other = 0 if plain(fix["reading"]) == plain(w) else fix["reading"]
    return [*at, other, [read, "review", fix["by"]]] if not other else [*at, other]


def scan_entry(src, role, maps):
    m = load("sources", src.id, "manifest.json")
    boxes = [e for book in maps.values() for ws in book.values() for e in ws if e]
    regions = [b for p in load("sources", src.id, "regions.json")["prayers"].values() for b in p["la"]]
    pages = {}
    for leaf in sorted({e[0] for e in boxes}):
        cols = [b for b in regions if b[0] == leaf]
        pages[str(leaf)] = [*src.ocr["sizes"][str(leaf)], min(b[1] for b in cols), max(b[3] for b in cols)]
    item = m["scan"]["identifier"]
    return {"id": src.id, "role": role, "cite": CITE[src.id], "title": m["edition"]["title"], "library": "Internet Archive",
            "item": item, "item_url": m["scan"]["item_url"], "digitized_by": m["scan"]["digitized_by"], "page_url": PAGE_URL,
            "page_numbers": page_numbers(item), "image": src.id + "/{leaf}.avif",
            **({"books": list(maps)} if role != "primary" else {}), "pages": pages}


def main(list_open):
    prayers = load("sources", "prayers", "text.json")["prayers"]
    sources = [Source(s) for s in [PRIMARY, *SECOND]]
    maps = {s.id: {} for s in sources}
    for p in prayers:
        la = [(n + 1, t) for n, (t, _) in enumerate(p["lines"])]
        for s in sources:
            got = s.place(p["id"], "la", la)
            if got:
                maps[s.id][p["id"]] = {str(n): [entry(*x) for x in ws] for n, ws in got.items()}
        # the English stands beside the Latin in the same book; its words are checked the same way
        sources[0].place(p["id"], "en", [(n + 1, e) for n, (_, e) in enumerate(p["lines"])])
    missing = {s.id: s.open for s in sources if s.open}
    if list_open:
        print(json.dumps(missing, ensure_ascii=False, indent=1))
        return
    if missing:
        sys.exit("Not on the page, and not logged in corrections.json: " + json.dumps(missing, ensure_ascii=False)[:3000])
    for s in sources:
        stale = [c for k, c in s.logged.items() if k not in s.used]
        if stale:
            sys.exit(f"sources/{s.id}/corrections.json: entries that match no word: {json.dumps(stale, ensure_ascii=False)[:1500]}")

    for p in prayers:
        save({"id": p["id"], "la": p["la"], "en": p["en"], "about": p["about"], **({"english": p["english"]} if "english" in p else {}),
              "lines": [[n + 1, t] for n, (t, _) in enumerate(p["lines"])]}, "prayers", p["id"] + ".json")
        save({str(n + 1): e for n, (_, e) in enumerate(p["lines"])}, "prayers", "en", p["id"] + ".json", indent=0)
    save([{"id": p["id"], "la": p["la"], "en": p["en"], "kind": p["kind"], "lines": len(p["lines"])} for p in prayers],
         "prayers", "index.json", indent=1)
    for s in sources:
        for pid, w in maps[s.id].items():
            save({"source": s.id, "book": pid, **({"exact": True} if s.id == PRIMARY else {}), "words": w}, "prayers", "scan", s.id, pid + ".json")
    save({"text": "prayers", "image_base": IMAGE_BASE,
          "scans": [scan_entry(s, "primary" if s.id == PRIMARY else "cross-check", maps[s.id]) for s in sources]}, "prayers", "scan", "index.json")
    n = sum(len(words(t)) for p in prayers for t, _ in p["lines"])
    print(f"{len(prayers)} prayers, {n} Latin words, every one found on its page")


if __name__ == "__main__":
    main("--open" in sys.argv)
