#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Build the site's text of a work from the OCR of its primary scan.

The site shows the words of one printed edition, read from page images, with every
correction logged in ocr/<source>/words.json (what the OCR read, the final reading and
the rule or reviewer behind it). This script turns that word list into the reader's
book files and places every word exactly on the page it was read from.

The printing marks chapters ("C. II.") but not the numbered sections the site links to
(Maurist numbering, as in Migne). Where each book, chapter and section starts is kept in
sources/<source>/structure.json, as the first word of each on the scan (leaf and box).
That file was made once by lining the OCR up with the site's earlier transcription
(`structure`); from then on the text is rebuilt from the OCR and that file alone.

Writes, for a TEXTS entry:
  <text-dir>/<book>.json               the reader's book: chapters and numbered sections
  <text-dir>/scan/<source>/<book>.json every word's place on the scan, in the format of
                                       tools/ocr/scan_map.py, exact (no alignment)

usage:
  python3 tools/ocr/site_text.py build [text]
  python3 tools/ocr/site_text.py structure [text]   (once: from the current site text)
  python3 tools/ocr/site_text.py changes [text] <git-rev>
        lists how the site's text at <git-rev> differs from the built text, in
        ocr/<source>/site-text-changes.md
"""
import difflib
import json
import os
import re
import subprocess
import sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))

TEXTS = {
    "confessions": {"dir": "confessions", "source": "confessions-1837"},
}

# the reader's tokenizer (index.html, verseHTML; the same as scan_map.py)
TAG = re.compile(r"<[^>]+>")
WORD = re.compile(r"[^\W\d_]+")
ROMAN_CHARS = re.compile(r"^[IVXLHil1]+\.*,?$")
SENTENCE_END = re.compile(r"[.?!:;]\)?$")
PUNCT_ONLY = re.compile(r"^[,;:.?!)\]]+$")
# marks this printing never uses, which the OCR reads from specks and rules: dropped
NOT_PRINTED = re.compile(r"[|$£€&/«]")


def site_words(text):
    return WORD.findall(TAG.sub(" ", text or ""))


def roman(s):
    """Value of a Roman numeral as the OCR read it (l, i, 1 for I; H for II), or None."""
    s = s.rstrip(".,").replace("H", "II").replace("l", "I").replace("i", "I").replace("1", "I")
    vals = {"I": 1, "V": 5, "X": 10, "L": 50}
    if not s or any(c not in vals for c in s):
        return None
    total = 0
    for a, b in zip(s, s[1:] + " "):
        v = vals[a]
        total += -v if b in vals and vals[b] > v else v
    return total


def to_roman(n):
    out = ""
    for v, s in ((50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        while n >= v:
            out += s
            n -= v
    return out


def load(path):
    with open(ensure_local(path), encoding="utf-8") as f:
        return json.load(f)


def key(rec):
    return [rec["leaf"], *rec["bbox"]]


# ---- the words of the printing, in reading order ------------------------------------
SIGNATURE = re.compile(r"^\W*A\w{1,6}\s?\w?\.?\s+C\w*[sSzZ]")


def page_furniture(source, words):
    """Indexes of words on lines that aren't text but which build_words.js doesn't mark as
    headings: the printer's signature at the foot of a page ("AUGUST. CONFESS. B", "B 2")
    and specks the OCR read as a line of their own at the top or foot of a page."""
    manifest = load(os.path.join(ROOT, "sources", source, "manifest.json"))
    at = {(w["leaf"], tuple(w["bbox"])): i for i, w in enumerate(words)}
    out = set()
    for p in manifest["pages"]:
        if p["role"] != "text":
            continue
        lines = load(os.path.join(ROOT, "ocr", source, f"{p['leaf']:04d}.json"))["lines"]
        for line in lines[:1] + lines[-1:]:
            text = " ".join(x[0] for x in line["words"])
            x0, y0, x1, y1 = line["bbox"]
            speck = len(line["words"]) == 1 and max(x1 - x0, y1 - y0) < 60
            last = line is lines[-1]
            signature = last and (SIGNATURE.match(text) or (len(line["words"]) <= 2 and x0 > 700))
            if speck or signature:
                out.update(at[k] for k in ((p["leaf"], tuple(x[1:5])) for x in line["words"]) if k in at)
    return out


# misreadings the reviews left: a note number glued to a word ("si1", "2in"), a capital I
# for l or a stray capital inside a lowercase word ("doIores", "inSectabantur"), I for 1 in
# a reference ("Matth. I9")
def clean_part(part):
    m = re.fullmatch(r"\(?(I)([2-9])([.,;)]*)", part)
    if m:
        return part.replace("I", "1", 1), "letter-swap"
    m = re.fullmatch(r"(\(?)(\d)(Cor|Reg|Thess|Tim|Petr|Ioan)(\W*)", part)
    if m:
        return f"{m.group(1)}{m.group(2)} {m.group(3)}{m.group(4)}", "joined"
    m = re.fullmatch(r"(\W*)\d+([^\W\d_][a-z]+)(\W*)|(\W*)([^\W\d_][a-z]+)\d+(\W*)", part)
    if m:
        return re.sub(r"\d+", "", part), "mark"
    if re.search(r"[a-z][A-Z]+[a-z]", part) and re.fullmatch(r"\W*[^\W\d_]+\W*", part):
        new = re.sub(r"(?<=[a-z])I(?=[a-z])", "l", part)
        new = re.sub(r"(?<=[a-z])([A-Z])(?=[a-z])", lambda m: m.group(1).lower(), new)
        return new, "letter-swap"
    return part, None


def body_tokens(words, skip=()):
    """(token, record index) for every word of the body text: running heads, page numbers
    and book headings (marked `heading` by build_words.js) are left out, and so are words
    a correction emptied (the second half of a word the OCR broke in two), and the words in
    `skip` (page_furniture). Marks the printing never uses (NOT_PRINTED) are dropped. A speck the OCR
    read as punctuation right after punctuation ("Amen. :") is left out too."""
    out = []
    for i, w in enumerate(words):
        if w.get("heading") or i in skip:
            continue
        for part in w.get("text", w["ocr"]).split():
            part = NOT_PRINTED.sub("", part)
            if not part:
                continue
            part, rule = clean_part(part)
            if rule and not w.get("rule"):
                words[i] = w = dict(w, rule=rule)
            x0, y0, x1, y1 = w["bbox"]
            if (out and PUNCT_ONLY.match(part) and ")" not in part and max(x1 - x0, y1 - y0) < 20
                    and re.search(r"[,;:.?!]$", out[-1][0])):
                continue
            out.append((part, i))
    return out


def starts_line(prev, rec):
    """Whether `rec` is the first word of a line: it sits below the word before, or left of
    it, or on another page."""
    if prev["leaf"] != rec["leaf"]:
        return True
    cy = (rec["bbox"][1] + rec["bbox"][3]) / 2
    return cy > prev["bbox"][3] or rec["bbox"][0] < prev["bbox"][0]


def chapter_markers(tokens, words, chapters):
    """Positions of the printed chapter marks ("Caput I.", "C. II.") in `tokens`, as
    [(book index, chapter, first token, first token after the mark)], checked against the
    number of chapters in each book. A mark must start a line."""
    found = []
    for t, (tok, ri) in enumerate(tokens):
        # the word before, passing over specks the OCR read as punctuation
        p = t - 1
        while p > 0 and max(words[tokens[p][1]]["bbox"][2] - words[tokens[p][1]]["bbox"][0],
                            words[tokens[p][1]]["bbox"][3] - words[tokens[p][1]]["bbox"][1]) < 15:
            p -= 1
        if t and not starts_line(words[tokens[p][1]], words[ri]):
            continue
        if tok == "C.I.":
            found.append((t, 1, t + 1))
        elif tok in ("C.", "Caput") and t + 1 < len(tokens):
            v = roman(tokens[t + 1][0])
            if ROMAN_CHARS.match(tokens[t + 1][0]):
                after = t + 2
                # a numeral the OCR broke in two ("C. XX XVIII.")
                while after < len(tokens) and re.match(r"^[IVXL]+\.?$", tokens[after][0]) \
                        and not tokens[after - 1][0].endswith("."):
                    v = roman(tokens[after - 1][0] + tokens[after][0])
                    after += 1
                found.append((t, v, after))
    out, book, ch, odd = [], 0, 0, []
    for t, v, after in found:
        if book < len(chapters) and ch == chapters[book]:
            book, ch = book + 1, 0
        if book >= len(chapters):
            odd.append((t, v, "after the last chapter"))
            continue
        if v != ch + 1:
            odd.append((t, v, f"read as {v}, taken as book {book + 1} chapter {ch + 1}"))
        ch += 1
        out.append((book, ch, t, after))
    return out, odd


# ---- structure: where books, chapters and sections start ----------------------------
def make_structure(text_id):
    spec = TEXTS[text_id]
    src = spec["source"]
    words = load(os.path.join(ROOT, "ocr", src, "words.json"))["words"]
    tokens = body_tokens(words, page_furniture(src, words))
    books = load(os.path.join(ROOT, spec["dir"], "books.json"))
    marks, odd = chapter_markers(tokens, words, [b["chapters"] for b in books])
    for t, v, why in odd:
        print(f"chapter mark at {tokens[t][0]} {tokens[t + 1][0]} (leaf {words[tokens[t][1]]['leaf']}): {why}")
    if len(marks) != sum(b["chapters"] for b in books):
        sys.exit(f"found {len(marks)} chapter marks, expected {sum(b['chapters'] for b in books)}")
    out_books, notes = [], []
    for bi, b in enumerate(books):
        old = load(os.path.join(ROOT, spec["dir"], f"{b['id']}.json"))
        bm = [m for m in marks if m[0] == bi]
        caps = []
        for ci, cap in enumerate(old["caps"]):
            _, n, t_mark, t0 = bm[ci]
            nxt = [m for m in marks if (m[0], m[1]) > (bi, n)]
            t1 = nxt[0][2] if nxt else len(tokens)
            secs = [[cap["secs"][0][0], key(words[tokens[t0][1]])]]
            # line the chapter's earlier transcription up with the OCR to find where
            # each of its other sections starts
            old_flat = []  # (section index, normalized word)
            for si, (_, text) in enumerate(cap["secs"]):
                old_flat += [(si, norm_token(w)) for w in site_words(text) if norm_token(w)]
            new_flat = []  # token positions with letters
            for t in range(t0, t1):
                if norm_token(tokens[t][0]):
                    new_flat.append(t)
            sm = difflib.SequenceMatcher(None, [x[1] for x in old_flat],
                                         [norm_token(tokens[t][0]) for t in new_flat], autojunk=False)
            mapping = {}
            for a, bb, size in sm.get_matching_blocks():
                for k in range(size):
                    mapping[a + k] = bb + k
            for si in range(1, len(cap["secs"])):
                first = next(i for i, x in enumerate(old_flat) if x[0] == si)
                k = next((i for i in range(first, len(old_flat)) if i in mapping), None)
                if k is None:
                    sys.exit(f"book {b['id']} section {cap['secs'][si][0]}: no word lines up")
                j = max(0, mapping[k] - (k - first))
                t = new_flat[j]
                # start at a sentence: the nearest token after one that ends a sentence
                best = None
                for d in (0, 1, -1, 2, -2, 3, -3):
                    u = t + d
                    if t0 < u < t1 and SENTENCE_END.search(tokens[u - 1][0]):
                        best = u
                        break
                if best is None:
                    notes.append(f"book {b['id']} section {cap['secs'][si][0]} starts mid-sentence "
                                 f"at '{tokens[t][0]}' (leaf {words[tokens[t][1]]['leaf']})")
                    best = t
                # sections start at a whole OCR word
                while best > t0 and tokens[best - 1][1] == tokens[best][1]:
                    best -= 1
                if k != first:
                    notes.append(f"book {b['id']} section {cap['secs'][si][0]}: first word "
                                 f"'{old_flat[first][1]}' not on the scan; started at '{tokens[best][0]}'")
                secs.append([cap["secs"][si][0], key(words[tokens[best][1]])])
            caps.append({"n": n, "rom": to_roman(n), "mark": key(words[tokens[t_mark][1]]), "secs": secs})
        out_books.append({"id": b["id"], "la": b["la"], "en": b["en"], "caps": caps})
    for n in notes:
        print(n)
    path = os.path.join(ROOT, "sources", src, "structure.json")
    save_json(path, {
        "text": text_id,
        "source": src,
        "note": ("Where each book, chapter and numbered section of the site's text starts on the "
                 "scan: the first word of each, as [leaf, x0, y0, x1, y1] of words.json. 'mark' is "
                 "the printed chapter mark ('C. II.'), which the text leaves out. Chapters follow "
                 "the printing's marks; section numbers, which the printing doesn't have, follow "
                 "the Maurist numbering of the site's earlier text (Migne), placed by lining that "
                 "text up with the OCR and starting each section at a sentence."),
        "books": out_books,
    })
    print(f"wrote {os.path.relpath(path, ROOT)}")


# ---- build -------------------------------------------------------------------------
def join(tokens):
    text = ""
    for tok in tokens:
        if not text:
            text = tok
        elif PUNCT_ONLY.match(tok):
            text += tok
        else:
            text += " " + tok
    # a space after a comma or semicolon the OCR set flush against the next word
    return re.sub(r"([,;:])(?=[^\W\d_])", r"\1 ", text)


def scan_entry(rec):
    e = key(rec)
    if rec.get("rule"):
        fix = [rec["ocr"], rec["rule"]]
        if rec.get("review", {}).get("by"):
            fix.append(rec["review"]["by"])
        e += [0, fix]
    return e


def build(text_id):
    spec = TEXTS[text_id]
    src = spec["source"]
    words = load(os.path.join(ROOT, "ocr", src, "words.json"))["words"]
    struct = load(os.path.join(ROOT, "sources", src, "structure.json"))
    tokens = body_tokens(words, page_furniture(src, words))
    at = {}
    for t, (_, ri) in enumerate(tokens):
        at.setdefault(tuple(key(words[ri])), t)

    def pos(k, what):
        if tuple(k) not in at:
            sys.exit(f"{what}: no word at {k} in ocr/{src}/words.json (was the OCR re-run?)")
        return at[tuple(k)]

    # every start, in order, with what it starts
    starts = []
    for bi, b in enumerate(struct["books"]):
        for cap in b["caps"]:
            m = pos(cap["mark"], f"book {b['id']} chapter {cap['n']} mark")
            starts.append((m, "mark", None))
            for si, (num, k) in enumerate(cap["secs"]):
                starts.append((pos(k, f"book {b['id']} section {num}"), "sec", (bi, cap["n"], num)))
    if [s[0] for s in starts] != sorted(s[0] for s in starts):
        sys.exit("structure.json is out of order")
    ends = [s[0] for s in starts[1:]] + [len(tokens)]
    text_dir = os.path.join(ROOT, spec["dir"])
    out = {b["id"]: {"id": b["id"], "la": b["la"], "en": b["en"], "caps": []} for b in struct["books"]}
    maps = {b["id"]: {} for b in struct["books"]}
    stats = Counter()
    for (t0, kind, what), t1 in zip(starts, ends):
        if kind == "mark":
            continue
        bi, n, num = what
        b = struct["books"][bi]
        book = out[b["id"]]
        if not book["caps"] or book["caps"][-1]["n"] != n:
            book["caps"].append({"n": n, "rom": to_roman(n), "secs": []})
        toks = [tok for tok, _ in tokens[t0:t1]]
        text = join(toks)
        entries = []
        for tok, ri in tokens[t0:t1]:
            for _ in WORD.findall(tok):
                entries.append(scan_entry(words[ri]))
        if len(entries) != len(site_words(text)):
            sys.exit(f"book {b['id']} section {num}: word count mismatch")
        book["caps"][-1]["secs"].append([num, text])
        maps[b["id"]][str(num)] = entries
        stats["words"] += len(entries)
        stats["corrected"] += sum(1 for e in entries if len(e) > 5)
    for bid, book in out.items():
        save_json(os.path.join(text_dir, f"{bid}.json"), book, indent=None)
        os.makedirs(os.path.join(text_dir, "scan", src), exist_ok=True)
        save_json(os.path.join(text_dir, "scan", src, f"{bid}.json"),
                  {"source": src, "book": bid, "exact": True, "words": maps[bid]}, indent=None)
    print(f"{text_id}: {stats['words']} words from ocr/{src}, every one placed on its page; "
          f"{stats['corrected']} carry a logged correction")


# ---- what changed from an earlier site text ------------------------------------------
SPELL = [
    (r"^ad(?=[cqptsfgln])", "a"), (r"^con(?=l)", "co"), (r"^in(?=[mpbl])", "i"), (r"exs", "ex"), (r"cq", "q"),
    (r"mpt", "mt"), (r"mps", "ms"), (r"nq", "mq"), (r"ti(?=[aeiou])", "ci"), (r"ch", "c"),
    (r"th", "t"), (r"ph", "f"), (r"y", "i"), (r"ae|oe", "e"), (r"(.)\1", r"\1"), (r"h", ""),
]


def skeleton(w):
    s = norm_token(w)
    for a, b in SPELL:
        s = re.sub(a, b, s)
    return s


# a Scripture or other reference in parentheses: "(Psal. CXLIV, 3)", "(Ps. 35, 3.)",
# "(Aeneid. II)"; not a parenthetical remark of Augustine's
REF = re.compile(r"\((?=[^()]{0,40}\))[^()]*?(?:\d|\b[IVXLC]+\b|\b[A-Z][a-z]{0,7}\.)[^()]*\)")


def classify(old, new):
    o, n = [norm_token(w) for w in old], [norm_token(w) for w in new]
    if "".join(o) == "".join(n):
        return "spacing"
    if len(old) == len(new) and all(skeleton(a) == skeleton(b) for a, b in zip(old, new)):
        return "spelling"
    return "wording"


def cross_readings(src):
    """For each word of `src`, the final reading of the same word on the other printing
    (ocr/<src>/crosscheck-words.json lines the two scans up word for word)."""
    path = os.path.join(ROOT, "ocr", src, "crosscheck-words.json")
    if not os.path.exists(path) and not os.path.exists(path + ".ref.json"):
        return {}
    cc = load(path)
    a, b = (cc["first"], cc["second"]) if cc["second"] == src else (cc["second"], cc["first"])
    other_words = {(w["leaf"], *w["bbox"]): w for w in load(os.path.join(ROOT, "ocr", a, "words.json"))["words"]}
    out = {}
    for p in cc["pairs"]:
        mine, theirs = ((p[3], *p[4]), (p[0], *p[1])) if cc["second"] == src else ((p[0], *p[1]), (p[3], *p[4]))
        w = other_words.get(theirs)
        if w is not None:
            out[mine] = w.get("text", w["ocr"])
    return out


def changes(text_id, rev):
    spec = TEXTS[text_id]
    src = spec["source"]
    books = load(os.path.join(ROOT, spec["dir"], "books.json"))
    words = load(os.path.join(ROOT, "ocr", src, "words.json"))["words"]
    counts = Counter()
    wording = []
    spelling = Counter()
    refs = 0
    dropped = {"summary": 0, "titles": 0}
    total_old = total_new = equal = 0
    chapter_starts = []
    rec_at = {(w["leaf"], *w["bbox"]): w for w in words}
    other = cross_readings(src)
    absent_path = os.path.join(ROOT, "sources", src, "migne-only-checked.json")
    absent = {tuple(x["after"]): x for x in load(absent_path)["places"]} if os.path.exists(absent_path) else {}
    for b in books:
        old = json.loads(subprocess.run(["git", "show", f"{rev}:{spec['dir']}/{b['id']}.json"],
                                        cwd=ROOT, capture_output=True, check=True, text=True).stdout)
        new = load(os.path.join(ROOT, spec["dir"], f"{b['id']}.json"))
        smap = load(os.path.join(ROOT, spec["dir"], "scan", src, f"{b['id']}.json"))["words"]
        dropped["summary"] += len(site_words(old.get("summary", "")))
        dropped["titles"] += sum(len(site_words(c.get("title", ""))) for c in old["caps"])
        # the whole book at once: the two editions don't always start a chapter (and so
        # a section) at the same sentence
        o_words, o_where, n_words, n_ent, n_where = [], [], [], [], []
        for c in old["caps"]:
            for num, t in c["secs"]:
                refs += len(REF.findall(t))
                ws = site_words(REF.sub(" ", t))
                o_words += ws
                o_where += [num] * len(ws)
        for c in new["caps"]:
            for num, t in c["secs"]:
                ent = smap[str(num)]
                # leave out the printing's own references too, for the word comparison
                keep = [True] * len(ent)
                for m in REF.finditer(t):
                    before = len(site_words(t[:m.start()]))
                    for i in range(before, before + len(site_words(m.group(0)))):
                        keep[i] = False
                ws = site_words(t)
                n_words += [w for w, k in zip(ws, keep) if k]
                n_ent += [e for e, k in zip(ent, keep) if k]
                n_where += [num] * sum(keep)
        old_first = {c["n"]: [norm_token(w) for w in site_words(c["secs"][0][1])[:4]] for c in old["caps"]}
        for c in new["caps"]:
            nf = [norm_token(w) for w in site_words(c["secs"][0][1])[:4]]
            of = old_first.get(c["n"], [])
            if sum(a == b for a, b in zip(nf, of)) < 2:
                chapter_starts.append(f"{b['id']}.{c['n']}")
        total_old += len(o_words)
        total_new += len(n_words)
        sm = difflib.SequenceMatcher(None, [norm_token(w) for w in o_words],
                                     [norm_token(w) for w in n_words], autojunk=False)
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op == "equal":
                equal += i2 - i1
                continue
            kind = classify(o_words[i1:i2], n_words[j1:j2])
            counts[kind] += 1
            if kind == "spelling":
                for a, bb in zip(o_words[i1:i2], n_words[j1:j2]):
                    spelling[(a.lower(), bb.lower())] += 1
                continue
            if kind == "spacing":
                continue
            es = n_ent[j1:j2] or n_ent[max(0, j1 - 1):j1]
            how = []
            for e in n_ent[j1:j2]:
                if len(e) > 6:
                    fix = e[6]
                    how.append(f"{fix[0]} → by {fix[2]}" if len(fix) > 2 else f"{fix[0]} → {fix[1]}")
            if j1 == j2 and es and tuple(es[0][:5]) in absent:
                how.append("not in the print, checked by " + absent[tuple(es[0][:5])]["by"])
            keys = [e[:5] for e in n_ent[j1:j2]]
            flags = sorted({f for k in keys for f in rec_at.get(tuple(k), {}).get("flags", [])})
            seen = [other.get(tuple(k)) for k in keys]
            if not keys:
                second = ""
            elif all(x is not None for x in seen):
                second = ("agrees" if [norm_token(x) for x in seen] == [norm_token(w) for w in n_words[j1:j2]]
                          else "reads " + " ".join(seen))
            else:
                second = "not lined up"
            wording.append({
                "where": f"{b['id']}.{(n_where[j1:j2] or n_where[max(0, j1 - 1):j1] or o_where[i1:i1 + 1])[0]}",
                "old": " ".join(o_words[max(0, i1 - 2):i1]) + " [" + " ".join(o_words[i1:i2]) + "] "
                       + " ".join(o_words[i2:i2 + 2]),
                "new": " ".join(n_words[max(0, j1 - 2):j1]) + " [" + " ".join(n_words[j1:j2]) + "] "
                       + " ".join(n_words[j2:j2 + 2]),
                "leaf": es[0][0] if es else None,
                "box": es[0][1:5] if es else None,
                "checked": "; ".join(how),
                "flags": ", ".join(flags),
                "second_scan": second,
            })
    report = {
        "against": rev, "old_words": total_old, "new_words": total_new, "equal_words": equal,
        "migne_references_removed": refs, "summary_words_removed": dropped["summary"],
        "title_words_removed": dropped["titles"], "kinds": dict(counts),
        "chapters_starting_elsewhere": chapter_starts,
        "spelling": [[a, b, n] for (a, b), n in spelling.most_common()],
        "wording": wording,
    }
    out_dir = os.path.join(ROOT, "ocr", src)
    page = "https://archive.org/details/" + load(os.path.join(ROOT, "sources", src, "manifest.json"))["scan"]["identifier"] + "#page/leaf{}/mode/1up"
    lines = [
        f"## How the site's text changed: Migne (via Wikisource) to the {src} scan",
        "",
        f"Compared with the site's text at `{rev}`. Scripture references in parentheses are left "
        "out of the word comparison on both sides: Migne's are not in this printing, and the "
        "printing has its own, fewer and in Arabic numerals, which the new text keeps.",
        "",
        f"- Words in the old text (without references): {total_old}",
        f"- Words in the new text (without references): {total_new}",
        f"- The same word, word for word: {equal} ({equal / max(1, total_old):.1%})",
        f"- Book summaries and chapter titles from Migne, not in this printing, removed: "
        f"{dropped['summary']} and {dropped['titles']} words",
        f"- Migne's Scripture references removed: {refs}",
        f"- Places that differ only in spacing (meipsum / me ipsum): {counts['spacing']}",
        f"- Places that differ only in spelling (litteras / literas, acquiescere / adquiescere): "
        f"{counts['spelling']}",
        f"- Places where the words differ: {counts['wording']} (all listed below)",
        f"- Chapters that start at a different sentence than in Migne (the printing's chapter "
        f"marks are followed; section numbers move with them): {len(chapter_starts)}"
        + (f" ({', '.join(chapter_starts)})" if chapter_starts else ""),
        "",
        "### Spelling: the 40 most common pairs (Migne → this printing)",
        "",
        "| Migne | This printing | Times |",
        "| --- | --- | ---: |",
    ]
    lines += [f"| {a} | {b} | {n} |" for (a, b), n in spelling.most_common(40)]
    lines += [
        "",
        "### Where the words differ",
        "",
        "The scan is the authority. \"Checked\" names the logged correction behind the new "
        "reading, if any; flags are what the word check still notes about it. A place with "
        "no correction and no flag is what Tesseract read, and it parses as Latin.",
        "",
        "| Where | Migne | This printing | Page | Checked | Flags | 1886 scan |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for w in wording:
        pg = f"[{w['leaf']}]({page.format(w['leaf'])})" if w["leaf"] else ""
        lines.append(f"| {w['where']} | {w['old']} | {w['new']} | {pg} | {w['checked']} | {w['flags']} | {w['second_scan']} |")
    with open(os.path.join(out_dir, "site-text-changes.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(json.dumps({k: v for k, v in report.items() if k not in ("wording", "spelling")}, indent=1))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    rest = sys.argv[2:]
    if cmd == "structure":
        make_structure(rest[0] if rest else "confessions")
    elif cmd == "build":
        build(rest[0] if rest else "confessions")
    elif cmd == "changes":
        changes(*(rest if len(rest) == 2 else ["confessions", rest[0]]))
    else:
        sys.exit(__doc__)
