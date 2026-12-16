#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Make Tesseract training lines for the Vulgate scan from the first OCR pass,
labeled with the Clementine text where the two provably agree.

Hetzenauer's edition is a critical text of the Clementine Vulgate, so almost every
printed word is also in the site's current (Clementine Vulgate Project) text. Each OCR
page is aligned word by word with that text (as in compare_vulgate.py). A line becomes a
training line only if every token on it is accounted for:
  - a word that matches its aligned Clementine word exactly, or differs only where the
    Clementine word has the ligature ae/oe (the misreading this training is meant to
    fix), or has one letter misread where Tesseract itself was unsure (conf < 90);
    the label is the Clementine word written as the print writes it (i for j),
    keeping the OCR's punctuation;
  - a word split by a hyphen at the end of the line, labeled with the part of the
    Clementine word that is printed on this line;
  - a token with no letters that stands just before the first word of a verse, labeled
    with that verse number (the small raised verse numbers).
Anything else on the line (a running head, a marginal note, a word the two texts read
differently, a chapter number) drops the line, so a real difference between the editions
never becomes a label. The labels are therefore what the page shows, as far as the
alignment can prove; lines.json records every line and its page position for checking.

Writes <out>/<set>/v<leaf>_<n>.png and .gt.txt (set "eval" for --holdout leaves) and
<out>/lines.json.

usage: python3 tools/vulgate/label_lines.py <manifest> <ocr-dir> <scans-dir> <bible-dir> <out>
           --leaves 25-69 --holdout 30,45,60
"""
import argparse
import difflib
import json
import os
import re
import sys
from collections import defaultdict

from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import load_manifest, norm_token, save_json  # noqa: E402
from bulk import ensure_local  # noqa: E402

N = 5
PAD = 6
MIN_WIDTH = 2400  # ocr_pages.py default: narrower pages were enlarged before OCR
LIG = "æœÆŒ"
LEAD_OK = set("(")
TRAIL_OK = set(".,:;?!)")


def clementine(bible_dir):
    """Every word of the current text: (normalized, original letters, verse-start number or None)."""
    books = load_manifest(os.path.join(bible_dir, "books.json"))
    out = []
    for b in books:
        data = load_manifest(os.path.join(bible_dir, b["id"] + ".json"))
        for chapter in data["ch"]:
            for v, text in chapter:
                first = True
                for w in text.split():
                    t = norm_token(w)
                    if not t:
                        continue
                    letters = "".join(c for c in w if c.isalpha())
                    out.append((t, letters, v if first else None))
                    first = False
    return out


def printed(word):
    """The Clementine word as the 1914 print spells it: i for j."""
    return word.replace("j", "i").replace("J", "I")


def lev(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def split_token(tok):
    m = re.match(r"^([^\w]*)(.*?)([^\w]*)$", tok)
    return m.group(1), m.group(2), m.group(3)


def label_core(ocr_core, conf, target):
    """The label for an OCR word read where the print has <target>, or None if unproven."""
    if not ocr_core.isalpha():
        return None
    a, b = ocr_core.lower(), target.lower()
    d = lev(a, b)
    ok = d == 0 or (any(c in LIG for c in target) and d <= 2) or (d == 1 and conf < 90 and len(a) == len(b))
    if not ok:
        return None
    if len(ocr_core) > 1 and ocr_core.isupper():
        return target.upper()  # first word of a section, printed in capitals
    # capital first letter as printed, where the OCR read that letter
    if ocr_core[0].lower() == target[0].lower():
        return (ocr_core[0] if ocr_core[0].isupper() == target[0].isupper() or a[0] == b[0] else target[0]) + target[1:]
    return target


def main():
    ap = argparse.ArgumentParser()
    for x in ("manifest", "ocr_dir", "scans_dir", "bible_dir", "out_dir"):
        ap.add_argument(x)
    ap.add_argument("--leaves", default="25-69")
    ap.add_argument("--holdout", default="30,45,60")
    a = ap.parse_args()
    lo, hi = (int(x) for x in a.leaves.split("-"))
    holdout = {int(x) for x in a.holdout.split(",") if x}

    manifest = load_manifest(a.manifest)
    clem = clementine(a.bible_dir)
    toks = [c[0] for c in clem]
    index = defaultdict(list)
    for i in range(len(toks) - N + 1):
        index[tuple(toks[i:i + N])].append(i)

    for s in ("train", "eval"):
        os.makedirs(os.path.join(a.out_dir, s), exist_ok=True)
    kept, dropped = [], defaultdict(int)
    for page in manifest["pages"]:
        leaf = page["leaf"]
        if page["role"] != "text" or not lo <= leaf <= hi:
            continue
        data = load_manifest(ensure_local(os.path.join(a.ocr_dir, f"{leaf:04d}.json")))
        # flatten: (line no, word no, text, conf, normalized)
        flat = [(n, k, w[0], w[5], norm_token(w[0]))
                for n, line in enumerate(data["lines"]) for k, w in enumerate(line["words"])]
        lettered = [i for i, f in enumerate(flat) if f[4]]
        seq = [flat[i][4] for i in lettered]
        votes = defaultdict(int)
        for j in range(len(seq) - N + 1):
            for i in index.get(tuple(seq[j:j + N]), [])[:3]:
                votes[(i - j) // 200] += 1
        if not votes:
            dropped["page not located"] += 1
            continue
        bucket = max(votes, key=votes.get)
        w0 = max(0, bucket * 200 - 300)
        w1 = min(len(toks), bucket * 200 + len(seq) + 500)
        sm = difflib.SequenceMatcher(None, seq, toks[w0:w1], autojunk=False)
        # label per flat token index
        label, ref = {}, {}
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op == "equal" or (op == "replace" and i2 - i1 == j2 - j1):
                for i, j in zip(range(i1, i2), range(j1, j2)):
                    fi = lettered[i]
                    lead, core, trail = split_token(flat[fi][2])
                    lab = label_core(core, flat[fi][3], printed(clem[w0 + j][1]))
                    if lab is not None and set(lead) <= LEAD_OK and set(trail) <= TRAIL_OK:
                        label[fi], ref[fi] = lead + lab + trail, w0 + j
            elif op == "replace" and i2 - i1 == 2 and j2 - j1 == 1:
                # a word hyphenated at a line end: "prae-" / "ceperat"
                f1, f2 = lettered[i1], lettered[i1 + 1]
                t1, t2 = flat[f1][2], flat[f2][2]
                whole = printed(clem[w0 + j1][1])
                last_on_line = f2 == f1 + 1 and flat[f1][0] != flat[f2][0]
                if not (last_on_line and t1.endswith("-")):
                    continue
                c1 = t1[:-1]
                lead2, c2, trail2 = split_token(t2)
                for cut in range(1, len(whole)):
                    p1 = label_core(c1, flat[f1][3], whole[:cut]) if c1 else None
                    p2 = label_core(c2, flat[f2][3], whole[cut:]) if c2 else None
                    if p1 and p2 and not lead2 and set(trail2) <= TRAIL_OK:
                        label[f1], ref[f1] = p1 + "-", w0 + j1
                        label[f2], ref[f2] = p2 + trail2, w0 + j1
                        break
        # verse numbers: a token with no letters just before the first word of verse v > 1
        for fi, f in enumerate(flat):
            if f[4] or fi in label:
                continue
            nxt = fi + 1
            if nxt < len(flat) and nxt in ref and clem[ref[nxt]][2] and clem[ref[nxt]][2] > 1 \
                    and flat[nxt][0] == f[0] and label[nxt] == printed(clem[ref[nxt]][1]) + label[nxt][len(clem[ref[nxt]][1]):]:
                label[fi] = str(clem[ref[nxt]][2])

        img = None
        for n, line in enumerate(data["lines"]):
            ids = [fi for fi, f in enumerate(flat) if f[0] == n]
            missing = [flat[fi][2] for fi in ids if fi not in label]
            if missing:
                dropped["unproven token"] += 1
                continue
            text = " ".join(label[fi] for fi in ids)
            if len(text) < 3:
                dropped["too short"] += 1
                continue
            if img is None:
                img = Image.open(os.path.join(a.scans_dir, page["file"])).convert("L")
                W, H = img.size
                scale = MIN_WIDTH / W if W < MIN_WIDTH else 1.0
            x0, y0, x1, y1 = line["bbox"]
            crop = img.crop((max(0, x0 - PAD), max(0, y0 - PAD), min(W, x1 + PAD), min(H, y1 + PAD)))
            if scale != 1.0:
                crop = crop.resize((round(crop.width * scale), round(crop.height * scale)), Image.LANCZOS)
            subset = "eval" if leaf in holdout else "train"
            name = f"v{leaf:04d}_{n:02d}"
            crop.save(os.path.join(a.out_dir, subset, name + ".png"))
            with open(os.path.join(a.out_dir, subset, name + ".gt.txt"), "w", encoding="utf-8") as fh:
                fh.write(text + "\n")
            ocr = " ".join(flat[fi][2] for fi in ids)
            kept.append({"name": name, "set": subset, "leaf": leaf, "bbox": line["bbox"], "text": text,
                         **({"ocr": ocr} if ocr != text else {})})
    summary = {"leaves": [lo, hi], "holdout_leaves": sorted(holdout), "kept": len(kept),
               "train": sum(k["set"] == "train" for k in kept), "eval": sum(k["set"] == "eval" for k in kept),
               "changed_from_ocr": sum("ocr" in k for k in kept), "dropped": dict(dropped)}
    save_json(os.path.join(a.out_dir, "lines.json"), summary | {"lines": kept})
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
