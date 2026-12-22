#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The English beside the Vulgate: bible/en/<book>.json, the Douay-Rheims Bible in Challoner's revision.

  python3 tools/english/build_douay.py [dr.txt]     (without a file, it is downloaded)

The text is a public-domain digital transcription (see README.md here for the source). This script splits it
into verses, leaves out Challoner's notes, the chapter summaries and the book introductions, repairs the
transcription's numbering slips, and keeps a verse only where the Latin on the site has that verse. Every
repair of the numbering is by rule and printed.

The transcription has slips of its own, and lost a few verses. Both are put right from printed Bibles:
corrections.json holds the words changed (where the printings compare_scan.py reads agree against it), and
from_scan.json the 47 verses it lacks or cut short, read on the pages of the 1914 printing.

Output: { "<chapter>:<verse>": "English", ... }, one file per book, and bible/en/index.json with the counts.
"""
import collections, hashlib, json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
URL = "https://archive.org/download/thebibledouayrhe08300gut/8300.txt"
SHA256 = "f160107f12cff3546801b94981f28bf55841c2cc40a9f0f78b5d28d1712b5f91"

HERE = os.path.dirname(os.path.abspath(__file__))
CORRECTIONS = json.load(open(os.path.join(HERE, "corrections.json"), encoding="utf8"))
SCAN = json.load(open(os.path.join(HERE, "from_scan.json"), encoding="utf8"))["verses"]

HEAD = re.compile(r"^([A-Za-z0-9 ]+?) Chapte?r? (\d+)\.?$")
# "1:15. ", and the transcription's slips: "1:l5.", "9;22.", "8.22.", "12:20 When", "1:31 .And", "1:18: And"
MARK = re.compile(r"^(\d+)([:;.])\s?([\dl]+)(?:\s?[.:]\s*|\s+)(?=\S)")
BARE = re.compile(r"^(\d+)\. (?=[A-Z])")


# Where the English divides a chapter otherwise than the Latin of the 1914 Vulgate, or the transcription numbers
# it wrongly: the Latin verse -> the English verses that translate it. Found by check_alignment.py, each read
# beside the Latin. A span "13-18": -1 takes the English verse one lower.
MAP = {
    "lv 6": {21: [21, 22]},
    "nm 4": {4: [4, 5]},
    "2rg 13": {39: [38]},
    "tob 7": {3: [3, 4], "4-7": 1, 7: [7]},
    "jdt 4": {"6-17": -1},
    "1mcc 3": {54: [64], 55: ["66"], 56: ["66b"], 57: [67], 58: [68]},
    "ps 3": {2: [], 3: [2]},
    "ps 15": {10: [10, 11]},
    "ps 19": {10: [9]},
    "ps 28": {11: [10]},
    "ps 42": {5: [5, 6]},
    "ps 115": {"1-10": 9},
    "ps 125": {6: [6, 7]},
    "ps 135": {26: [26, 27]},
    "ps 147": {"1-9": 11},
    "ps 150": {6: [5]},
    "pr 12": {11: [11, "12"], 12: ["12b"]},
    "sir 29": {"17-35": -1},
    "is 45": {23: [23, 24], "24-25": 1},
    "is 46": {"12-13": -1},
    "am 9": {15: [14]},
    "lc 16": {28: [27, 28]},
    "act 8": {7: [7, 8], 8: [9]},
    "1thes 4": {"12-18": -1},
    "2thes 2": {"11-17": -1},
}
# chapters the transcription gives the text of the chapter before by mistake: no English for them (from_scan.json has it)
WRONG = {"2par 32", "job 25"}
# the start of a note run on to the verse
NOTE = {"1tim 2:6": (re.compile(r", a redemption for all\.\.\.\..*"), ".")}


def paragraphs(text):
    """(line number, text) of each paragraph; a verse that starts on a line inside one begins a new one"""
    out, cur, at = [], [], 0
    for n, line in enumerate(text.split("\n") + [""], 1):
        if line.strip() and cur and re.match(r"^\d+:[\dl]+\. ", line):
            out.append((at, " ".join(cur))); cur = []
        if line.strip():
            if not cur: at = n
            cur.append(line.strip())
        elif cur:
            out.append((at, " ".join(cur))); cur = []
    return [(n, re.sub(r"\s+", " ", p)) for n, p in out]


def add(cur, ch, v, text):
    """a verse; and any that follow it on the same line ("... of her iniquities. 1:5. He. Her adversaries ...")"""
    parts = re.split(r"\s(?:%d:\s?(\d+)\.)\s*(?=\S)" % ch, " " + text)
    for k in range(0, len(parts), 2):
        n, t = (int(parts[k - 1]) if k else v), parts[k].strip()
        # "... the right land: 11 for thy name's sake": the number alone
        m = re.search(r"\s%d\s+(?=[A-Za-z])" % (n + 1), t)
        cur.append([n, t[:m.start()] if m else t])
        if m: cur.append([n + 1, t[m.end():]])


def parse(text):
    """{ book name: { chapter: [[verse, English], ...] } } as the transcription numbers them, in its order"""
    end = text.find("End of the Project Gutenberg")
    books = collections.OrderedDict()
    log = []
    book, ch, cur = None, 0, None
    for n, p in paragraphs(text[:end if end > 0 else None]):
        m = HEAD.match(p)
        if m:
            if m[1] != book: book = m[1]; books.setdefault(book, collections.OrderedDict())
            ch = int(m[2]); cur = books[book].setdefault(ch, [])
            continue
        if book is None: continue
        m = MARK.match(p)
        if m and (m[2] == ":" or int(m[1]) == ch):
            c, v = int(m[1]), int(m[3].replace("l", "1"))
            if c == ch + 1 and v == 1:      # a chapter whose heading is missing
                log.append(f"line {n}: {book} {c} has no heading"); ch = c; cur = books[book].setdefault(ch, [])
            elif c != ch and not (book == "Psalms" and ch == 9 and c == 10):
                log.append(f"line {n}: {book} {ch}: a verse is numbered {c}:{v}")
            add(cur, ch, v, p[m.end():])
            continue
        m = BARE.match(p)
        if m and cur and int(m[1]) == cur[-1][0] + 1:
            log.append(f"line {n}: {book} {ch}:{m[1]} is numbered without its chapter")
            add(cur, ch, int(m[1]), p[m.end():])
        # anything else is a note, a chapter summary or a book's introduction
    return books, log


def renumber(name, c, vs, want, log):
    """the verse numbers of a chapter, with the slips repaired: want = the Latin's verse numbers"""
    out = [v for v, _ in vs]
    # a psalm the Hebrew counts as two starts again from 1: it goes on in the Vulgate's
    for i in range(1, len(out)):
        if name == "Psalms" and out[i] == 1 and out[i - 1] > 1:
            add = out[i - 1]
            out[i:] = [v + add for v in out[i:]]
            log.append(f"{name} {c}: numbered on from {add + 1}")
    # one number wrong between two right ones: 4, 6, 6 is 4, 5, 6
    for i, v in enumerate(out):
        before = out[i - 1] if i else 0
        after = out[i + 1] if i + 1 < len(out) else None
        if v != before + 1 and before + 1 in want and before + 1 not in out and (after is None or after == before + 2 or after == v):
            log.append(f"{name} {c}: verse {v} after {before} is {before + 1}")
            out[i] = before + 1
    return out


def main():
    if len(sys.argv) > 1: raw = open(sys.argv[1], "rb").read()
    else: raw = urllib.request.urlopen(URL, timeout=300).read()
    got = hashlib.sha256(raw).hexdigest()
    if got != SHA256: sys.exit(f"the text has changed: sha256 {got}, expected {SHA256}")
    # a verse that starts on the same line as its psalm's "Alleluia"
    books, log = parse(raw.decode("ascii").replace("\nAlleluia. 115:10. ", "\n115:10. Alleluia. "))
    latin = json.load(open(os.path.join(ROOT, "bible", "books.json"), encoding="utf8"))
    if len(books) != len(latin): sys.exit(f"{len(books)} books, expected {len(latin)}")
    out_dir = os.path.join(ROOT, "bible", "en")
    os.makedirs(out_dir, exist_ok=True)
    total = have = 0
    missing = {}
    for b, (name, chs) in zip(latin, books.items()):
        la = json.load(open(os.path.join(ROOT, "bible", b["id"] + ".json"), encoding="utf8"))["ch"]
        out = {}
        for c, verses in enumerate(la, 1):
            want = [v for v, _ in verses]
            vs = [] if f"{b['id']} {c}" in WRONG else chs.get(c, [])
            nums = renumber(name, c, vs, set(want), log)
            en = {}
            for v, (_, t) in zip(nums, vs):
                k = str(v) + "b" if str(v) in en else str(v)
                en[k] = re.sub(r"\s*\[[^\]]*\]", "", t)    # "[2 Kings 17.]": the edition's cross-references
            at = {v: [str(v)] for v in want}
            for k, to in MAP.get(f"{b['id']} {c}", {}).items():
                if isinstance(k, int): at[k] = [str(x) for x in to]
                else:
                    lo, hi = map(int, k.split("-"))
                    for v in range(lo, hi + 1):
                        if not isinstance(MAP[f"{b['id']} {c}"].get(v), list): at[v] = [str(v + to)]
            used = {x for xs in at.values() for x in xs}
            left = [k for k in en if k not in used]
            if left: log.append(f"{name} {c}: English verses beside no Latin: {left}")
            en = {v: " ".join(en[x] for x in at[v] if en.get(x)) for v in want}
            for v in want:
                key = f"{b['id']} {c}:{v}"
                if key in NOTE: en[v] = NOTE[key][0].sub(NOTE[key][1], en[v])
                if key in SCAN: en[v] = SCAN[key]
                for old, new in CORRECTIONS.get(key, []):
                    if en[v].count(old) != 1: sys.exit(f"nothing to correct at {key}: {old}")
                    en[v] = en[v].replace(old, new)
            for v in want:
                total += 1
                if en.get(v): out[f"{c}:{v}"] = en[v]; have += 1
                else: missing.setdefault(b["id"], []).append(f"{c}:{v}")
        with open(os.path.join(out_dir, b["id"] + ".json"), "w", encoding="utf8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(out_dir, "index.json"), "w", encoding="utf8") as f:
        json.dump({"verses": have, "latin": total, "missing": missing}, f, separators=(",", ":"))
    print("\n".join(log))
    print(f"{have} of {total} verses; without English: {missing}")


main()
