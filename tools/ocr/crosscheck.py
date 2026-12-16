#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Cross-check two OCR passes made from two different scans of the same printed text (two
copies of one edition, like the Vulgate's 1914 scans, or two printings from the same
plates, like the 1837 and 1886 Confessions), word by word.

Where both scans read the same word, the reading is trusted. Where they differ, the
word goes on a review list with its place in both scans (leaf and box), so it can be
checked on either page image. Nothing here changes either pass's OCR or bible/*.json.

How: every page of the second pass is located in the first pass by shared 5-word
sequences (like compare_vulgate.py does against the current text) and aligned word by
word. Words are compared normalized (case, punctuation, æ/ae, i/j, u/v), and a word
hyphenated at a line end is joined first, so different line breaks don't count. For the
Vulgate (a <bible-dir> is given), each disagreement is also tagged with which reading, if
either, the site's current text (Clementine Vulgate Project) has at that place, from the
first pass's own alignment with it: a hint for review, never a decision (the scan wins).
Without one, figures are grouped by the first pass's "compare" entries (book by leaves).

Also writes <out-dir>/crosscheck-words.json: for every first-pass word the aligned
second-pass word (leaf, box, text) where the two line up word for word, so readings
recorded on one scan can be carried to the other (carry_corrections.py).

Writes <out-dir>/crosscheck.json (summary, per-page figures, every disagreement) and
<out-dir>/crosscheck.md (summary by book), also the Actions job summary.

usage: python3 tools/ocr/crosscheck.py <manifest-a> <ocr-dir-a> <manifest-b> <ocr-dir-b> <out-dir> [<bible-dir>]
"""
import difflib
import json
import os
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "vulgate"))
from common import load_manifest, norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

N = 5
WINDOW = 200


def read_pass(manifest_path, ocr_dir):
    """Every word of a pass in page order: (normalized, as read, leaf, bbox, confidence),
    with a word hyphenated at a line end joined to the next one. Also the leaves missing."""
    manifest = load_manifest(manifest_path)
    words, pages, missing = [], [], []
    for p in manifest["pages"]:
        if p["role"] != "text":
            continue
        path = ensure_local(os.path.join(ocr_dir, f"{p['leaf']:04d}.json"))
        if not os.path.exists(path):
            missing.append(p["leaf"])
            continue
        page = load_manifest(path)
        raw = []
        for line in page["lines"]:
            for text, x0, y0, x1, y1, conf in line["words"]:
                if norm_token(text):
                    raw.append([text, [x0, y0, x1, y1], conf])
        start = len(words)
        k = 0
        while k < len(raw):
            text, box, conf = raw[k]
            if text.endswith("-") and k + 1 < len(raw):
                nxt = raw[k + 1]
                text, conf = text[:-1] + nxt[0], min(conf, nxt[2])
                k += 1
            words.append((norm_token(text), text, p["leaf"], box, conf))
            k += 1
        pages.append((p["leaf"], start, len(words)))
    return manifest, words, pages, missing


def clementine_hints(manifest_path, ocr_dir, bible_dir, words_a, pages_a):
    """For each word of pass A: (current text's word at that place or None, ref)."""
    import compare_vulgate as cv
    books, toks, refs = cv.current_text(bible_dir)
    index = defaultdict(list)
    for i in range(len(toks) - N + 1):
        index[tuple(toks[i:i + N])].append(i)
    hint = [None] * len(words_a)
    for leaf, s, e in pages_a:
        seq = [w[0] for w in words_a[s:e]]
        votes = Counter()
        for j in range(len(seq) - N + 1):
            for i in index.get(tuple(seq[j:j + N]), [])[:3]:
                votes[(i - j) // WINDOW] += 1
        if not votes:
            continue
        bucket = max(votes, key=votes.get)
        lo = max(0, bucket * WINDOW - 300)
        hi = min(len(toks), bucket * WINDOW + len(seq) + 500)
        sm = difflib.SequenceMatcher(None, seq, toks[lo:hi], autojunk=False)
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op == "equal" or (op == "replace" and i2 - i1 == j2 - j1):
                for d in range(i2 - i1):
                    hint[s + i1 + d] = (toks[lo + j1 + d], refs[lo + j1 + d])
            elif op == "replace":
                # unequal lengths: give the whole current span to the first word, mark the rest
                hint[s + i1] = (" ".join(toks[lo + j1:lo + j2]), refs[lo + j1])
                for d in range(1, i2 - i1):
                    hint[s + i1 + d] = ("", refs[lo + j1])
    return hint


def main(manifest_a, dir_a, manifest_b, dir_b, out_dir, bible_dir=None):
    man_a, words_a, pages_a, missing_a = read_pass(manifest_a, dir_a)
    man_b, words_b, pages_b, missing_b = read_pass(manifest_b, dir_b)
    toks_a = [w[0] for w in words_a]
    index = defaultdict(list)
    for i in range(len(toks_a) - N + 1):
        index[tuple(toks_a[i:i + N])].append(i)
    hints = clementine_hints(manifest_a, dir_a, bible_dir, words_a, pages_a) if bible_dir else None

    def where(w):
        return {"leaf": w[2], "bbox": w[3], "read": w[1], "conf": w[4]}

    pair = [None] * len(words_a)  # first-pass word -> aligned second-pass word
    covered = bytearray(len(words_a))
    agree_a = bytearray(len(words_a))
    disagreements, page_rows = [], []
    for leaf, s, e in pages_b:
        seq = [w[0] for w in words_b[s:e]]
        votes = Counter()
        for j in range(len(seq) - N + 1):
            for i in index.get(tuple(seq[j:j + N]), [])[:3]:
                votes[(i - j) // WINDOW] += 1
        if not votes:
            page_rows.append({"leaf_b": leaf, "words": len(seq), "located": False})
            continue
        bucket = max(votes, key=votes.get)
        lo = max(0, bucket * WINDOW - 300)
        hi = min(len(toks_a), bucket * WINDOW + len(seq) + 500)
        sm = difflib.SequenceMatcher(None, seq, toks_a[lo:hi], autojunk=False)
        blocks = [b for b in sm.get_matching_blocks() if b.size >= 4]
        if not blocks:
            page_rows.append({"leaf_b": leaf, "words": len(seq), "located": False})
            continue
        a0, b0 = blocks[0].a, blocks[0].b
        a1, b1 = blocks[-1].a + blocks[-1].size, blocks[-1].b + blocks[-1].size
        sm = difflib.SequenceMatcher(None, seq[a0:a1], toks_a[lo + b0:lo + b1], autojunk=False)
        base_a, base_b = lo + b0, s + a0
        n_dis = 0
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            for i in range(base_a + j1, base_a + j2):
                covered[i] = 1
            if op == "equal" or (op == "replace" and i2 - i1 == j2 - j1):
                for d in range(j2 - j1):
                    pair[base_a + j1 + d] = words_b[base_b + i1 + d]
            if op == "equal":
                for i in range(base_a + j1, base_a + j2):
                    agree_a[i] = 1
                continue
            wa = words_a[base_a + j1:base_a + j2]
            wb = words_b[base_b + i1:base_b + i2]
            item = {"first": [where(w) for w in wa], "second": [where(w) for w in wb],
                    "words": max(len(wa), len(wb))}
            if max(len(wa), len(wb)) > 12:
                item["kind"] = "large gap (a heading, note or column one pass missed)"
            if hints:
                h = [hints[i] for i in range(base_a + j1, base_a + j2)]
                if not h and base_a + j1 < len(hints):
                    h = [hints[base_a + j1]]  # words only the second pass has: place by the next word
                known = [x for x in h if x is not None]
                if known:
                    item["ref"] = known[0][1]
                    cur = " ".join(x[0] for x in known if x[0])
                    item["current"] = cur
                    a_txt = " ".join(w[0] for w in wa)
                    b_txt = " ".join(w[0] for w in wb)
                    if len(known) == len(h) and wa:
                        item["matches_current"] = ("first" if a_txt == cur else "second" if b_txt == cur
                                                   else "neither")
            disagreements.append(item)
            n_dis += item["words"]
        span = b1 - b0
        page_rows.append({"leaf_b": leaf, "leaf_a": [words_a[base_a][2], words_a[base_a + span - 1][2]],
                          "words": len(seq), "aligned": span, "disagreeing_words": n_dis})
        print(f"second leaf {leaf} -> first leaves {page_rows[-1]['leaf_a']}: {n_dis} words disagree")

    n_cov = sum(covered)
    n_agree = sum(agree_a)
    n_dis_words = sum(d["words"] for d in disagreements)
    small = [d for d in disagreements if "kind" not in d]
    by_match = Counter(d.get("matches_current", "unknown") for d in small)
    not_covered_leaves = sorted({words_a[i][2] for i in range(len(words_a)) if not covered[i]})
    by_book = defaultdict(lambda: [0, 0])
    if not hints:
        # books by the first pass's own leaf ranges ("compare" entries), if it has them
        ranges = [(c["leaves"], os.path.splitext(os.path.basename(c["text"]))[0]) for c in man_a.get("compare", [])
                  if c.get("leaves")]
        for i in range(len(words_a)):
            if covered[i]:
                # a leaf can hold the end of one book and the start of the next: take the latest
                names = [n for (lo_, hi_), n in ranges if lo_ <= words_a[i][2] <= hi_]
                if names:
                    by_book[f"Book {names[-1]}"][0] += 1
                    by_book[f"Book {names[-1]}"][1] += 1 - agree_a[i]
    if hints:
        for i in range(len(words_a)):
            if covered[i] and hints[i]:
                b = hints[i][1].rsplit(" ", 1)[0]
                by_book[b][0] += 1
                by_book[b][1] += 1 - agree_a[i]
    summary = {
        "first_pass": {"source": man_a.get("id"), "words": len(words_a), "pages_missing": missing_a},
        "second_pass": {"source": man_b.get("id"), "words": len(words_b), "pages_missing": missing_b,
                        "pages_not_located": [r["leaf_b"] for r in page_rows if not r.get("aligned")]},
        "first_pass_words_compared": n_cov,
        "words_agreeing": n_agree,
        "agreement": round(n_agree / max(1, n_cov), 4),
        "disagreements": len(disagreements),
        "disagreeing_words": n_dis_words,
        "small_disagreements": len(small),
        "small_disagreeing_words": sum(d["words"] for d in small),
        "large_gaps": len(disagreements) - len(small),
        "small_disagreements_by_which_matches_current_text": dict(by_match),
        "first_pass_leaves_with_words_not_compared": not_covered_leaves,
    }
    os.makedirs(out_dir, exist_ok=True)
    save_json(os.path.join(out_dir, "crosscheck.json"), {
        "about": "Word-by-word cross-check of two OCR passes of the same printed edition from two different "
                 "scans. A word both read the same is trusted; each disagreement is listed for review with its "
                 "leaf and box in both scans. 'current'/'matches_current' say what the site's current text has "
                 "there, as a hint only: the scan wins.",
        "summary": summary, "pages": page_rows, "disagreements": disagreements}, indent=None)
    save_json(os.path.join(out_dir, "crosscheck-words.json"), {
        "about": "For each first-pass word that lines up word for word with the second pass: first-pass leaf and "
                 "box, then the second pass's leaf, box and text. Used to carry readings between the scans.",
        "first": man_a.get("id"), "second": man_b.get("id"),
        "pairs": [[w[2], w[3], w[1], p[2], p[3], p[1]] for w, p in zip(words_a, pair) if p is not None]},
        indent=None)
    md = [f"## Cross-check: {man_a.get('id')} vs {man_b.get('id')}", "",
          f"{n_cov:,} words of the first pass were compared with the second pass; {n_agree:,} "
          f"({n_agree / max(1, n_cov):.2%}) read the same in both scans.", "",
          f"- {len(disagreements):,} places disagree, covering {n_dis_words:,} words.",
          f"- Of those, {len(small):,} are small (up to 12 words; {summary['small_disagreeing_words']:,} words) "
          f"and {summary['large_gaps']:,} are large gaps (headings, notes or columns one pass missed).",
          ]
    if hints:
        md += ["- Which reading the current text has, for the small ones: "
               + ", ".join(f"{k}: {v:,}" for k, v in sorted(by_match.items()))]
    md += [""]
    if by_book and not hints:
        md += ["Books by the first scan's leaves; a page shared by two books counts for the later one.", ""]
    if by_book:
        md += ["| Book | Words compared | Disagreeing |", "|---|---|---|"]
        for b, (n, d) in by_book.items():
            md.append(f"| {b} | {n:,} | {d:,} ({d / max(1, n):.1%}) |")
    if summary["second_pass"]["pages_not_located"]:
        md += ["", "Second-scan pages not located in the first pass: "
               + ", ".join(map(str, summary["second_pass"]["pages_not_located"]))]
    with open(os.path.join(out_dir, "crosscheck.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(md) + "\n")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join(md) + "\n")
    print("\n".join(md))


if __name__ == "__main__":
    main(*sys.argv[1:7])
