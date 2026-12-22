#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The English beside the Confessions: confessions/en/<book>.json, E. B. Pusey's translation (Oxford, 1838).

  python3 -I tools/english/build_confessions.py [tcosa10.txt]     (without a file, it is downloaded)

The text is a public-domain digital transcription (see README.md here for the source). It prints no section
numbers, but it starts a new paragraph at each section, as the printed book does. This script counts the
paragraphs, with the exceptions in GOES_ON and STARTS. compare_confessions.py checks every start against the
section numbers printed in the scans. Typing slips are put right from confessions-corrections.json.

Output: { "<section>": "English", ... }, one file per book, and confessions/en/index.json with the counts.
The sections are the Maurist ones, which the Latin on the site has too.
"""
import hashlib, json, os, re, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
URL = "https://archive.org/download/theconfessionsof03296gut/tcosa10.txt"
SHA256 = "d2eaa086a13ebbfe06688646ce6c755c5787195579424b9dafc255f2bdf61ba5"

# Paragraphs that go on with the section before: verse quoted in it, and the prose after the verse.
# book -> the paragraphs, counted from 1
GOES_ON = {1: {27, 28, 29, 30, 31, 33, 34}, 4: {17}, 6: {27}, 8: {4, 5}, 9: {33}}
# Sections that start inside a paragraph: (book, section) -> their first words
STARTS = {
    (7, 17): "And I beheld the other things below Thee",
    (8, 12): "Thus with the baggage of this present world",
    (12, 19): '"What will ye say then, O ye gainsayers?',
    (13, 23): "For to one is given by the Spirit",
}
# Sections that Pusey begins at another sentence than the Latin on the site does (found by reading the start and
# end of every section beside the Latin): the English of (book, section) starts here instead
MOVED = {
    (2, 4): "but I, poor wretch, foamed like a troubled sea",
    (2, 15): "Behold, Thy servant, fleeing from his Lord",
    (4, 18): "If souls please thee",
    (10, 21): "Which is not wonderful, as to the body",
    (10, 27): "If I find Thee without my memory",
    (10, 58): "Shall we then account this also",
    (10, 59): "To wish, namely, to be feared and loved of men",
}


def source(path=None):
    data = open(path, "rb").read() if path else urllib.request.urlopen(URL).read()
    if hashlib.sha256(data).hexdigest() != SHA256: sys.exit("the source is not the file this was made from")
    return data.decode("latin-1").replace("\r", "")


def sections(text):
    """{ book: [the English of section 1, 2, ...] }, as transcribed and as Pusey divides it"""
    text = text[text.index("\nBOOK I\n"):text.index("GRATIAS TIBI DOMINE")]
    out = {}
    for b, book in enumerate(re.split(r"\nBOOK [IVX]+\n", text)[1:], 1):
        secs = []
        for n, p in enumerate((p for p in re.split(r"\n\s*\n", book) if p.strip()), 1):
            p = re.sub(r"\s+", " ", p.replace(">From", "From")).strip()    # ">": left by the mail it was sent in
            p = re.sub(r'(?<=[.!?]) "(?= [A-Z])', '"', p)
            if n in GOES_ON.get(b, ()): secs[-1] += " " + p; continue
            secs.append(p)
            while (b, len(secs) + 1) in STARTS:
                first = STARTS[b, len(secs) + 1]
                if secs[-1].count(first) != 1: sys.exit(f"{b}.{len(secs) + 1} does not start in paragraph {n}")
                i = secs[-1].index(first)
                secs[-1:] = [secs[-1][:i].rstrip(), secs[-1][i:]]
        out[b] = secs
    return out


def as_the_latin(english):
    """the same, with the sections of MOVED divided as the Latin has them"""
    for (b, n), first in MOVED.items():
        both = " ".join(english[b][n - 2:n])
        if both.count(first) != 1: sys.exit(f"{b}.{n} cannot start at: {first}")
        i = both.index(first)
        english[b][n - 2:n] = [both[:i].rstrip(), both[i:]]
    return english


def main():
    english = as_the_latin(sections(source(sys.argv[1] if len(sys.argv) > 1 else None)))
    with open(os.path.join(HERE, "confessions-corrections.json"), encoding="utf8") as f: corrections = json.load(f)
    out_dir = os.path.join(ROOT, "confessions", "en")
    os.makedirs(out_dir, exist_ok=True)
    total = 0
    for b, secs in english.items():
        with open(os.path.join(ROOT, "confessions", f"{b}.json"), encoding="utf8") as f:
            latin = [s for cap in json.load(f)["caps"] for s, _ in cap["secs"]]
        if latin != list(range(1, len(secs) + 1)): sys.exit(f"book {b}: {len(secs)} English sections, {len(latin)} Latin")
        for n in latin:
            for old, new in corrections.pop(f"{b}.{n}", []):
                if secs[n - 1].count(old) != 1: sys.exit(f"nothing to correct at {b}.{n}: {old}")
                secs[n - 1] = secs[n - 1].replace(old, new)
        total += len(secs)
        with open(os.path.join(out_dir, f"{b}.json"), "w", encoding="utf8") as f:
            json.dump({str(n): t for n, t in enumerate(secs, 1)}, f, ensure_ascii=False, separators=(",", ":"))
    if corrections: sys.exit(f"corrections for no section: {list(corrections)}")
    with open(os.path.join(out_dir, "index.json"), "w", encoding="utf8") as f:
        json.dump({"sections": total, "latin": total, "missing": {}}, f, separators=(",", ":"))
    print(f"{total} sections in {len(english)} books, each with its English")


if __name__ == "__main__": main()
