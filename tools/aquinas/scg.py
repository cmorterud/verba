#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The Summa contra Gentiles from the OCR of the Leonine volumes (Opera omnia XIII-XV):
Thomas's words only, in order, with the books, chapters and paragraphs marked.

  python3 tools/aquinas/scg.py lines [out.jsonl]
        every line of the stretches in sources/aquinas-scg/scg.json in reading order, with
        what it is taken to be; for checking the separation
  python3 tools/aquinas/scg.py check
        the structure report only (ocr/aquinas-scg/scg-report.md)
  python3 tools/aquinas/scg.py build
        writes scg/ (the reader's files) and ocr/aquinas-scg/scg-report.md
        (then run tools/aquinas/copy_maps.py scg: build rewrites scg/scan/index.json with
        the main scan only, and the popup's other copies come back with that step)

The Leonine pages of the Summa contra Gentiles are made like its Summa Theologiae pages
(tools/aquinas/summa.py, whose steps this reuses): each chapter opens with its heading
("CAPITULUM DECIMUM TERTIUM") and title, Thomas's text follows in the larger type, the
editors' readings of the manuscripts below it in the smallest type, and then, from the
heading "Commentaria Ferrariensis", Francis Sylvester of Ferrara's commentary in the
middle size, up to the next chapter's heading. Only Thomas's text is kept.

Steps:
  1. Separate: from a chapter's heading to "Commentaria Ferrariensis" the running text is
     Thomas's, except the editors' readings at the foot of it (lines with "lemma]"
     readings, and everything below the first of them in the columns); from there to the
     next chapter it is the commentary. Where the type size says otherwise for ten lines or
     more (a heading the OCR missed), the size wins and the place is reported.
  2. Clean each of Thomas's lines as summa.py does (marks that point to the notes and the
     margin, the gutter's line numbers, the ornament of the big initial) and join words
     hyphenated at line ends. The big initial that opens each chapter is not read by the
     OCR: the first word is completed with the letter that makes it a word the volumes
     print elsewhere ("ULTITUDINIS" -> "Multitudinis"), logged with the rule "initial".
  3. Structure: books from the stretches, chapters from their headings (numbers checked
     against the order), paragraphs from the printed indentation.
"""
import json
import os
import re
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "ocr"))
import summa  # noqa: E402
from summa import (LETTERS, NOT_PRINTED, WORD, line_tokens, proper_nouns_from, save_json,  # noqa: E402
                   sentence_case, tokens_text)
from summa_layout import (_heading_number, _lev, _ordinals, caps_ratio, classify_page, column_bounds,  # noqa: E402
                          guess_gutter, in_columns, line_text, ordinal_value, page_scale, pitch_by_line,
                          size_class)

SCAN_ID = "aquinas-scg"
OCR = os.path.join(ROOT, "ocr", SCAN_ID)
SRC = os.path.join(ROOT, "sources", SCAN_ID)
CONFIG = os.path.join(SRC, "scg.json")
SITE = os.path.join(ROOT, "scg")

MISSED_FERRARIENSIS = 10  # lines of the commentary's type in a row: a missed heading
MISSED_CAPITULUM = 12     # lines of Thomas's type in a row inside the commentary

UNITS_N = ["", "PRIMUM", "SECUNDUM", "TERTIUM", "QUARTUM", "QUINTUM", "SEXTUM", "SEPTIMUM", "OCTAVUM", "NONUM"]
TENS_N = ["", "DECIMUM", "VIGESIMUM", "TRIGESIMUM", "QUADRAGESIMUM", "QUINQUAGESIMUM", "SEXAGESIMUM",
          "SEPTUAGESIMUM", "OCTOGESIMUM", "NONAGESIMUM"]
ORDINAL_N = _ordinals(UNITS_N, TENS_N, "CENTESIMUM", "UNDECIMUM", "DUODECIMUM")
BOOK_LA = {1: "Liber primus", 2: "Liber secundus", 3: "Liber tertius", 4: "Liber quartus"}


def load_config():
    with open(CONFIG, encoding="utf-8") as f:
        cfg = json.load(f)
    path = os.path.join(SRC, "scg-fixes.json")
    cfg["fixes"] = {"chapter_numbers": {}}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            cfg["fixes"].update(json.load(f))
    return cfg


REREAD = {}
VALLEY_LEAVES = set()    # pages whose gutter valley_gutter found
REREAD_WORDS = set()   # (leaf, x0, y0) of every word read again by scg_reread.py


def reread_lines():
    """sources/aquinas-scg/reread.json: lines the page's OCR skipped, read again from a crop
    (tools/aquinas/scg_reread.py); not while finding the places to read again."""
    if "pages" not in REREAD:
        REREAD["pages"] = {}
        path = os.path.join(SRC, "reread.json")
        if os.path.exists(path) and not os.environ.get("SCG_NO_REREAD"):
            with open(path, encoding="utf-8") as f:
                REREAD["pages"] = json.load(f)["pages"]
    return REREAD["pages"]


VALLEY_RULE = set("|!l1I[]")
# Pages whose valley is too faint for valley_gutter (47 lines, one of them the opening of Book IV),
# with the x of the dip in the words' coverage, read off by hand: leaf -> gutter.
GUTTER_BY_HAND = {20057: 1440}
VALLEY_RATIO = 0.3  # words over the gutter, against over the columns' middles


def valley_gutter(page):
    """The gutter of a page reorder_columns.py found none on, from the valley in the words'
    coverage: the x between 35% and 65% of the width that the fewest words cover, if that
    is under 30% of what covers the columns' middles (reorder_columns.py wants under 15%:
    a few words the OCR boxed across the gutter put 17-27% of the SCG's pages above that,
    and Tesseract had read those two-column pages straight across, so that a line held a
    left line and the right line beside it)."""
    width = page["size"][0]
    words = [w for line in page["lines"] for w in line["words"]
             if not (set(w[0]) <= VALLEY_RULE and len(w[0]) <= 2)]
    if len(words) < 80:
        return None
    cover = [0] * (width + 1)
    for w in words:
        for x in range(max(0, w[1]), min(width, w[3])):
            cover[x] += 1
    step = max(1, width // 400)
    best = min(range(int(width * 0.35), int(width * 0.65), step), key=lambda x: sum(cover[x - step:x + step + 1]))
    mid = min(max(cover[int(width * 0.2):int(width * 0.3)] or [0]), max(cover[int(width * 0.7):int(width * 0.8)] or [0]))
    if mid < 10 or cover[best] > VALLEY_RATIO * mid:
        return None
    return best


def load_page(leaf, scale):
    path = os.path.join(OCR, f"{leaf:04d}.json")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        page = json.load(f)
    page["pitch_scale"] = scale
    if (page.get("layout") or {}).get("gutter") is None and guess_gutter(page) is None:
        g = GUTTER_BY_HAND.get(leaf) or valley_gutter(page)
        if g is not None:
            page["layout"] = {"gutter": g, "by": "scg.py valley_gutter"}
            VALLEY_LEAVES.add(leaf)
    for line in reread_lines().get(str(leaf), []):
        page["lines"].append({"bbox": line["bbox"], "words": [list(w) for w in line["words"]]})
        for w in line["words"]:
            REREAD_WORDS.add((leaf, w[1], w[2]))
    return bands_at_headings(merge_split_lines(in_columns(page)))


def bands_at_headings(page):
    """Reading order across a heading that the column split cut in two ("Commentaria" |
    "Ferrariensis", "CAPITULUM" | "SEPTIMUM"): both columns above it, then the heading,
    then both columns below it (the order reorder_columns.py gives a full-width line)."""
    lines = page.get("lines", [])
    cuts = sorted({l["bbox"][1] for l in lines if l.get("block") in ("left", "right") and (
        is_ferrariensis_heading(line_text(l)) or chapter_heading(line_text(l))[0])})
    if not cuts:
        return page
    # a chapter's title set in the two columns ("QUOD NIHIL DE DEO ET REBUS" |
    # "UNIVOCE PRAEDICATUR") comes before the text of either column
    for l in lines:
        b = l.get("block")
        if b in ("left", "right") and caps_ratio(line_text(l)) > 0.7 and len(line_text(l)) < 70 and \
                any(0 < l["bbox"][1] - c < 450 for c in cuts):
            cuts.append(l["bbox"][3] + 2)
    cuts.sort()

    def band(l):
        y = l["bbox"][1]
        return sum(1 for c in cuts if y >= c - 12)
    order = sorted(range(len(lines)), key=lambda k: (band(lines[k]), k))
    page["lines"] = [lines[k] for k in order]
    return page


def merge_split_lines(page):
    """Join the pieces of one printed line that the OCR read as two lines of the same
    column (a run of italics: "virtus est" | "uniuscuiusque quae bonum facit ha-"), so the
    words come in reading order."""
    lines = page.get("lines", [])
    out = []
    for l in lines:
        b = l.get("block")
        if b in ("left", "right") and l["words"]:
            for o in reversed(out[-6:]):
                if o.get("block") != b or not o["words"]:
                    continue
                y0, y1 = max(o["bbox"][1], l["bbox"][1]), min(o["bbox"][3], l["bbox"][3])
                h = min(o["bbox"][3] - o["bbox"][1], l["bbox"][3] - l["bbox"][1])
                no_overlap_x = l["bbox"][0] > o["bbox"][2] or l["bbox"][2] < o["bbox"][0]
                if h > 0 and y1 - y0 > 0.6 * h and no_overlap_x:
                    o["words"] = sorted(o["words"] + l["words"], key=lambda w: w[1])
                    o["bbox"] = [min(o["bbox"][0], l["bbox"][0]), min(o["bbox"][1], l["bbox"][1]),
                                 max(o["bbox"][2], l["bbox"][2]), max(o["bbox"][3], l["bbox"][3])]
                    break
            else:
                out.append(l)
            continue
        out.append(l)
    page["lines"] = out
    return page


# ---- step 1: which lines are Thomas's ------------------------------------------------
def chapter_heading(text):
    """(True, number or None) for "CAPITULUM TERTIUM" / "CAPITULUM" (number on the next
    line); (False, None) otherwise (the running head is "SUMMA CONTRA GENTILES, CAP. XI.")."""
    if caps_ratio(text) < 0.7 or len(text) > 70:
        return False, None
    letters = re.sub(r"[^A-Za-z]", "", text[:14]).upper()
    if not any(_lev(letters[:n], "CAPITULUM") <= 2 for n in range(7, 12)):
        return False, None
    found, n = _heading_number(re.split(r"\s+ET\s+", text)[0], "CAPITULUM", ORDINAL_N)
    if not found and len(re.sub(r"[^A-Z]", "", text.upper())) <= 12:
        return True, None   # "CAPITULUM . — I— :": its number on the next line
    return found, n


def second_number(text):
    """Two chapters printed as one ("CAPITULUM QUINTUM ET SEXTUM", or "ET DECIMUM
    QUARTUM" on the next line): the second number, else None."""
    m = re.search(r"(?:^|\s)E\W?T\s+(.*)$", text)
    return ordinal_value(m.group(1), ORDINAL_N) if m else None


def heading_rest(text):
    """The ordinal after "CAPITULUM" in a heading, as letters ("CENTESIMUM")."""
    letters = re.sub(r"[^A-Z]", "", re.split(r"\s+ET\s+", text)[0].upper())
    k = min(range(7, 12), key=lambda n: _lev(letters[:n], "CAPITULUM"))
    return letters[k:]


# the editors' notes under a chapter's heading on where the autograph (A) has it:
# "Fragmentum ex A 32a 12 - 33a 47.", "A 4r a 42.", "A 6v b 18. sine titulo.", "marg. inf."
FRAGMENTUM = re.compile(r"^\W*Fra\w*ment", re.I)
AUTOGRAPH_NOTE = re.compile(r"sine\s*tit|^\W*marg|coniunct|\d\s?[rvT]\b|\b[ab]\W?\d|^\W*[EA]?[ab]\W?\s?\d|"
                            r"^\W*[A-Z]?\s?\d+[a-z]?\W*\d*\W*$|^\W*[A-Za-z]{0,2}\W*$")


def autograph_note(text):
    """(is a note, the title after it on the same line or "")."""
    m = re.search(r"sine\s*titulo\W*", text)
    if m:
        return True, text[m.end():]
    if len(text) < 30 and AUTOGRAPH_NOTE.search(text) and caps_ratio(text) < 0.7:
        return True, ""
    return False, ""


def is_ferrariensis_heading(text):
    t = re.sub(r"[^a-z]", "", text.lower())
    if len(t) > 32 or caps_ratio(text) > 0.6:
        return False
    return "ferrar" in t or "rrariensis" in t or t in ("commentaria", "commentari", "ommentaria")


APP_LINE = re.compile(r"[^\W\d_]\]|\]\s")      # "ordinatorum] ordinandorum Gbcd"
APP_WORDS = re.compile(r"\b(om|0m|Om|ante|post|Ita|ceteri|cf|add|addit|legit)\b")
SIGLA = re.compile(r"(?<![\w])[A-Zabcdps]{2,9}(?![\w])")


def is_apparatus(text):
    """A line of the editors' readings: "7 ordinatorum] ordinandorum Gbcd, ordinandorum
    et gubernandorum", "18 Sapientià om BFH."."""
    if APP_LINE.search(text):
        return True
    return bool(re.match(r"^\W*\d{1,2}\s", text) and APP_WORDS.search(text) and SIGLA.search(text))


NOTE_WORDS = re.compile(r"\b(A solus|[Ff]ragment\w*|[Cc]odex|codices|Var\.|om|Om|0m|signa\w*|legit|legunt|Ita)\b")
SIGLUM = re.compile(r"\b(?![IVXLC]+\b)[A-Z]{2,7}[a-z]{0,2}\b")


def note_like(text):
    """A line of the editors' notes that has no "lemma]" ("12 Secunda. Ab hoc verbo
    incipit codex Autographus", "47 orbis Finis fragmenti A.", "DWPc. 11 Sciendum ...")."""
    if is_apparatus(text):
        return True
    starts = re.match(r"^\W*\d{1,2}\s", text)
    return bool((starts or SIGLUM.match(text.strip())) and NOTE_WORDS.search(text))


def thomas_lines(lines, seg, kinds, scale=1.0):
    """Thomas's lines and the editors' readings below them. The readings are set across
    the foot of Thomas's text, so in each column everything from the first line of
    readings down is notes; a column with none takes the highest such line of the other.
    Without any line of readings, trailing lines in the notes' type are notes."""
    tops = {}
    # the notes start after a wider space than Thomas's lines leave, and run closer
    gap_tops = {}
    by_col = defaultdict(list)
    for i, _ in seg:
        by_col[lines[i].get("block")].append(lines[i])
    for blk, ls in by_col.items():
        ls = sorted(ls, key=lambda l: l["bbox"][1])
        for a in range(len(ls) - 1):
            if (ls[a + 1]["bbox"][1] - ls[a]["bbox"][1]) * scale <= 75:
                continue
            below = ls[a + 1:]
            steps = [(y2["bbox"][1] - y1["bbox"][1]) * scale for y1, y2 in zip(below, below[1:])]
            steps.sort()
            small = steps and steps[len(steps) // 2] < 46
            if small or (len(below) <= 2 and any(note_like(line_text(l)) or SIGLUM.search(line_text(l)) for l in below)):
                gap_tops[blk] = below[0]["bbox"][1]
                break
    for j, (i, _) in enumerate(seg):
        line = lines[i]
        if not is_apparatus(line_text(line)):
            continue
        blk = line.get("block")
        nxt = [k for k in range(j + 1, len(seg)) if lines[seg[k][0]].get("block") == blk][:3]
        ok = not nxt or any(is_apparatus(line_text(lines[seg[k][0]])) or kinds[k] in ("notes", None) for k in nxt)
        if ok and blk not in tops:
            # the readings' first lines may have no "]" ("12 Secunda. Ab hoc verbo incipit
            # codex Autographus"): go up while the lines are as close as the notes' type
            col = sorted((lines[i2]["bbox"][1], lines[i2]["bbox"][3]) for i2, _ in seg
                         if lines[i2].get("block") == blk and lines[i2]["bbox"][1] < line["bbox"][1])
            top = line["bbox"][1]
            col_text = {lines[i2]["bbox"][1]: line_text(lines[i2]) for i2, _ in seg if lines[i2].get("block") == blk}
            for y0, y1 in reversed(col):
                gap = (top - y0) * (scale or 1)
                if gap < 46 or (gap < 120 and note_like(col_text.get(y0, ""))):
                    top = y0
                else:
                    break
            tops[blk] = top
    for blk, y in gap_tops.items():
        tops[blk] = min(y, tops.get(blk, y))
    if tops:
        top_all = min(tops.values())
        out = []
        for j, (i, _) in enumerate(seg):
            line = lines[i]
            top = tops.get(line.get("block"), top_all)
            out.append((i, "notes" if line["bbox"][1] >= top - 8 or is_apparatus(line_text(line)) else "thomas"))
        return out
    last_t = max((k for k, c in enumerate(kinds) if c == "thomas" and not note_like(line_text(lines[seg[k][0]]))), default=-1)
    notes_from = None
    for k in range(last_t + 1, len(seg)):
        if kinds[k] == "notes" or note_like(line_text(lines[seg[k][0]])):
            notes_from = k
            break
    return [(i, "notes" if notes_from is not None and k >= notes_from or is_apparatus(line_text(lines[i])) else "thomas")
            for k, (i, _) in enumerate(seg)]


def resolve_segment(leaf, lines, seg, state, report, scale=1.0):
    kinds = [c for _, c in seg]
    if state == "thomas":
        run, switch_at = 0, None
        for k, c in enumerate(kinds):
            if c == "cajetan":
                run += 1
                if run >= MISSED_FERRARIENSIS:
                    switch_at = k - run + 1
                    break
            elif c == "thomas":
                run = 0
        head = seg if switch_at is None else seg[:switch_at]
        out = thomas_lines(lines, head, kinds[:len(head)], scale)
        if switch_at is not None:
            report["missed_ferrariensis_heading"].append((leaf, line_text(lines[seg[switch_at][0]])[:60]))
            out += [(i, "ferr-missed") for i, _ in seg[switch_at:]]
        return out
    run, switch_at = 0, None
    for k, c in enumerate(kinds):
        if c == "thomas":
            run += 1
            if run >= MISSED_CAPITULUM:
                switch_at = k - run + 1
                break
        elif c == "cajetan":
            run = 0
    if switch_at is None:
        return [(i, "ferr") for i, _ in seg]
    report["missed_chapter_heading"].append((leaf, line_text(lines[seg[switch_at][0]])[:60]))
    # the chapter's title, in capitals, just before (its heading line was not read)
    t0 = switch_at
    while t0 > 0 and caps_ratio(line_text(lines[seg[t0 - 1][0]])) > 0.7 and len(line_text(lines[seg[t0 - 1][0]])) < 90:
        t0 -= 1
    rest = thomas_lines(lines, seg[switch_at:], kinds[switch_at:], scale)
    if t0 == switch_at:
        # no title: Thomas's text goes on after a stretch of commentary (the Leonine prints
        # the commentary on a long chapter in parts)
        report["missed_chapter_heading"][-1] = (leaf, "continued: " + line_text(lines[seg[switch_at][0]])[:50])
        return [(i, "ferr") for i, _ in seg[:t0]] + [(i, "thomas-missed" if w == "thomas" else w) for i, w in rest]
    return [(i, "ferr") for i, _ in seg[:t0]] + [(None, "caput-missed")] + \
        [(i, "title-missed") for i, _ in seg[t0:switch_at]] + \
        [(i, "thomas-missed" if w == "thomas" else w) for i, w in rest]


def classify(page):
    """summa_layout.classify_page, with the Summa contra Gentiles' own headings."""
    lines = page.get("lines", [])
    raw = dict(classify_page(page))
    pitch = pitch_by_line(page)
    scale = page_scale(page)
    out = []
    cap_y = None
    for i, l in enumerate(lines):
        text = line_text(l)
        if raw.get(i) in ("margin", "speck"):
            continue
        tall = max((w[4] - w[2]) * scale for w in l["words"]) >= 45 if l["words"] else False
        is_cap, _ = chapter_heading(text)
        if is_cap and (tall or l.get("block") == "full" or _ is not None):
            cap_y = l["bbox"][1] if cap_y is None else min(cap_y, l["bbox"][1])
    for i, l in enumerate(lines):
        text = line_text(l)
        c = raw.get(i)
        if c in ("margin", "speck"):
            out.append((i, c))
            continue
        is_cap, n = chapter_heading(text)
        tall = max((w[4] - w[2]) * scale for w in l["words"]) >= 45 if l["words"] else False
        if is_cap and (tall or l.get("block") == "full" or n is not None):
            out.append((i, "caput"))
            continue
        if is_ferrariensis_heading(text):
            out.append((i, "ferr-heading"))
            continue
        if c in ("quaestio", "articulus", "caietan-heading"):
            c = "heading" if l.get("block") == "full" else size_class(pitch.get(i))
        if c == "head" and cap_y is not None and l["bbox"][1] > cap_y:
            c = "heading" if caps_ratio(text) > 0.6 else size_class(pitch.get(i))
        out.append((i, c))
    return out


def walk(st, report):
    """(leaf, line, what, column bounds) for every line of the stretch in reading order;
    what: thomas, ferr, notes, caput, title, heading, ferr-heading, skip."""
    state = "pre"
    after_heading = None
    title_seen = False
    lo, hi = st["leaves"]
    for leaf in range(lo, hi + 1):
        page = load_page(leaf, st.get("pitch_scale"))
        if page is None:
            report["missing_page"].append((leaf,))
            continue
        lines = page.get("lines", [])
        seg = []
        events = []

        def flush():
            if not seg:
                return []
            out = resolve_segment(leaf, lines, seg, state, report, page_scale(page))
            seg.clear()
            return out

        for i, c in classify(page):
            text = line_text(lines[i])
            if c in ("margin", "speck", "head"):
                events.append((i, "skip"))
                continue
            if c == "ferr-heading":
                events.extend(flush())
                if state == "pre":
                    events.append((i, "skip"))
                    continue
                state, after_heading = "ferr", None
                events.append((i, "ferr-heading"))
                continue
            if c == "caput":
                events.extend(flush())
                state, after_heading, title_seen = "thomas", "caput", False
                events.append((i, "caput"))
                continue
            if state == "pre":
                events.append((i, "skip"))
                continue
            if state == "thomas" and after_heading and not seg:
                note, rest = autograph_note(text)
                if not title_seen and len(text) < 40 and caps_ratio(text) < 0.7:
                    note = True   # "A 3or" | "a 10.", "Titulus periit rescecta membrana."
                if FRAGMENTUM.match(text) or note:
                    if rest and caps_ratio(rest) > 0.6:
                        lines[i]["title_text"] = rest
                        events.append((i, "title"))
                        title_seen = True
                    else:
                        events.append((i, "skip"))   # the editors' note on the autograph
                    continue
            if state == "thomas" and after_heading and not seg and caps_ratio(text) > 0.6 and len(text) < 140:
                # the chapter's title (in the columns or across the page) and, in a book's
                # first chapter, the verse set under it
                events.append((i, "title"))
                if ordinal_value(text, ORDINAL_N) is None and not second_number(text) and \
                        not re.fullmatch(r"[A-Z\s]*(SIMUM|TESIMUM|CESIMUM)\W*", text):
                    title_seen = True
                continue
            if c == "heading":
                events.extend(flush())
                events.append((i, "heading"))
                continue
            after_heading = None
            seg.append((i, c))
        events.extend(flush())
        if any(w == "ferr-missed" for _, w in events):
            state = "ferr"
            events = [(i, "ferr" if w == "ferr-missed" else w) for i, w in events]
        if any(w == "thomas-missed" for _, w in events):
            state = "thomas"
            events = [(i, {"thomas-missed": "thomas", "caput-missed": "caput", "title-missed": "title"}.get(w, w))
                      for i, w in events]
        bounds = column_bounds(page)
        for k, (i, w) in enumerate(events):
            if i is None:   # a chapter whose heading was not read
                nxt = next((j for j, _ in events[k + 1:] if j is not None), None)
                line = {"words": [], "bbox": lines[nxt]["bbox"] if nxt is not None else [0, 0, 0, 0],
                        "block": None, "missed": True}
                yield leaf, line, w, bounds, page_scale(page)
                continue
            yield leaf, lines[i], w, bounds, page_scale(page)


def cmd_lines(out_path=None):
    cfg = load_config()
    report = defaultdict(list)
    out = open(out_path, "w", encoding="utf-8") if out_path else None
    for st in cfg["stretches"]:
        c = Counter()
        for leaf, line, what, _, _ in walk(st, report):
            c[what] += 1
            if out:
                out.write(json.dumps({"leaf": leaf, "what": what, "block": line.get("block"),
                                      "bbox": line["bbox"], "text": line_text(line)}, ensure_ascii=False) + "\n")
        print("book", st["book"], dict(c))
    for k, v in report.items():
        print(k, len(v))
        for x in v[:30]:
            print("   ", x)
    if out:
        out.close()


# ---- step 2 and 3: the book ----------------------------------------------------------
def word_counts():
    """How often each word (lower case) is printed in the OCR of the three volumes: for
    completing the first word of a chapter, whose big initial the OCR doesn't read."""
    counts = Counter()
    tdir = os.path.join(OCR, "text")
    for name in sorted(os.listdir(tdir)):
        with open(os.path.join(tdir, name), encoding="utf-8") as f:
            for line in f:
                for w in WORD.findall(re.sub(r"\[[^\]]*\]$", "", line)):
                    if len(w) > 1:
                        counts[w.lower()] += 1
    return counts


def restore_initial(tok, counts):
    """The first word of a chapter without its big initial ("ULTITUDINIS", "NTELLECTUS",
    or "VNTER" with the ornament read as a letter): the reading with one letter added in
    front, or the first letter changed, that the volumes print most often."""
    m = re.match(r"^([^\w]*)([^\W\d_]+)(.*)$", tok["t"])
    if not m:
        return False
    pre, word, post = m.groups()
    low = word.lower()
    cands = [(counts.get(low, 0), low)]
    for ch in "abcdefghilmnopqrstuvx":
        cands.append((counts.get(ch + low, 0), ch + low))
        if len(low) > 2:
            cands.append((counts.get(ch + low[1:], 0), ch + low[1:]))
    best_n, best = max(cands)
    if best == low or best_n < 3 or best_n < 3 * counts.get(low, 0):
        return False
    tok["t"] = best[:1].upper() + best[1:] + post
    tok["rule"] = "initial"
    return True


def proper_case_first(tok):
    """A chapter's first word, set in capitals after the initial: "MULTITUDINIS" ->
    "Multitudinis"."""
    t = tok["t"]
    if len(LETTERS.findall(t)) >= 2 and t.upper() == t:
        tok["t"] = t[:1].upper() + t[1:].lower()
        tok.setdefault("rule", "case")


class Book:
    def __init__(self):
        self.chapters = []
        self.report = defaultdict(list)
        self.ch = None
        self.hold = None

    def new_chapter(self, book, n, leaf, numbered):
        self.ch = {"book": book, "n": n, "numbered": numbered, "title": [], "leaf": leaf, "paras": []}
        self.chapters.append(self.ch)
        self.hold = None


def build_book(cfg):
    counts = word_counts()
    bk = Book()
    bk.counts = counts
    rep = bk.report
    for st in cfg["stretches"]:
        book = st["book"]
        n = 0
        after = None
        ornament = None
        first_word = False
        prev_line = None   # (leaf, block, x1) of the last of Thomas's lines
        for leaf, line, what, bounds, scale in walk(st, rep):
            text = line.get("title_text") or line_text(line)
            if what == "caput":
                _, v = chapter_heading(text)
                v = cfg["fixes"]["chapter_numbers"].get(str(leaf), v)
                n = v if v is not None else n + 1
                bk.new_chapter(book, n, leaf, v is not None)
                bk.ch["head"] = heading_rest(text)
                bk.ch["n2"] = second_number(text)
                if line.get("missed"):
                    bk.ch["heading_missed"] = True
                    rep["chapter_from_type_size"].append((book, n, leaf))
                after, ornament, first_word = "caput", "next", True
                continue
            if what in ("title", "heading") and after == "caput" and bk.ch:
                if not bk.ch["title"] and re.match(r"^\W*E\W?T\s", text) and second_number(text):
                    bk.ch["n2"] = second_number(text)
                    continue
                if not bk.ch["title"] and str(leaf) not in cfg["fixes"]["chapter_numbers"]:
                    # the ordinal, or the rest of it, on the line after "CAPITULUM (CENTESIMUM)"
                    v = ordinal_value(bk.ch["head"] + re.sub(r"[^A-Z]", "", text.upper()), ORDINAL_N)
                    if v is not None and (not bk.ch["numbered"] or v > bk.ch["n"]):
                        bk.ch["n"] = n = v
                        bk.ch["numbered"] = True
                        continue
                bk.ch["title"].append(text)
                continue
            if what != "thomas":
                if what in ("ferr-heading", "ferr"):
                    after = None
                continue
            after = None
            if bk.ch is None:
                rep["text_outside_chapter"].append((leaf, text[:60]))
                continue
            blk = line.get("block")
            col = bounds.get(blk)
            toks, dropped = line_tokens(leaf, line, col)
            for t in toks:
                if (leaf, t["bbox"][0], t["bbox"][1]) in REREAD_WORDS:
                    t.setdefault("rule", "reread")
            # the gutter's line numbers ("5", "10", read as "s", "lo") outside the column
            if col and toks:
                toks = [t for t in toks if not (t["bbox"][2] < col[0] + 6 and len(LETTERS.findall(t["t"])) <= 2)]
            if not toks:
                continue
            x0 = toks[0]["bbox"][0]
            if ornament == "next":
                # where the text beside the big initial starts: the first real word
                first = next((t for t in toks if len(LETTERS.findall(t["t"])) >= 3), toks[0])
                if col and (first["bbox"][0] - col[0]) * scale > 80:
                    ornament = (leaf, blk, first["bbox"][0] - 4, line["bbox"][1] + 5 * (line["bbox"][3] - line["bbox"][1]) + 40, col[0])
                else:
                    ornament = None
            elif isinstance(ornament, tuple):
                o_leaf, o_blk, o_x, o_y, o_left = ornament
                if leaf != o_leaf or blk != o_blk or line["bbox"][1] > o_y or \
                        (toks[0]["bbox"][0] - o_left) * scale < 30 and re.fullmatch(r"[A-Z]?[a-z]{2,}[.,;:]?", toks[0]["t"]):
                    ornament = None
                else:
                    keep = []
                    for t in toks:
                        word = re.sub(r"[.,;:!?\-]+$", "", t["t"])
                        if t["bbox"][2] <= o_x + 8 and t["bbox"][0] < o_x - 20 and \
                                (len(LETTERS.findall(word)) <= 2 or not re.fullmatch(r"[a-z]+", word)):
                            dropped.append(t)
                            rep["ornament_dropped"].append((leaf, t["t"]))
                        else:
                            keep.append(t)
                    toks = keep
                    if not toks:
                        continue
                    x0 = None   # lines beside the initial are not paragraph starts
            if first_word:
                # the ornament read as letters before the first word ("56 ULTITUDINIS")
                while len(toks) > 1 and (not re.search(r"[A-Za-z]", toks[0]["t"]) or re.search(r"\d", toks[0]["t"])):
                    dropped.append(toks.pop(0))
                if not restore_initial(toks[0], counts):
                    rep["initial_not_restored"].append((book, bk.ch["n"], leaf, toks[0]["t"]))
                proper_case_first(toks[0])
                bk.ch["paras"].append([])
                first_word = False
                x0 = None
            # a new paragraph: the line is indented (not where a big initial stands)
            elif x0 is not None and col and 25 < (x0 - col[0]) * scale < 160 and bk.ch["paras"]:
                if not (prev_line and prev_line[0] == leaf and prev_line[1] == blk and prev_line[2] > col[1] - 15
                        and (x0 - col[0]) * scale < 40):
                    bk.ch["paras"].append([])
            if not bk.ch["paras"]:
                bk.ch["paras"].append([])
            sec = bk.ch["paras"][-1]
            if bk.hold is not None:
                h = bk.hold
                nxt = toks.pop(0)
                h["t"] = h["t"][:-1] + nxt["t"]
                h["ocr"] = h["ocr"] + " " + nxt["ocr"]
                h["hyphen"] = {"leaf": nxt["leaf"], "bbox": nxt["bbox"]}
                h.setdefault("rule", "joined")
                bk.hold = None
            if toks and len(toks[-1]["t"]) > 2 and toks[-1]["t"].endswith("-") and LETTERS.search(toks[-1]["t"]):
                bk.hold = toks[-1]
            sec.extend(toks)
            prev_line = (leaf, blk, line["bbox"][2])
        bk.hold = None
        # a number the OCR read short ("CAPITULUM CENTESIMUM" for CXLI) or not at all:
        # the next number after the chapter before
        prev = 0
        for c in [c for c in bk.chapters if c["book"] == book]:
            if c["n"] <= prev or (not c["numbered"] and c["n"] != prev + 1):
                rep["chapter_number_from_order"].append((book, c["n"], prev + 1, c["leaf"]))
                c["n"] = prev + 1
            prev = c.get("n2") or c["n"]
    return bk


def check_book(bk, cfg):
    rep = bk.report
    for st in cfg["stretches"]:
        chs = [c for c in bk.chapters if c["book"] == st["book"]]
        nums = [x for c in chs for x in range(c["n"], (c.get("n2") or c["n"]) + 1)]
        for a, b in zip([None] + chs, chs):
            last = (a.get("n2") or a["n"]) if a else 0
            if b["n"] != last + 1:
                rep["chapter_number_jump"].append((st["book"], last, b["n"], b["leaf"]))
        missing = sorted(set(range(1, st["chapters"] + 1)) - set(nums))
        extra = sorted(x for x, k in Counter(nums).items() if k > 1)
        if missing:
            rep["missing_chapter"].append((st["book"], missing))
        if extra:
            rep["duplicate_chapter"].append((st["book"], extra))
        for c in chs:
            if not c["title"]:
                rep["no_title"].append((st["book"], c["n"], c["leaf"]))
            if not c["paras"]:
                rep["no_text"].append((st["book"], c["n"], c["leaf"]))
            elif sum(len(p) for p in c["paras"]) < 80:
                rep["short_chapter"].append((st["book"], c["n"], c["leaf"], sum(len(p) for p in c["paras"])))


def join_title_lines(lines, counts):
    """Title lines as one, mending a word the column split cut ("QUOD SIT OFFI" |
    "CIUM SAPIENTIS" -> "QUOD SIT OFFICIUM SAPIENTIS")."""
    out = []
    for t in lines:
        t = t.strip()
        if out:
            a = re.findall(r"[A-Za-z]+", out[-1])
            b = re.findall(r"[A-Za-z]+", t)
            if a and b and re.search(r"[A-Za-z]$", out[-1]) and re.match(r"^[A-Za-z]", t):
                joined = (a[-1] + b[0]).lower()
                if counts.get(joined, 0) >= 3 and counts.get(joined, 0) >= min(counts.get(a[-1].lower(), 0), counts.get(b[0].lower(), 0)):
                    out[-1] = out[-1] + t
                    continue
        out.append(t)
    return out


CITED = re.compile(r"\b(prov|iob|ps|sap|eccli|rom|cor|is|ioan|matth)\.(\s*)([ivxlc]+)\b", re.I)


def split_title(lines):
    """The chapter's title and, in a book's first chapter, the verse of Scripture set
    under it ("VERITATEM MEDITABITUR GUTTUR MEUM ... PROV. VIII, 7.")."""
    title, motto = [], []
    for t in lines:
        if motto or (title and re.search(r"\b(PROV|IOB|IoB|PS|SAP|ECCLI|ROM|COR|IS|IOAN)\b\W|\(\w+\W", t)) or \
                (title and len(t) > 60 and not motto and re.search(r"\b[A-Z]+\.\s*[IVXLC]+", t)):
            motto.append(t)
        else:
            title.append(t)
    return title, motto


def chapter_proper_nouns(bk):
    return proper_nouns_from(tok for c in bk.chapters for p in c["paras"] for tok in p)


def load_reviewed():
    summa.SWAPS.clear()
    summa.REVIEWED.clear()
    path = os.path.join(SRC, "corrections.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            for c in json.load(f):
                summa.REVIEWED[f"{c['leaf']}:{c['bbox'][0]}:{c['bbox'][1]}"] = c
    path = os.path.join(SRC, "scg-swaps.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            summa.SWAPS.update(json.load(f))


def cmd_check():
    cfg = load_config()
    bk = build_book(cfg)
    check_book(bk, cfg)
    for st in cfg["stretches"]:
        chs = [c for c in bk.chapters if c["book"] == st["book"]]
        print("book", st["book"], len(chs), "chapters of", st["chapters"],
              sum(len(c["paras"]) for c in chs), "paragraphs", sum(len(p) for c in chs for p in c["paras"]), "words")
    for k, v in bk.report.items():
        print(k, len(v))
        for x in v[:25]:
            print("   ", x)
    write_report(bk, cfg)
    return bk


OPENINGS = {}


def load_openings():
    OPENINGS.clear()
    path = os.path.join(SRC, "openings.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            OPENINGS.update(json.load(f)["chapters"])


def apply_opening(out, words, fix, rep):
    """A chapter opening read again from the page image (sources/aquinas-scg/openings.json):
    the OCR's leading text of the first paragraph replaced by the printed words. The new
    words point at the place of the words they replace, marked with the OCR and rule
    "review"."""
    if not fix:
        return
    if fix.get("title"):
        out["title"] = fix["title"]
    for _ in range(fix.get("drop_paras", 0)):
        if len(out["paras"]) > 1:
            out["paras"].pop(0)
            for k in range(1, len(out["paras"]) + 2):
                words[f"p{k}"] = words.pop(f"p{k + 1}", None)
            words.pop(f"p{len(out['paras']) + 1}", None)
    if not out["paras"] or "ocr" not in fix:
        return
    text, places = out["paras"][0], words.get("p1") or []
    ocr, reading = fix["ocr"], fix["reading"].strip()
    if not text.startswith(ocr):
        rep["opening_not_applied"].append((out["book"], out["ch"], ocr, text[:40]))
        return
    rest = text[len(ocr):].lstrip()
    if reading and rest and not re.match(r"[,.;:!?)]", rest):
        reading += " "
    n_old = len(WORD.findall(ocr))
    n_new = len(WORD.findall(reading))
    at = places[:n_old] or places[:1]
    if not at:
        return
    new = []
    for i in range(n_new):
        e = at[min(i, len(at) - 1)][:5]
        new.append(e + [0, [ocr or "(not read)", "review", fix.get("by", "")]])
    out["paras"][0] = reading + rest
    words["p1"] = new + places[n_old:]


def cmd_build():
    cfg = load_config()
    load_reviewed()
    load_openings()
    bk = build_book(cfg)
    check_book(bk, cfg)
    proper = chapter_proper_nouns(bk)
    with open(os.path.join(SRC, "scan-manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    os.makedirs(os.path.join(SITE, "scan", SCAN_ID), exist_ok=True)
    index = {"source": SCAN_ID, "books": []}
    used_leaves = set()
    seen = set()
    for st in cfg["stretches"]:
        b = st["book"]
        os.makedirs(os.path.join(SITE, str(b)), exist_ok=True)
        entry = {"n": b, "la": BOOK_LA[b], "chs": []}
        for c in sorted((c for c in bk.chapters if c["book"] == b), key=lambda c: c["n"]):
            if (b, c["n"]) in seen:
                bk.report["duplicate_chapter_dropped"].append((b, c["n"], c["leaf"]))
                continue
            seen.add((b, c["n"]))
            title_lines, motto_lines = split_title(join_title_lines(c["title"], bk.counts))
            out = {"book": b, "ch": c["n"], "title": sentence_case(title_lines, proper) if title_lines else "", "paras": []}
            if c.get("n2"):
                out["ch2"] = c["n2"]
            if motto_lines:
                motto = sentence_case(motto_lines, proper)
                out["motto"] = CITED.sub(lambda m: m.group(1).capitalize() + "." + m.group(2) + m.group(3).upper(), motto)
            words = {}
            for k, toks in enumerate(p for p in c["paras"] if p):
                text, places = tokens_text(toks)
                if not text:
                    continue
                out["paras"].append(text)
                words[f"p{len(out['paras'])}"] = places
            apply_opening(out, words, OPENINGS.get(f"{b}-{c['n']}"), bk.report)
            for v in words.values():
                used_leaves.update(e[0] for e in v)
            save_json(os.path.join(SITE, str(b), f"{c['n']}.json"), out)
            save_json(os.path.join(SITE, "scan", SCAN_ID, f"{b}-{c['n']}.json"),
                      {"source": SCAN_ID, "book": f"{b}-{c['n']}", "exact": True, "words": words})
            entry["chs"].append([c["n"], out["title"], len(out["paras"])] + ([c["n2"]] if c.get("n2") else []))
        index["books"].append(entry)
    save_json(os.path.join(SITE, "index.json"), index)
    from scan_map import IMAGE_BASE, page_info  # noqa: E402
    ed = manifest["edition"]
    tomus = {v["identifier"]: v["tomus"] for v in ed["volumes"]}
    vols = {}
    for k, item in enumerate(manifest["scan"]["items"]):
        vols[str(k)] = {"tomus": tomus.get(item["identifier"]), "item": item["identifier"],
                        "item_url": item["item_url"], "digitized_by": item.get("digitized_by")}
    pages = {str(leaf): page_info(OCR, leaf) for leaf in sorted(used_leaves)}
    save_json(os.path.join(SITE, "scan", "index.json"), {
        "text": "scg", "image_base": IMAGE_BASE, "scans": [{
            "id": SCAN_ID, "role": "primary",
            "cite": "Rome: Typis Riccardi Garroni, 1918-1930",
            "title": ed["title"], "library": manifest["scan"]["repository"],
            "volumes": vols, "leaf_base": 10000,
            "page_url": "https://archive.org/details/{item}/page/n{n}/mode/1up",
            "image": f"{SCAN_ID}/{{leaf}}.webp", "pages": pages}]})
    write_report(bk, cfg)
    print(f"{len(seen)} chapters written to {SITE}")


def write_report(bk, cfg):
    rep = bk.report
    lines = ["## Summa contra Gentiles from the Leonine scans: structure report", "",
             "Made by `tools/aquinas/scg.py`. Chapters and paragraphs per book, then every place the",
             "separation or the structure step was unsure of, for review against the page images.", "",
             "| book | chapters | expected | paragraphs | words |", "|---|---|---|---|---|"]
    for st in cfg["stretches"]:
        chs = [c for c in bk.chapters if c["book"] == st["book"]]
        lines.append(f"| {st['book']} | {len(chs)} | {st['chapters']} | {sum(len(c['paras']) for c in chs)} | "
                     f"{sum(len(p) for c in chs for p in c['paras'])} |")
    lines.append("")
    about = {
        "chapter_number_jump": "Chapter numbers that skip: book, last, next, leaf",
        "missing_chapter": "Chapters not found: book, numbers",
        "missed_ferrariensis_heading": "Places where the commentary's type follows Thomas's for 10 lines without a 'Commentaria Ferrariensis' heading (taken as commentary)",
        "missed_chapter_heading": "Places where Thomas's type follows the commentary's for 12 lines without a chapter heading (taken as Thomas)",
        "opening_not_applied": "Chapter-opening fixes whose OCR text no longer begins the chapter: book, chapter, ocr, text",
        "initial_not_restored": "Chapters whose first word could not be completed with its big initial: book, chapter, leaf, OCR",
        "ornament_dropped": "Marks dropped as part of a big initial's ornament",
        "short_chapter": "Chapters with fewer than 80 words: book, chapter, leaf, words",
    }
    for k, v in sorted(rep.items()):
        lines += [f"### {k} ({len(v)})", "", about.get(k, ""), ""]
        for x in v[:300]:
            lines.append("- " + ", ".join(str(y) for y in x))
        if len(v) > 300:
            lines.append(f"- ... {len(v) - 300} more")
        lines.append("")
    with open(os.path.join(OCR, "scg-report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    cmd = sys.argv[1]
    if cmd == "lines":
        cmd_lines(*sys.argv[2:3])
    elif cmd == "check":
        cmd_check()
    elif cmd == "build":
        cmd_build()
    else:
        sys.exit(__doc__)
