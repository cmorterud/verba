#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Compare OCR from the scans with a book of the site's current text.

Lines the two word streams up (ignoring case, punctuation, i/j, u/v and ligatures)
and writes, for each "compare" entry in the manifest:

  <out>.json  every section with the scan pages and word positions it was found at,
              and every place where the scan and the current text disagree
  <out>.md    a readable summary, used as the GitHub Actions job summary

Where they disagree, the scan is the authority: each difference is a place for a
person to look at the page image and record the reading in the corrections file.

usage: python3 tools/ocr/compare_text.py <manifest.json> <ocr-dir>
"""
import difflib
import json
import os
import re
import sys

from common import load_manifest, norm_token, save_json


def ocr_tokens(manifest, ocr_dir):
    """Words from the OCR pages in order, with hyphenated words at line ends joined up."""
    out = []  # (normalized, original, leaf, bbox, conf)
    carry = None  # (word, leaf) split at a line end; joins the next line, even on the next page

    def emit(word, leaf):
        n = norm_token(word[0])
        if n:
            out.append((n, word[0], leaf, word[1:5], word[5]))

    for page in manifest["pages"]:
        if page["role"] != "text":
            continue
        leaf = page["leaf"]
        with open(os.path.join(ocr_dir, f"{leaf:04d}.json"), encoding="utf-8") as f:
            data = json.load(f)
        for line in data["lines"]:
            words = list(line["words"])
            if not words:
                continue
            if carry:
                (cw, cleaf), first = carry, words.pop(0)
                emit([cw[0][:-1] + first[0], *cw[1:5], min(cw[5] or 0, first[5] or 0)], cleaf)
                carry = None
            if words and len(words[-1][0]) > 1 and re.search(r"[-¬]$", words[-1][0]):
                carry = (words.pop(), leaf)
            for w in words:
                emit(w, leaf)
    if carry:
        emit(*carry)
    return out


def book_tokens(book):
    """Words of a book JSON in reading order, each tagged with where it belongs."""
    out = []  # (normalized, original, location)

    def add(text, loc):
        text = text.replace("\\", " ").replace("[", " ").replace("]", " ").replace("/", " ")
        for w in text.split():
            n = norm_token(w)
            if n:
                out.append((n, w, loc))

    add(book.get("summary", ""), "summary")
    for cap in book["caps"]:
        add(cap.get("title", ""), f"{cap['n']}.title")
        for num, text in cap["secs"]:
            add(text, f"{cap['n']}.{num}")
    return out


def unparsed_words(ocr_dir):
    """Normalized words that check_words.js (the Verba engine) could not parse."""
    path = os.path.join(ocr_dir, "word-check.json")
    if not os.path.exists(path):
        return set()
    with open(path, encoding="utf-8") as f:
        return {norm_token(w["word"]) for w in json.load(f)["flagged"] if w["kind"] != "abbreviation"}


def compare(manifest, ocr_dir, book_path):
    with open(book_path, encoding="utf-8") as f:
        book = json.load(f)
    unparsed = unparsed_words(ocr_dir)
    ref = book_tokens(book)
    ocr = ocr_tokens(manifest, ocr_dir)
    sm = difflib.SequenceMatcher(None, [t[0] for t in ref], [t[0] for t in ocr], autojunk=False)

    sections = {}
    for _, _, loc in ref:
        sections.setdefault(loc, {"words": 0, "matched": 0, "pages": [], "first": None, "last": None})
        sections[loc]["words"] += 1

    diffs = []
    extra = 0
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                loc = ref[i1 + k][2]
                tok = ocr[j1 + k]
                s = sections[loc]
                s["matched"] += 1
                if tok[2] not in s["pages"]:
                    s["pages"].append(tok[2])
                pos = {"leaf": tok[2], "bbox": tok[3]}
                s["first"] = s["first"] or pos
                s["last"] = pos
            continue
        if op == "insert":
            extra += j2 - j1  # running heads, column numbers, footnotes
            continue
        ref_part = " ".join(t[1] for t in ref[i1:i2])
        ocr_part = " ".join(t[1] for t in ocr[j1:j2])
        anchor = ocr[j1] if j1 < len(ocr) else (ocr[j1 - 1] if ocr else None)
        diffs.append({
            "where": ref[i1][2],
            "current_text": ref_part,
            "scan_ocr": ocr_part,
            "similarity": round(difflib.SequenceMatcher(
                None, "".join(t[0] for t in ref[i1:i2]), "".join(t[0] for t in ocr[j1:j2])).ratio(), 2),
            "leaf": anchor[2] if anchor else None,
            "bbox": anchor[3] if anchor else None,
            # the scan's reading isn't a Latin form: almost certainly an OCR error
            "scan_word_unparsed": any(t[0] in unparsed for t in ocr[j1:j2]),
            "ocr_confidence": min((t[4] for t in ocr[j1:j2] if t[4] is not None), default=None),
        })
        if len(diffs) > 5000:
            break

    matched = sum(s["matched"] for s in sections.values())
    return {
        "text": book_path,
        "current_words": len(ref),
        "scan_words": len(ocr),
        "matched_words": matched,
        "match_rate": round(matched / len(ref), 4) if ref else 0,
        "scan_only_words": extra,
        "sections": sections,
        "differences": diffs,
    }


def markdown(result, source_id):
    lines = [
        f"## {source_id}: {result['text']}",
        "",
        f"- Words in current text: {result['current_words']}",
        f"- Words read from the scans: {result['scan_words']}",
        f"- Matched word for word: {result['matched_words']} ({result['match_rate']:.1%})",
        f"- Places that differ: {len(result['differences'])}",
        f"- Words only in the scans (running heads, column numbers, notes): {result['scan_only_words']}",
        "",
        "| Section | Words | Matched | Scan pages |",
        "| --- | ---: | ---: | --- |",
    ]
    for loc, s in result["sections"].items():
        rate = s["matched"] / s["words"] if s["words"] else 0
        lines.append(f"| {loc} | {s['words']} | {rate:.0%} | {', '.join(map(str, s['pages']))} |")
    lines += ["", "### Differences (scan is the authority)", "",
              "| Where | Current text | Scan OCR | Similarity | Engine parses scan word? | Leaf |",
              "| --- | --- | --- | ---: | --- | ---: |"]
    for d in result["differences"][:400]:
        cur = d["current_text"][:80].replace("|", "\\|")
        scan = d["scan_ocr"][:80].replace("|", "\\|")
        parses = "no, likely OCR error" if d["scan_word_unparsed"] else "yes"
        lines.append(f"| {d['where']} | {cur} | {scan} | {d['similarity']} | {parses} | {d['leaf']} |")
    if len(result["differences"]) > 400:
        lines.append(f"\n...and {len(result['differences']) - 400} more in the JSON report.")
    return "\n".join(lines) + "\n"


def main(manifest_path, ocr_dir):
    manifest = load_manifest(manifest_path)
    for item in manifest.get("compare", []):
        result = compare(manifest, ocr_dir, item["text"])
        out = os.path.join(ocr_dir, item["out"])
        save_json(out + ".json", result, indent=None)
        md = markdown(result, manifest["id"])
        with open(out + ".md", "w", encoding="utf-8") as f:
            f.write(md)
        summary = os.environ.get("GITHUB_STEP_SUMMARY")
        if summary:
            with open(summary, "a", encoding="utf-8") as f:
                f.write(md)
        print(f"{item['text']}: {result['match_rate']:.1%} matched, {len(result['differences'])} differences")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
