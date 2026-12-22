#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Every reference in the English Summa ("(Matth. 5:3)", "(I-II, Q. 14, A. 3)") against the scans of the printings of
1913-1929: is it printed there, with the same names and the same numbers?

  python3 -I tools/english/summa_references.py [DIR]    writes summa-references-left.json: the references that no dated scan
                                                        has as the text does, each with what the scans have there

The OCR can't read every reference. Those were looked up on the page images, and are in summa-references-read.json:
[place, the reference with the words before it, [scan, leaf], how it is printed, a note]. A reference on that list isn't
listed as left, as long as the text still has it with the same words before it.

compare_summa.py leaves numbers and roman numerals out of its count, since the scans' OCR misreads so many of them.
Here they count. The site prints "Isa. 11:2" and "Q. 14, A. 3" where the volumes have "Isa. xi. 2" and "Q. XIV., A. 3", so
numbers are compared by value. A numeral that the OCR has garbled ("xl" as "xh") counts as the same if it can be read so.
"""
import collections, difflib, itertools, json, os, re, sys
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from compare_summa import CITED, align, key, looks, notes_out, places, scan_tokens, spelt, word
from build_summa import LEFT_OUT
from summa_source import TEXTS, VOLUMES, corrections, proof, put_all_right, transcription

VALUE = dict(i=1, v=5, x=10, l=50, c=100, d=500, m=1000)
ROMAN = re.compile(r"m*(cm|cd|d?c{0,3})(xc|xl|l?x{0,4})(ix|iv|v?i{0,4})$")    # with "xxxx" and "iiii", which are printed too
NOT_NUMBERS = set("cit tit vit lit in mal mai im it hi mi di dim mix mild ill til nil un my civil vim lib him inn thi mm dd".split())
MISREAD = dict(i="il", l="li", e="c", j="i", y="v", t="i", f="i", r="i", b="l", k="x", s="x", a="x", o="c", **{"1": "il", "7": "i"})
token = re.compile(r"[A-Za-zÀ-ÿ0-9]+")


def roman(w):
    if not w or not ROMAN.match(w): return None
    n = [VALUE[ch] for ch in w]
    return sum(-a if a < b else a for a, b in zip(n, n[1:] + [0]))


def number(w):
    """the number that a word of a reference stands for, or None"""
    if w.isdigit(): return int(w)
    l = w.lower()
    if l in NOT_NUMBERS or w in ("Civ", "Div", "D", "C", "M", "L", "a", "A", "d", "c", "m"): return None
    if roman(l) is not None: return roman(l)
    if len(l) < 10 and re.fullmatch("[ivxlcj1]+", l): return min(readings(w), default=None)
    return None


def readings(w):
    """every number that a badly read numeral may stand for"""
    out = {int(w)} if w.isdigit() else set()
    if w == "1": out.add(50)
    if re.fullmatch(r"[0-9lIiOoSsnrzTtB]+", w):
        n = re.sub("[lIirTt]", "1", w).translate(str.maketrans(dict(O="0", o="0", S="5", s="5", z="2", B="8", n="11")))
        if n.isdigit(): out.add(int(n))
    l = w.lower()
    for a, b in [("n", "ii"), ("m", "iii"), ("u", "ii"), ("h", "ii"), ("w", "vi")]: l = l.replace(a, b)
    if len(l) <= 12: out |= {n for p in itertools.islice(itertools.product(*(MISREAD.get(ch, ch) for ch in l)), 3000) if (n := roman("".join(p)))}
    return out


def read(t):
    """the words of a reference, its numbers as numbers"""
    return [key(w) if (n := number(w)) is None else n for w in token.findall(t)]


def alike(ours, theirs):
    a, b = read(ours), read(theirs)
    if len(a) != len(b): return False
    for x, y, w in zip(a, b, token.findall(theirs)):
        if x == y or isinstance(x, int) and x in readings(w): continue
        if isinstance(x, int) or isinstance(y, int): return False
        if spelt([x]) == spelt([y]) or looks([x]) == looks([y]): continue
        if min(len(x), len(y)) > 3 and x[-1] == y[-1] and difflib.SequenceMatcher(None, x, y).ratio() >= .8: continue
        return False
    return True


def references(t):
    """where the references stand in a section: [start, end]"""
    out = []
    for m in re.finditer(r"\(([^()]*(?:\([^()]*\)[^()]*)*)\)|\[([^\[\]]*)\]", t):
        if (re.search(r"\d|\b[A-Z][a-z]+\.", m[0]) or m[0][0] == "[" or any(key(w) in CITED or roman(w.lower()) for w in word.findall(m[0]))) and not re.match(r"\(\d+\)$", m[0]): out.append(m.span())
    for m in re.finditer(r"(?:(?:[1-4] )?[A-Z][a-z]+\.? ?)?\d+(?::\d+)?(?:[,-] ?\d+(?::\d+)?)*", t):    # and in the sentence itself
        if not any(a <= m.start() < b for a, b in out) and t[m.start() - 1:m.start()] != "(" and not re.match(r"(Reply )?Obj", t[max(0, m.start() - 6):m.end()]) and not m[0].startswith("Obj"): out.append(m.span())
    return sorted(out)


def tidy(t):
    """a scan's text with the numerals that the OCR breaks up made whole"""
    if not re.search(r"[A-Za-z] \d \d", t): t = re.sub(r"(?<!\d)(\d) (\d)(?!\d)(?=[,.;:)}\] ])", r"\1\2", t)
    t = re.sub(r"\bad(?=\d)", "ad ", re.sub(r"/ ?$", "I", re.sub(r"\b0 ?$", "O", t)))    # "I" and "O" that begin a quotation in italics
    t = re.sub(r"\b[QO0][O0]\.? ?(?=[CLXVI])", "QQ. ", t)
    return re.sub(r"\b[O0]\.? ?(?=[CLXVI]+[A-Z]*[.,])", "Q. ", t)


def volume(job):
    d, vol = job
    pl = places(d, vol, False)
    a = [p[5] for p in pl]
    inside = collections.defaultdict(list)
    for i, p in enumerate(pl): inside[p[:3]].append(i)
    fixes, refs, seen = corrections(), [], set()
    for (q, n), secs in transcription(d, vol[0]).items():
        if not (vol[1] <= q <= vol[2] or q == 0 and vol[1] == 1): continue
        for k, t in secs:
            at = f"{vol[0]}-{q}-{n}-{k}"
            t = put_all_right(notes_out(t), fixes, at)
            if at in seen: continue    # two sections of one name: their words can't be told apart here
            seen.add(at)
            if (vol[0], q, n, k) in LEFT_OUT: t = t[:t.index(LEFT_OUT[vol[0], q, n, k])] if LEFT_OUT[vol[0], q, n, k] in t else ""
            for x, y in references(t):
                before = [i for i in inside[q, n, k] if pl[i][4] <= x]
                after = [i for i in inside[q, n, k] if pl[i][3] >= y]
                lo, hi = before[-1] if before else None, after[0] if after else None
                if lo is None: refs.append((at, t[x:y], "", "", "", None, None, [])); continue
                refs.append((at, t[x:y], t[pl[lo][4]:x], t[y:pl[hi][3]] if after else t[y:], t[max(0, x - 40):x], lo, hi, []))
    for item in proof(vol):
        text, b, at = scan_tokens(d, item)
        there = align(a, b)
        for _, ref, lead, trail, _, lo, hi, found in refs:
            if lo is None or there[lo] is None: continue
            start = at[there[lo]][2]
            if hi is not None and there[hi] is not None:
                if there[hi] - there[lo] > 40: continue
                t = tidy(re.sub(r"\s+", " ", text[start:at[there[hi]][1]]))
            else:    # the last words of a section, or the next word is misread: as many words as ours has
                t = tidy(re.sub(r"\s+", " ", text[start:start + 160]))
                n = len(token.findall(lead + ref + trail))
                ends = [m.end() for m in token.finditer(t)]
                if len(ends) < n: continue
                t = t[:ends[n - 1]] if n else ""
            found.append((alike(lead + ref + trail, t), t.strip()))
    left = [[at, before.replace("\n", " ") + "<" + ref + ">", sorted({t for _, t in found})] for at, ref, _, _, before, _, _, found in refs if not any(ok for ok, _ in found)]
    return vol, len(refs), left


def main():
    d = sys.argv[1] if len(sys.argv) > 1 else "/tmp/summa-scans"
    left, total, read = [], 0, 0
    with open(os.path.join(HERE, "summa-references-read.json"), encoding="utf8") as f: seen = {(r[0], r[1]) for r in json.load(f)}
    for v, n, out in Pool().imap(volume, [(d, v) for v in VOLUMES if v[0] in TEXTS]):
        print(f"{v[0]} {v[1]}-{v[2]}: {n - len(out):,} of {n:,} references", flush=True)
        read += sum((r[0], r[1]) in seen for r in out)
        left += [r for r in out if (r[0], r[1]) not in seen]; total += n
    with open(os.path.join(HERE, "summa-references-left.json"), "w", encoding="utf8") as f: f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in left) + "\n]\n")
    print(f"{total - read - len(left):,} of {total:,} references stand in a scan's text as in ours; {read} were read on the page images; {len(left)} are left")


if __name__ == "__main__": main()
