#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Build the site's text of Aquinas's talks on the prayers, and check every word against the page.

sources/talks/text.json has the talks as read from the page images of the Parma edition. This lines
them up, word by word, with the OCR of the same pages (ocr/talks/words.json, made by
tools/prayers/read.py). Every place where the two differ must be logged in
sources/talks/corrections.json, with who read it. That works both ways: the build fails on a word of
ours that the OCR doesn't have, and on a word of the page that ours doesn't have. So no word gets in
that the page doesn't print, and no line of the page is skipped.

A second old book with the same talks (SECOND) is lined up with our words too. Its text comes from
other manuscripts and often words things differently, so there nothing has to be logged: a word it
has in the same place is marked as found. Where its reading is logged, the popup shows it. Any other
word gets no place there, and the popup shows the lines around it.

usage: python3 tools/talks/build.py          build talks/ (tools/rebuild.py talks does this)
       python3 tools/talks/build.py --open   list the differences that are not logged yet, as JSON
"""
import difflib
import json
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools", "prayers"))
from build import IMAGE_BASE, PAGE_URL, align, join, load, page_numbers, plain, save, words  # noqa: E402

PRIMARY = "talks"
SECOND = "talks-vives"
CITE = {
    PRIMARY: "Parma edition, vol. XVI, 1865",
    SECOND: "Vivès edition, vol. XXVII, Paris, 1875",
}


def spelled(word):
    """A word as compared: case, i/j, u/v and ligatures don't count, nor does "coelum" for "caelum"."""
    return plain(word).replace("oe", "ae")


def flatten(talk):
    """Every word of a talk: (chapter, paragraph key, word number, word). The printed heading of a
    chapter is "h", the phrase under it "t", the paragraphs "p1", "p2"..."""
    out = []
    for n, c in enumerate(talk["chapters"], 1):
        for key, text in [("h", c["label"]), ("t", c["title"])] + [(f"p{k}", t) for k, t in enumerate(c["paras"], 1)]:
            out += [(n, key, i, w) for i, w in enumerate(words(text))]
    return out


def pair(ours, theirs):
    """What the book prints for each of our words, or None where nothing answers to it."""
    out = [None] * len(ours)
    sm = difflib.SequenceMatcher(None, [spelled(w) for w in ours], [spelled(w) for w in theirs], autojunk=False)
    for op, a, b, c, d in sm.get_opcodes():
        if b - a == d - c:
            out[a:b] = theirs[c:d]
    return out


def blocks(sm):
    """The stretches that agree and differ (difflib's opcodes), with one repair. Where the OCR cut a word
    in two, a small word further on ("est") can be taken for the one before ("cst"). That leaves words of
    the page over, then one word that agrees, then words of ours over: those three are one difference."""
    out = []
    for op in sm.get_opcodes():
        out.append(list(op))
        if len(out) > 2 and [o[0] for o in out[-3:]] == ["insert", "equal", "replace"]:
            (_, a, _, c, d), (_, a2, b2, _, _), (_, a3, b3, c3, d3) = out[-3:]
            if d - c > 1 and b2 - a2 == 1 and b3 - a3 > d3 - c3:
                out[-3:] = [["replace", a, b3, c, d3]]
    return out


class Source:
    def __init__(self, sid):
        self.id = sid
        self.ocr = load("ocr", sid, "words.json")
        self.regions = load("sources", sid, "regions.json")["talks"]
        self.log = {}
        for c in load("sources", sid, "corrections.json")["corrections"]:
            self.log[(c["talk"], c["chapter"], c["para"], c["word"], c["text"], c["ocr"])] = c
        self.used, self.open = set(), []

    def place(self, talk):
        """{chapter: {paragraph key: [a place for each word]}} (tools/ocr/scan_map.py says what the parts are)"""
        flat, ocr = flatten(talk), join(self.ocr["talks"][talk["id"]]["la"])
        out = {}
        sm = difflib.SequenceMatcher(None, [spelled(w) for *_, w in flat], [spelled(t) for t, _ in ocr], autojunk=False)
        for op, a, b, c, d in blocks(sm):
            if op == "equal":
                got = [at for _, at in ocr[c:d]]
            else:
                got = self.differ(talk["id"], flat, a, b, ocr[c:d])
            for (n, key, _, _), e in zip(flat[a:b], got):
                out.setdefault(n, {}).setdefault(key, []).append(e)
        return out

    def differ(self, tid, flat, a, b, ocr):
        """The places of words a to b, which the OCR read as something else (ocr: what it read there)."""
        ours = [w for *_, w in flat[a:b]]
        read = " ".join(t for t, _ in ocr)
        if "".join(map(spelled, ours)) == spelled(read):  # only the spaces differ
            return [at for _, at in align(ours, ocr)]
        # a difference is named by our first word in it, or, where we have none, by the word that follows
        n, para, i, _ = flat[min(a, len(flat) - 1)]
        key = (tid, n, para, i, " ".join(ours), read)
        fix = self.log.get(key)
        if not fix:
            self.open.append({"talk": tid, "chapter": n, "para": para, "word": i, "text": " ".join(ours), "ocr": read,
                              "places": [at for _, at in ocr]})
            return [0] * len(ours)
        self.used.add(key)
        if "at" in fix:  # the OCR saw nothing here: where the word stands, found by eye
            return [[*fix["at"], 0, ["", "review", fix["by"]]]]
        out = []
        for w, (was, at), book in zip(ours, align(ours, ocr), pair(ours, words(fix["reading"]))):
            if not at or book is None:
                out.append(0)
            elif spelled(book) != spelled(w):
                out.append([*at, book])
            elif spelled(was) != spelled(w):
                out.append([*at, 0, [was, "review", fix["by"]]])
            else:
                out.append(at)
        return out

    def scan(self, role, maps):
        m = load("sources", self.id, "manifest.json")
        boxes = [e for t in maps.values() for c in t.values() for ws in c.values() for e in ws if e]
        regions = [b for t in self.regions.values() for b in t["la"]]
        pages = {}
        for leaf in sorted({e[0] for e in boxes}):
            cols = [b for b in regions if b[0] == leaf]
            pages[str(leaf)] = [*self.ocr["sizes"][str(leaf)], min(b[1] for b in cols), max(b[3] for b in cols)]
        item = m["scan"]["identifier"]
        return {"id": self.id, "role": role, "cite": CITE[self.id], "title": m["edition"]["title"], "library": "Internet Archive",
                "item": item, "item_url": m["scan"]["item_url"], "digitized_by": m["scan"]["digitized_by"], "page_url": PAGE_URL,
                "page_numbers": page_numbers(item), "image": self.id + "/{leaf}.avif", "pages": pages}


def main(list_open):
    talks = load("sources", PRIMARY, "text.json")["talks"]
    sources = [Source(PRIMARY), Source(SECOND)]
    maps = {s.id: {t["id"]: s.place(t) for t in talks} for s in sources}
    if list_open:
        print(json.dumps({s.id: s.open for s in sources}, ensure_ascii=False, indent=1))
        return
    if sources[0].open:
        sys.exit("The page and the text differ here, and it is not logged in corrections.json: " + json.dumps(sources[0].open, ensure_ascii=False)[:3000])
    for s in sources:
        stale = [c for k, c in s.log.items() if k not in s.used]
        if stale:
            sys.exit(f"sources/{s.id}/corrections.json: entries that match nothing: {json.dumps(stale, ensure_ascii=False)[:1500]}")

    index = []
    for t in talks:
        chapters = []
        for n, c in enumerate(t["chapters"], 1):
            save({"talk": t["id"], "n": n, "label": c["label"], "title": c["title"], "paras": c["paras"]}, "talks", t["id"], f"{n}.json", indent=0)
            chapters.append([n, c["label"], c["title"], len(c["paras"])])
            for s in sources:
                found = {k: ws for k, ws in maps[s.id][t["id"]].get(n, {}).items() if k != "h"}
                save({"source": s.id, "book": f"{t['id']}-{n}", **({"exact": True} if s.id == PRIMARY else {}), "words": found},
                     "talks", "scan", s.id, f"{t['id']}-{n}.json")
        index.append({"id": t["id"], "la": t["la"], "en": t["en"], "prayer": t["prayer"], "chs": chapters})
    save({"talks": index}, "talks", "index.json", indent=1)
    save({"text": "talks", "image_base": IMAGE_BASE,
          "scans": [s.scan("primary" if s.id == PRIMARY else "cross-check", maps[s.id]) for s in sources]}, "talks", "scan", "index.json")
    both = [e for t in maps[SECOND].values() for c in t.values() for ws in c.values() for e in ws]
    print(f"{len(talks)} talks, {sum(len(flatten(t)) for t in talks)} words, every one found on its page; "
          f"the second book has {sum(1 for e in both if e and not (len(e) > 5 and e[5]))} of them in the same place")


if __name__ == "__main__":
    main("--open" in sys.argv)
