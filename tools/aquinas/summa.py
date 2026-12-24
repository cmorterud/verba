#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The Summa Theologiae from the OCR of the Leonine volumes: Thomas's words only, in order,
with the parts, questions, articles and their sections marked.

  python3 tools/aquinas/summa.py lines [out.jsonl]
        every line of the stretches in sources/aquinas-st/summa.json, in reading order,
        with what it is (tools/aquinas/summa_layout.py) after the book's order is taken
        into account; for checking the separation
  python3 tools/aquinas/summa.py build
        writes summa/ (the reader's files) and ocr/aquinas-st/summa-report.md
        (then run tools/aquinas/copy_maps.py summa: build rewrites summa/scan/index.json with
        the main scan only, and the popup's other copies come back with that step)

Steps:
  1. Separate (summa_layout.classify_page, then the order of the book): from a question's
     or an article's heading to "Commentaria Cardinalis Caietani" the running text is
     Thomas's, except the editors' notes at the foot of each page; from that heading to the
     next article or question it is Cajetan's. Where the line spacing says otherwise for six
     lines or more, the spacing wins and the place is reported.
  2. Clean each of Thomas's lines: drop the small marks that point to the editors' notes
     and the margin (a lone *, a digit, a raised letter), the ornament of a big initial,
     and join words hyphenated at line ends (also across columns and pages).
  3. Structure: questions and articles from their headings; inside an article the
     objections ("PRAETEREA"), "SED CONTRA", "RESPONDEO DICENDUM" and the replies
     ("AD PRIMUM ERGO DICENDUM", ...), from the words that open an indented line.
"""
import functools
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "ocr"))
from summa_layout import (caps_ratio, classify_page, column_bounds, guess_gutter, in_columns, line_text,  # noqa: E402
                          valley_gutter)

OCR = os.path.join(ROOT, "ocr", "aquinas-st")
CONFIG = os.path.join(ROOT, "sources", "aquinas-st", "summa.json")

NOTE_START = re.compile(r"^[^\sA-Za-z]{0,2}[A-Za-zà-ý0-9]{1,2}\)")  # "a)", "B)", "0)", "x)", "à)"
MISSED_CAIETAN = 10   # lines of the other type in a row that mean a missed heading
MISSED_ARTICULUS = 12


# Two-column pages whose gutter nothing finds (little text on them, or words the OCR boxed across
# the printed rule), with the x of that rule: leaf -> gutter. Without it their two columns were
# read straight across.
GUTTER_BY_HAND = {20037: 1415, 30101: 1357, 40452: 1495, 50135: 1435, 50441: 1355, 50447: 1425, 60045: 1285, 70509: 1285}


def load_page(leaf):
    path = os.path.join(OCR, f"{leaf:04d}.json")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        page = json.load(f)
    if (page.get("layout") or {}).get("gutter") is None and guess_gutter(page) is None:
        g = GUTTER_BY_HAND.get(leaf) or valley_gutter(page)
        if g is not None:
            page["layout"] = {"gutter": g, "by": "summa.py load_page"}
    page = in_columns(page, headings_in_columns=leaf in SMALL_TYPE_LEAVES)
    page["lines"] = beside_ornament(page.get("lines", []))
    fix = LINE_FIXES.get(str(leaf))
    return lines_by_hand(page, fix) if fix else page


def beside_ornament(lines):
    """The lines in the order they are printed. The OCR orders them by the top of their box, and
    a piece of an article's ornamented initial read into a line makes its box reach above the
    line before it ("... superio-" | "ribus. Angelus" | "honor non proprie"): two neighbours of
    one column that overlap are put in the order of the middle of their words."""
    def middle(line):
        ys = sorted((w[2] + w[4]) / 2 for w in line["words"] if len(w[0]) >= 3)
        return ys[len(ys) // 2] if len(ys) >= 3 else None
    lines = list(lines)
    for i in range(len(lines) - 1):
        a, b = lines[i], lines[i + 1]
        if a.get("block") not in ("left", "right") or a.get("block") != b.get("block"):
            continue
        ya, yb = middle(a), middle(b)
        beside = min(a["bbox"][2], b["bbox"][2]) - max(a["bbox"][0], b["bbox"][0])
        if None not in (ya, yb) and 20 < ya - yb < 90 and beside > 300:
            lines[i], lines[i + 1] = b, a
    return lines


SMALL_TYPE_LEAVES = set()  # the Supplement's, from summa.json "small_type", loaded by load_config
LINE_FIXES = {}  # sources/aquinas-st/summa-fixes.json "lines", loaded by load_config


def lines_by_hand(page, fix):
    """The page without the lines of fix["drop"] (whose middle is in one of its boxes), and with
    each line of fix["read"] in place of what the OCR read there in that column. A word's box in
    a line read by eye is its share of the line's box, by its letters."""
    def middle(b):
        return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2

    def inside(b, box):
        x, y = middle(b)
        return box[0] <= x <= box[2] and box[1] <= y <= box[3]
    lines = [l for l in page["lines"] if not any(inside(l["bbox"], d) for d in fix.get("drop", []))]
    for r in fix.get("read", []):
        x0, y0, x1, y1 = r["bbox"]
        # up to the next line read by eye, if it follows straight on
        end = min([n["bbox"][1] for n in fix["read"] if n["block"] == r["block"] and 0 <= n["bbox"][1] - y1 < 20], default=y1)
        old = [i for i, l in enumerate(lines) if l.get("block") == r["block"] and not l.get("by_hand")
               and y0 <= middle(l["bbox"])[1] <= end]
        words, at, unit = [], x0, (x1 - x0) / len(r["text"])
        for t in r["text"].split(" "):
            words.append([t, round(at), y0, round(at + len(t) * unit), y1])
            at += (len(t) + 1) * unit
        line = {"bbox": r["bbox"], "words": words, "block": r["block"], "by_hand": True}
        if old:
            lines[old[0]] = line
            lines = [l for i, l in enumerate(lines) if i not in old[1:]]
            continue
        # a line the OCR has nothing of: beside the nearest line of its column, or the heading over it
        near = min((i for i, l in enumerate(lines) if l.get("block") in (r["block"], "full")),
                   key=lambda i: abs(lines[i]["bbox"][1] - y0))
        lines.insert(near + (lines[near]["bbox"][1] < y0), line)
    # a garbled line may stand out of its place in the OCR: the lines read by eye go from the top down
    for blk in ("left", "right"):
        at = [i for i, l in enumerate(lines) if l.get("by_hand") and l["block"] == blk]
        for i, l in zip(at, sorted((lines[i] for i in at), key=lambda l: l["bbox"][1])):
            lines[i] = l
    # what stands between an article's title and an opening read by eye is the references
    for l in lines:
        if l.get("by_hand") and "SIC PROCEDITUR" in line_text(l):
            top = l["bbox"][1]
            title = max((t["bbox"][3] for t in lines if t.get("block") == "full" and caps_ratio(line_text(t)) > 0.7
                         and top - 330 < t["bbox"][3] <= top), default=None)
            for t in lines if title is not None else []:
                if t.get("block") in ("left", "right") and title - 5 < middle(t["bbox"])[1] < top - 5:
                    t["refs"] = True
    page["lines"] = lines
    return page


def stretch_leaves(st):
    lo, hi = st["leaves"]
    return [leaf for leaf in range(lo, hi + 1) if os.path.exists(os.path.join(OCR, f"{leaf:04d}.json"))]


def walk(st, report):
    """Yield (leaf, line, what) for every line of the stretch in reading order, where what
    is one of: thomas, cajetan, notes, quaestio, articulus, title, refs, caietan-heading,
    heading, skip (running heads, margins, specks, the title page before the text)."""
    small = st.get("small_type", False)
    state = "pre"
    after_heading = None  # "quaestio"/"articulus" while the heading's title lines follow
    for leaf in stretch_leaves(st):
        page = load_page(leaf)
        lines = page.get("lines", [])
        cls = classify_page(page)
        seg = []  # [(line index, raw class)] of running text in the current state

        def flush():
            if not seg:
                return []
            out = resolve_segment(leaf, lines, seg, state, small, report)
            seg.clear()
            return out

        events = []
        for i, c in cls:
            line = lines[i]
            text = line.get("heading_text") or line_text(line)
            if c in ("margin", "speck", "head"):
                events.append((i, "skip"))
                continue
            if small and c in ("thomas", "cajetan", None) and re.match(r"^[\W\d]{0,4}A\W?R\W?T{1,2}\W{0,3}([IVXLl1]+|UNICUS)\b", text):
                c = "articulus"  # the Supplement's run-in article heads: "ART. IV. UTRUM ..."
            if c == "caietan-heading":
                for e in flush():
                    events.append(e)
                if state == "pre":
                    events.append((i, "skip"))
                    continue
                state = "cajetan"
                after_heading = None
                events.append((i, "caietan-heading"))
                continue
            if c in ("quaestio", "articulus"):
                for e in flush():
                    events.append(e)
                state = "thomas"
                after_heading = c
                events.append((i, c))
                continue
            if c == "heading":
                for e in flush():
                    events.append(e)
                if state == "pre":
                    if "PROLOG" in text.replace(" ", ""):
                        state = "thomas"
                        after_heading = "prologus"
                        events.append((i, "prologus"))
                    else:
                        events.append((i, "skip"))
                    continue
                if state == "thomas" and after_heading:
                    events.append((i, "title" if caps_ratio(text) > 0.7 else "refs"))
                else:
                    events.append((i, "heading"))
                continue
            if state == "pre":
                events.append((i, "skip"))
                continue
            if state == "thomas" and after_heading in ("quaestio", "articulus") and caps_ratio(text) > 0.7 \
                    and len(text) < 90 and not seg and "PROCEDITUR" not in text.upper():
                events.append((i, "title"))  # a heading set in the columns
                continue
            after_heading = None
            seg.append((i, c))
        for e in flush():
            events.append(e)
        # a missed "Commentaria" heading: resolve_segment may have switched to Cajetan
        if any(w == "cajetan-missed" for _, w in events):
            state = "cajetan"
            events = [(i, "cajetan" if w == "cajetan-missed" else w) for i, w in events]
        if any(w == "thomas-missed" for _, w in events):
            state = "thomas"
            events = [(i, "thomas" if w == "thomas-missed" else w) for i, w in events]
        bounds = column_bounds(page)
        for i, w in events:
            yield leaf, lines[i], w, bounds


def resolve_segment(leaf, lines, seg, state, small, report):
    """The running-text lines of one stretch of a page in one state: which are Thomas's,
    Cajetan's, or the editors' notes. Returns [(line index, what)]; what may be
    "cajetan-missed" / "thomas-missed" from where the type size shows that a heading was
    missed (the state changes there for the rest of the page)."""
    if small:
        size = {"thomas": "thomas", "cajetan": "thomas", "notes": "notes", None: None}
    else:
        size = {"thomas": "thomas", "cajetan": "cajetan", "notes": "notes", None: None}
    kinds = [size[c] for _, c in seg]
    if state == "thomas":
        switch_at = None
        if not small:
            # a long run of Cajetan's type: a missed "Commentaria" heading
            run = 0
            for k, c in enumerate(kinds):
                if c == "cajetan":
                    run += 1
                    if run >= MISSED_CAIETAN:
                        switch_at = k - run + 1
                        break
                elif c == "thomas":
                    run = 0
        head = seg if switch_at is None else seg[:switch_at]
        out = thomas_lines(lines, head, kinds[:len(head)])
        if switch_at is not None:
            report["missed_caietan_heading"].append((leaf, line_text(lines[seg[switch_at][0]])[:60]))
            out += [(i, "cajetan-missed") for i, _ in seg[switch_at:]]
        return out
    # Cajetan: a long run of Thomas's type means a missed ARTICULUS heading
    run, switch_at = 0, None
    for k, c in enumerate(kinds):
        if c == "thomas":
            run += 1
            if run >= MISSED_ARTICULUS:
                switch_at = k - run + 1
                break
        elif c == "cajetan":
            run = 0
    if switch_at is None:
        return [(i, "cajetan") for i, _ in seg]
    report["missed_article_heading"].append((leaf, line_text(lines[seg[switch_at][0]])[:60]))
    rest = thomas_lines(lines, seg[switch_at:], kinds[switch_at:])
    return [(i, "cajetan") for i, _ in seg[:switch_at]] + [
        (i, "thomas-missed" if w == "thomas" else w) for i, w in rest]


APPARATUS_WORDS = re.compile(r"\b(om|Om|Omittit|omittit|codices|codd|ceteri|legunt|addit|addunt|ponit|ponunt|"
                             r"Pro|post|ante|ed\.\s?[ab])\b")
SIGLA = re.compile(r"(?<![\w])(?![IL]+\b)[pPs]?[A-HIKLP]{1,8}[abcps]{0,3}(?![\w])")
SIGNATURE = re.compile(r"S\W?[uU]\W?M\W?M\W?A\W?E\W+T\W?[hHnu]?\W?E\W?O"  # "SuMMAE TuEor. D. TuomAE T. III."
                       r"|S\W?U\W?(?:[MWX]\W?){2,4}A?\W?E\W+T\S{2,6}\W+D\b", re.I)  # "SuwMMAE TuEor. D. Tuouax T. VII."


def is_apparatus(text):
    """A line of the editors' readings at the foot of Thomas's text ("x) quaedam. — Om.
    codices. — Pro seq. doctrina, scriptura E"), which can be set as large as the text."""
    if NOTE_START.match(text) or SIGNATURE.search(text):
        return True
    if not re.search(r"\s[—–]\s|\s-\s", text):
        return False
    return bool(APPARATUS_WORDS.search(text) and SIGLA.search(text)) or len(SIGLA.findall(text)) >= 2


def thomas_lines(lines, seg, kinds):
    """Thomas's lines and the editors' notes below them: the notes are the lines after
    the last line of Thomas's type, from the first that is in the notes' type or opens
    like a note ("a) ...")."""
    # the readings, column by column: from the first line that reads like them, when the
    # line after it in that column does too (or is in the notes' type)
    readings = set()
    by_block = defaultdict(list)
    opens = []  # whether the line opens a section: such a line is Thomas's, and no note stands above it
    for j, (i, _) in enumerate(seg):
        by_block[lines[i].get("block")].append(j)
        opens.append(section_start([tok(w, None) for w in lines[i]["words"]]) is not None)
    for js in by_block.values():
        app = [is_apparatus(line_text(lines[seg[j][0]])) for j in js]
        for k in range(len(js)):
            if app[k] and not any(opens[j] for j in js[k:]) and (k + 1 >= len(js) or any(app[k + 1:k + 4]) or kinds[js[k + 1]] == "notes"):
                readings.update(js[k:])
                break
    if readings:
        rest = [j for j in range(len(seg)) if j not in readings]
        out = dict(thomas_lines(lines, [seg[j] for j in rest], [kinds[j] for j in rest])) if rest else {}
        return [(i, "notes" if j in readings else out[i]) for j, (i, _) in enumerate(seg)]
    last_t = max((k for k, c in enumerate(kinds) if c == "thomas" or opens[k]), default=-1)
    notes_from = None
    if any(c == "notes" for c in kinds[last_t + 1:]):
        for k in range(last_t + 1, len(seg)):
            if kinds[k] == "notes" or NOTE_START.match(line_text(lines[seg[k][0]])):
                notes_from = k
                break
    return [(i, "notes" if notes_from is not None and k >= notes_from else "thomas")
            for k, (i, _) in enumerate(seg)]


def load_config():
    with open(CONFIG, encoding="utf-8") as f:
        cfg = json.load(f)
    with open(os.path.join(os.path.dirname(CONFIG), "summa-fixes.json"), encoding="utf-8") as f:
        cfg["fixes"] = json.load(f)
    LINE_FIXES.update(cfg["fixes"].get("lines", {}))
    for st in cfg["stretches"]:
        if st.get("small_type"):
            SMALL_TYPE_LEAVES.update(range(st["leaves"][0], st["leaves"][1] + 1))
    return cfg


def cmd_lines(out_path=None):
    cfg = load_config()
    report = defaultdict(list)
    counts = Counter()
    out = open(out_path, "w", encoding="utf-8") if out_path else None
    for st in cfg["stretches"]:
        c = Counter()
        for leaf, line, what, _ in walk(st, report):
            c[what] += 1
            if out:
                out.write(json.dumps({"leaf": leaf, "what": what, "block": line.get("block"),
                                      "bbox": line["bbox"], "text": line_text(line)},
                                     ensure_ascii=False) + "\n")
        print(st["part"], st["tomus"], dict(c))
        counts.update(c)
    for k, v in report.items():
        print(k, len(v))
        for x in v[:40]:
            print("   ", x)
    if out:
        out.close()



# ---- step 2: Thomas's words, line by line ------------------------------------------
LETTERS = re.compile(r"[^\W\d_]")
WORD = re.compile(r"[^\W\d_]+")          # the reader's words (index.html, scan_map.py)
MARK_CHARS = re.compile(r"^[\W\d_]*$")   # no letters at all
TRAIL_PUNCT = re.compile(r"[.,;:!]+$")
ROMAN = re.compile(r"^[IVXLCDM]+[.,;:]*$")


def tok(w, leaf):
    return {"t": w[0], "ocr": w[0], "leaf": leaf, "bbox": [w[1], w[2], w[3], w[4]],
            "conf": w[5] if len(w) > 5 else None}


def by_hand_margin(leaf, w):
    """Whether corrections.json marks this word "margin": the end of a marginal note, an ornament
    or a drop initial that the OCR read into Thomas's line. It goes before words broken at a line
    end are joined, or it would be taken for one of the halves."""
    return bool(REVIEWED.get(f"{leaf}:{w[1]}:{w[2]}", {}).get("margin"))


def printed_words(_cache=[]):
    """How often each word (lower case) stands in the OCR of the Summa's volumes."""
    if not _cache:
        counts, tdir = Counter(), os.path.join(OCR, "text")
        for name in sorted(os.listdir(tdir)):
            with open(os.path.join(tdir, name), encoding="utf-8") as f:
                counts.update(w.lower() for w in WORD.findall(f.read()))
        _cache.append(counts)
    return _cache[0]


def join_held(held, toks, counts=None):
    """Put the first word of a line onto the word broken at the end of the line before. Specks
    the OCR read ahead of that word ("Dama-", ")", "scenum"; "na-", "N", "turalium" with a
    piece of the article's ornamented initial) are passed over, but only where the two halves
    make a word that the volumes print elsewhere: the next word may as well be from a note or
    the other column ("ratio-", ")", "est"). counts: how often the volumes print each word
    (default: the Summa's)."""
    k = next((i for i, t in enumerate(toks) if LETTERS.search(t["t"]) and not re.fullmatch(r"\W*[A-Z]\W*", t["t"])), 0)
    printed = lambda t: (counts or printed_words())["".join(LETTERS.findall(held["t"] + t["t"])).lower()]
    if k + 1 < len(toks) and re.match(r"\W", toks[k]["t"]) and not printed(toks[k]) and printed(toks[k + 1]) >= 3:
        k += 1  # a scrap with a letter in it: "volun-", ")p", "tatis"
    if k and (all(t["t"] == "-" for t in toks[:k]) or printed(toks[k]) >= 3):
        del toks[:k]
    nxt = toks.pop(0)
    # specks the OCR glued to the break go too: "opera- 'tione", "uxo-- ris", "ses- |.quialtera"
    half = re.sub(r"^\W+", "", nxt["t"]) if LETTERS.search(nxt["t"]) else nxt["t"]
    held["t"] = held["t"].rstrip("-") + half
    held["ocr"] = held["ocr"] + " " + nxt["ocr"]
    held["hyphen"] = {"leaf": nxt["leaf"], "bbox": nxt["bbox"], "t": nxt["t"]}
    held.setdefault("rule", "joined")


def line_tokens(leaf, line, col=None):
    """The words of one of Thomas's lines, without the marks that point to the notes and
    margin: a token with no letters that holds a digit, *, ^ or ? (its punctuation goes to
    the word before), a short token raised above the line (a Greek letter mark), and words
    out past the column's edges (col: its median left and right edge), from the margin."""
    ws = line["words"]
    if line.get("by_hand"):
        return [tok(w, leaf) for w in ws], []  # read by eye, without marks or margin
    hs = sorted(w[4] - w[2] for w in ws if len(w[0]) >= 3)
    h = hs[len(hs) // 2] if hs else None
    base = sorted(w[4] for w in ws if len(w[0]) >= 3)
    base = base[len(base) // 2] if base else None
    out, dropped = [], []
    ws, marked = [w for w in ws if not by_hand_margin(leaf, w)], [w for w in ws if by_hand_margin(leaf, w)]
    dropped.extend(tok(w, leaf) for w in marked)
    in_margin = False
    for k, w in enumerate(ws):
        t = w[0]
        # a marginal reference glued to the line: a word that starts past the column's
        # (justified) right edge, or ends before its left edge
        if col and (in_margin or w[1] > col[1] + 5 or w[3] < col[0] - 30):
            in_margin = in_margin or w[1] > col[1] + 5
            dropped.append(tok(w, leaf))
            continue
        if re.fullmatch(r"[1-9][oO0]", t):
            dropped.append(tok(w, leaf))  # a line number ("4o" for 40) in the Supplement
            continue
        if MARK_CHARS.match(t):
            if re.search(r"[\d*^?$£]", t) or t in ("'", '"', "`", "\u00b4"):
                dropped.append(tok(w, leaf))
                p = TRAIL_PUNCT.search(t.replace("?", ""))
                if p and out and not TRAIL_PUNCT.search(out[-1]["t"]):
                    out[-1]["t"] += p.group(0)
                continue
        elif h and base and len(LETTERS.findall(t)) <= 2 and w[4] < base - 0.3 * h and (w[4] - w[2]) < 0.7 * h \
                and not t.endswith("-"):
            dropped.append(tok(w, leaf))  # a raised letter: a mark for the notes
            continue
        elif re.match(r"^[\"'«(]?[^\W\d_]+[\d*^]+[.,;:]*$", t) and not ROMAN.match(t.lstrip("\"'«(")):
            # a mark glued to the word ("Dei*", "sicut4", "Cor.v1*" stays): keep the word
            k = tok(w, leaf)
            k["t"] = re.sub(r"[\d*^]+", "", t)
            k["rule"] = "mark"
            out.append(k)
            continue
        k = tok(w, leaf)
        if re.fullmatch(r"SsIC[.,]?", t):  # the S of "SIC" read twice
            k["t"], k["rule"] = t.replace("Ss", "S"), "letter-swap"
        out.append(k)
    return out, dropped


SECTION_WORDS = [
    ("praeterea", re.compile(r"^p\W?r\W?a?e\W?t\W?e\W?r\W?e\W?a", re.I)),
    ("sedcontra", re.compile(r"^s\W?e\W?d\W*c\W?o\W?n\W?t\W?r\W?a", re.I)),
    ("respondeo", re.compile(r"^r\W?e\W?s\W?p\W?o\W?n\W?d\W?e\W?o", re.I)),
]
ORDINALS = ["PRIMUM", "SECUNDUM", "TERTIUM", "QUARTUM", "QUINTUM", "SEXTUM", "SEPTIMUM",
            "OCTAVUM", "NONUM", "DECIMUM", "UNDECIMUM", "DUODECIMUM", "DECIMUMTERTIUM",
            "DECIMUMQUARTUM", "DECIMUMQUINTUM", "DECIMUMSEXTUM", "DECIMUMSEPTIMUM",
            "DECIMUMOCTAVUM", "DECIMUMNONUM", "VIGESIMUM"]
# the thirteenth to the nineteenth as the book also prints them
DECIMUM_LAST = [w + "DECIMUM" for w in ("TERTIUM", "QUARTUM", "QUINTUM", "SEXTUM", "SEPTIMUM", "OCTAVUM", "NONUM")]
from summa_layout import _lev, heading_number, ordinal_value, ORDINAL_F, ORDINAL_M  # noqa: E402


def ordinal(word):
    w = re.sub(r"[^A-Za-z]", "", word).upper()
    if len(w) < 4:
        return None
    best = min(range(len(ORDINALS)), key=lambda k: _lev(w, ORDINALS[k]))
    return best + 1 if _lev(w, ORDINALS[best]) <= max(1, len(ORDINALS[best]) // 4) else None


def caps_word(t):
    letters = LETTERS.findall(t)
    return len(letters) >= 2 and sum(c.isupper() for c in letters) / len(letters) >= 0.6


def section_start(tokens):
    """What section an indented line opens, from its first words (set in small capitals):
    ("o", 1) for "AD PRIMUM SIC PROCEDITUR", ("o", None) for "n. PRAETEREA", ("sc",),
    ("r",), ("ad", n) for "AD n-UM (ERGO) DICENDUM"; None if it opens none."""
    words = [t["t"] for t in tokens if LETTERS.search(t["t"])][:6]
    if not words:
        return None
    joined = " ".join(words).upper()
    flat = re.sub(r"[^A-Z]", "", unicodedata.normalize("NFKD", joined).upper())
    caps = [w for w in words[:5] if caps_word(w)]
    flat = re.sub(r"[^A-Z]", "", unicodedata.normalize("NFKD", " ".join(caps)).upper())
    k = flat.find("PROCED")
    if k < 0:
        k = flat.find("ROCEDIT")
    if 0 <= k <= 22 and _lev(flat[max(0, k - 3):k + 8], "SICPROCEDIT") <= 2:
        return ("o", 1)
    first = words[0]
    if not caps_word(first) and not (len(words) > 1 and caps_word(words[1])):
        return None
    # the opening words, letters only, without a number before them ("2. PRAETEREA")
    letters = re.sub(r"[^A-Za-z]", "", "".join(words[:3])).upper()
    for word, what in (("PRAETEREA", ("o", None)), ("SEDCONTRA", ("sc",)), ("RESPONDEO", ("r",))):
        for skip in (0, 1):
            head = letters[skip:skip + len(word)]
            if len(head) == len(word) and _lev(head, word) <= 2:
                return what
    # "AD PRIMUM ERGO DICENDUM", "AD SECUNDUM DICENDUM"
    a = re.sub(r"[^A-Za-z]", "", first).upper()
    if (1 <= len(a) <= 2 or a == "AAD") and _lev(a, "AD") <= 1 and len(words) > 2:
        n = ordinal(words[1])
        dic = any(_lev(re.sub(r"[^A-Za-z]", "", w).upper(), "DICENDUM") <= 2 for w in words[2:4])
        # or in capitals and answered otherwise: "AD SECUNDUM patet solutio", "AD PRIMUM ERGO ET ..."
        if n and (dic or a == "AD" and first.isupper() and words[1].strip(".,").isupper()):
            return ("ad", n)
    # the same without its "AD"
    if ordinal(first) and any(_lev(re.sub(r"[^A-Za-z]", "", w).upper(), "DICENDUM") <= 1 for w in words[1:3]) \
            or caps_word(first) and ordinal(first) and words[1:2] and words[1].startswith("concedimus"):
        return ("ad", ordinal(first))
    return None


def as_words(toks):
    """The words of tokens for section_start, as corrections.json reads them, those run together
    apart ("AD.SECUNDUM", "ADSECUNDUM") and in capitals."""
    out = []
    for t in toks:
        rev = REVIEWED.get(f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}")
        text = (rev["reading"] if rev and rev["ocr"] in t["t"] else t["t"]).upper()
        text = re.sub(r"^(\W*AD)(?=[A-Z]{5})", r"\1 ", text)
        out += [{"t": w} for w in re.split(r"[\s.]+", text) if w]
    return out


def hidden_opening(toks, col_left, section):
    """An opening of a section that section_start misses at the head of a line: (how many tokens stand
    before it, the section). Those may only be marks without a word, or what the OCR read left of the
    column. The opening is in capitals; or it says "Respondeo dicendum" or "Ad quartum dicendum", in
    any letters; or it is "Praeterea," or "Sed contra est" in small letters on an indented line, among the arguments.
    section: the key of the section before."""
    if section.startswith(("o", "sc")):
        # only "DICENDUM quod" can be read of the reply's opening: "eenoNiEA DICENDUM quod"
        words = [t["t"] for t in toks[:4]]
        at = next((k for k in (1, 2) if k < len(words) and words[k][0] == "D" and letters(words[k]).upper() == "DICENDUM"), None)
        if at and at + 1 < len(words) and letters(words[at + 1]).lower() == "quod" \
                and section_start(toks) is None and not any(ordinal(w) for w in words[:at]):
            return 0, ("r",)
    for cut in range(min(5, len(toks))):
        if any(LETTERS.search(t["t"]) and (col_left is None or (t["bbox"][0] + t["bbox"][2]) / 2 > col_left + 10)
               for t in toks[:cut]):
            return None
        rest = toks[cut:cut + 6]
        if not LETTERS.search(rest[0]["t"]):
            continue
        capitals = LETTERS.findall(next((t["t"] for t in rest if len(letters(t["t"])) > 2), ""))
        words = as_words(rest)
        text = " ".join(t["t"] for t in rest)
        if capitals and sum(c.isupper() for c in capitals) >= 0.8 * len(capitals) \
                or re.match(r"(RESPONDEO|AD \w+( ERGO)?) DICENDUM\b", " ".join(w["t"] for w in words)) and re.match(r"\W*[RA]", text) \
                or re.match(r"Praeterea,|Sed contra est\b", text) and section.startswith(("o", "sc")) \
                and col_left is not None and rest[0]["bbox"][0] > col_left + 30:
            start = section_start(words)
            if start == ("o", 1) and not re.search(r"\bSIC\b|PRO|CED|DITUR", text.upper()):
                start = section_start(words[:3])  # "AD TERTIUM concedimus, quia procedit ..."
            if start:
                return cut, start
    return None


# the words that open each kind of section, always the same in the book
FORMULAS = {"o": [["Praeterea"]], "sc": [["Sed", "contra", "est"], ["Sed", "contra"], ["Praeterea"]],
            "r": [["Respondeo", "dicendum"]]}


def formulas(key):
    """The openings a section can have, by its key: "o1" -> "Ad primum sic proceditur"."""
    kind, n = re.match(r"([a-z]+)(\d*)", key).groups()
    if key == "o1":
        return [["Ad", o.lower(), "sic", "proceditur"] for o in ORDINALS + DECIMUM_LAST]
    if kind == "ad":
        same = [ORDINALS[int(n) - 1]] if n and int(n) <= len(ORDINALS) else ORDINALS
        if n and 13 <= int(n) <= 19:
            same = same + [DECIMUM_LAST[int(n) - 13]]
        return [["Ad", o.lower(), *ergo, "dicendum"] for o in same for ergo in ([], ["ergo"])]
    return FORMULAS[kind]


@functools.lru_cache(maxsize=None)
def far(a, b):
    return _lev(a, b)


def fit_words(have, want):
    """For the first n tokens, for each n: the least number of letters to change to read the words
    `want` in them, and which words fall in each token. have: the tokens' letters, in capitals."""
    best = {(0, 0): (0, [])}
    for i, h in enumerate(have):
        for j in range(len(want) + 1):
            best[i + 1, j] = min(((best[i, k][0] + far(h, "".join(want[k:j]).upper()), best[i, k][1] + [want[k:j]])
                                  for k in range(j + 1) if (i, k) in best), key=lambda f: f[0], default=(99, []))
    return [best[n, len(want)] for n in range(1, len(have) + 1)]


# an opening the OCR has right already
SETTLED = re.compile(r"Praeterea, \w|Sed contra,? [a-z]|Respondeo dicendum [a-z]|Ad (?:%s) (?:sic proceditur\. |(?:ergo )?dicendum [a-z])"
                     % "|".join(o.lower() for o in ORDINALS + DECIMUM_LAST))


def settle_opening(key, toks, article):
    """Set the words that open a section as the book has them ("D/AP SECUNDUM sic proceditur",
    "Sed. coNrRA Est", "Ab guartum bicendum"), where the OCR's letters are near enough. article: the
    article's number, for an "AD n-UM SIC PROCEDITUR" whose number the OCR lost. Returns the tokens;
    those with nothing of the opening in them (specks) are left out."""
    if SETTLED.match(" ".join(t["t"] for t in toks[:5])) and not any(
            REVIEWED.get(f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}", {}).get("reading") == "" for t in toks[:3]):
        return toks
    head = []
    for i, t in enumerate(toks[:9]):
        rev = REVIEWED.get(f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}")
        if rev and rev["reading"] == "":
            continue
        head.append((i, t, rev["reading"] if rev else t["t"]))
    best = None
    for want in formulas(key):
        have = [letters(x).upper() for _, _, x in head[:len(want) + 3]]
        size = len("".join(want))
        for n, (cost, split) in enumerate(fit_words(have, want), 1):
            if not have[n - 1]:
                continue
            if key == "o1" and split:
                # the number itself has to be read, unless it is the article's own
                number = want[1].upper()
                lost = min(far(h, number) for h in have[:n]) > len(number) // 3 and number not in "".join(have[:n])
                if lost:
                    if article != ordinal(want[1]) or want[1].upper() in DECIMUM_LAST:
                        continue
                    cost = max(1, cost - len(want[1]))
            if split and cost <= max(1, size // 5) + (key == "o1") and split[-1] and (best is None or (cost, -size) < best[:2]):
                best = (cost, -size, n, split, want[0])
    if best is None and key.startswith("r"):
        # the reply's first word is past reading, but "DICENDUM" stands after it
        n = next((n for n in (2, 3) if n <= len(head) and letters(head[n - 1][2]).upper() == "DICENDUM"), None)
        if n:
            best = (0, 0, n, [["Respondeo"]] + [[]] * (n - 2) + [["dicendum"]], "Respondeo")
    if best is None:
        return toks
    _, _, n, split, opening = best
    gone, first = set(), True
    for (i, t, read), words in zip(head[:n], split):
        if not words:
            gone.add(i)
            continue
        if (REVIEWED.get(f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}") or {}).get("join_next"):
            return toks
        last = i == head[n - 1][0]
        if first and words[0] != opening:
            words = [opening] + words  # not read: "PRIMUM SIC PROCEDITUR", "DICENDUM quod"
        text = " ".join(words)
        if first:
            text = text[0].upper() + text[1:]
            first = False
        end = re.search(r"\W*$", read).group(0)
        if text.endswith("raeterea"):
            text += ","
        elif text.endswith("proceditur"):
            text += "."
        elif "," in end or not last and text.endswith("contra") and "," in read:
            text += ","
        if text != t["t"]:
            t["rule"] = "case" if letters(read).lower() == letters(text).lower() else "letter-swap"
            t["t"] = text
        t["settled"] = True
    out = [t for i, t in enumerate(toks) if i not in gone and (i > head[n - 1][0] or t.get("settled"))]
    return out


def opening_points(text):
    """The text of a section without the points the OCR read inside its opening words ("dicendum.quod",
    "Praeterea,. cuius"). The words stay as many as they were."""
    text = re.sub(r"^Ad \w+ (?:ergo )?et (?:AD )?[A-Z]+ DICENDUM\b", lambda m: "A" + m.group(0)[1:].lower(), text)
    text = re.sub(r"^(Praeterea),[.,;:]+ ?(?=\w)", r"\1, ", text)
    text = re.sub(r"^(Ad \w+ sic proceditur)[.,;:]{2,} ?(?=\w)", r"\1. ", text)
    text = re.sub(r"^(Ad \w+ sic proceditur\.)v", r"\1 V", text)
    text = re.sub(r"^(Ad),? (\w+),? (ergo |igitur )?(dicendum)", lambda m: " ".join(filter(None, m.groups())).replace("  ", " "), text)
    return re.sub(r"^((?:Ad \w+ (?:ergo |igitur )?|Respondeo )dicendum)(?:[.:;!]+ ?|,(?=quod))(?=\w)", r"\1 ", text)


def proper_case_opening(tokens, n=6):
    """The small capitals that open a section, in ordinary case: "SED coNTRA EST quod" ->
    "Sed contra est quod"."""
    first = True
    for t in tokens[:n]:
        if not LETTERS.search(t["t"]):
            continue
        if t.get("rule") == "initial":  # "Ad" restored where the ornamented initial stood
            first = False
            continue
        if not caps_word(t["t"]) or ROMAN.match(t["t"]):
            break
        low = t["t"].lower()
        new = low[:1].upper() + low[1:] if first else low
        if new != t["t"]:
            t["t"] = new
            t.setdefault("rule", "case")
        first = False


# The opening word of a question's introduction as the OCR has it without its big initial, or
# with it in capitals. None of the clipped forms is a word.
OPENING_WORDS = {w[k:].upper().replace("Q", q): w for k in (0, 1) for q in "QG" for w in (
    "Deinde", "Consequenter", "Post", "Postquam", "Postea", "Quia", "Quoniam", "Circa", "Consideratis",
    "Praemissis")}


def open_intro(q, by_hand):
    """The opening of a question's introduction with its big initial, which the OCR misses
    ("EINDE considerandum est") or takes for an ornament. by_hand: the openings read on the page
    images where the OCR has less than that (summa-fixes.json "openings"): the words, their box,
    and the first word after them; what the OCR has before that word goes. Returns whether the
    question's opening by hand still fits its text."""
    toks = q["intro"]

    def reviewed(t):
        rev = REVIEWED.get(f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}")
        return rev["reading"] if rev else t["t"]
    fix = by_hand.get(f"{SLUG[q['part']]}-{q['n']}")
    if fix:
        at = next((i for i, t in enumerate(toks[:12]) if fix["before"] in (letters(t["t"]), letters(reviewed(t)))), None)
        if at is None:
            return False
        ocr = " ".join(t["ocr"] for t in toks[:at])
        toks[:at] = [{"t": fix["text"], "ocr": ocr, "leaf": fix["leaf"], "bbox": fix["bbox"], "conf": None,
                      "rule": "review", "by": fix["by"], "opening": True}]
        return True
    t = next((t for t in toks if LETTERS.search(reviewed(t))), None)
    word = t and OPENING_WORDS.get(letters(reviewed(t)).upper())
    if word and reviewed(t).rstrip(",") != word:
        t["t"] = word + ("," if reviewed(t).endswith(",") else "")
        t["rule"] = "case" if letters(t["ocr"]).upper() == word.upper() else "initial"
        t["opening"] = True
    return True


def title_case(lines):
    """A heading in capitals ("UTRUM DEUS SIT IN OMNIBUS REBUS") as a sentence."""
    text = " ".join(lines)
    text = re.sub(r"\s+", " ", text).strip(" .:;,'|")
    return text[:1].upper() + text[1:].lower()


def roman_value(s):
    s = s.upper().replace("L", "I").replace("1", "I")
    vals = {"I": 1, "V": 5, "X": 10}
    if not s or any(c not in vals for c in s):
        return None
    total = 0
    for a, b in zip(s, s[1:] + " "):
        v = vals[a]
        total += -v if b in vals and vals[b] > v else v
    return total


# ---- step 3: the book --------------------------------------------------------------
ARTICULI = {"DUOS": 2, "TRES": 3, "QUATUOR": 4, "QUINQUE": 5, "SEX": 6, "SEPTEM": 7, "OCTO": 8,
            "NOVEM": 9, "DECEM": 10, "UNDECIM": 11, "DUODECIM": 12, "TREDECIM": 13,
            "QUATUORDECIM": 14, "QUINDECIM": 15, "SEDECIM": 16, "DECEMSEPTEM": 17,
            "DECEMOCTO": 18}


def declared_articles(text):
    m = re.search(r"IN\s+(.*?)\s*A\s?R\s?T\s?I\s?C", text.upper())
    if not m:
        return None
    w = re.sub(r"[^A-Z]", "", m.group(1))
    best = min(ARTICULI, key=lambda k: _lev(w, k))
    return ARTICULI[best] if _lev(w, best) <= 2 else None


class Book:
    def __init__(self, cfg):
        self.cfg = cfg
        self.questions = []   # dicts
        self.report = defaultdict(list)
        self.q = None
        self.a = None
        self.sec = None       # the token list being filled
        self.hold = None      # a hyphenated word waiting for its second half

    def new_question(self, part, n, leaf):
        self.q = {"part": part, "n": n, "title": [], "declared": None, "leaf": leaf,
                  "intro": [], "arts": []}
        self.questions.append(self.q)
        self.a = None
        self.sec = self.q["intro"]

    def new_article(self, leaf, n=None):
        if self.q is None:
            return
        self.a = {"n": n or len(self.q["arts"]) + 1, "numbered": n is not None, "title": [],
                  "refs": [], "secs": [], "leaf": leaf}
        self.q["arts"].append(self.a)
        self.sec = None

    def open_section(self, key):
        if self.a is None:
            return
        self.a["secs"].append([key, []])
        self.sec = self.a["secs"][-1][1]


# the first line of an article's text ("AD SECUNDUM SsIC PROGCEDITUR. Videtur ...")
OPENING = re.compile(r"P\W?R\W?O\W?[CG]{1,2}\W?E\W?D|(?:PRIM|SECUND|TERTI|QUART|QUINT|SEXT|SEPTIM|OCTAV|NON|DECIM)UM\W?S\W?I\W?C\b|VIDETUR")
RUN_IN_ARTICLE = re.compile(r"^(?:[a-z]\s)?[\W\d]{0,4}A\W?R\W?['T]{1,3}[\W\d]{0,4}([IVXLl1W]+|UNICUS)\b.{0,12}UTRUM\b")


def beside_initial(toks, initial, held, rep, dropped):
    """The words of a line beside an article's ornamented initial, without the letters the OCR
    read out of the ornament: words that end before the text's edge ("W5) quod"), and letters
    glued to the first word ("rvoluntatem"), where only the word without them is printed
    elsewhere in the volumes. held: the first half of a word divided at the end of the line
    before; its second half is judged with it."""
    leaf, _, edge, _, unit = initial
    seen = printed_words()
    bare = lambda w: re.sub(r"^\W+|\W+$", "", w).lower()
    # a word corrections.json has a reading for stays as the OCR read it, to be found there
    reviewed = lambda t: len(re.sub(r"\W", "", REVIEWED.get("%s:%s:%s" % (leaf, *t["bbox"][:2]), {}).get("reading") or "")) >= 3
    head = bare(held["t"]) if held else ""
    keep = []
    for i, t in enumerate(toks):
        if reviewed(t):
            fix = REVIEWED["%s:%s:%s" % (leaf, *t["bbox"][:2])]
            if held and not keep and fix["ocr"] in t["t"]:  # a second half: read before it is joined
                t["t"] = t["t"].replace(fix["ocr"], fix["reading"], 1)
            keep.append(t)
            continue
        x0, _, x1, _ = t["bbox"]
        if not keep and re.fullmatch(r"[()«»|\[\]{}<>_=~^\"'.,;:]+", t["t"]) and x0 < edge + 0.02 * unit:
            dropped.append(t)  # an edge of the ornament, set apart: ")", "omnes"
            continue
        word = bare(t["t"])
        sign = not re.search(r"[a-z]", t["t"]) or len(word) < 2  # capitals and signs, not a word
        if x1 <= edge + (0.035 if sign else 0.01) * unit and (x0 + x1) / 2 < edge - (0.01 if sign else 0.025) * unit and \
                not (word and head and not keep and seen[head + word] >= 3 or len(word) >= 3 and seen[word] >= 20):
            dropped.append(t)
            rep["ornament_dropped"].append((leaf, t["t"]))
            continue
        if not keep and x0 < edge - 0.008 * unit and re.match(r"[()«»|\[\]{}<>_=~*^\"'$£§&%]+\w{2}", t["t"]):
            t["t"] = re.sub(r"^\W+", "", t["t"])  # an edge of the ornament: ")omnes"
        if not keep and x0 < edge + 0.02 * unit:
            after = bare(toks[i + 1]["t"]) if i + 1 < len(toks) else ""
            if head and len(word) <= 2 and len(after) > 1 and len(head + after) >= 5 and \
                    seen[head + after] >= 3 and seen[head + after] > 20 * seen[head + word]:
                dropped.append(t)  # it stands between the halves of a word: "si- N cut"
                rep["ornament_dropped"].append((leaf, t["t"]))
                continue
            start = re.sub(r"^\W+", "", t["t"])
            whole = seen[head + word]
            if head and whole >= 5 and re.match(r"[A-Z][a-z]+\W*$", start):
                t["t"] = start = start.lower()  # "vide- Ntur": its first letter, in the ornament's shade
            # a letter at the text's own edge is the ornament's only if it is a capital in the
            # middle of a sentence's words ("Nadultos")
            glued = x0 < edge - 0.015 * unit or re.match(r"[A-Z][A-Z]?[a-z]", start)
            for n in range(1, 4 if x0 < edge - 0.015 * unit else 2):
                rest = bare(start[n:])
                often = 5 if whole or len(head + rest) < 7 else 2
                if glued and len(head + rest) >= 4 and rest and whole < 5 and seen[head + rest] >= often and \
                        seen[head + rest] > 20 * whole:
                    rep["ornament_dropped"].append((leaf, t["t"]))
                    t["t"] = start[n:]
                    break
        keep.append(t)
    return keep


def build_book(cfg):
    book = Book(cfg)
    rep = book.report
    for st in cfg["stretches"]:
        part = st["part"]
        small = st.get("small_type", False)
        qn = st["first_question"] - 1
        if st["first_question"] == 1 and part != "suppl":
            book.new_question(part, 0, st["leaves"][0])  # the prologue of the part
            book.q["title"] = ["PROLOGUS"]
            book.sec = None
        after = None           # what heading the following title lines belong to
        art_lines = 0          # Thomas lines since the article's heading
        ornament = None        # (leaf, x limit, y limit) of a big initial
        initial = None         # the same, measured from the column, under an article's first line
        for leaf, line, what, bounds in walk(st, rep):
            text = line.get("heading_text") or line_text(line)
            # the Supplement's run-in article heads that the layout step took for text
            # ("ARTT. I. UTRUM ...", "ART7III. UTRUM ...", "s ART. III. UTRUM ..."); the same words at the
            # top of a column are the running head, and stay out
            if small and what == "thomas" and RUN_IN_ARTICLE.match(text):
                what = "articulus"
            if what == "prologus":
                after = "prologus"
                book.sec = book.q["intro"] if book.q and book.q["n"] == 0 else None
                ornament = "next"
                continue
            if what == "quaestio":
                _, v = heading_number(text, "QUAESTIO", "F")
                v = cfg["fixes"]["question_numbers"].get(str(leaf), v)
                if v is not None and book.q is not None and book.q["part"] == part and v == book.q["n"]:
                    rep["repeated_question_heading"].append((part, v, leaf))
                    continue
                if v is not None and v != qn + 1:
                    rep["question_number_jump"].append((part, qn, v, leaf))
                qn = v if v is not None else qn + 1
                book.new_question(part, qn, leaf)
                book.q["numbered"] = v is not None
                after = "quaestio"
                ornament = "next"
                continue
            if what == "articulus" and after == "quaestio" and book.a is None and \
                    re.search(r"ARTICULOS|DIVISA", text.upper()):
                # "IN SEX ARTICULOS DIVISA" under the question's title, not an article's heading
                d = declared_articles(text)
                if d:
                    book.q["declared"] = d
                continue
            if what == "articulus":
                _, v = heading_number(text, "ARTICULUS", "M")
                if v is None and small:
                    m = re.match(r"^[\W\d]*A\W?R\W?T{1,2}\W*([IVXLl1]+|UNICUS)", text)
                    v = (1 if m.group(1) == "UNICUS" else roman_value(m.group(1))) if m else None
                if book.a is not None and v is not None and v == book.a["n"]:
                    rep["repeated_article_heading"].append((part, qn, v, leaf))
                    continue
                if v is not None and book.q is not None and v != len(book.q["arts"]) + 1:
                    rep["article_number_jump"].append((part, qn, len(book.q["arts"]), v, leaf))
                book.new_article(leaf, v)
                after = "articulus"
                art_lines = 0
                if small:  # "ART. IV. UTRUM ..." runs the title in
                    m = re.search(r"U[TRr]{1,3}UM\b(.*)", text)
                    if m and book.a:
                        book.a["title"].append("UTRUM" + m.group(1))
                continue
            if what in ("title", "refs", "heading") and after in ("quaestio", "articulus", "prologus"):
                if after == "quaestio" and book.q and not book.q.get("numbered") and \
                        ordinal_value(text, ORDINAL_F) is not None:
                    v = ordinal_value(text, ORDINAL_F)
                    if v != book.q["n"]:
                        rep["question_number_jump"].append((part, book.q["n"] - 1, v, leaf))
                    book.q["n"] = qn = v
                    book.q["numbered"] = True
                    continue
                if after == "articulus" and book.a and not book.a.get("numbered") and \
                        ordinal_value(text, ORDINAL_M) is not None:
                    book.a["n"] = ordinal_value(text, ORDINAL_M)
                    book.a["numbered"] = True
                    continue
                if after == "quaestio" and book.q:
                    d = declared_articles(text)
                    if d:
                        book.q["declared"] = d
                    elif what == "title" and not re.fullmatch(r"[^A-Za-z]*[A-Z]+[^A-Za-z]*", text.strip()) or \
                            re.match(r"^\W*DE\b", text):
                        book.q["title"].append(text)
                elif after == "articulus" and book.a:
                    (book.a["title"] if what == "title" else book.a["refs"]).append(text)
                continue
            if what in ("caietan-heading", "cajetan"):
                after = None
                continue
            if what in ("heading", "title", "refs"):
                if NOTE_START.match(text):
                    continue  # an editors' note set across the page
                if book.a is not None and not book.a["secs"]:
                    (book.a["title"] if caps_ratio(text) > 0.7 else book.a["refs"]).append(text)
                    continue
                if book.q is not None and book.a is None and not book.q["intro"]:
                    d = declared_articles(text)
                    if d:
                        book.q["declared"] = d
                    elif caps_ratio(text) > 0.7:
                        book.q["title"].append(text)
                    continue
                rep["heading_in_text"].append((leaf, text[:70]))
                continue
            if what != "thomas":
                continue
            # one of Thomas's lines
            if small and after == "articulus" and book.a and art_lines == 0:
                if caps_ratio(text) > 0.7 and not re.search(r"PROCEDITUR", text.upper()):
                    book.a["title"].append(text)
                    continue
                if not OPENING.search(text.upper().replace(" ", "")):
                    book.a["refs"].append(text)
                    continue
            after = None
            blk = line.get("block")
            toks, dropped = line_tokens(leaf, line, bounds.get(blk))
            if not toks:
                continue
            col_left = bounds.get(blk, (None,))[0] if blk in bounds else None
            x0 = line["bbox"][0]
            top = sorted(w[2] for w in line["words"])[len(line["words"]) // 2]
            if col_left is not None and re.search(r"SIC PROCEDITUR", text.upper()):
                # beside the ornament (four lines high) the text starts a fifth of the column in;
                # beside the Supplement's plain A (two lines high), a sixteenth
                unit = bounds[blk][1] - col_left
                across, down = (0.06, 0.055) if small else (0.197, 0.172)
                initial = (leaf, blk, col_left + across * unit, top + down * unit, unit)
            elif initial and (leaf, blk) == initial[:2] and top < initial[3]:
                toks = beside_initial(toks, initial, book.hold and book.hold[0], rep, dropped)
                if not toks:
                    continue
            if ornament == "next":
                # the first line after a heading: a big initial leaves it indented
                if col_left is not None and x0 - col_left > 90:
                    ornament = (leaf, blk, x0 - 4, line["bbox"][1] + 5 * (line["bbox"][3] - line["bbox"][1]) + 40, col_left)
                else:
                    ornament = None
            elif isinstance(ornament, tuple):
                o_leaf, o_blk, o_x, o_y, o_left = ornament
                first_word = re.sub(r"[^\w]", "", toks[0]["t"]) if toks else ""
                if leaf != o_leaf or blk != o_blk or line["bbox"][1] > o_y or \
                        toks[0]["bbox"][0] - o_left < 30 and re.fullmatch(r"[A-Z]?[a-z]+", first_word) and len(first_word) > 1:
                    # past the initial, or the line is back at the column's edge with a word
                    ornament = None
                else:
                    keep = []
                    for t in toks:
                        word = re.sub(r"[.,;:!?\-]+$", "", t["t"])
                        if t["bbox"][2] <= o_x + 8 and t["bbox"][0] < o_x - 20 and \
                                not re.fullmatch(r"[A-Za-z]?[a-z]+|[A-Z]{3,}", word):
                            dropped.append(t)
                            rep["ornament_dropped"].append((leaf, t["t"]))
                        else:
                            if t["bbox"][0] < o_x - 25 and t["bbox"][2] > o_x:
                                t["flag"] = "initial"   # the ornament glued to a word
                            keep.append(t)
                    toks = keep
                    if not toks:
                        continue
            start = section_start(toks) if (col_left is None or x0 - col_left > 20 or ornament) else None
            if start is None:
                # specks, a number or a margin note read ahead of the small capitals hide that the
                # line is indented
                hidden = hidden_opening(toks, col_left, book.a["secs"][-1][0] if book.a and book.a["secs"] else "")
                if hidden:
                    dropped.extend(toks[:hidden[0]])
                    toks, start = toks[hidden[0]:], hidden[1]
            if book.a is not None:
                art_lines += 1
                if start and start == ("o", 1) and book.a["secs"]:
                    # "AD n-UM SIC PROCEDITUR" inside an article: the next article's heading
                    # was missed (or not read at all)
                    words = [t["t"] for t in toks if LETTERS.search(t["t"])]
                    v = ordinal(words[1]) if len(words) > 1 else None
                    rep["article_heading_from_first_line"].append((part, qn, book.a["n"], v, leaf))
                    book.new_article(leaf, v if v and v > book.a["n"] else book.a["n"] + 1)
                    art_lines = 1
                if start and book.a["secs"] and start != ("o", 1):
                    rank = {"o": 0, "sc": 1, "r": 2, "ad": 3}
                    last = max(rank[re.match(r"[a-z]+", k).group(0)] for k, _ in book.a["secs"])
                    if rank[start[0]] < last and not (start[0] == "sc" and last == 1) and \
                            not (start[0] in ("o",) and last == 1 and False):
                        if start[0] == "o" and last >= 2 or start[0] == "sc" and last == 3:
                            # an objection after the replies: the next article, whose
                            # heading and first line were not read
                            rep["article_from_section_order"].append((part, qn, book.a["n"], start, leaf, text[:50]))
                            book.new_article(leaf, book.a["n"] + 1)
                            book.a["first_line_missing"] = True
                            if start[0] == "sc":
                                book.open_section("o1")
                if start and start[0] == "o" and start[1] != 1 and book.a["secs"] and \
                        book.a["secs"][-1][0].startswith("sc"):
                    # "Praeterea" after "Sed contra": a further argument on that side
                    book.open_section(f"sc{sum(1 for k, _ in book.a['secs'] if k.startswith('sc')) + 1}")
                    proper_case_opening(toks)
                elif start:
                    if start[0] == "o":
                        n = 1 if start[1] == 1 else sum(1 for k, _ in book.a["secs"] if k.startswith("o")) + 1
                        if start[1] == 1 and toks:
                            first = toks[0]
                            if re.sub(r"[^A-Za-z]", "", first["t"]).upper() != "AD":
                                first["t"] = "Ad"
                                first["rule"] = "initial"
                        book.open_section(f"o{n}")
                    elif start[0] == "sc":
                        book.open_section("sc")
                    elif start[0] == "r":
                        book.open_section("r")
                    elif start[0] == "ad":
                        book.open_section(f"ad{start[1]}")
                    proper_case_opening(toks)
                elif book.sec is None:
                    # before "AD PRIMUM SIC PROCEDITUR": the rest of the heading
                    # (a question of one article has no introduction: "Deinde quaeritur de opere
                    # sextae diei. Et videtur quod ...")
                    if re.search(r"[Vv]idetur|[Vv]idelur|^Deinde (considerandum|quaeritur)", text):
                        rep["first_objection_unmarked"].append((leaf, text[:60]))
                        book.open_section("o1")
                    else:
                        (book.a["title"] if caps_ratio(text) > 0.7 else book.a["refs"]).append(text)
                        continue
            elif book.q is not None and book.sec is book.q["intro"] and len(book.q["intro"]) == 0 and toks:
                toks[0]["flag"] = toks[0].get("flag") or "initial?"
            if book.sec is None:
                rep["text_outside_question"].append((leaf, text[:60]))
                continue
            # join a word hyphenated at the end of the last line
            if book.hold is not None and toks:
                h, _ = book.hold
                if start:  # a new section: the "-" was a speck, and the word was whole
                    h["t"] = h["t"][:-1]
                else:
                    join_held(h, toks)
                book.hold = None
            if toks and (len(toks[-1]["t"]) > 2 or toks[-1]["t"] == "e-") and toks[-1]["t"].endswith("-") and LETTERS.search(toks[-1]["t"]):
                book.hold = (toks[-1], book.sec)
            book.sec.extend(toks)
        book.hold = None
    return book


def check_book(book, cfg):
    rep = book.report
    by_part = defaultdict(list)
    for q in book.questions:
        by_part[q["part"]].append(q)
    for st in cfg["stretches"]:
        pass
    for q in book.questions:
        if q["n"] == 0:
            continue
        if q["declared"] and q["declared"] != len(q["arts"]):
            rep["article_count"].append((q["part"], q["n"], q["declared"], len(q["arts"]), q["leaf"]))
        if not q["declared"]:
            rep["no_declared_count"].append((q["part"], q["n"], q["leaf"]))
        for a in q["arts"]:
            keys = [k for k, _ in a["secs"]]
            objs = [k for k in keys if k.startswith("o")]
            ads = [k for k in keys if k.startswith("ad")]
            if "r" not in keys:
                rep["no_respondeo"].append((q["part"], q["n"], a["n"], a["leaf"]))
            if "sc" not in keys:
                rep["no_sed_contra"].append((q["part"], q["n"], a["n"], a["leaf"]))
            if len(keys) != len(set(keys)):
                rep["repeated_section"].append((q["part"], q["n"], a["n"], a["leaf"], keys))
            if not a["title"]:
                rep["no_title"].append((q["part"], q["n"], a["n"], a["leaf"]))


def cmd_check():
    cfg = load_config()
    book = build_book(cfg)
    check_book(book, cfg)
    parts = Counter(q["part"] for q in book.questions if q["n"])
    arts = Counter()
    for q in book.questions:
        arts[q["part"]] += len(q["arts"])
    print("questions", dict(parts))
    print("articles", dict(arts))
    for k, v in book.report.items():
        print(k, len(v))
        for x in v[:25]:
            print("   ", x)
    return book



# ---- step 4: the reader's files ------------------------------------------------------
SITE = os.path.join(ROOT, "summa")
SCAN_ID = "aquinas-st"
# marks the Leonine printing doesn't use in Thomas's text, which the OCR reads from specks,
# rules and ornaments; "/", "\\", "[" and "]" also mean something to the reader
NOT_PRINTED = re.compile(r"[|$£€&/\\\[\]_{}<>~=+@#^]")
SEC_ORDER = {"o": 0, "sc": 1, "r": 2, "ad": 3}
# the parts as the reader names them (in its addresses, e.g. #summa-iaiiae-90-1, and its files)
SLUG = {"1": "ia", "1-2": "iaiiae", "2-2": "iiaiiae", "3": "iiia", "suppl": "suppl"}


def section_key(k):
    m = re.match(r"([a-z]+)(\d*)", k)
    return (SEC_ORDER.get(m.group(1), 9), int(m.group(2) or 0))


SWAPS = {}  # sources/aquinas-st/summa-swaps.json (tools/aquinas/summa_swaps.js), loaded by build
# sources/aquinas-st/corrections.json: readings checked on the page images (the review of
# the places where the second scan disagrees), by "<leaf>:<x0>:<y0>"; loaded by build
REVIEWED = {}
# sources/<text>/points.json: punctuation settled against the page (tools/aquinas/points.py), by
# "<leaf>:<x0>:<y0>" of the token before it: [what the build has there, what is printed, how that
# is known: "both" the page image and the second scan, "page" the page image, "read" by eye];
# loaded by build
POINTS, POINTS_MADE = {}, []
JOINED, JOIN_MISSED = [], []  # words joined across a line end by corrections.json "join_next"
SPLIT_JOINED = []  # (the second half, the word) where in_two joined them
LETTER_SPAN = re.compile(r"[^\W\d_](?:.*[^\W\d_])?")


def letters(s):
    return "".join(WORD.findall(s))


def in_two(before, t, text, said):
    """Whether this token is the second half of the word before, where the OCR read no hyphen at the
    line's end ("secun", "dum"), read specks after it ("boni-.", "tate"), or read a space inside the
    word ("pec catum"). The volumes have to print the whole word at least five times, and, unless
    there is a hyphen, as often as the rarer half stands alone; three times as often within a line
    ("non nulli" may be two words). said: the text so far of the token before."""
    a, b = re.search(r"([^\W\d_]+)([^\w\s]*)$", said), re.match(r"[a-z]{2,}(?=\W*$)", text)
    if not a or not b:
        return False
    counts, hyphen, a, b = printed_words(), re.search("[-—]", a.group(2)), a.group(1).lower(), b.group(0)
    whole, half = counts[a + b], min(counts[a], counts[b])
    left, right = (before.get("hyphen") or before)["bbox"], t["bbox"]
    down = right[1] - left[1]
    if hyphen:  # at a line's end it settles the matter, however rare the word
        return whole >= 5 or whole >= 1 and before["leaf"] == t["leaf"] and 20 < down < 140 and right[0] < left[0]
    if whole < 5 or before["leaf"] != t["leaf"]:
        return False
    if 20 < down < 140 and right[0] < left[0]:
        return whole >= half
    return abs(down) < 35 and -20 < right[0] - left[2] < 25 and whole >= 3 * half


def without_speck(text):
    """The word without a speck or digit the OCR read inside it ("hom;inem", "T'ertio"), where the
    volumes print it at least five times, and three times as often as the rarer half; or with the i
    it was read for."""
    m = re.fullmatch(r"(\W*[^\W\d_]+)([^\w\s-]|\d)([a-z]+\W*)", text)
    if not m:
        return text
    counts, a, b = printed_words(), letters(m.group(1)).lower(), letters(m.group(3)).lower()
    if m.group(2) in ";:!" and counts[a + "i" + b] >= 5:
        return m.group(1) + "i" + m.group(3)  # the speck is an italic i: "hom;nem"
    return m.group(1) + m.group(3) if counts[a + b] >= max(5, 3 * min(counts[a], counts[b])) else text


def load_points(folder):
    POINTS.clear()
    POINTS_MADE.clear()
    path = os.path.join(folder, "points.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            POINTS.update(json.load(f))


def report_points():
    print(f"punctuation settled against the page: {len(POINTS_MADE)} of the {len(POINTS)} in points.json", file=sys.stderr)


def settle_points(parts, at):
    """Put right the points the OCR read from specks, or for a comma ("sed statim. potest"),
    as points.json has them. at: for each part of the text, the token its end is read from."""
    for i, t in enumerate(at):
        fix = POINTS.get(f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}")
        if fix and parts[i] == fix[0]:
            parts[i] = fix[1]
            POINTS_MADE.append(fix)
    return parts


def tokens_text(tokens):
    """The text of a section and, for every word in it as the reader counts words, its
    place on the scan: [leaf, x0, y0, x1, y1] or [..., 0, [ocr, rule]] where the reading
    differs from what the OCR read."""
    parts, places = [], []
    at = []  # for each part, the token its end is read from
    pending = None  # the box of the second half of a word joined across a line end
    last = None  # the token of parts[-1]
    for t in tokens:
        text = NOT_PRINTED.sub("", t["t"]).strip()
        if not text:
            continue
        key = f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}"
        # (the opening word of an introduction is settled already, by open_intro)
        rev, key2 = None if t.get("opening") or t.get("settled") else REVIEWED.get(key), None
        if pending is not None and not WORD.search(text):
            continue  # the hyphen mark at the line end, between the two halves
        if pending is not None:
            # corrections.json "join_next": this token is the second half, and the reader's
            # first half is already in parts[-1]; one word, so no place of its own
            if rev and rev["reading"] == "" and [t["leaf"], *t["bbox"]] != pending:
                continue  # a note mark or ornament between the two halves
            box, pending = pending, None
            if [t["leaf"], *t["bbox"]] == box and not (rev and rev["reading"] == ""):
                # the second half's own reading when the reader gave one, else what the OCR read
                half = rev["reading"] if rev else text
                parts[-1] += half
                at[-1] = t
                # a word the OCR ran onto the second half ("rius..spiritus") has a place of its own
                places.extend([[t["leaf"], *t["bbox"]]] * (len(WORD.findall(half)) - 1))
                JOINED.append(key)
                continue
            JOIN_MISSED.append(f"{key} bbox {t['bbox']} ocr {t.get('ocr')}")
        if rev and rev["reading"] == "":
            continue  # not Thomas's text (ornament, note mark, printer's signature, show-through)
        if not WORD.search(text) and parts and re.fullmatch(r"[.,;:!?)»]+", text):
            parts[-1] += text  # punctuation the OCR set apart
            continue
        if rev and rev.get("join_next"):
            # the first half of a word joined across a line end: the reading is the whole first half
            text = rev["reading"]
            t["rule"], t["by"] = "review", rev["by"]
            half = t.get("hyphen")
            if half and {k: half[k] for k in ("leaf", "bbox")} == rev["join_next"]:
                # the build had joined the halves already: take the second one from there
                key2 = f"{half['leaf']}:{half['bbox'][0]}:{half['bbox'][1]}"
                text += REVIEWED[key2]["reading"] if key2 in REVIEWED else NOT_PRINTED.sub("", half["t"]).strip()
                JOINED.append(key2)
        elif rev and rev["ocr"] in text:
            text = text.replace(rev["ocr"], rev["reading"], 1)
            t["rule"], t["by"] = "review", rev["by"]
        elif rev and letters(text).lower() == letters(rev["ocr"]).lower():
            # the token as the reader has it lost a digit or changed case ("De0" -> "De.")
            span = LETTER_SPAN.search(text)
            text = text[:span.start()] + rev["reading"] + text[span.end():]
            t["rule"], t["by"] = "review", rev["by"]
        fix = None if t.get("settled") else SWAPS.get(key)
        # (also on a word joined across a line end: "so- Ium" -> "soIum" -> "solum")
        if fix and fix["ocr"] in text and t.get("rule") in (None, "joined"):
            text = text.replace(fix["ocr"], fix["t"], 1)
            t["rule"] = fix["rule"]
        if last is not None and not (rev and rev.get("join_next")) and in_two(last, t, text, parts[-1]):
            parts[-1] = re.sub(r"[^\w\s]+$", "", parts[-1]) + text
            places.extend([[t["leaf"], *t["bbox"]]] * (len(WORD.findall(text)) - 1))
            SPLIT_JOINED.append((f"{t['leaf']}:{t['bbox'][0]}:{t['bbox'][1]}", parts[-1]))
            last = at[-1] = t
            continue
        whole = without_speck(text)
        if whole != text:
            text, t["rule"] = whole, t.get("rule") or "letter-swap"
        parts.append(text)
        at.append(t.get("hyphen") or t)
        last = t
        e = [t["leaf"], *t["bbox"]]
        if t.get("rule") and t["rule"] != "case":
            e += [0, [t["ocr"], t["rule"]] + ([t["by"]] if t.get("by") else [])]
        for _ in WORD.findall(text):
            places.append(e)
        if rev and rev.get("join_next") and key2 is None:
            pending = [rev["join_next"]["leaf"], *rev["join_next"]["bbox"]]
    text = " ".join(settle_points(parts, at))
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    return text, places


def proper_nouns(book):
    """Words Thomas's text capitalizes inside a sentence (Deus, Christus, Augustinus): kept
    capitalized when a heading in capitals is set as a sentence."""
    return proper_nouns_from(t for q in book.questions for a in q["arts"] for _, toks in a["secs"] for t in toks)


def proper_nouns_from(tokens):
    """The words that a run of tokens capitalizes inside a sentence (also used by scg.py)."""
    seen, caps = Counter(), Counter()
    prev = "."
    for t in tokens:
        w = re.sub(r"[^\w]", "", t["t"])
        if w and w.isalpha() and not t.get("rule") == "case" and not prev.endswith((".", "?", "!", ":")):
            seen[w.lower()] += 1
            if w[0].isupper() and not w.isupper():
                caps[w.lower()] += 1
        prev = t["t"]
    return {w for w, n in seen.items() if n >= 3 and caps[w] / n > 0.8}


TITLE_ACCENTS = str.maketrans("áàâéèêíìîóòôúùû", "aaaeeeiiiooouuu")
TITLE_POINTS = {"etc", "cap", "ps"}  # words of a title that may be followed by a full stop


def clean_title(text):
    """An article's title (lower case) without the OCR's specks: points and signs inside it
    ("sine. gratia", ".impii", "generalis,; sit"), letters read out of the ornament before
    "utrum", two words run together at a speck ("utrum-voluntas"), and Q read as G or O in
    the small capitals ("aliguis", "inouantum"), where only the word with Q is printed in
    the volumes."""
    seen = printed_words()
    text = re.sub(r"^(?:\S{1,3}\s+){1,4}(?=utrum\b)", "", text.translate(TITLE_ACCENTS))
    text = re.sub(r"^(?:u[it]r[uo]m|utrom|utrumn)\b", "utrum", text)
    out = []
    for w in text.split(" "):
        if not re.search(r"[^\W_]", w):
            if w in (",", ";", ":") and out and out[-1][-1].isalpha():
                out[-1] += w
            continue
        w = re.sub(r"^[.,;:!\-—_'«»*]+|(?<=[a-z])-+$", "", w)
        if re.fullmatch(r"[bfghjknpqrstyz]\W*", w):  # no Latin word, and no number
            continue
        w = re.sub(r"([,;:])[.,;:!'»]+$", r"\1", re.sub(r"[.!'»*]+([,;:]*)$", r"\1", w)
                   if re.sub(r"\W", "", w) not in TITLE_POINTS else w)
        parts = [p for p in re.split(r"[.\-—!]+", w) if p]
        if len(parts) == 2 and all(re.fullmatch(r"[a-z]+[,;:]?", p) and seen[p.strip(",;:")] >= 5 for p in parts) \
                and parts[0] != "non":
            out += parts
            continue
        core = w.strip(",;:")
        for a, b in (("g", "q"), ("o", "q")):
            q = re.sub(a + "(?=u)", b, core)
            if q != core and seen[q] >= 5 and seen[q] > 20 * seen[core]:
                w = w.replace(core, q)
                break
        out.append(w)
    # a letter or an "ad" after the title is from the margin
    text = re.sub(r"\W+(?:[b-df-z]|ad)$", "", " ".join(out).strip(" .:;,'-"))
    return re.sub(r"(?<=[a-z]) et primo,", ". Et primo,", text)  # "... IN SPECIALI. ET PRIMO, DE AMORE"


def sentence_case(lines, proper, points=False):
    """The capitals of a title in ordinary case. points: the lines are a verse, which keeps its
    points and commas; a title has none."""
    text = " ".join(lines)
    text = NOT_PRINTED.sub("", text)
    # "IN OCTO ARTICULOS DIVISA", when the OCR lost "IN" and the count wasn't parsed
    text = re.sub(r"\s*\b(IN\W+)?\S+\s+ARTIC\w*\W+DIVIS\w*.*$", "", text, flags=re.I)
    text = re.sub(r"\s+IN\s+(DUOS|TRES|QUATUOR|QUINQUE|SEX|SEPTEM|OCTO|NOVEM|DECEM|UNDECIM|DUODECIM|"
                  r"TREDECIM|QUATUORDECIM|SEDECIM)\W*$", "", text, flags=re.I)
    text = re.sub(r"^[^A-Za-z]+", "", re.sub(r"\s+", " ", text)).strip(" .:;,'")
    words = (text.lower() if points else clean_title(text.lower())).split(" ")
    out = []
    for k, w in enumerate(words):
        core = re.sub(r"[^\w]", "", w)
        if k == 0 or core in proper:
            w = w[:1].upper() + w[1:] if k == 0 or not w[:1].isalpha() else w[0].upper() + w[1:]
            if core in proper and not w[:1].isalpha():
                w = re.sub(r"[a-z]", lambda m: m.group(0).upper(), w, count=1)
        out.append(w)
    return " ".join(out)


def save_json(path, obj, indent=None):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def load_fixes():
    """The logged readings and automatic fixes, which tokens_text applies."""
    swaps = os.path.join(os.path.dirname(CONFIG), "summa-swaps.json")
    if os.path.exists(swaps):
        with open(swaps, encoding="utf-8") as f:
            SWAPS.update(json.load(f))
    reviewed = os.path.join(os.path.dirname(CONFIG), "corrections.json")
    if os.path.exists(reviewed):
        with open(reviewed, encoding="utf-8") as f:
            for c in json.load(f):
                REVIEWED[f"{c['leaf']}:{c['bbox'][0]}:{c['bbox'][1]}"] = c
    load_points(os.path.dirname(CONFIG))


def cmd_build():
    cfg = load_config()
    load_fixes()
    book = build_book(cfg)
    check_book(book, cfg)
    proper = proper_nouns(book)
    with open(os.path.join(ROOT, "sources", SCAN_ID, "scan-manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    index = {"source": SCAN_ID, "parts": []}
    used_leaves = set()
    seen = set()
    for pid, pinfo in cfg["parts"].items():
        qs = [q for q in book.questions if q["part"] == pid]
        slug = SLUG[pid]
        entry = {"id": slug, "la": pinfo["la"], "en": pinfo["en"], "qs": []}
        os.makedirs(os.path.join(SITE, slug), exist_ok=True)
        os.makedirs(os.path.join(SITE, "scan", SCAN_ID), exist_ok=True)
        for q in qs:
            if (pid, q["n"]) in seen:
                book.report["duplicate_question_number"].append((pid, q["n"]))
                continue
            seen.add((pid, q["n"]))
            words = {}
            by_eye = cfg["fixes"].get("titles", {})
            title = "Prologus" if q["n"] == 0 else sentence_case(q["title"], proper)
            title = by_eye.get(f"{slug}-{q['n']}", {}).get("text", title)
            out = {"part": slug, "q": q["n"], "title": title, "arts": []}
            if q["intro"]:
                if not open_intro(q, cfg["fixes"].get("openings", {})):
                    book.report["opening_not_found"].append((pid, q["n"], q["intro"][0]["leaf"]))
                out["intro"], words["i"] = tokens_text(q["intro"])
            for a in q["arts"]:
                art = {"n": a["n"], "title": sentence_case(a["title"], proper) if a["title"] else "", "secs": []}
                read = by_eye.get(f"{slug}-{q['n']}.{a['n']}")
                if read and read["leaf"] == a["leaf"]:
                    art["title"] = read["text"]
                if a.get("first_line_missing"):
                    art["note"] = "first line not read"
                for key, toks in a["secs"]:
                    text, places = tokens_text(settle_opening(key, toks, a["n"]))
                    text = opening_points(text)
                    k = f"a{a['n']}.{key}"
                    if k in words:  # a section the structure step saw twice: keep both
                        n = 2
                        while f"{k}~{n}" in words:
                            n += 1
                        k, key = f"{k}~{n}", f"{key}~{n}"
                    art["secs"].append([key, text])
                    words[k] = places
                out["arts"].append(art)
            for v in words.values():
                used_leaves.update(e[0] for e in v)
            save_json(os.path.join(SITE, slug, f"{q['n']}.json"), out, indent=None)
            save_json(os.path.join(SITE, "scan", SCAN_ID, f"{slug}-{q['n']}.json"),
                      {"source": SCAN_ID, "book": f"{slug}-{q['n']}", "exact": True, "words": words}, indent=None)
            entry["qs"].append([q["n"], title, len(q["arts"])])
        index["parts"].append(entry)
    save_json(os.path.join(SITE, "index.json"), index, indent=None)
    # the scans: one Internet Archive item per volume
    from scan_map import IMAGE_BASE, PAGE_URL, page_info, page_numbers  # noqa: E402
    ed = manifest["edition"]
    tomus = {v["identifier"]: v["tomus"] for v in ed["volumes"]}
    vols = {}
    for k, item in enumerate(manifest["scan"]["items"]):
        vols[str(k)] = {"tomus": tomus.get(item["identifier"]), "item": item["identifier"],
                        "item_url": item["item_url"], "digitized_by": item.get("digitized_by"),
                        "page_numbers": page_numbers(item["identifier"])}
    pages = {str(leaf): page_info(OCR, leaf) for leaf in sorted(used_leaves)}
    save_json(os.path.join(SITE, "scan", "index.json"), {
        "text": "summa", "image_base": IMAGE_BASE, "scans": [{
            "id": SCAN_ID, "role": "primary",
            "cite": "Rome: Typographia Polyglotta S. C. de Propaganda Fide, 1888-1906",
            "title": ed["title"], "library": manifest["scan"]["repository"],
            # leaves are volume x 10000 + the leaf in that volume's item
            "volumes": vols, "leaf_base": 10000,
            "page_url": PAGE_URL,
            "image": f"{SCAN_ID}/{{leaf}}.avif", "pages": pages}]}, indent=None)
    write_report(book)
    print(f"{sum(1 for _ in seen)} questions written to {SITE}")
    print(f"joins across a line end: {len(JOINED)} made, {len(JOIN_MISSED)} with no second half where the correction said", file=sys.stderr)
    for k in JOIN_MISSED: print("  join missed at", k, file=sys.stderr)
    report_points()


def write_report(book):
    rep = book.report
    lines = ["## Summa Theologiae from the Leonine scans: structure report", "",
             "Made by `tools/aquinas/summa.py build`. Counts of questions and articles per part, then every",
             "place the separation or the structure step was unsure of, for review against the page images.", "",
             "| part | questions | articles | expected questions | expected articles |", "|---|---|---|---|---|"]
    expected = {"1": (119, 584), "1-2": (114, 619), "2-2": (189, 917), "3": (90, 549), "suppl": (99, None)}
    for pid in ("1", "1-2", "2-2", "3", "suppl"):
        qs = [q for q in book.questions if q["part"] == pid and q["n"]]
        eq, ea = expected[pid]
        lines.append(f"| {pid} | {len(qs)} | {sum(len(q['arts']) for q in qs)} | {eq} | {ea or ''} |")
    lines.append("")
    about = {
        "article_count": "Questions whose article count differs from the count their heading declares (IN n ARTICULOS DIVISA): part, question, declared, found, leaf",
        "question_number_jump": "Question numbers that skip: part, last, next, leaf",
        "no_sed_contra": "Articles with no SED CONTRA found: part, question, article, leaf",
        "no_respondeo": "Articles with no RESPONDEO found: part, question, article, leaf",
        "no_title": "Articles whose title (UTRUM ...) was not read",
        "repeated_section": "Articles where a section key repeats (two objections read as the first, a merged article)",
        "missed_caietan_heading": "Places where Cajetan's type follows Thomas's for 10 lines without a 'Commentaria' heading (taken as Cajetan)",
        "missed_article_heading": "Places where Thomas's type follows Cajetan's for 12 lines without an ARTICULUS heading (taken as Thomas)",
        "article_heading_from_first_line": "Articles started from 'AD n-UM SIC PROCEDITUR' with no heading read",
        "article_from_section_order": "Articles started because an objection followed the replies (heading and first line not read)",
        "first_objection_unmarked": "Articles whose 'AD PRIMUM SIC PROCEDITUR' line was not read: started at 'Videtur quod'",
        "opening_not_found": "Questions whose opening words read on the page image no longer fit the text: part, question, leaf",
        "ornament_dropped": "Words dropped as part of a big initial's ornament",
    }
    for k, v in sorted(rep.items(), key=lambda kv: kv[0]):
        lines += [f"### {k} ({len(v)})", "", about.get(k, ""), ""]
        for x in v[:400]:
            lines.append("- " + ", ".join(str(y) for y in x))
        if len(v) > 400:
            lines.append(f"- ... {len(v) - 400} more")
        lines.append("")
    with open(os.path.join(OCR, "summa-report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if sys.argv[1] == "lines":
        cmd_lines(*sys.argv[2:3])
    elif sys.argv[1] == "check":
        cmd_check()
    elif sys.argv[1] == "build":
        cmd_build()
    else:
        sys.exit(__doc__)
