#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""confessions/en/ against six printings of Pusey's translation, read from their scans at the Internet Archive.

  python3 -I tools/english/compare_confessions.py [DIR]

DIR holds the scans' text and the transcription (downloaded there when missing). Prints, for each printing, the
share of the English words that stand in it in the same place. The scans' text is raw OCR, so its own
misreadings count against the match.

Then it checks the division into sections: the transcription prints no section numbers, but these printings
do. Prints every section whose number stands at its first words in fewer than two of them.
"""
import bisect, collections, difflib, json, os, re, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from build_confessions import URL, sections, source

SCANS = [
    ("confessionsofsau00auguuoft", "Oxford: J. H. Parker, 1838"),
    ("ofsau00auguconfessionsrich", "Oxford: J. H. Parker, 1838, a second scan"),
    ("confessionsofsau01augu", "Oxford: J. H. Parker, 1838, a third scan"),
    ("confessionssaug02augugoog", "Oxford: J. H. Parker, 1853"),
    ("confessionsrevfr00auguuoft", "Oxford: James Parker, 1876"),
    ("confessionsofsta02augu", "London: J. M. Dent (Everyman's Library), 1907"),
]


def fetched(d, name, url):
    f = os.path.join(d, name)
    if not os.path.exists(f): urllib.request.urlretrieve(url, f)
    return f


def scan_words(d, name):
    """the scan's words, and { the index of the word after it: numbers printed there }"""
    path = fetched(d, name + ".txt", f"https://archive.org/download/{name}/{name}_djvu.txt")
    with open(path, encoding="utf8", errors="replace") as f: text = re.sub(r"[-¬]\s*\n\s*", "", f.read())
    out, numbers = [], collections.defaultdict(set)
    for m in re.finditer(r"[A-Za-z]+|\d+(?=\s*[.,])", text):
        if m[0].isdigit(): numbers[len(out)].add(int(m[0]))
        else: out.append(m[0].lower())
    return out, numbers


def align(a, b):
    """for each word of a, its place in b or None: runs of five words found once in both and in the same order,
    then difflib between them"""
    def once(x):
        at = {}
        for i in range(len(x) - 4):
            k = tuple(x[i:i + 5])
            at[k] = -1 if k in at else i
        return at
    in_b = once(b)
    pairs = sorted((i, in_b[k]) for k, i in once(a).items() if i >= 0 and in_b.get(k, -1) >= 0)
    tails, last, before = [], [], []    # the longest run of pairs that rises in b too
    for n, (_, j) in enumerate(pairs):
        k = bisect.bisect_left(tails, j)
        before.append(last[k - 1] if k else -1)
        if k == len(tails): tails.append(j); last.append(n)
        else: tails[k] = j; last[k] = n
    chain, n = [], last[-1]
    while n >= 0: chain.append(pairs[n]); n = before[n]
    chain.reverse()
    end = (len(a), min(len(b), chain[-1][1] + len(a) - chain[-1][0] + 40))
    place, pi, pj = [None] * len(a), 0, max(0, chain[0][1] - chain[0][0] - 40)
    for i, j in chain + [end]:
        if i > pi and j > pj:
            for m in difflib.SequenceMatcher(None, a[pi:i], b[pj:j], False).get_matching_blocks():
                for q in range(m.size): place[pi + m.a + q] = pj + m.b + q
        if i < len(a): place[i] = j
        pi, pj = max(pi, i + 1), max(pj, j + 1)
    return place


def words(text): return [w.lower() for w in re.findall(r"[A-Za-z]+", text)]


def main():
    d = sys.argv[1] if len(sys.argv) > 1 else "/tmp/confessions-scans"
    os.makedirs(d, exist_ok=True)
    site = []
    for b in range(1, 14):
        with open(os.path.join(ROOT, "confessions", "en", f"{b}.json"), encoding="utf8") as f:
            for t in json.load(f).values(): site += words(t)
    # the printed numbers are looked for where Pusey divides, not where MOVED does
    printed, starts = [], {}
    for b, secs in sections(source(fetched(d, "tcosa10.txt", URL))).items():
        for n, t in enumerate(secs, 1): starts[b, n] = len(printed); printed += words(t)
    found = collections.Counter()
    for name, what in SCANS:
        scan, numbers = scan_words(d, name)
        place = align(site, scan)
        print(f"{name} ({what}): {sum(p is not None for p in place) / len(site):.1%} of {len(site):,} words")
        place = align(printed, scan)
        for (b, n), i in starts.items():
            # the number stands before the first word, or before the second or third where the OCR lost the first
            for k in range(3):
                if i + k < len(place) and place[i + k] is not None:
                    if any(n in numbers.get(j, ()) for j in range(place[i + k] - k - 1, place[i + k] + 1)): found[b, n] += 1
                    break
    few = [f"{b}.{n}" for b, n in starts if found[b, n] < 2]
    print(f"{len(starts) - len(few)} of {len(starts)} sections start where at least two printings have their number; not: {', '.join(few)}")


if __name__ == "__main__": main()
