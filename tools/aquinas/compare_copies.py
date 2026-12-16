#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Cross-check the OCR of two scanned copies of the same printing, word by word.

Two copies of one printing carry the same text on the same pages, so wherever our OCR of
the two scans disagrees, at least one reading is wrong (or a copy is damaged there). Those
places are the review list: a person looks at both page images and records the reading.
Where both copies agree, the reading is much more likely right (both scans would have to
be misread the same way).

Works on the raw OCR page files (ocr/<source>/<leaf>.json) of two sources. Pages are
matched by content, not by leaf number (copies differ in front matter, plates and missing
leaves): each page of copy A is paired with the page of copy B in the same volume
(scan-manifest "volume" is matched through the title page's tomus) that shares the most
word 3-grams, keeping the pairs in reading order. Each pair is then aligned word by word,
twice: the words left unmatched by the first alignment are aligned again among
themselves, so a block of text that the two OCRs put in a different order (a heading,
a column read before the other) still counts as agreeing. Marginal notes are left out.

Writes <out>.json (every disagreement: both readings, both leaves, both boxes, both
confidences) and <out>.md (summary per volume).

usage: python3 tools/aquinas/compare_copies.py <manifest-A> <ocr-dir-A> <manifest-B> <ocr-dir-B> <out-base>
"""
import difflib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import load_manifest, norm_token, save_json  # noqa: E402
from bulk import fetch as fetch_bulk  # noqa: E402


def page_words(path):
    """Words of the page's text, in reading order; marginal notes are left out (where a
    short note lands next to a line is not stable between scans)."""
    with open(path, encoding="utf-8") as f:
        page = json.load(f)
    out = []  # (normalized, text, bbox, conf)
    for line in page["lines"]:
        if line.get("block", "").startswith("margin"):
            continue
        for w in line["words"]:
            n = norm_token(w[0])
            if n:
                out.append((n, w[0], w[1:5], w[5]))
    return out


def volume_pages(manifest, ocr_dir):
    """{tomus: [(leaf, words)]} in reading order. The tomus comes from the manifest's
    edition.volumes (by identifier) when given, else the volume's position."""
    tomus_of = {v["identifier"]: v["tomus"] for v in manifest["edition"].get("volumes", [])}
    names = manifest["scan"]["volumes"]
    fetch_bulk(ocr_dir)  # page files live in the source's GitHub Release (tools/ocr/bulk.py)
    vols = {}
    for p in manifest["pages"]:
        path = os.path.join(ocr_dir, f"{p['leaf']:04d}.json")
        if p["role"] != "text" or not os.path.exists(path):
            continue
        ident = names[p.get("volume", 0)]
        vols.setdefault(tomus_of.get(ident, p.get("volume", 0)), []).append((p["leaf"], page_words(path)))
    return vols


def shingles(words, n=3):
    toks = [w[0] for w in words]
    return {tuple(toks[i:i + n]) for i in range(len(toks) - n + 1)}


def pair_pages(a_pages, b_pages, window=40):
    """Monotone pairing of pages by shared 3-grams. Returns [(i, j, score)]."""
    b_sh = [shingles(w) for _, w in b_pages]
    pairs, j0 = [], 0
    for i, (_, aw) in enumerate(a_pages):
        a_sh = shingles(aw)
        if len(a_sh) < 20:
            continue  # blank or plate pages
        best, best_j = 0.0, None
        for j in range(j0, min(len(b_pages), j0 + window)):
            if not b_sh[j]:
                continue
            score = len(a_sh & b_sh[j]) / len(a_sh | b_sh[j])
            if score > best:
                best, best_j = score, j
        if best_j is not None and best >= 0.15:
            pairs.append((i, best_j, round(best, 3)))
            j0 = best_j + 1
    return pairs


def main(man_a, dir_a, man_b, dir_b, out_base):
    ma, mb = load_manifest(man_a), load_manifest(man_b)
    va, vb = volume_pages(ma, dir_a), volume_pages(mb, dir_b)
    report = {"a": {"source": ma["id"], "volumes": ma["scan"]["volumes"]},
              "b": {"source": mb["id"], "volumes": mb["scan"]["volumes"]},
              "volumes": [], "differences": []}
    md = [f"## Cross-check: {ma['id']} vs {mb['id']}", "",
          "| tomus | pages A | pages B | pages paired | words compared | agree | differ |",
          "|---|---|---|---|---|---|---|"]
    for tomus in sorted(set(va) & set(vb)):
        a_pages, b_pages = va[tomus], vb[tomus]
        pairs = pair_pages(a_pages, b_pages)
        same = diff = 0
        for i, j, score in pairs:
            (la, aw), (lb, bw) = a_pages[i], b_pages[j]
            sm = difflib.SequenceMatcher(None, [w[0] for w in aw], [w[0] for w in bw], autojunk=False)
            rest_a, rest_b = [], []
            for op, a0, a1, b0, b1 in sm.get_opcodes():
                if op == "equal":
                    same += a1 - a0
                else:
                    rest_a += aw[a0:a1]
                    rest_b += bw[b0:b1]
            # second pass: text the two OCRs put in a different order
            sm2 = difflib.SequenceMatcher(None, [w[0] for w in rest_a], [w[0] for w in rest_b], autojunk=False)
            for op, a0, a1, b0, b1 in sm2.get_opcodes():
                if op == "equal":
                    same += a1 - a0
                    continue
                diff += max(a1 - a0, b1 - b0)
                report["differences"].append({
                    "tomus": tomus, "leaf_a": la, "leaf_b": lb, "op": op,
                    "a": " ".join(w[1] for w in rest_a[a0:a1]), "b": " ".join(w[1] for w in rest_b[b0:b1]),
                    "bbox_a": [w[2] for w in rest_a[a0:a1]], "bbox_b": [w[2] for w in rest_b[b0:b1]],
                    "conf_a": [w[3] for w in rest_a[a0:a1]], "conf_b": [w[3] for w in rest_b[b0:b1]],
                })
        total = same + diff
        report["volumes"].append({"tomus": tomus, "pages_a": len(a_pages), "pages_b": len(b_pages),
                                  "pages_paired": len(pairs), "words_agree": same, "words_differ": diff,
                                  "pairs": [[a_pages[i][0], b_pages[j][0], s] for i, j, s in pairs]})
        pct = f"{100 * same / total:.1f}%" if total else "-"
        md.append(f"| {tomus} | {len(a_pages)} | {len(b_pages)} | {len(pairs)} | {total} | {pct} | {diff} |")
        print(f"tomus {tomus}: {len(pairs)} pages paired, {same} words agree, {diff} differ")
    save_json(out_base + ".json", report, indent=None)
    with open(out_base + ".md", "w", encoding="utf-8") as f:
        f.write("\n".join(md) + "\n")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join(md) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:6])
