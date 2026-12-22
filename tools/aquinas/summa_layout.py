#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Tell apart, on the Leonine Summa pages, what Thomas wrote from everything around it.

A page of the Leonine Summa Theologiae (Opera omnia IV-XII) carries, besides Thomas's own
text, Cajetan's commentary on it (from "Commentaria Cardinalis Caietani" to the next
article), the editors' notes on the readings of the manuscripts at the foot of the page,
references in the margins, running heads and page numbers, and small marks in the text
that point to the notes. The three kinds of running text are set in three sizes of type,
and the size shows in the distance from one line to the next in the same column:

  Thomas's text        ~53 px (at the scans' ~2,770 px page width)
  Cajetan's commentary ~44 px
  editors' notes       ~35 px

This module sorts every line of an OCR page file (ocr/aquinas-st/NNNN.json, see
tools/ocr/reorder_columns.py for the "block" of each line) into one of:

  thomas     Thomas's text
  cajetan    Cajetan's commentary
  notes      the editors' notes at the foot of a page of Thomas's text
  heading    a heading set across the page (QUAESTIO ..., ARTICULUS ..., a title,
             the references under an article's title, "Commentaria Cardinalis Caietani")
  head       the running head and page number
  margin     a marginal reference
  speck      a mark the OCR read outside the text (a footnote mark in the gutter, a speck)

by line spacing first, and by what is known of the order of the book second: Cajetan's
commentary runs from its heading to the next ARTICULUS or QUAESTIO heading, and nothing
else in that stretch is Thomas's. Lines whose spacing and place disagree are reported
(summa.py report), not guessed silently.
"""
import re
import statistics
from collections import defaultdict

REF_WIDTH = 2768    # px: the width of most of the scans; pitches are scaled to it
THOMAS_MIN = 48.5   # line pitch at or above: Thomas's type
NOTES_MAX = 39.5    # line pitch below: the editors' notes

UPPER = re.compile(r"[A-Z]")
LETTER = re.compile(r"[A-Za-z]")


def line_text(line):
    return " ".join(w[0] for w in line["words"])


def caps_ratio(text):
    letters = LETTER.findall(text)
    if not letters:
        return 0.0
    return sum(1 for c in letters if UPPER.match(c)) / len(letters)


def is_caietan_heading(text):
    t = text.replace(" ", "").lower()
    if "utrum" in t:
        return False  # one of the question's articles: "Undecimo: utrum sit virtus cardinalis."
    return len(t) < 45 and ("ardinalis" in t or "caietan" in t or "aietani" in t) and (
        "mment" in t or "omm" in t or "ardinalis" in t)


def _lev(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def starts_with_word(text, word, max_dist=2):
    """Whether the line opens with word as the OCR may read it in spaced capitals
    ("ARTICUIUS", "OUAESTIO", "Q UAESTIO", ". ARTICULUS")."""
    letters = re.sub(r"[^A-Za-z]", "", text[:len(word) + 8]).upper()
    return any(_lev(letters[:n], word) <= max_dist for n in range(len(word) - 2, len(word) + 3))


class _Starts:
    def __init__(self, word, max_len):
        self.word, self.max_len = word, max_len

    def match(self, text):
        if len(text) >= self.max_len:
            return False
        head = re.sub(r"[^A-Za-z]", "", text[:len(self.word) + 8]).upper()
        # quick test first: some 3 letters of the word in order must be there
        w = self.word
        if not any(w[k:k + 3] in head for k in range(len(w) - 2)):
            return False
        return starts_with_word(text, self.word)


ARTICULUS = _Starts("ARTICULUS", 60)
QUAESTIO = _Starts("QUAESTIO", 60)


UNITS_F = ["", "PRIMA", "SECUNDA", "TERTIA", "QUARTA", "QUINTA", "SEXTA", "SEPTIMA", "OCTAVA", "NONA"]
TENS_F = ["", "DECIMA", "VIGESIMA", "TRIGESIMA", "QUADRAGESIMA", "QUINQUAGESIMA", "SEXAGESIMA",
          "SEPTUAGESIMA", "OCTOGESIMA", "NONAGESIMA"]


def _ordinals(units, tens, hundred, eleven, twelve):
    out = {}
    for n in range(1, 200):
        h, t, u = n // 100, n // 10 % 10, n % 10
        w = hundred if h else ""
        if t == 1 and u in (1, 2):
            w += eleven if u == 1 else twelve
        else:
            w += tens[t] + units[u]
        out[w] = n
    return out


ORDINAL_F = _ordinals(UNITS_F, TENS_F, "CENTESIMA", "UNDECIMA", "DUODECIMA")
ORDINAL_M = _ordinals([u[:-1] + "US" if u else "" for u in UNITS_F],
                      [t[:-1] + "US" if t else "" for t in TENS_F], "CENTESIMUS", "UNDECIMUS", "DUODECIMUS")
ORDINAL_M["UNICUS"] = 1


def ordinal_value(letters, table):
    """The number a written-out ordinal stands for ("QUINQUAGESIMAPRIMA" -> 51), allowing
    for OCR errors; None if it is not one."""
    letters = re.sub(r"[^A-Z]", "", letters.upper())
    if len(letters) < 4:
        return None
    best, dist = None, 99
    for w, n in table.items():
        if abs(len(w) - len(letters)) > dist:
            continue
        d = _lev(letters, w)
        if d < dist:
            best, dist = n, d
    return best if dist <= max(1, len(letters) // 6) else None


from functools import lru_cache  # noqa: E402


@lru_cache(maxsize=100000)
def heading_number(text, word, table_name):
    return _heading_number(text, word, ORDINAL_F if table_name == "F" else ORDINAL_M)


def _heading_number(text, word, table):
    """For a heading "QUAESTIO QUINQUAGESIMA" / "ARTICULUS SECUNDUS" (word = QUAESTIO /
    ARTICULUS): (True, number or None); number None when the ordinal is on the next line.
    (False, None) for anything else, such as the running head "QUAESTIO VIII, ARTICULUS I"
    (its Roman numerals, as the OCR reads them, are no ordinal)."""
    t = text.strip()
    # the words in capitals only: "| .QUAESTIO QUADRAGESIMATERTIA . ini oup," (specks read
    # as lowercase letters after the heading)
    caps = [w for w in re.findall(r"[A-Za-z]+", t) if sum(c.isupper() for c in w) / len(w) > 0.6]
    letters = "".join(caps).upper()
    cands = sorted(range(len(word) - 2, len(word) + 3),
                   key=lambda n: (_lev(letters[:n], word), abs(n - len(word))))
    n = cands[0]
    if _lev(letters[:n], word) > 2:
        return False, None
    rest = letters[n:]
    if rest == "" and len(re.sub(r"[^A-Za-z]", "", t)) > n:
        return False, None  # "QUAESTIO CIll," "QUAESTIO s.": a running head
    if rest == "":
        # the word alone; not "ARTICULUS 1" (a running head's numeral read as a digit)
        return (False, None) if re.search(r"\d", t) else (True, None)
    v = ordinal_value(rest, table)
    if v is not None:
        return True, v
    # an ordinal the OCR misread ("QUAESTIO BERAGESIMA", "QUAESTIO QUINQUAGESI"): a heading
    # whose number follows from the one before; not a running head's Roman numerals
    # ("QUAESTIO XLIII, ARTICULUS IV")
    if len(caps) == 2 and len(rest) >= 7 and not re.search(r"\d", t) and \
            sum(c in "IVXLCU" for c in rest) / len(rest) < 0.5:
        return True, None
    return False, None


def is_article_heading(text):
    """"ARTICULUS PRIMUS" (or "ARTICULUS" alone, its number on the next line), as
    against the running head's "ARTICULUS II"."""
    if not (ARTICULUS.match(text) and caps_ratio(text) > 0.7):
        return False
    return heading_number(text, "ARTICULUS", "M")[0]


def is_question_heading(text):
    """"QUAESTIO OCTAVA", "QUAESTIO" (its number on the next line): the heading of a
    question, as against the running head "QUAESTIO VIII, ARTICULUS I"."""
    if not (QUAESTIO.match(text) and caps_ratio(text) > 0.7):
        return False
    return heading_number(text, "QUAESTIO", "F")[0]


def page_scale(page):
    """The factor that brings the page's pixels to the type sizes above: the page's own
    "pitch_scale" where the caller measured one (the Summa contra Gentiles volumes were
    scanned at different sizes and crops: tools/aquinas/scg.py), else the scan's width."""
    if page.get("pitch_scale"):
        return page["pitch_scale"]
    return REF_WIDTH / ((page.get("size") or [REF_WIDTH])[0] or REF_WIDTH)


def pitch_by_line(page, skip=()):
    """{line index: median distance to the neighbouring lines of the same column}. Lines
    in skip (marginal notes that reorder_columns.py left in a column) are not counted."""
    cols = defaultdict(list)
    for i, l in enumerate(page.get("lines", [])):
        b = l.get("block") or "none"
        if b.startswith("margin") or i in skip:
            continue
        x0, y0, x1, y1 = l["bbox"]
        if x1 - x0 < 120:
            continue
        cols[b].append((y0, i))
    # in px at the usual scan width (tomus V was scanned larger)
    scale = page_scale(page)
    out = {}
    for b, ls in cols.items():
        ls.sort()
        ys = [y * scale for y, _ in ls]
        for k, (y, i) in enumerate(ls):
            d = [ys[j + 1] - ys[j] for j in range(max(0, k - 2), min(len(ys) - 1, k + 2))]
            d = [x for x in d if 20 < x < 80]
            out[i] = statistics.median(d) if d else None
    return out


def size_class(p):
    if p is None:
        return None
    if p >= THOMAS_MIN:
        return "thomas"
    if p < NOTES_MAX:
        return "notes"
    return "cajetan"


def column_bounds(page):
    """(left x0, left x1, right x0, right x1) of the two text columns: the median edges of
    their wide lines."""
    edges = defaultdict(lambda: ([], []))
    for l in page.get("lines", []):
        b = l.get("block")
        if b in ("left", "right") and l["bbox"][2] - l["bbox"][0] > 600:
            edges[b][0].append(l["bbox"][0])
            edges[b][1].append(l["bbox"][2])
    out = {}
    for b, (a, z) in edges.items():
        out[b] = (statistics.median(a), statistics.median(z))
    return out


def join_split_headings(page):
    """A question heading set large that reorder_columns.py split at the gutter
    ("QUAESTIO" left, "TRIGESIMA" right; the ornament before it read as letters): the
    left half becomes the heading, with the whole text in line["heading_text"], and the
    right half a heading line. For an article's ("ARTICULUS" left, "SECUNDUS" right) the
    right half is the heading, since the left one is read before the right column above
    it. {line index: class}."""
    lines = page.get("lines", [])
    scale = page_scale(page)
    tall = [i for i, l in enumerate(lines) if l["words"] and max(w[4] - w[2] for w in l["words"]) * scale >= 55
            and not (l.get("block") or "").startswith("margin")]
    out = {}
    for i in tall:
        t = line_text(lines[i])
        letters = re.sub(r"[^A-Za-z]", "", t).upper()
        m = re.search(r"[QO0]?U?A?E?S?TIO$|QUAEST\w*$|UAESTI\w*$", letters)
        if not m or len(m.group(0)) < 5:
            continue
        for j in tall:
            if j == i or abs(lines[j]["bbox"][1] - lines[i]["bbox"][1]) > 50 or lines[j]["bbox"][0] < lines[i]["bbox"][0]:
                continue
            v = ordinal_value(line_text(lines[j]), ORDINAL_F)
            if v is not None:
                lines[i]["heading_text"] = "QUAESTIO " + line_text(lines[j])
                out[i], out[j] = "quaestio", "heading"
                break
    for i, l in enumerate(lines):
        t = line_text(l)
        if l.get("block") != "left" or not is_article_heading(t) or heading_number(t, "ARTICULUS", "M")[1] is not None:
            continue
        for j, r in enumerate(lines):
            if r.get("block") == "right" and abs(r["bbox"][1] - l["bbox"][1]) <= 20 and \
                    ordinal_value(line_text(r), ORDINAL_M) is not None:
                r["heading_text"] = "ARTICULUS " + line_text(r)
                out[i], out[j] = "speck", "articulus"
                break
    return out


# the Supplement's article headings, with the title run in ("ART. III. UTRUM ...", "ARTT. II. UrRUM ...")
RUN_IN_HEADING = re.compile(r"^[\W\d]{0,4}A\W?R\W?T.{0,12}U[TRr]{1,3}UM\b")


def classify_page(page):
    """[(line index, raw class)] for every line of the page, before the book's order is
    taken into account. Raw classes: margin, speck, head, heading, caietan-heading,
    articulus, quaestio, thomas, cajetan, notes, or None (too few lines to measure)."""
    lines = page.get("lines", [])
    height = (page.get("size") or [0, 4200])[1]
    bounds = column_bounds(page)
    specks = set()
    for i, l in enumerate(lines):
        b = l.get("block") or "none"
        x0, _, x1, _ = l["bbox"]
        text = line_text(l)
        if b in bounds:
            c0, c1 = bounds[b]
            # a mark in the gutter or past the column's edge (footnote star, line number,
            # a marginal note set close to the column), or a speck
            if x0 > c1 - 10 or x1 < c0 + 10 or (x1 - x0 < 60 and len(LETTER.findall(text)) <= 2):
                specks.add(i)
        elif not b.startswith("margin") and x1 - x0 < 40 and len(text) <= 3:
            specks.add(i)
    pitch = pitch_by_line(page, specks)
    joined = join_split_headings(page)
    out = []
    # the running head: lines in the top band before any long line of text
    body_top = None
    for l in lines:
        b = l.get("block")
        if b and b.startswith("margin"):
            continue
        if l["bbox"][2] - l["bbox"][0] > 700 and len(l["words"]) >= 5 and caps_ratio(line_text(l)) < 0.5:
            body_top = l["bbox"][1] if body_top is None else min(body_top, l["bbox"][1])
    # a question's or an article's heading high on the page: its title (and article count)
    # below it is in the top band too, but not the running head
    heading_y = None
    for i, l in enumerate(lines):
        text = joined.get(i) and l.get("heading_text") or line_text(l)
        if QUAESTIO.match(text) and heading_number(text, "QUAESTIO", "F")[1] is not None or \
                ARTICULUS.match(text) and heading_number(text, "ARTICULUS", "M")[1] is not None or \
                joined.get(i) in ("quaestio", "articulus"):
            heading_y = l["bbox"][3] if heading_y is None else min(heading_y, l["bbox"][3])
    for i, l in enumerate(lines):
        b = l.get("block") or "none"
        text = line_text(l)
        x0, y0, x1, y1 = l["bbox"]
        if i in joined:
            out.append((i, joined[i]))
            continue
        if b.startswith("margin"):
            out.append((i, "margin"))
            continue
        if l.get("by_hand") and (caps_ratio(text) <= 0.7 or "PROCEDITUR" in text):
            out.append((i, "thomas"))  # Thomas's text, read by eye (summa-fixes.json)
            continue
        if i in specks or l.get("refs"):  # the references under an article's title
            out.append((i, "speck"))
            continue
        # a heading with its number, or a bare "QUAESTIO" set large (its number on the next
        # line); a bare word in the running head's size is the running head
        scale = page_scale(page)
        tall = max((w[4] - w[2]) * scale for w in l["words"]) >= 60
        hq = heading_number(text, "QUAESTIO", "F") if QUAESTIO.match(text) else (False, None)
        ha = heading_number(text, "ARTICULUS", "M") if ARTICULUS.match(text) else (False, None)
        numbered = hq[1] is not None or ha[1] is not None or (hq[0] and tall)
        if (hq[0] or ha[0]) and not numbered and not tall and y0 < 0.12 * height:
            out.append((i, "head"))
            continue
        if y0 < 0.12 * height and (body_top is None or y1 <= body_top + 10) and not numbered and \
                not RUN_IN_HEADING.match(text) and (heading_y is None or y0 < heading_y - 10) and (
                re.search(r"QUAEST|ARTIC|^\d+$|\d+$|^\d+", text) or caps_ratio(text) > 0.6 or len(text) <= 4):
            out.append((i, "head"))
            continue
        if is_caietan_heading(text):
            out.append((i, "caietan-heading"))
            continue
        if is_article_heading(text) or (ARTICULUS.match(text) and caps_ratio(text) > 0.7 and b == "full"):
            out.append((i, "articulus"))
            continue
        if is_question_heading(text):
            out.append((i, "quaestio"))
            continue
        if b == "full" or (b == "none" and caps_ratio(text) > 0.6):
            out.append((i, "heading"))
            continue
        out.append((i, size_class(pitch.get(i))))
    return out


def guess_gutter(page):
    """The x between the two columns of a page that reorder_columns.py read as one column
    (no clear valley: a wide heading or a big initial crosses the gutter): halfway between
    where the left column's lines end and the right column's lines start."""
    width = page["size"][0]
    ends, starts = [], []
    for l in page.get("lines", []):
        x0, _, x1, _ = l["bbox"]
        if x1 - x0 < 0.3 * width:
            continue
        if x1 < 0.56 * width and x0 < 0.3 * width:
            ends.append(x1)
        elif x0 > 0.44 * width and x1 > 0.7 * width:
            starts.append(x0)
    if len(ends) < 5 or len(starts) < 5:
        return None
    a, b = statistics.median(ends), statistics.median(starts)
    if not (0 < b - a < 0.08 * width):
        return None
    return (a + b) / 2


VALLEY_RULE = set("|!l1I[]")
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


def heading_like(words):
    """Whether words that run across the gutter are a line set across the page: a heading
    in capitals, the references under an article's title (short, with numerals), or a
    centered line; not a line of a column with a mark or speck from the other column glued
    to it."""
    text = " ".join(w[0] for w in words)
    if caps_ratio(text) > 0.5 or is_caietan_heading(text):
        return True
    if re.search(r"\b(Sent|dist|qu|art|cap|lect|Cont|Gent)\.", text):
        return True
    return False


def in_columns(page, headings_in_columns=False):
    """The page with its lines in reading order and a block on every line, re-read from
    the OCR's words with the gutter found by reorder_columns.py (or guessed, where it found
    none), and with only headings set across the page. headings_in_columns: the Supplement's
    pages, whose questions and articles are headed inside the columns; each column is read
    from top to bottom, and only a title above the text runs across the page."""
    import copy
    import os
    import sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ocr"))
    from reorder_columns import reorder
    g = (page.get("layout") or {}).get("gutter")
    if g is None:
        g = guess_gutter(page)
    if g is None:
        return page
    p = copy.deepcopy(page)
    if not headings_in_columns:
        return reorder(p, gutter=g, is_full=heading_like)
    body = [l["bbox"][1] for l in p["lines"] if len(l["words"]) >= 5 and not heading_like(l["words"])
            and l["bbox"][2] - l["bbox"][0] < 0.45 * p["size"][0]]
    top = min(body, default=0)  # where the columns begin

    def title(words):
        return min(w[2] for w in words) < top and heading_like(words)
    return reorder(p, gutter=g, is_full=title, bands=False)
