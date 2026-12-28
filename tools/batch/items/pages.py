#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The Vulgate read again from its page images, for the `pages` and `judge` jobs (tools/batch/README.md).

  pages.py cut     WORK OUT.json [--sample N] [--part 1/4] [--leaves 898,899]
      gets the pages, cuts each one's column of Scripture into two pictures, and writes the items for `pages`
  pages.py compare WORK OUT.json NAME=reads.json [NAME=reads.json ...]
      lays what was read beside our text and writes the differences, with their pictures, as items for `judge`
  pages.py report  WORK OUT.json JUDGE-ITEMS.json VERDICTS.json
      writes what the judge found, OUT.json, and the same to read, OUT.txt

WORK holds the page images and the pictures cut from them. The reader never sees our text. Nothing here changes a
text: the findings are proposals for sources/vulgate/corrections.json. Needs Pillow 11.3 or later (for AVIF) and curl.
"""
import collections
import concurrent.futures
import difflib
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
WORD = re.compile(r"[^\W\d_]+")
SCAN = "vulgate"
WIDTH = 1400          # a picture is at most this wide: small enough to be cheap, and the print stays easy to read
PER_JUDGE = 10        # differences in one `judge` request


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")


def book_words(book, places):
    """A book's words in order, each with its place on the page: [{w, ref, i, leaf, box}]; no box, no entry."""
    out = []
    for c, chapter in enumerate(book["ch"], 1):
        for verse, text in chapter:
            key = f"{c}:{verse}"
            words = WORD.findall(re.sub(r"<[^<>]*>", " ", text))
            boxes = places.get(key, [])
            if len(words) != len(boxes):
                raise SystemExit(f"{book['code']} {key}: {len(words)} words, {len(boxes)} places in the scan map")
            for i, (w, b) in enumerate(zip(words, boxes)):
                if b:
                    out.append({"w": w, "ref": f"{book['code']} {key}", "i": i, "leaf": b[0], "box": b[1:5]})
    return out


def leaves():
    """Every page's words, in the order of the text."""
    out = collections.defaultdict(list)
    for b in load(os.path.join(ROOT, "bible/books.json")):
        i = b["id"]
        book = load(os.path.join(ROOT, f"bible/{i}.json"))
        for w in book_words(book, load(os.path.join(ROOT, f"bible/scan/{SCAN}/{i}.json"))["words"]):
            out[w["leaf"]].append(w)
    return out


def column(words):
    """The left and right edge of a page's column, without its margin notes. The third word from each edge, so one
    or two boxes that reach into the margin do not matter."""
    left, right = sorted(w["box"][0] for w in words), sorted(w["box"][2] for w in words)
    k = min(2, len(words) - 1)
    return left[k] - 10, right[-1 - k] + 16


def halves(words):
    """Where to cut a page in two, between two printed lines: [(top, bottom)]."""
    mids = sorted((w["box"][1] + w["box"][3]) / 2 for w in words)
    lines = [[mids[0]]]
    for m in mids[1:]:
        if m - lines[-1][-1] > 18:
            lines.append([m])
        else:
            lines[-1].append(m)
    at = [sum(x) / len(x) for x in lines]
    top, bottom = min(w["box"][1] for w in words) - 12, max(w["box"][3] for w in words) + 12
    if len(at) < 12:
        return [(top, bottom)]
    # the widest gap would be a heading's, so take the middle of the text and cut halfway to the next line
    k = len(at) // 2
    cut = (at[k - 1] + at[k]) / 2
    return [(top, cut), (cut, bottom)]


def fetch(work, wanted):
    os.makedirs(f"{work}/pages", exist_ok=True)
    base = load(os.path.join(ROOT, "bible/scan/index.json"))["image_base"]

    def one(leaf):
        f = f"{work}/pages/{leaf}.avif"
        if not os.path.exists(f):
            subprocess.run(["curl", "-fsS", "--retry", "4", "-o", f + ".part", f"{base}{SCAN}/{leaf}.avif"], check=True)
            os.replace(f + ".part", f)
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        list(ex.map(one, wanted))


def picture(im, box, path, width=WIDTH):
    from PIL import Image
    x0, y0, x1, y1 = (round(v) for v in box)
    c = im.crop((max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1)))
    if c.width > width:
        c = c.resize((width, round(c.height * width / c.width)), Image.LANCZOS)
    c.convert("L").convert("RGB").save(path, "WEBP", quality=60)


def cut(work, out, opt):
    from PIL import Image
    pages = leaves()
    wanted = sorted(pages)
    h = lambda leaf: hashlib.sha256(f"verba|{leaf}".encode()).hexdigest()
    if "leaves" in opt:
        wanted = [int(x) for x in opt["leaves"].split(",")]
    if "sample" in opt:
        wanted = sorted(sorted(wanted, key=h)[:int(opt["sample"])])
    if "part" in opt:                                          # neighboring pages stay together
        k, n = map(int, opt["part"].split("/"))
        wanted = wanted[len(wanted) * (k - 1) // n:len(wanted) * k // n]
    fetch(work, wanted)
    os.makedirs(f"{work}/cut", exist_ok=True)

    def one(leaf):
        ws, items = pages[leaf], []
        x0, x1 = column(ws)
        with Image.open(f"{work}/pages/{leaf}.avif") as im:
            for k, (top, bottom) in enumerate(halves(ws)):
                f = f"{work}/cut/{leaf}-{k}.webp"
                if not os.path.exists(f):
                    picture(im, (x0, top, x1, bottom), f)
                mine = [w["w"] for w in ws if top <= (w["box"][1] + w["box"][3]) / 2 < bottom]
                items.append({"id": f"{leaf}-{k}", "leaf": leaf, "img": os.path.abspath(f), "words": len(mine), "mock": mine})
        return items
    with concurrent.futures.ThreadPoolExecutor(min(8, os.cpu_count() or 1)) as ex:
        items = [x for xs in ex.map(one, wanted) for x in xs]
    save(out, items)
    print(f"{len(wanted)} pages, {len(items)} pictures, {sum(x['words'] for x in items)} words -> {out}")


# ---- laying a reading beside our text ----
def stream(reads):
    """reads: {"<leaf>-<k>": [{t, kind}]} -> {leaf: [word]}. A word broken at a line's end is put together, and belongs
    to the page it starts on. The rest of a word whose start was not read is left out."""
    out, carry, last = collections.defaultdict(list), None, None
    for key in sorted(reads, key=lambda s: tuple(map(int, s.split("-")))):
        leaf = int(key.split("-")[0])
        if carry and last is not None and leaf > last + 1:
            carry = None                                       # the next page was not read
        last = leaf
        for line in reads[key]:
            if line["kind"] != "text":
                continue
            t = line["t"].strip()
            broken = re.search(r"[^\W\d_][-\u00ad\u2010\u2011¬]$", t)
            ws = WORD.findall(t)
            if not ws:
                continue
            if carry:
                out[carry[0]].append(carry[1] + ws.pop(0))
                carry = None
            if broken and ws:
                carry = (leaf, ws.pop())
            elif broken:                                       # the line held one word, broken at both ends
                carry = (leaf, out[leaf].pop()) if out[leaf] else None
            out[leaf] += ws
    return dict(out)


fold = lambda w: w.casefold()


def differences(ours, read):
    """[(i1, i2, [read words])]: our words i1..i2 of a page are read otherwise. Case and punctuation do not count."""
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, [fold(w) for w in ours], [fold(w) for w in read], autojunk=False).get_opcodes():
        if op == "equal":
            continue
        a, b = ours[i1:i2], read[j1:j2]
        # the page's ends: a word that runs on from the page before or to the page after
        if i1 == i2 == 0 and len(b) == 1 or i1 == i2 == len(ours) and len(b) == 1:
            continue
        if j1 == j2 == len(read) and len(a) == 1 or j1 == j2 == 0 and len(a) == 1:
            continue
        if i2 == len(ours) and len(a) == len(b) == 1 and (fold(a[0]).startswith(fold(b[0])) or fold(b[0]).startswith(fold(a[0]))):
            continue
        # a raised note letter, alone or stuck to its word
        if not a and all(len(w) == 1 and w.islower() and w not in "aeo" for w in b):
            continue
        if len(a) == len(b) and all(fold(y) == fold(x) or (len(y) == len(x) + 1 and y[0].islower() and fold(y[1:]) == fold(x)) for x, y in zip(a, b)):
            continue
        # equal runs of words are taken apart, so each is judged by itself
        if len(a) == len(b):
            out += [(i1 + k, i1 + k + 1, [y]) for k, (x, y) in enumerate(zip(a, b)) if fold(x) != fold(y)]
        else:
            out.append((i1, i2, b))
    return out


def compare(work, out, named):
    from PIL import Image
    pages, found = leaves(), {}
    for name, f in named:
        for leaf, read in stream(load(f)).items():
            for i1, i2, b in differences([w["w"] for w in pages[leaf]], read):
                d = found.setdefault((leaf, i1, i2, " ".join(b).casefold()), {"leaf": leaf, "i1": i1, "i2": i2, "read": " ".join(b), "by": []})
                d["by"].append(name)
    os.makedirs(f"{work}/spots", exist_ok=True)
    rows = []
    for _, d in sorted(found.items()):
        ws, leaf = pages[d["leaf"]], d["leaf"]
        a, b = max(0, d["i1"] - 2), min(len(ws), d["i2"] + 2)
        near = ws[a:b]
        before, after = " ".join(w["w"] for w in ws[a:d["i1"]]), " ".join(w["w"] for w in ws[d["i2"]:b])
        ours = " ".join(w["w"] for w in ws[d["i1"]:d["i2"]])
        say = lambda x: " ".join(p for p in (before, x, after) if p)
        # which of the two is A is set by a hash, so the judge cannot tell ours from the reading
        flip = hashlib.sha256(f"{leaf}|{d['i1']}|{d['read']}".encode()).digest()[0] % 2 == 1
        where = ws[min(d["i1"], len(ws) - 1)]
        x0, x1 = column(ws)
        y0, y1 = min(w["box"][1] for w in near), max(w["box"][3] for w in near)
        # the whole width of the column and the line below, where the rest of a broken word stands
        f = f"{work}/spots/{leaf}-{d['i1']}-{hashlib.sha256(d['read'].encode()).hexdigest()[:6]}.webp"
        rows.append({**d, "ref": where["ref"], "word": where["i"], "ours": ours, "boxes": [w["box"] for w in ws[d["i1"]:d["i2"]]],
                     "A": say(d["read"] if flip else ours), "B": say(ours if flip else d["read"]), "ours_is": "B" if flip else "A",
                     "img": os.path.abspath(f), "at": [x0, y0 - 14, x1, y1 + 62]})

    def draw(group):
        with Image.open(f"{work}/pages/{group[0]['leaf']}.avif") as im:
            for r in group:
                picture(im, r["at"], r["img"], 1100)
    by = collections.defaultdict(list)
    for r in rows:
        by[r["leaf"]].append(r)
    with concurrent.futures.ThreadPoolExecutor(min(8, os.cpu_count() or 1)) as ex:
        list(ex.map(draw, by.values()))
    items = [{"id": f"j{k // PER_JUDGE}", "spots": rows[k:k + PER_JUDGE]} for k in range(0, len(rows), PER_JUDGE)]
    save(out, items)
    counts = ", ".join(f"{n}: {sum(n in r['by'] for r in rows)}" for n, _ in named)
    print(f"{len(rows)} differences ({counts}) -> {len(items)} items, {out}")


def report(out, items, verdicts):
    v, rows = load(verdicts), []
    for it in load(items):
        for k, s in enumerate(it["spots"], 1):
            a = v.get(it["id"], {}).get(str(k))
            pick = a["pick"] if a else "none"
            print_is = s["ours"] if pick == s["ours_is"] else s["read"] if pick in "AB" else None
            rows.append({x: s[x] for x in ("ref", "word", "leaf", "boxes", "ours", "read", "by")} | {
                "verdict": "ours" if pick == s["ours_is"] else "read" if pick in "AB" else pick, "print": print_is, "note": a["print"] if a else ""})
    save(out, rows)
    names = sorted({n for r in rows for n in r["by"]})
    n = collections.Counter(r["verdict"] for r in rows)
    text = [f"{len(rows)} differences: the page has the reading {n['read']}, our word {n['ours']}, something else {n['neither']}, unclear {n['unclear']}, no answer {n['none']}", ""]
    for name in names:
        mine = [r for r in rows if name in r["by"]]
        c = collections.Counter(r["verdict"] for r in mine)
        alone = sum(r["verdict"] == "read" and r["by"] == [name] for r in mine)
        text.append(f"{name}: {len(mine)} differences, {c['read']} right (mistakes in our text; {alone} that only it found), {c['ours']} its own misreadings")
    for title, want in (("Mistakes in our text", "read"), ("Neither", "neither"), ("Unclear", "unclear"), ("No answer", "none")):
        some = [r for r in rows if r["verdict"] == want]
        text += ["", f"# {title}: {len(some)}"] + [f"{r['ref']} (page image {r['leaf']}): \"{r['ours']}\" -> \"{r['read']}\"" + (f" | {r['note']}" if r["note"] else "") + f"   [{', '.join(r['by'])}]" for r in some]
    with open(re.sub(r"\.json$", "", out) + ".txt", "w", encoding="utf-8") as f:
        f.write("\n".join(text) + "\n")
    print("\n".join(text[:2 + len(names)]))


def main(argv):
    pos, opt, i = [], {}, 0
    while i < len(argv):
        if argv[i].startswith("--"):
            opt[argv[i][2:]] = argv[i + 1]
            i += 1
        else:
            pos.append(argv[i])
        i += 1
    if len(pos) < 3 or (pos[0] == "compare" and len(pos) < 4) or (pos[0] == "report" and len(pos) != 5):
        raise SystemExit(__doc__)
    cmd, work, out, *rest = pos
    if cmd == "cut":
        cut(work, out, opt)
    elif cmd == "compare":
        compare(work, out, [r.split("=", 1) for r in rest])
    elif cmd == "report":
        report(out, *rest)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
