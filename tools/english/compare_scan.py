#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""bible/en/ against four printed Douay-Rheims Bibles, read from their scans at the Internet Archive.

  python3 -I tools/english/compare_scan.py [--fixes] [DIR]

DIR holds the scans' text (downloaded there when missing). Prints, for each printing, the share of the English
words that stand in it in the same place, and the share of verses that match by 90% or more. The scans' text is
raw OCR, so its own misreadings count against the match.

--fixes prints, as JSON, the places where all four printings agree on other words than bible/en has:
{ "gn 3:15": [["shall cursh thy", "shall crush thy"]] }. corrections.json was made from that list, read through,
and with the slips three printings show added by hand.
"""
import collections, difflib, json, os, re, sys, urllib.request
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCANS = [
    ("theholybibletran00unknuoft", "New York: P.J. Kenedy & Sons, copyright 1914 John Murphy Company"),
    ("holybibletransla00balt", "Baltimore: John Murphy Company, 1914"),
    ("holybibletransl00balt", "Baltimore: John Murphy Company, 1914"),
    ("holybibletransla00bost", "Boston: Patrick Donahoe, 1858"),
]
# what the scans' OCR gets wrong the same way each time, and names the site keeps as the Latin has them
NOT_FIXES = {("sicles", "sides"), ("sicle", "side"), ("holdest", "boldest"), ("camest", "earnest"), ("adom", "adorn"),
             ("masal", "masai"), ("bul", "bui"), ("mayst", "mayest"), ("nephthali", "nephtali"), ("willest", "wiliest"),
             ("fifty", "fit"), ("me", "moses"), ("putrefy", "putrify"), ("drunk", "drank")}


def words(text):
    return [(m[0].lower(), m.start(), m.end()) for m in re.finditer(r"[A-Za-z]+", text)]


def verses():
    for b in json.load(open(os.path.join(ROOT, "bible", "books.json"), encoding="utf8")):
        en = json.load(open(os.path.join(ROOT, "bible", "en", b["id"] + ".json"), encoding="utf8"))
        for k, t in en.items(): yield f"{b['id']} {k}", t


def scan_text(d, name):
    f = os.path.join(d, name + ".txt")
    if not os.path.exists(f): urllib.request.urlretrieve(f"https://archive.org/download/{name}/{name}_djvu.txt", f)
    text = open(f, encoding="utf8", errors="replace").read()
    return re.sub(r"\s+", " ", re.sub(r"[-¬]\s*\n\s*", "", text))    # words broken at a line's end, joined


def compare(job):
    """{ verse: (words matched, words, [(from, to, the scan's words)]) } for one scan"""
    d, name = job
    raw = scan_text(d, name)
    toks = words(raw)
    s = [w for w, _, _ in toks]
    at = collections.defaultdict(list)
    for i in range(len(s) - 2): at[tuple(s[i:i + 3])].append(i)
    out = {}
    for key, text in verses():
        v = [w for w, _, _ in words(text)]
        if len(v) < 4: continue
        votes = collections.Counter()
        for j in range(len(v) - 2):
            for i in at.get(tuple(v[j:j + 3]), ())[:60]: votes[(i - j) // 6] += 1
        best = (0, len(v), [])
        for a, _ in votes.most_common(3):
            start = max(0, a * 6 - 8)
            ops = difflib.SequenceMatcher(None, v, s[start:start + len(v) + 24], False).get_opcodes()
            same = sum(i2 - i1 for op, i1, i2, _, _ in ops if op == "equal")
            if same <= best[0]: continue
            diff = [(i1, i2, raw[toks[start + j1][1]:toks[start + j2 - 1][2]] if j2 > j1 else "")
                    for op, i1, i2, j1, j2 in ops[1:-1] if op != "equal"]
            best = (same, len(v), diff)
        out[key] = best
    return out


def fixes(results):
    plain = lambda t: " ".join(w for w, _, _ in words(t))
    out = {}
    for key, text in verses():
        if not all(key in r and r[key][0] >= .6 * r[key][1] for r in results): continue
        w = words(text)
        said = [{(a, b): t for a, b, t in r[key][2]} for r in results]
        for (a, b), new in said[0].items():
            old = plain(text[w[a][1]:w[b - 1][2]]) if b > a else ""
            if not all((a, b) in x and plain(x[a, b]) == plain(new) for x in said[1:]): continue
            if re.search(r"\d", new): continue        # it runs on into the next verse
            # words put in or left out only where nothing else in the verse is in doubt: half a change breaks a sentence
            if (b - a != 1 or len(words(new)) != 1) and any(plain(x.get(k, "")) != plain(t) or k not in x
                                                            for x in said[1:] for k, t in said[0].items()): continue
            if (old, plain(new)) in NOT_FIXES or old.replace(" ", "") == plain(new).replace(" ", ""): continue
            # with the words around, so that it stands once in the verse
            lo, hi = max(0, a - 1), min(len(w), b + 1)
            while text.count(text[w[lo][1]:w[hi - 1][2]]) > 1 and (lo or hi < len(w)): lo, hi = max(0, lo - 1), min(len(w), hi + 1)
            if b > a:
                if len(new) and b - a == 1 and text[w[a][1]].isupper(): new = new[0].upper() + new[1:]
                head, tail = text[w[lo][1]:w[a][1]], text[w[b - 1][2]:w[hi - 1][2]]
                if not new: tail = tail.lstrip() if head.endswith(" ") or not head else tail
            else: head, tail = text[w[lo][1]:w[a][1]], " " + text[w[a][1]:w[hi - 1][2]]
            out.setdefault(key, []).append([text[w[lo][1]:w[hi - 1][2]], head + new + tail])
    return out


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--fixes"]
    d = args[0] if args else "/tmp/douay-scans"
    os.makedirs(d, exist_ok=True)
    with Pool(len(SCANS)) as pool: results = pool.map(compare, [(d, name) for name, _ in SCANS])
    if "--fixes" in sys.argv:
        print(json.dumps(fixes(results), ensure_ascii=False, indent=1))
    else:
        for (name, what), r in zip(SCANS, results):
            n = sum(x[1] for x in r.values())
            print(f"{name} ({what}): {sum(x[0] for x in r.values()) / n:.1%} of {n:,} words;"
                  f" {sum(x[0] >= .9 * x[1] for x in r.values()) / len(r):.1%} of {len(r):,} verses match by 90% or more")
