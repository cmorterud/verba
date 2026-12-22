#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The transcription of the English Summa against scans of the printings of 1913-1929 (VOLUMES in summa_source.py).

  python3 -I tools/english/compare_summa.py [DIR]            how many of the corrected text's words stand in each
                                                             scan in the same place
  python3 -I tools/english/compare_summa.py --fixes [DIR]    writes summa-corrections.json: every place where the
                                                             scans agree on other words than the transcription
  python3 -I tools/english/compare_summa.py --unproved [DIR] writes summa-not-in-scans.json: every word of the
                                                             corrected text that no scan has in the same place

DIR holds the downloaded files. A correction needs at least two scans of the volume (three where there are
five) that read the same words there, and no more scans than that which read as the transcription does.
The scans' text is raw OCR, so its misreadings count against the match.
"""
import collections, difflib, json, os, re, sys
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from compare_confessions import align
from summa_source import TEXTS, VOLUMES, put_right, scan_text, transcription

# what the transcription writes otherwise on purpose, or leaves out: roman numerals, references, headings
ROMAN = re.compile(r"(?=[ivxlcdm]{2})m*(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$")
REFS = set("q qq a aa art obj objection reply ad p pt i ii v x l c d m o vulg douay cf etc".split())
word = re.compile(r"[A-Za-zÀ-ÿ]+(?:['’][a-z]+)?")


def key(w): return w.lower().replace("’", "'").replace("æ", "ae").replace("œ", "oe")
def dull(w): return w in REFS or bool(ROMAN.match(w))
def notes_out(t):
    """without the footnotes the transcription prints in the text: [*...]"""
    return re.sub(r" ?\[\*[^\]]*\]", "", t)


def capitals(line):
    """a running head or a title: a line in capitals"""
    a = [ch for ch in line if ch.isalpha()]
    return len(a) > 5 and sum(ch.isupper() for ch in a) > 0.75 * len(a)


def printed_text(t):
    """a scan's text without what stands between the sections: running heads, footnotes, titles, questions' openings"""
    t = re.sub(r"[ \t]+", " ", t)
    t = "\n".join(l for l in t.split("\n") if not re.search(r"Q\s*[.,]?\s*[\dIl]+.{0,8}A[RrKk][TtXx]|SU.{1,3}MA\s+THEO|^\W*\d+\W*$|^\W*I{1,3}\W{1,4}\d\W{0,3}\w?\W*$", l) and not capitals(l))
    t = re.sub(r"(?m)^ ?[*†‡] ?.*(?:\n(?! ?\n).*){0,12}", "", t)
    t = re.sub(r"\n *QUESTION [IVXLCD]+(?:.|\n){0,9000}?(?=\n *F[Ii][Rr][Ss][Tt] A)", "\n", t)
    t = re.sub(r"\n *\w+ [AÆ][Rr][Tt][Ii][Cc][Ll][Ee]\b(?:.|\n){0,700}?(?:the|to) +\w+ +Art\w*\W*\n", "\n", t)
    return re.sub(r"[-¬] ?\n\s*", "", t)


def scan_tokens(d, item):
    t = printed_text(scan_text(d, item))
    found = [(w, m.start(), m.end()) for m in word.finditer(t) if not dull(w := key(m[0]))]
    return t, [f[0] for f in found], found


def places(d, vol, fixes):
    """(part, q, art, section, start, end, word) for each word of the transcription in this volume"""
    part, lo, hi = vol[:3]
    out = []
    corrections = {}
    if not fixes:
        with open(os.path.join(HERE, "summa-corrections.json"), encoding="utf8") as f: corrections = json.load(f)
        with open(os.path.join(HERE, "summa-by-hand.json"), encoding="utf8") as f: by_hand = json.load(f)
    for (q, n), secs in transcription(d, part).items():
        if not (lo <= q <= hi or q == 0 and lo == 1): continue
        for k, t in secs:
            if fixes: t = notes_out(t)
            else:
                at = f"{part}-{q}-{n}-{k}"
                t = put_right(put_right(notes_out(t), corrections.pop(at, []), at), by_hand.pop(at, []), at)
            out += [(q, n, k, m.start(), m.end(), key(m[0])) for m in word.finditer(t) if not dull(key(m[0]))]
    return out


def volume(job):
    d, vol, fixes = job
    pl = places(d, vol, fixes)
    a = [p[5] for p in pl]
    rows, votes, same, raw, read = [], collections.defaultdict(collections.Counter), collections.Counter(), {}, []
    for item in vol[4]:
        text, b, at = scan_tokens(d, item)
        place = align(a, b)
        rows.append((item, sum(p is not None for p in place) / len(a)))
        if not fixes: continue
        read.append((text, b, at, place))
        prev = None    # (index in a, index in b) of the last word that matched
        for i, j in enumerate(place):
            if j is None: continue
            if prev:
                pi, pj = prev
                if i - pi > 1 or j - pj > 1:
                    if i - pi < 60 and j - pj < 400: 
                        votes[pi + 1, i][tuple(b[pj + 1:j])] += 1
                        raw.setdefault((pi + 1, i, tuple(b[pj + 1:j])), []).append(re.sub(r"\s+", " ", text[at[pj][2]:at[j][2]]))
                else: same[i] += 1    # this word follows the one before it, as transcribed
            prev = i, j
    out = []
    n = len(vol[4])
    need = 2 if n < 5 else 3
    for (i, e), c in sorted(votes.items()):
        words, k = c.most_common(1)[0]
        as_is = min([same[x] for x in range(i, min(e + 1, len(a)))])
        if k >= need and k > as_is and i:
            q, art, sec = pl[i - 1][:3]
            out.append(dict(at=[vol[0], q, art, sec], next=list(pl[e][:3]) if e < len(pl) else None, before=" ".join(a[max(0, i - 4):i]), old=" ".join(a[i:e]), new=" ".join(words),
                            after=" ".join(a[e:e + 4]), scans=k, asis=as_is, of=n, span=[pl[i - 1][4], pl[e][3]] if e < len(pl) else None, raw=raw[i, e, words], words=[i, e]))
    return vol[:4], len(a), rows, whole(out, pl, a, read, same, need)


def whole(found, pl, a, read, same, need):
    """found, with a reworded passage as one place. Where the printed volume words a sentence otherwise, a few words
    of it are the same by chance; put right piece by piece, it could end as a mixture of the two. So pieces with
    fewer than four words between them, and any words there that the scans do not bear out, are taken together: as
    the scans that agree on the whole passage have it, or else (split) none of them unless all can be."""
    out, k = [], 0
    unsure = lambda x: same[x] < need
    while k < len(found):
        group, k = [found[k]], k + 1
        inside = lambda f: f["next"] == f["at"][1:]
        lo, hi = group[0]["words"]
        def reach(x, step):    # over the unsure words next to x
            seen, y = x, x
            while abs(y - seen) < 4 and 0 < y < len(a) - 1 and pl[y][:3] == pl[x][:3]:
                if unsure(y): seen = y
                y += step
            return seen
        if not inside(group[0]): out += group; continue
        while k < len(found) and inside(found[k]) and found[k]["at"] == group[0]["at"] and found[k]["words"][0] - hi < 4 + (reach(hi + 1, 1) - hi - 1):
            group.append(found[k]); hi = found[k]["words"][1]; k += 1
        if len(group) == 1: out += group; continue
        votes = collections.defaultdict(list)
        for text, b, at, place in read:
            i, j = place[lo - 1], place[hi]
            if i is not None and j is not None and 0 <= j - i < 200: votes[tuple(b[i + 1:j])].append(re.sub(r"\s+", " ", text[at[i][2]:at[j][2]]))
        words, raws = max(votes.items(), key=lambda v: len(v[1]), default=((), []))
        if len(raws) >= need:
            out.append(dict(group[0], old=" ".join(a[lo:hi]), new=" ".join(words), after=group[-1]["after"], scans=len(raws), span=[group[0]["span"][0], group[-1]["span"][1]], raw=raws, words=[lo, hi]))
        else: out += [dict(f, split=lo) for f in group]
    return out


CITED = set("""ibid loc cit text qu qq cap lib serm hom ep epis epist sqq seqq seq sq sent dist can append tract verb dom grat hier eccl div nom
    cael coel coelest ethic metaph phys polit rhet praed praedic poster top topic periherm confess conf enchir enchirid enchiridion trin fid fide orth orthod
    evang ev lit litt moral pastor past apol super vet et nov test quaest decret decretal extra extrav lect prol comment com gloss
    gen exod ex levit lev num deut josue jos judg reg kings paral esdr tob judith jud esth job ps prov eccles eccl ecclus wis wisd cant isa isaias is jer jerem lam ezech
    dan osee joel amos abd jon mich nah hab soph agg zach mal mach machab macc matt matth mark mk luke lk john jo joan acts rom cor gal eph ephes phil philip col coloss thess tim
    tit titus philem heb hebr james jas pet jude apoc verse serm homil bk vol ch no contra de in ad summa theologica""".split())
CITING = set("ibid loc cit text qu cap serm hom ep epis epist sqq seqq seq sent dist can append tract lect prol ps matt matth ex exod isa verse homil bk vol lib ethic metaph phys polit rhet".split())
SPELL = [(r"our", "or"), (r"re\b", "er"), (r"[cs]e", "s"), (r"i[sz]", "iz"), (r"xi", "cti"), (r"(.)\1", r"\1"), (r"ae|oe", "e"), (r"gement", "gment"), (r"oo", "o"), (r"t\b", "ed"), (r"practis", "practic"),
         (r"eab", "ab"), (r"wards\b", "ward"), (r"['-]", "")]


def spelt(ws):
    """the words with the differences of British and American spelling, and of joined and separate compounds, gone"""
    t = "".join(ws)
    for a, b in SPELL: t = re.sub(a, b, t)
    return t
def looks(ws):
    """the words with the letters that the OCR takes for one another made the same"""
    t = "".join(ws)
    for a, b in [("rn", "m"), ("cl", "d"), ("li", "h"), ("b", "h"), ("ii", "u"), ("[ec]", "c"), ("ri", "n"), ("in", "m"), ("ni", "m"), ("iv", "w"), ("[tfl1j]", "i"), ("o", "c"), ("v", "y"), ("n", "u"), ("a", "c")]: t = re.sub(a, b, t)
    return t


def verdict(f, text, known):
    """why a place is not corrected, or None if it is"""
    old, new = f["old"].split(), f["new"].split()
    a, b = f["span"]
    before = text[:a]
    if before.count("(") > before.count(")") or before.count("[") > before.count("]"): return "in a reference or a bracket"
    if "[" in text[a:b] or "(" in text[a:b]: return "in a reference or a bracket"
    if set(old + new) & CITING or (old + new and all(w in CITED for w in old + new)): return "in a reference or a bracket"
    if spelt(old) == spelt(new): return "spelling"
    if old and new and looks(old) == looks(new): return "letters the OCR confuses"
    if new and not re.fullmatch(r"[\w\s.,;:?!'’\"“”()—-]*", f["raw"][0]) or f["raw"][0].count("(") != f["raw"][0].count(")") or re.search(r"\d", f["raw"][0]): return "in a reference or a bracket"
    if re.search(r"[(]|\bHorn\b|\bDe [A-Z]|\bquoted\b|\bcf\.|\bf In\b|\b[xvil]{2,}\.|\w\. ?\w\.\w|\bSymbol|\bTheophyl", f["raw"][0]) or re.search(r"\d", text[a:b]): return "in a reference or a bracket"
    if any(w not in known for w in new) or new.count("he") - old.count("he") == old.count("be") - new.count("be") > 0 or "of he" in f["new"]: return "a word not in the transcription: likely misread"
    return None


def ending(f, text):
    """a place at the end of a section, where the scan's words run on into the next heading: made one inside it"""
    raw = re.split(r"(?i)\W(?:[oc][bh]j|repl|on the contrary|i answer|/ answer|we proceed|question|[a-z]+ article|\(in )", f["raw"][0] + " ")[0]
    new = [k for m in word.finditer(raw) if not dull(k := key(m[0]))]
    if len(new) > 14 or f["new"].split()[:len(new)] != new or (len(f["new"].split()) > len(new) + 3 and not re.search(r"\W{2}|[.?!]", raw.strip()[-2:])): return None
    old = f["old"].split()
    if not old and not new: return None
    if new == old[:len(new)] or new and new[-1] in ("in", "of", "the", "not", "to", "as", "but", "their", "his", "a", "and", "that"): return None    # the words went on, in a reference
    end = len(text.rstrip("\"'_)].?!"))
    start = [m.end() for m in word.finditer(text) if not dull(key(m[0]))]
    if len(start) <= len(old): return None
    return dict(f, new=" ".join(new), span=[start[-1 - len(old)], end], raw=[raw.rstrip(" .?!")], last=True)


def corrected(f, text):
    """[the words as transcribed, with enough around them to be found once; the same corrected]"""
    a, b = f["span"]
    raw = re.sub(r"\s+([,;:.?!])", r"\1", collections.Counter(f["raw"]).most_common(1)[0][0].strip())
    old = text[a:b]
    if f.get("last"): after = None
    else:    # the raw words run to the word after, which shows whether it has a capital
        m = list(word.finditer(raw))[-1]
        raw, after = raw[:m.start()].strip(), m[0]
    core = re.sub(r"^[^\w(]+|[\W_]+$", "", raw)
    core = re.sub(r"^[ft] |(?<=[.\w]) [ft]$", "", core)    # a dagger, the mark of a footnote
    if core in ("f", "t") or re.search(r" [\"'] | _| [ft] [A-Z]", core): return None
    stops = re.search(r"[.?!,;:]*$", raw)[0]
    lead, tail = re.match(r"[\W_]*", old)[0], re.search(r"[\W_]*$", old)[0]
    core = re.sub(r"\b(i\.e|e\.g|viz)$", r"\1.", core)
    if not f["old"] and not re.search(r"[^\W_]", old):    # words left out
        gap = old or ""
        if core[:1].islower() and re.search(r"[.?!]", gap):    # the sentence went on
            shut = re.sub(r"\s", "", gap)
            gap, stops = " ", shut if '"' in shut else stops or shut
        if f.get("last"):
            shut = text[b:] or "."
            text, b = text[:b], b
            new = " " + core + (shut if core[:1].islower() else ".")
            if not core[:1].islower(): new = shut + new
            rest = ""
            i = max(0, text.rfind(" ", 0, max(0, a - 1)) + 1)
            while (text + shut).count(text[i:] + shut) > 1 and i: i = max(0, text.rfind(" ", 0, i - 1) + 1)
            return [text[i:] + shut, text[i:] + new]
        else: new = (gap if gap[-1:].isspace() or gap[-1:] in '"_(' else gap + " ") + core + (stops if stops else "") + " "
    elif not core: new = tail if re.search(r"[.?!,;:]", tail) or not re.search(r"[.?!,;:]", lead) else lead
    else: new = lead + core + ("" if f.get("last") else tail)
    rest = text[b:]
    if after and rest[:1].isalpha() and rest[:len(after)].lower() == after.lower() and not f["old"]: rest = after + rest[len(after):]
    whole = text[:a] + new + rest
    i, j = a, b
    while True:
        i = max(0, text.rfind(" ", 0, max(0, i - 1)) + 1)
        k = text.find(" ", j + 1); j = len(text) if k < 0 else k
        if text.count(text[i:j]) == 1 or (i == 0 and j == len(text)): break
    return [text[i:j], whole[i:len(whole) - (len(text) - j)]]


def around(f, text, known):
    """a correction beside a reference: the scan's words outside the brackets, with the reference as the transcription
    gives it. None if they are the same words, or not clean. [the words with enough around them, the same corrected]"""
    a, b = f["span"]
    old, raw = text[a:b], collections.Counter(f["raw"]).most_common(1)[0][0]
    if text[:a].count("(") > text[:a].count(")") or text[:a].count("[") > text[:a].count("]"): return None
    raw = re.sub(r"[{\[]", "(", re.sub(r"[}\]]", ")", raw)).translate(str.maketrans("“”’‘", "\"\"''"))
    raw = raw[:list(word.finditer(raw))[-1].start()]    # it runs to the word after
    marks = re.compile(r" ?\((?:[^()]|\([^()]*\))*\)")
    was, now = marks.findall(old), marks.findall(raw)
    if len(was) > 1 or len(now) > 1 or "\n" in old or was and re.fullmatch(r" ?\([a-z]+\)", was[0]): return None
    o, n = marks.sub(" ~", old), marks.sub(" ~", raw)
    if re.search(r"[()\[\]\d*;_|•^\\]|\.\S|\b[ft]\b(?!')", n) or re.search(r"[()\[\]\d]", o) or '"' in o + n and o.count('"') != n.count('"'): return None
    ws, wo = [[key(m[0]) for m in word.finditer(x)] for x in (n, o)]
    if spelt(ws) == spelt(wo) or looks(ws) == looks(wo) or any(w not in known or w in CITING or w in CITED - {"in", "de", "no", "et"} or ROMAN.match(w) or w in REFS - {"i", "a"} for w in ws): return None
    if any(w in CITED - {"in", "no"} for w in wo): return None
    if was and now: n = n.replace(" ~", was[0])
    elif was:    # the printing has no reference here: the transcription's is kept, after the words
        n = re.sub(r"([\s,.;:?!\"]*)$", lambda m: was[0] + m[1], n, count=1)
    else: n = n.replace(" ~", "")
    n = re.sub(r"\s+([,;:.?!])", r"\1", re.sub(r"\s+", " ", n))
    if not n[-1:].isspace() and n[-1:] not in '"': n += " "
    if not n[:1].isspace() and n[:1].isalnum() or n[:1] == "(": n = " " + n
    if re.search(r"[a-z]\. [a-z]|[.,;:]\s*[.,;:]|\( | \)", n): return None
    whole = text[:a] + n + text[b:]
    i, j = a, b
    while True:
        i = max(0, text.rfind(" ", 0, max(0, i - 1)) + 1)
        k = text.find(" ", j + 1); j = len(text) if k < 0 else k
        if text.count(text[i:j]) == 1 or (i == 0 and j == len(text)): break
    return [text[i:j], whole[i:len(whole) - (len(text) - j)]]


def settle(d, raw):
    texts, known = {}, collections.Counter()
    for part in TEXTS:
        for (q, n), secs in transcription(d, part).items():
            for k, t in secs:
                t = notes_out(t)
                texts.setdefault((part, q, n, k), t)
                known.update(key(m[0]) for m in word.finditer(t))
    known |= collections.Counter({re.sub("or", "our", w): 1 for w in known})
    out, why, left = {}, collections.Counter(), []
    odd = r"  |[a-z][A-Z]|[a-z][.,;:?!][A-Za-z]|\s[.,;:?!]|[\w,]{2}[.?!] [a-z]|n\. ii|for it_|\b(to|will|may|can|must|not|should|would|cannot) he (?!\w+ [a-z]+ (to|in))|’"
    parts = collections.defaultdict(list)
    for f in raw:
        at, r = tuple(f["at"]), None
        if f["next"] != f["at"][1:]:
            g = ending(f, texts[at])
            if not g: why["between two sections"] += 1; left.append(("between", f)); continue
            f = g
        r = verdict(f, texts[at], known)
        if "split" in f: parts[at, f["split"]].append((f, r)); continue
        if r and r.startswith("in a reference") and (c := around(f, texts[at], known)):
            why["corrected beside a reference"] += 1
            out.setdefault("-".join(map(str, at)), []).append(c)
            continue
        if r: why[r] += 1; left.append((r, f)); continue
        c = corrected(f, texts[at])
        if c and re.search(odd, re.sub(r"\b(i\.e|e\.g|viz|cf|etc)\b\.?", "", c[1])) and not re.search(odd, c[0]): c = None
        if not c or c[0] == c[1]: why["a footnote"] += 1; left.append(("footnote", f)); continue
        why["corrected"] += 1
        out.setdefault("-".join(map(str, at)), []).append(c)
    for (at, _), group in parts.items():
        fixed = [corrected(f, texts[at]) for f, r in group if not r]
        good = all(not r or r == "spelling" for f, r in group) and all(c and not re.search(odd, c[1]) for c in fixed)
        for f, r in group:
            if good and r: why[r] += 1; continue
            why["corrected" if good else "a passage worded otherwise, where the scans differ"] += 1
            if not good: left.append(("passage", f))
        if good: out.setdefault("-".join(map(str, at)), []).extend(c for c in fixed if c[0] != c[1])
    return out, why, left


def unproved(job):
    """[place, words] for each run of words of the corrected text that not one scan of the volume has there.
    A word counts as there when a scan has it, or has it in another spelling or with letters the OCR mixes up."""
    d, vol = job
    pl = places(d, vol, False)
    a = [p[5] for p in pl]
    seen = [False] * len(a)
    for item in vol[4]:
        _, b, _ = scan_tokens(d, item)
        pc = align(a, b)
        i = 0
        while i < len(a):
            if pc[i] is not None: seen[i] = True; i += 1; continue
            j = i
            while j < len(a) and pc[j] is None: j += 1
            if i and j < len(a) and pc[j] - pc[i - 1] < 80:
                ours, theirs = a[i:j], b[pc[i - 1] + 1:pc[j]]
                same = spelt(ours) == spelt(theirs) or looks(ours) == looks(theirs) or "".join(ours) == "".join(theirs)
                for k in range(i, j):
                    w = ours[k - i]
                    there = [theirs[k - i]] if len(ours) == len(theirs) else []
                    if same or (len(w) > 3 and w in theirs) or (there and (spelt([w]) == spelt(there) or looks([w]) == looks(there))): seen[k] = True
            i = j
    out, k = [], 0
    while k < len(a):
        j = k
        while j < len(a) and not seen[j] and pl[j][:3] == pl[k][:3]: j += 1
        if j > k: out.append(["-".join(map(str, (vol[0], *pl[k][:3]))), " ".join(a[k:j])])
        k = max(j, k + 1)
    return vol, len(a), out


def main():
    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    d = args[0] if args else "/tmp/summa-scans"
    fixes = "--fixes" in sys.argv
    vols = [v for v in VOLUMES if v[0] in TEXTS]
    raw = []
    if "--unproved" in sys.argv:
        for v, n, out in Pool().imap(unproved, [(d, v) for v in vols]):
            print(f"{v[0]} {v[1]}-{v[2]}: {len(out)} places in {n:,} words", flush=True)
            raw += out
        with open(os.path.join(HERE, "summa-not-in-scans.json"), "w", encoding="utf8") as f: f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in raw) + "\n]\n")
        print(f"{len(raw):,} places")
        return
    for v, n, rows, out in Pool().imap(volume, [(d, v, fixes) for v in vols]):
        print(f"{v[0]} {v[1]}-{v[2]} ({v[3]}), {n:,} words: " + ", ".join(f"{i} {m:.1%}" for i, m in rows) + (f"; {len(out)} places" if fixes else ""), flush=True)
        raw += out
    if fixes:
        with open(os.path.join(d, "raw-fixes.json"), "w", encoding="utf8") as f: json.dump(raw, f, ensure_ascii=False, indent=0)
        out, why, left = settle(d, raw)
        with open(os.path.join(d, "left.json"), "w", encoding="utf8") as f: json.dump(left, f, ensure_ascii=False)
        with open(os.path.join(HERE, "summa-corrections.json"), "w", encoding="utf8") as f: json.dump(out, f, ensure_ascii=False, indent=0)
        print("; ".join(f"{r}: {n:,}" for r, n in why.most_common()))


if __name__ == "__main__": main()
