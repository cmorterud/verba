#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Build the site's Vulgate (bible/*.json) from the OCR of the 1914 Hetzenauer scan.

The same idea as site_text.py for the Confessions: the site shows the words of one printed
edition, read from the page images, every correction logged in ocr/vulgate/words.json, and
every word placed exactly on the page it was read from.

What is on a page of this printing, and what the site takes from it:
  Scripture text, with verse numbers (superscript) and chapter numbers ("2.") inline: the
      text is kept; the numbers mark where verses and chapters start and are left out
  running head and page number, book titles ("LIBER GENESIS"): build_words.js marks these
      `heading`; left out
  the editor's section titles ("Creatio cæli et terræ, 1, 1—2, 3.", "26(27). Protector
      derelicti."), his summaries in the outer margin, the footnotes of cross-references,
      and the printer's signature at the foot ("Hetzenauer, Vulgata Clementina. 1"):
      left out, and listed in ocr/vulgate/site-text-left-out.md
  The poetical books are set in lines (one line of verse per printed line, run-over lines
      indented): the site keeps those line breaks ("/" in the reader's format).

Where each book, chapter and verse starts is kept in sources/vulgate/structure.json, as
the first word of each on the scan (leaf and box). It was made once (`structure`) by lining
the OCR up with the site's earlier text (the Clementine Vulgate Project), which has the
same chapters and verses, and checking each start against the printed verse number; from
then on the text is rebuilt from the OCR and that file alone (`build`).

usage:
  python3 tools/ocr/bible_text.py structure <git-rev>  (once: from the site text at <git-rev>)
  python3 tools/ocr/bible_text.py build
  python3 tools/ocr/bible_text.py changes <git-rev>    (ocr/vulgate/site-text-changes.md)
"""
import difflib
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SRC = "vulgate"
TEXT_DIR = "bible"
OCR = os.path.join(ROOT, "ocr", SRC)

TAG = re.compile(r"<[^>]+>")
WORD = re.compile(r"[^\W\d_]+")
NUM = re.compile(r"^\W*\d+\W*$")


def load(path):
    with open(ensure_local(path), encoding="utf-8") as f:
        return json.load(f)


def site_words(text):
    return WORD.findall(TAG.sub(" ", text or ""))


def key(rec):
    return (rec["leaf"], *rec["bbox"])


def reading(rec):
    return rec.get("text", rec["ocr"])


# ---- page layout ------------------------------------------------------------------
FOOTNOTE_REF = re.compile(r"((?:\b[1-4]\s?)?[A-Z][a-z]{0,4}\.?\s\d+,\s?\d+)|(\s—\s)")
SIGNATURE = re.compile(r"Hetzenauer|Vulgata\s+Clem|Clementina", re.I)
# the editor's section titles end in a reference ("2, 4—25.", "9, 31—11, 30.") and Psalm
# titles start with the two numberings ("26(27).")
SECTION_REF = re.compile(r"\d+,\s?\d+\s?(?:[—–-]+|\s)\s?(?:\d+,\s?)?\d+\.?$|\d+,\s?\d+\.?$")
PSALM_HEAD = re.compile(r"^\d+\s?\(\s?\d+[^)]*\)\s?\.")
PSALM_NUM = re.compile(r"^\d+\.\s+[A-Z][a-z]+ [^\d]*$")  # "8. Dominus in operibus suis mirabilis."


POETRY = {}  # leaf -> whether the page is set in lines of verse (page_layout)


def line_text(line):
    return " ".join(w[0] for w in line["words"])


def page_layout(leaf):
    """{word key: what it is} for every word of the page that isn't Scripture text, and
    for each line of the text column its left edge class: (first word key, 'cont') for
    a run-over line indented past the column's line starts."""
    data = load(os.path.join(OCR, f"{leaf:04d}.json"))
    W = data["size"][0]
    lines = data["lines"]
    out = {}
    long_lines = []
    for f in (0.55, 0.3, 0.1):  # a page of short lines of verse has no full-width ones
        long_lines = [l for l in lines if l["bbox"][2] - l["bbox"][0] > f * W and len(l["words"]) > 1]
        if len(long_lines) >= 5:
            break
    if not long_lines:
        return out, {}, None
    xs0 = sorted(l["bbox"][0] for l in long_lines)
    left = xs0[len(xs0) // 4]
    # the editor's margin notes are set small in the outer margin: where they are
    hs = sorted(l["bbox"][3] - l["bbox"][1] for l in long_lines)
    small_h = 0.62 * hs[len(hs) // 2]
    small = [l["bbox"] for l in lines if l["bbox"][3] - l["bbox"][1] < small_h
             and not NUM.match(line_text(l)) and len(WORD.findall(line_text(l))[0] if WORD.findall(line_text(l)) else "") > 1]
    r_notes = [b[0] for b in small if b[0] > 0.8 * W]
    l_notes = [b[2] for b in small if b[2] < 0.2 * W and b[0] < left - 40]
    m_right = min(r_notes) - 8 if len(r_notes) >= 2 else W + 1
    m_left = max(l_notes) + 8 if len(l_notes) >= 2 else -1
    text_right = max([l["bbox"][2] for l in long_lines if l["bbox"][2] < m_right] or [W])
    for line in lines:
        for w in line["words"]:
            if w[1] >= m_right or (w[3] <= m_left and not NUM.match(w[0])):
                out[(leaf, *w[1:5])] = "margin"
    right = text_right
    # margin words the OCR set on the same line as the text, after a wide gap: the notes
    # are in the outer margin, right on a recto page (odd leaves of this scan)
    recto = leaf % 2 == 1
    for line in lines:
        ws = line["words"]
        if recto:
            for i in range(1, len(ws)):
                if ws[i][1] - ws[i - 1][3] > 150 and ws[i][1] > 0.8 * W:
                    for w in ws[i:]:
                        out[(leaf, *w[1:5])] = "margin"
                    break
        else:
            for i in range(len(ws) - 1, 0, -1):
                if ws[i][1] - ws[i - 1][3] > 40 and ws[i - 1][3] < left - 20:
                    for w in ws[:i]:
                        if not NUM.match(w[0]):
                            out[(leaf, *w[1:5])] = "margin"
                    break
    # then the column's edges, from the lines as they are now: the most common line end
    # (justified lines) and line start; anything beyond them in the outer margin is a note
    def edge(values):
        c = Counter(v // 8 for v in values)
        best = max(c, key=lambda b: sum(c[b + d] for d in (-1, 0, 1)))
        return best * 8
    ends, begins = [], []
    for line in lines:
        ws = [w for w in line["words"] if (leaf, *w[1:5]) not in out]
        if len(ws) >= 3:
            ends.append(ws[-1][3])
            begins.append(ws[0][1])
    if ends:
        if recto:
            R = edge([e for e in ends if e > 0.75 * W] or ends)
            for line in lines:
                for w in line["words"]:
                    if w[1] > R + 20:
                        out[(leaf, *w[1:5])] = "margin"
        else:
            Lc = edge([b for b in begins if b < 0.25 * W] or begins)
            for line in lines:
                for w in line["words"]:
                    if w[3] < Lc - 15 and not NUM.match(w[0]):
                        out[(leaf, *w[1:5])] = "margin"
    body = [l for l in lines if not all((leaf, *w[1:5]) in out for w in l["words"]) and l["words"]]
    body.sort(key=lambda l: l["bbox"][1])
    # footnotes: from the first line in the lower part of the page, after a gap, that
    # reads like a list of references
    H = data["size"][1]
    foot = None
    i = len(body)
    while i > 0:
        l = body[i - 1]
        t = line_text(l)
        digits = sum(1 for w in l["words"] if re.search(r"\d", w[0])) / len(l["words"])
        if SIGNATURE.search(t) or (digits >= 0.3 and FOOTNOTE_REF.search(t)) or (digits >= 0.3 and len(l["words"]) <= 4):
            i -= 1
        else:
            break
    # the block must start after a gap, in the lower part of the page
    while i < len(body):
        gap = body[i]["bbox"][1] - max([m["bbox"][3] for m in body[:i]] or [0])
        if body[i]["bbox"][1] > 0.45 * H and gap > 8:
            foot = i
            break
        i += 1
    if foot is not None:
        for l in body[foot:]:
            for w in l["words"]:
                out[(leaf, *w[1:5])] = "footnote"
        body = body[:foot]
    for l in body:
        t = line_text(l)
        x0, x1 = l["bbox"][0], l["bbox"][2]
        kind = None
        if SIGNATURE.search(t) and l is body[-1]:
            kind = "signature"
        elif PSALM_HEAD.match(t) or (PSALM_NUM.match(t) and x0 > left + 100 and x1 < right - 100):
            kind = "section title"
        elif x0 > left + 60 and x1 < right - 60 and abs((x0 - left) - (right - x1)) < 250 \
                and SECTION_REF.search(re.sub(r"\s*\([^)]*\)\W*$", "", t)):
            kind = "section title"
        elif len(l["words"]) == 1 and len(t) <= 2 and not NUM.match(t):
            kind = "speck"
        if kind:
            for w in l["words"]:
                out.setdefault((leaf, *w[1:5]), kind)
    # each text line: where it starts (its indent from the column's left edge, for the
    # poetical books' run-over lines) and which line each word is on
    # a page of the poetical books is set one line of verse to a printed line: many lines
    # end well short of the column's right edge
    text_lines = [l for l in body if not all((leaf, *w[1:5]) in out for w in l["words"])]
    short = sum(1 for l in text_lines if l["bbox"][2] < right - 200)
    POETRY[leaf] = bool(text_lines) and short / len(text_lines) > 0.3
    starts = {}
    for n, l in enumerate(body):
        ws = [w for w in l["words"] if (leaf, *w[1:5]) not in out]
        for j, w in enumerate(ws):
            starts[(leaf, *w[1:5])] = (n, ws[0][1] - left if j == 0 else None)
    return out, starts, (left, right)


# ---- the words of the printing, in reading order ------------------------------------
NOT_PRINTED = re.compile(r"[|$£€&/«»¬]")
PUNCT_ONLY = re.compile(r"^[^\w(]+$")
LONE_MARK = re.compile(r"^[^\W\dAEOaeo]$")  # one letter that isn't a Latin word


def manifest_leaves():
    m = load(os.path.join(ROOT, "sources", SRC, "scan-manifest.json"))
    return [p["leaf"] for p in m["pages"] if p["role"] == "text"]


# Pages where the printing sets lines of verse in two columns side by side, each verse a
# row: its first half on the left (with its run-over lines below, indented), its second
# half on the right ("Benedicite ... Domino: | laudate et superexaltate eum in sæcula.",
# the canticle of Dn 3:79-90). The OCR reads the columns one after the other; these are
# read row by row instead. leaf -> (x where the right column starts, y where the rows end)
ROW_COLUMNS = {864: (1320, 1530)}


def reading_order(words):
    """Indexes of `words` in reading order: as the OCR gave them, except on ROW_COLUMNS
    pages, where the rows are read left half then right half. A row starts at each line
    of the left column that isn't indented (a run-over line belongs to the row above)."""
    order = list(range(len(words)))
    for leaf, (split, bottom) in ROW_COLUMNS.items():
        margin, _, _ = page_layout(leaf)
        region = [i for i, w in enumerate(words) if w["leaf"] == leaf and not w.get("heading")
                  and w["bbox"][1] < bottom and key(w) not in margin]
        if not region:
            continue
        lefts = [words[i]["bbox"] for i in region if words[i]["bbox"][2] <= split
                 and words[i]["bbox"][1] > 200]  # below the running head
        x_left = min(b[0] for b in lefts)
        # row starts: the top of each unindented left line (its first word starts near the edge)
        tops = sorted({b[1] for b in lefts if b[0] - x_left < 80})
        rows = []
        for t in tops:
            if not rows or t - rows[-1] > 30:
                rows.append(t)

        # each word's row and column; within them, its printed line (words whose middles
        # are within half a line of each other), then left to right
        cell = defaultdict(list)
        for i in region:
            b = words[i]["bbox"]
            cy = (b[1] + b[3]) / 2
            row = max([n for n, t in enumerate(rows) if t - 20 <= cy] or [0])
            cell[(row, 0 if b[2] <= split else 1)].append((cy, b[0], i))
        ordered = []
        for c in sorted(cell):
            lines = []
            for cy, x, i in sorted(cell[c]):
                if not lines or cy - lines[-1][0][0] > 25:
                    lines.append([])
                lines[-1].append((cy, x, i))
            for ln in lines:
                ordered += [i for _, _, i in sorted(ln, key=lambda t: t[1])]
        first = order.index(region[0])
        inside = set(region)
        rest = [i for i in order if i not in inside]
        order = rest[:first] + ordered + rest[first:]
    return order


def tokens_of_print(words, left_out_lines=()):
    """The Scripture tokens of the printing, in reading order, as dicts:
      t     the text ("Fiat", "lux.")
      r     index of its record in words.json; p: which part of the record's reading
      num   set for a printed number (verse or chapter), which isn't text
      ln    (leaf, line) of the printed line; line: the line's indent from the column's
            left edge, on the first token of a line
      punct marks that stand apart in the OCR after this token
    and {key: kind} for every word left out. `left_out_lines` are lines (by their first
    word's key) that structure.json lists as not Scripture text."""
    layout, starts = {}, {}
    for leaf in manifest_leaves():
        out, st, _ = page_layout(leaf)
        layout.update(out)
        starts.update(st)
    lol = {tuple(k) for k in left_out_lines}
    drop_lines = set()
    for k in lol:
        if k in starts:
            drop_lines.add((k[0], starts[k][0]))
    toks = []
    emptied = None  # (line, indent) of a line whose first word went to the line before
    for i in reading_order(words):
        w = words[i]
        if w.get("heading"):
            continue
        k = key(w)
        if k in layout or k not in starts:
            continue
        ln = (w["leaf"], starts[k][0])
        if ln in drop_lines:
            layout[k] = "not Scripture text"
            continue
        indent = starts[k][1]
        # a word hyphenated at a line end that the OCR didn't join, which a reviewer read
        # whole ("elo-" read as "eloquium"): its second half is already in the reading
        if toks and words[toks[-1]["r"]]["ocr"].endswith("-") and "hyphen" not in words[toks[-1]["r"]]:
            prev = norm_token(toks[-1]["t"])
            half = norm_token(reading(w))
            if half and prev.endswith(half) and prev != half and norm_token(words[toks[-1]["r"]]["ocr"]) != prev:
                layout[k] = "hyphen half read with the word before"
                continue
        # a line's first word that a reviewer joined to the line before (Quon-/ iam): its own
        # reading is empty, and the line of verse starts at the next word
        if indent is not None and not reading(w).strip():
            half = norm_token(w["ocr"])
            if toks and half and norm_token(toks[-1]["t"]).endswith(half):
                emptied = (ln, indent)
        elif indent is None and emptied and emptied[0] == ln:
            indent = emptied[1]
        for n, part in enumerate(reading(w).split()):
            part = NOT_PRINTED.sub("", part)
            # marks from the facing page and caesura dashes the OCR read before a word
            part = re.sub(r"^[—–.,;:'`´]+(?=\w)", "", part)
            if not part:
                continue
            t = {"t": part, "r": i, "p": n, "ln": ln}
            if n == 0 and indent is not None:
                t["line"] = indent
            if NUM.match(part):
                t["num"] = int(re.sub(r"\D", "", part))
            elif PUNCT_ONLY.match(part):
                # a comma or stop the OCR set apart from its word; dashes and dots after
                # punctuation are marks showing through from the other side of the leaf
                prev = toks[-1] if toks and "num" not in toks[-1] and toks[-1]["ln"] == ln else None
                if prev and re.fullmatch(r"[.,;:?!)]{1,2}", part) and re.search(r"\w$", prev["t"] + "".join(prev.get("punct", []))):
                    prev.setdefault("punct", []).append(part)
                continue
            elif LONE_MARK.match(part):
                continue
            elif part.isupper() and norm_token(part) in LABELS:
                t["label"] = part.strip(".,:;").capitalize()
            toks.append(t)
            emptied = None
    # the editor's references in parentheses, "(2 Reg. 15, 14.)" in a Psalm's title: left out
    out, i = [], 0
    while i < len(toks):
        if toks[i]["t"].startswith("("):
            j = next((j for j in range(i, min(i + 8, len(toks))) if ")" in toks[j]["t"]), None)
            if j is not None and any("num" in t or re.search(r"\d", t["t"]) for t in toks[i:j + 1]):
                for t in toks[i:j + 1]:
                    layout[key(words[t["r"]])] = "reference"
                i = j + 1
                continue
        out.append(toks[i])
        i += 1
    return clean_marks(out, words, layout), layout


# ---- marks the OCR read into the words ------------------------------------------------
# The printing sets small verse numbers, footnote numbers and letters against the words
# ("⁴ ᵈAbel", "volu-²⁴" at a line end), and the OCR reads some of them into the word
# ("4Abel", "volu24"). Digits are never part of a Latin word, so they come off; a word that
# was broken at a line end is joined with its other half when the whole is a Vulgate form.
# The scan maps mark these words with the rule "mark".
DIGITS_IN = re.compile(r"(?<=[^\W\d_])\d+(?=[^\W\d_])")
DIGITS_FRONT = re.compile(r"^(\W*)\d+(?=[^\W\d_])")
DIGITS_BACK = re.compile(r"(?<=[^\W\d_])\d+(?=\W*$)")
DIGITS_AFTER_STOP = re.compile(r"(?<=[.,;:?!])\d+(?=\W*$)")
# what is left of the editor's references after the numbers ("18—22,", "2—88", "1—14,")
REFERENCE_LEFT = re.compile(r"^[\d\s—–.,;:-]*$")
_FORMS = None


def vulgate_form(w):
    global _FORMS
    if _FORMS is None:
        _FORMS = load(os.path.join(ROOT, "tools", "ocr", "vulgate-forms.json"))["forms"]
    return _FORMS.get(norm_token(w), 0)


def clean_marks(toks, words, layout):
    out = []
    for t in toks:
        s0 = t["t"]
        # ^ and [ ] are never printed in this text ([ ] is the reader's mark for poetry): marks showing through
        s = DIGITS_IN.sub("", re.sub(r"[\^\[\]]", "", s0))
        s = DIGITS_FRONT.sub(r"\1", s)
        back = bool(DIGITS_BACK.search(s))
        s = DIGITS_AFTER_STOP.sub("", DIGITS_BACK.sub("", s))
        if re.search(r"\d", s0) and REFERENCE_LEFT.match(s):
            layout[key(words[t["r"]])] = "reference"
            continue
        # an æ the OCR read as É inside a word (cÉlos, MachabÉus), or as æÉ (ignorantiæÉ)
        s = re.sub(r"æÉ", "æ", s)
        s = re.sub(r"(?<=[a-zæœ])É(?=[a-zæœ])", "æ", s)
        prev = out[-1] if out else None
        # "quæ" read as "qua eA" ("tuæ" as "tua eA", "quæ" as "qua eX")
        if prev and re.fullmatch(r"e[AX]\W*", s) and re.search(r"[^\W\d_]a$", prev["t"]) and vulgate_form(prev["t"][:-1] + "ae"):
            prev["mark"] = prev.get("mark", prev["t"]) + " " + s0
            prev["t"] = prev["t"][:-1] + "æ" + s[2:]
            layout[key(words[t["r"]])] = "half of a word read as two"
            continue
        # a capital in the middle of a lower-case word (qUam), where the word in lower case is a Vulgate form
        core = re.sub(r"\W", "", s)
        if re.search(r"[a-zæœ][A-ZÆŒ]", core) and core[:1].islower() and vulgate_form(core.lower()):
            s = s.replace(core, core.lower())
        # the second half of a word broken at the line end, with a note number at the break (volu24 cribus)
        if prev is not None and prev.get("broken") and re.fullmatch(r"[a-zæœ]+\W*", s) and vulgate_form(prev["t"].rstrip(",.-") + re.sub(r"\W", "", s)):
            prev["t"] = prev["t"].rstrip(",.-") + s
            prev["mark"] += " " + s0
            del prev["broken"]
            layout[key(words[t["r"]])] = "half of a word read as two"
            continue
        if s != s0:
            t = dict(t, t=s, mark=s0)
            # (the hyphen at the break is sometimes read as a comma: "Re9," for "Re-")
            if back and re.fullmatch(r"[^\W\d_]+[,.-]?", s) and not vulgate_form(s.rstrip(",.-")):
                t["broken"] = True
        if prev is not None:
            prev.pop("broken", None)
        if re.search(r"\w", s) or not re.search(r"\d", s0):
            out.append(t)
    if out:
        out[-1].pop("broken", None)
    return out


def clementine(rev):
    """The site's text at git revision `rev`: [(book, chapter, verse, word)]."""
    books = load(os.path.join(ROOT, TEXT_DIR, "books.json"))
    out = []
    for b in books:
        old = json.loads(subprocess.run(["git", "show", f"{rev}:{TEXT_DIR}/{b['id']}.json"], cwd=ROOT,
                                        capture_output=True, check=True, text=True).stdout)
        for ci, ch in enumerate(old["ch"]):
            for v, t in ch:
                for w in site_words(t):
                    out.append((b["id"], ci + 1, v, w))
    return books, out


def align(a, b, step=1500, over=600):
    """Map positions of list `a` to positions of list `b` (both normalized words, the
    same text in the same order with small differences), in overlapping windows."""
    m = {}
    i0 = j0 = 0
    while i0 < len(a):
        A = a[i0:i0 + step + over]
        B = b[j0:j0 + int((step + over) * 1.3) + 200]
        sm = difflib.SequenceMatcher(None, A, B, autojunk=False)
        last = None
        for x, y, size in sm.get_matching_blocks():
            for k in range(size):
                if x + k < step or i0 + step >= len(a):
                    m[i0 + x + k] = j0 + y + k
                    last = (i0 + x + k, j0 + y + k)
        i0 += step
        if last:
            j0 = last[1] + 1 - (last[0] + 1 - i0) if last[0] + 1 < i0 else last[1] + 1
            j0 = max(0, j0)
    return m


# ---- structure: where books, chapters and verses start -------------------------------
LABELS = {  # headings inside the text that the reader shows as labels before a verse
    "aleph", "beth", "ghimel", "gimel", "daleth", "he", "vau", "zain", "heth", "teth", "iod", "jod", "caph",
    "lamed", "mem", "nun", "samech", "ain", "phe", "sade", "coph", "res", "sin", "schin", "thau", "tau",
    "sponsa", "sponsus", "chorus", "prologus",
}


def tok_key(tok, words):
    return [*key(words[tok["r"]]), tok["p"]]


def make_structure(rev):
    words = load(os.path.join(OCR, "words.json"))["words"]
    toks, layout = tokens_of_print(words)
    books, clem = clementine(rev)
    txt = [i for i, t in enumerate(toks) if "num" not in t]
    a = [norm_token(c[3]) for c in clem]
    b = [norm_token(toks[i]["t"]) for i in txt]
    m = align(a, b)
    hit = set(m.values())
    # printed lines in which no word is in the earlier text at all: the editor's titles
    # and notes that the page layout didn't catch (all listed in the report)
    by_line = defaultdict(list)
    for j, i in enumerate(txt):
        by_line[toks[i]["ln"]].append(j)
    left_out, line_of = [], {}
    for ln, js in by_line.items():
        if len(js) >= 2 and not any(j in hit for j in js):
            k = tok_key(toks[txt[js[0]]], words)[:5]
            left_out.append(k)
            line_of[tuple(k)] = ln[1]
    # verse starts
    verses = defaultdict(list)  # (book, ch, v) -> clementine indexes
    order = []
    for i, c in enumerate(clem):
        if c[:3] not in verses:
            order.append(c[:3])
        verses[c[:3]].append(i)
    stats = Counter()
    notes = []
    starts = {}
    prev_t = -1
    for vk in order:
        idx = verses[vk]
        k = next((i for i in idx if i in m), None)
        if k is None:
            stats["verse not read"] += 1
            notes.append(f"{vk[0]} {vk[1]}:{vk[2]}: none of its words lines up with the OCR (a line the OCR missed?)")
            starts[vk] = None
            continue
        j = max(0, m[k] - (k - idx[0]))
        t = txt[j]
        # the printed verse number, just before the first word, settles it
        best = None
        for d in (0, -1, 1, -2, 2, -3, 3, -4, 4):
            q = t + d - 1
            if 0 <= q < len(toks) and toks[q].get("num") == vk[2] and q + 1 < len(toks) and "num" not in toks[q + 1]:
                best = q + 1
                break
        if best is not None:
            stats["at its printed number"] += 1
            t = best
        else:
            stats["by the words alone"] += 1
        if t <= prev_t:
            notes.append(f"{vk[0]} {vk[1]}:{vk[2]}: starts at or before the verse before it; placed after it")
            t = prev_t + 1
            while "num" in toks[t]:
                t += 1
        prev_t = t
        starts[vk] = t
    # a line with a verse start is text, whatever its words
    start_lines = {toks[t]["ln"] for t in starts.values() if t is not None}
    left_out = [k for k in left_out if (k[0], line_of[tuple(k)]) not in start_lines]
    out_books = []
    heads = {}
    for w in words:
        if w.get("heading") and norm_token(reading(w)) in LABELS:
            heads[key(w)] = reading(w).strip(".,:")
    for bk in books:
        chs = []
        for c in range(1, bk["chapters"] + 1):
            vs = []
            for vk in order:
                if vk[0] != bk["id"] or vk[1] != c:
                    continue
                t = starts[vk]
                e = [vk[2], tok_key(toks[t], words) if t is not None else None]
                # a label printed as a heading just before the verse (ALEPH., SPONSA.)
                if t is not None:
                    r = toks[t]["r"]
                    lab = [heads[key(words[x])] for x in range(max(0, r - 3), r) if key(words[x]) in heads]
                    if lab:
                        e.append(lab[-1].capitalize())
                vs.append(e)
            chs.append(vs)
        out_books.append({"id": bk["id"], "chapters": chs})
    for n in notes:
        print(n)
    print(dict(stats), "lines left out by their words:", len(left_out))
    save_json(os.path.join(ROOT, "sources", SRC, "structure.json"), {
        "text": "bible",
        "source": SRC,
        "note": ("Where each verse of the site's Vulgate starts on the scan: [verse, [leaf, x0, y0, x1, y1, "
                 "part]] (the word of ocr/vulgate/words.json and which part of its reading), and a label "
                 "the printing sets as a heading before it (Aleph, Sponsa). null: the OCR has no word of "
                 "that verse. Made once by lining the OCR up with the Clementine Vulgate Project text, "
                 "which has the same chapters and verses, and moving each start to the printed verse "
                 "number where there is one. left_out_lines: lines of the text column (by their first "
                 "word) that are the editor's titles or notes, not Scripture."),
        "left_out_lines": sorted(left_out),
        "books": out_books,
    }, indent=None)


# ---- build -------------------------------------------------------------------------
RUN_OVER = 150  # pixels: a line indented this far past the column's edge continues a verse line


def scan_entry(rec, tok=None):
    e = list(key(rec))
    if tok is not None and "mark" in tok and not rec.get("rule"):
        e += [0, [tok["mark"], "mark"]]
    elif rec.get("rule"):
        fix = [rec["ocr"], rec["rule"]]
        if rec.get("review", {}).get("by"):
            fix.append(rec["review"]["by"])
        e += [0, fix]
    return e


def verse_text(toks, poem):
    """The reader's text for a verse: tokens joined with spaces, and in the poetical books
    a "/" where the printing starts a new line of verse, the whole between [ and ]."""
    out = ""
    for n, t in enumerate(toks):
        piece = t["t"] + "".join(t.get("punct", []))
        if not out:
            out = piece
        elif poem and n and "line" in t and t["line"] < RUN_OVER:
            out += "/ " + piece
        else:
            out += " " + piece
    out = re.sub(r"([,;:])(?=[^\W\d_])", r"\1 ", out)
    return f"[{out}]" if poem and out else out


def build():
    words = load(os.path.join(OCR, "words.json"))["words"]
    struct = load(os.path.join(ROOT, "sources", SRC, "structure.json"))
    toks, layout = tokens_of_print(words, struct["left_out_lines"])
    at = {tuple(tok_key(t, words)): i for i, t in enumerate(toks)}
    books = {b["id"]: b for b in load(os.path.join(ROOT, TEXT_DIR, "books.json"))}
    flat = []  # (token index or None, book, chapter, verse, label)
    for b in struct["books"]:
        for c, vs in enumerate(b["chapters"], 1):
            for e in vs:
                t = None
                if e[1] is not None:
                    if tuple(e[1]) not in at:
                        sys.exit(f"{b['id']} {c}:{e[0]}: no word at {e[1]} in ocr/{SRC}/words.json (was the OCR re-run?)")
                    t = at[tuple(e[1])]
                flat.append((t, b["id"], c, e[0], e[2] if len(e) > 2 else None))
    known = [f[0] for f in flat if f[0] is not None]
    if known != sorted(known):
        sys.exit("structure.json is out of order")
    nxt = [None] * len(flat)
    following = len(toks)
    for n in range(len(flat) - 1, -1, -1):
        nxt[n] = following
        if flat[n][0] is not None:
            following = flat[n][0]
    out = {}
    maps = defaultdict(dict)
    stats = Counter()
    for n, (t0, bid, c, v, label) in enumerate(flat):
        if bid not in out:
            old = load(os.path.join(ROOT, TEXT_DIR, f"{bid}.json"))
            out[bid] = {"code": old["code"], "id": bid, "la": old["la"], "en": old["en"],
                        "ch": [[] for _ in range(books[bid]["chapters"])]}
        if t0 is None:
            vt, entries = "", []
            stats["verses with no words on the scan"] += 1
        else:
            vtoks = [t for t in toks[t0:nxt[n]] if "num" not in t and "label" not in t]
            # a label the printing sets before the verse (ALEPH.) is read just before its
            # number; one read at the end of the verse before belongs to the next
            if not label:
                before = [t["label"] for t in toks[max(0, t0 - 3):t0] if "label" in t]
                label = before[-1] if before else None
            w0 = words[toks[t0]["r"]]
            poem = POETRY.get(w0["leaf"], False)
            if w0["leaf"] in ROW_COLUMNS and w0["bbox"][1] >= ROW_COLUMNS[w0["leaf"]][1]:
                poem = False  # the prose after a canticle set in rows on the same page
            vt = verse_text(vtoks, poem)
            entries = [scan_entry(words[t["r"]], t) for t in vtoks for _ in WORD.findall(t["t"])]
            if len(entries) != len(site_words(vt)):
                sys.exit(f"{bid} {c}:{v}: word count mismatch")
            stats["poetry verses"] += poem
        if label:
            vt = f"<{label}>" + vt
        out[bid]["ch"][c - 1].append([v, vt])
        maps[bid][f"{c}:{v}"] = entries
        stats["words"] += len(entries)
        stats["corrected"] += sum(1 for e in entries if len(e) > 5)
    os.makedirs(os.path.join(ROOT, TEXT_DIR, "scan", SRC), exist_ok=True)
    for bid, book in out.items():
        save_json(os.path.join(ROOT, TEXT_DIR, f"{bid}.json"), book, indent=None)
        save_json(os.path.join(ROOT, TEXT_DIR, "scan", SRC, f"{bid}.json"),
                  {"source": SRC, "book": bid, "exact": True, "words": maps[bid]}, indent=None)
    print(f"bible: {stats['words']} words from ocr/{SRC}, every one placed on its page; "
          f"{stats['corrected']} carry a logged correction; {dict(stats)}")
    return layout


# ---- what changed from the earlier site text ----------------------------------------
def changes(rev):
    from site_text import skeleton
    words = load(os.path.join(OCR, "words.json"))["words"]
    struct = load(os.path.join(ROOT, "sources", SRC, "structure.json"))
    toks, layout = tokens_of_print(words, struct["left_out_lines"])
    books = load(os.path.join(ROOT, TEXT_DIR, "books.json"))
    manifest = load(os.path.join(ROOT, "sources", SRC, "scan-manifest.json"))
    page = manifest["scan"]["items"][0]["item_url"] + "#page/leaf{}/mode/1up"
    counts, spelling, wording = Counter(), Counter(), []
    total_old = total_new = equal = 0
    by_kind = defaultdict(list)
    for bk in books:
        bid = bk["id"]
        old = json.loads(subprocess.run(["git", "show", f"{rev}:{TEXT_DIR}/{bid}.json"], cwd=ROOT,
                                        capture_output=True, check=True, text=True).stdout)
        new = load(os.path.join(ROOT, TEXT_DIR, f"{bid}.json"))
        smap = load(os.path.join(ROOT, TEXT_DIR, "scan", SRC, f"{bid}.json"))["words"]
        other_path = os.path.join(ROOT, TEXT_DIR, "scan", "vulgate-1914b", f"{bid}.json")
        other = load(other_path)["words"] if os.path.exists(other_path) else {}
        o_words, o_where, n_words, n_ent, n_where, n_other = [], [], [], [], [], []
        for c, vs in enumerate(old["ch"], 1):
            for v, t in vs:
                ws = site_words(t)
                o_words += ws
                o_where += [f"{c}:{v}"] * len(ws)
        for c, vs in enumerate(new["ch"], 1):
            for v, t in vs:
                k = f"{c}:{v}"
                ws = site_words(t)
                n_words += ws
                n_ent += smap[k]
                n_where += [k] * len(ws)
                oth = other.get(k, [])
                n_other += [oth[i] if i < len(oth) else 0 for i in range(len(ws))]
        total_old += len(o_words)
        total_new += len(n_words)
        sm = difflib.SequenceMatcher(None, [norm_token(w) for w in o_words], [norm_token(w) for w in n_words],
                                     autojunk=False)
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op == "equal":
                equal += i2 - i1
                continue
            o, nw = o_words[i1:i2], n_words[j1:j2]
            if "".join(norm_token(w) for w in o) == "".join(norm_token(w) for w in nw):
                counts["spacing"] += 1
                continue
            if len(o) == len(nw) and all(skeleton(a) == skeleton(b) for a, b in zip(o, nw)):
                counts["spelling"] += 1
                for a, b in zip(o, nw):
                    spelling[(a.lower(), b.lower())] += 1
                continue
            counts["wording"] += 1
            ents = n_ent[j1:j2]
            how = []
            for e in ents:
                if len(e) > 6:
                    fix = e[6]
                    how.append(f"{fix[0]} → by {fix[2]}" if len(fix) > 2 else f"{fix[0]} → {fix[1]}")
            oth = n_other[j1:j2]
            if not nw:
                second = ""
            elif all(oth):
                diff = [e[5] for e in oth if len(e) > 5 and isinstance(e[5], str)]
                second = "agrees" if not diff else "reads " + " ".join(diff)
            else:
                second = "not lined up"
            e0 = ents[0] if ents else (n_ent[j1 - 1] if j1 else None)
            wording.append({
                "where": f"{bk['code']} " + (n_where[j1] if j1 < len(n_where) and nw else o_where[i1] if i1 < len(o_where) else ""),
                "old": " ".join(o_words[max(0, i1 - 2):i1]) + " [" + " ".join(o) + "] " + " ".join(o_words[i2:i2 + 2]),
                "new": " ".join(n_words[max(0, j1 - 2):j1]) + " [" + " ".join(nw) + "] " + " ".join(n_words[j2:j2 + 2]),
                "leaf": e0[0] if e0 else None,
                "checked": "; ".join(how),
                "second": second,
                "kind": "not on the scan" if not nw else "only on the scan" if not o else "differs",
                # the words on the scan: the new words, or for a word not on the scan the
                # word after which it would be
                "keys": [e[:5] for e in ents] or ([n_ent[j1 - 1][:5]] if j1 else []),
            })
    for k, kind in layout.items():
        by_kind[kind].append(k)
    lines = [
        f"## How the site's Vulgate changed: Clementine Vulgate Project to the 1914 Hetzenauer scan",
        "",
        f"Compared with the site's text at `{rev}`, word by word (labels such as <Aleph> left out). "
        "Spelling is compared loosely (i/j, u/v, æ/ae and the like are the same word).",
        "",
        f"- Words in the old text: {total_old}",
        f"- Words in the new text: {total_new}",
        f"- The same word: {equal} ({equal / max(1, total_old):.1%})",
        f"- Places that differ only in spacing: {counts['spacing']}",
        f"- Places that differ only in spelling: {counts['spelling']}",
        f"- Places where the words differ: {counts['wording']} (all listed below); "
        f"{sum(1 for w in wording if w['second'] == 'agrees')} of them read the same on the second 1914 copy",
        "",
        "### Left out of the page (not Scripture text)",
        "",
        "| What | Words |",
        "| --- | ---: |",
    ]
    lines += [f"| {k} | {len(v)} |" for k, v in sorted(by_kind.items(), key=lambda x: -len(x[1]))]
    nulls = [f"{b['id']} {c}:{e[0]}" for b in struct["books"] for c, vs in enumerate(b["chapters"], 1)
             for e in vs if e[1] is None]
    lines += ["", f"Verses with no word read from the scan (the OCR missed their lines; they are empty on "
              f"the site until read): {', '.join(nulls) or 'none'}", "",
              "### Spelling: the 60 most common pairs (old → this printing)", "",
              "| Old text | This printing | Times |", "| --- | --- | ---: |"]
    lines += [f"| {a} | {b} | {n} |" for (a, b), n in spelling.most_common(60)]
    lines += ["", "### Where the words differ", "",
              "The scan is the authority. \"Checked\" names the logged correction behind the new reading, "
              "if any. \"Second copy\" is what the other scanned copy of the 1914 printing reads there.", "",
              "| Where | Old text | This printing | Page | Checked | Second copy |",
              "| --- | --- | --- | --- | --- | --- |"]
    for w in wording:
        pg = f"[{w['leaf']}]({page.format(w['leaf'])})" if w["leaf"] else ""
        lines.append(f"| {w['where']} | {w['old']} | {w['new']} | {pg} | {w['checked']} | {w['second']} |")
    with open(os.path.join(OCR, "site-text-changes.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    save_json(os.path.join(OCR, "site-text-changes.json"), {"against": rev, "counts": dict(counts),
              "old_words": total_old, "new_words": total_new, "equal_words": equal, "wording": wording})
    print(json.dumps({"old": total_old, "new": total_new, "equal": equal, **counts,
                      "second agrees": sum(1 for w in wording if w["second"] == "agrees"),
                      "kinds": Counter(w["kind"] for w in wording)}, default=str))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "structure":
        make_structure(sys.argv[2])
    elif cmd == "build":
        build()
    elif cmd == "changes":
        changes(sys.argv[2])
    else:
        sys.exit(__doc__)
