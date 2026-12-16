#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Compare the OCR of the Vulgate scan with the site's current (Clementine Vulgate
Project) text, page by page, to flag where they differ. Flags only: the scan wins, and
nothing here changes bible/*.json.

Each OCR page is located in the current text by shared 5-word sequences, then aligned
word by word. A difference is either an OCR error or a real difference between editions
(spelling such as "caelum"/"cælum" is already normalized away). Differences where
Tesseract was confident and the OCR word parses are listed as "likely edition
differences"; the rest need a look at the page image.

Writes <ocr-dir>/compare.json (every page: where it falls, match rate, differences) and
<ocr-dir>/compare.md (summary by book), also the Actions job summary.

usage: python3 tools/vulgate/compare_vulgate.py <manifest.json> <ocr-dir> <bible-dir>
"""
import difflib
import json
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import load_manifest, norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

N = 5


def current_text(bible_dir):
    books = load_manifest(os.path.join(bible_dir, "books.json"))
    toks, refs = [], []
    for b in books:
        data = load_manifest(os.path.join(bible_dir, b["id"] + ".json"))
        for c, chapter in enumerate(data["ch"], 1):
            for v, text in chapter:
                for w in text.split():
                    t = norm_token(w)
                    if t:
                        toks.append(t)
                        refs.append(f"{b['code']} {c}:{v}")
    return books, toks, refs


def page_words(path):
    page = load_manifest(path)
    out = []
    for line in page["lines"]:
        words = line["words"]
        for k, (text, *_box, conf) in enumerate(words):
            t = norm_token(text)
            if t:
                out.append((t, text, conf))
        # a word hyphenated at the line end is joined with the first word of the next line
    joined, skip = [], False
    for k, w in enumerate(out):
        if skip:
            skip = False
            continue
        if w[1].endswith("-") and k + 1 < len(out):
            nxt = out[k + 1]
            joined.append((w[0] + nxt[0], w[1][:-1] + nxt[1], min(w[2], nxt[2])))
            skip = True
        else:
            joined.append(w)
    return page, joined


def main(manifest_path, ocr_dir, bible_dir):
    manifest = load_manifest(manifest_path)
    books, toks, refs = current_text(bible_dir)
    index = defaultdict(list)
    for i in range(len(toks) - N + 1):
        index[tuple(toks[i:i + N])].append(i)
    words_json = ensure_local(os.path.join(ocr_dir, "words.json"))
    parses = None
    if os.path.exists(words_json):
        try:
            wj = load_manifest(words_json)
            # only words the engine accepted as read, with no automatic fix and no flag
            parses = {w.get("ocr") for w in wj.get("words", [])
                      if not w.get("flags") and not w.get("rule") and "hyphen" not in w}
        except Exception:
            parses = None

    pages_out, by_book = [], defaultdict(lambda: [0, 0, 0])
    for p in manifest["pages"]:
        if p["role"] != "text":
            continue
        path = ensure_local(os.path.join(ocr_dir, f"{p['leaf']:04d}.json"))
        if not os.path.exists(path):
            pages_out.append({"leaf": p["leaf"], "missing": True})
            continue
        _, words = page_words(path)
        seq = [w[0] for w in words]
        votes = defaultdict(int)
        for j in range(len(seq) - N + 1):
            for i in index.get(tuple(seq[j:j + N]), [])[:3]:
                votes[(i - j) // 200] += 1
        if not votes:
            pages_out.append({"leaf": p["leaf"], "words": len(seq), "located": False})
            continue
        bucket = max(votes, key=votes.get)
        lo = max(0, bucket * 200 - 300)
        hi = min(len(toks), bucket * 200 + len(seq) + 500)
        sm = difflib.SequenceMatcher(None, seq, toks[lo:hi], autojunk=False)
        # trim to runs of 4+ words, so a stray match outside the page doesn't widen the span
        blocks = [b for b in sm.get_matching_blocks() if b.size >= 4] or [b for b in sm.get_matching_blocks() if b.size]
        # trim the window to the matched span
        a0, b0 = blocks[0].a, blocks[0].b
        a1, b1 = blocks[-1].a + blocks[-1].size, blocks[-1].b + blocks[-1].size
        sm = difflib.SequenceMatcher(None, seq[a0:a1], toks[lo + b0:lo + b1], autojunk=False)
        diffs, matched = [], 0
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op == "equal":
                matched += i2 - i1
                continue
            ocr = words[a0 + i1:a0 + i2]
            cur = toks[lo + b0 + j1:lo + b0 + j2]
            if len(ocr) > 12 or len(cur) > 12:
                kind = "large gap (heading, notes or a missed column)"
            elif ocr and all(c >= 85 for _, _, c in ocr) and (parses is None or all(o in parses for _, o, _ in ocr)):
                kind = "likely edition difference"
            else:
                kind = "check the page image"
            diffs.append({"ref": refs[lo + b0 + j1] if lo + b0 + j1 < len(refs) else refs[-1],
                          "scan": " ".join(o for _, o, _ in ocr), "current": " ".join(cur), "kind": kind})
        first, last = refs[lo + b0], refs[lo + b1 - 1]
        span = b1 - b0
        rate = matched / max(1, span)
        book = first.rsplit(" ", 1)[0]
        by_book[book][0] += matched
        by_book[book][1] += span
        by_book[book][2] += sum(d["kind"] == "likely edition difference" for d in diffs)
        pages_out.append({"leaf": p["leaf"], "words": len(seq), "from": first, "to": last,
                          "match": round(rate, 4), "diffs": diffs})
        print(f"leaf {p['leaf']}: {first} - {last}, {rate:.1%} of current words matched, {len(diffs)} differences")

    save_json(os.path.join(ocr_dir, "compare.json"), {
        "about": "OCR of the scan vs the site's current Clementine Vulgate text. Flags only; the scan wins.",
        "pages": pages_out}, indent=None)
    located = [p for p in pages_out if p.get("from")]
    total_m = sum(v[0] for v in by_book.values())
    total_s = sum(v[1] for v in by_book.values())
    md = ["## Vulgate: OCR of the scan vs the current text", "",
          f"{len(pages_out)} text pages; {len(located)} located in the current text; "
          f"{total_m / max(1, total_s):.1%} of the current text's words on those pages matched exactly.", "",
          "| Book | Words matched | Likely edition differences |", "|---|---|---|"]
    for b in books:
        if b["code"] in by_book:
            m, s, e = by_book[b["code"]]
            md.append(f"| {b['la']} | {m / max(1, s):.1%} | {e} |")
    unlocated = [str(p["leaf"]) for p in pages_out if not p.get("from")]
    if unlocated:
        md += ["", f"Pages not located (front matter, prefaces, appendices, or OCR failure): {', '.join(unlocated)}"]
    with open(os.path.join(ocr_dir, "compare.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(md) + "\n")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join(md) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:4])
