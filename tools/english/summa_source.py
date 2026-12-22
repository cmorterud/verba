#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The sources of the English beside the Summa (see README.md here): the transcription, the scanned printings of
1913-1929 it is held to, and the reading of each into articles. Used by build_summa.py and compare_summa.py."""
import hashlib, json, os, re, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ORD = ("FIRST SECOND THIRD FOURTH FIFTH SIXTH SEVENTH EIGHTH NINTH TENTH ELEVENTH TWELFTH THIRTEENTH FOURTEENTH "
       "FIFTEENTH SIXTEENTH SEVENTEENTH EIGHTEENTH").split()
# part -> (archive.org item, file, SHA-256)
TEXTS = {
    "ia": ("summatheologicap17611gut", "17611.txt", "42c63460f754e61caeaf551d15142064fdafa597f682f220f3835f350ecf9630"),
    "iaiiae": ("summatheologicap17897gut", "17897.txt", "0f4dd4447dc604fe18f5d4b308b4c2458103263dc7fa3f07b6b05c744d2c4f76"),
    "iiaiiae": ("summatheologicap18755gut", "18755-8.txt", "28bb30f1b07d4ef0219192cd7b6160745d7ea5b2cce46ad3f26cac757fd8bdd5"),
    "iiia": ("summatheologicap19950gut", "19950.txt", "3730bef6765fe6b9ea927ade376614a282638ccb3c43e4260cc636b0eefde28a"),
}
# The printed volumes: (part, first question, last, year, [scans of that printing or of later impressions from the
# same setting of type]). The first scan is the one whose title page README.md links.
VOLUMES = [
    ("ia", 1, 26, 1920, ["summatheologicao011thom", "summatheologic01thom", "summatheologi01thom"]),
    ("ia", 27, 49, 1921, ["summatheologicao0002unse", "summatheologicao0002thom", "summatheologi02thom"]),
    ("ia", 50, 74, 1922, ["summatheologicao0003unse", "summatheologicao0003thom", "summatheologi03thom", "summatheologicao003thom", "summatheologica03thom"]),
    ("ia", 75, 102, 1922, ["summatheologicao0004thom", "summatheologicao04thom", "summatheologicao004thom", "summatheologi04thom", "thesummatheologi04thomuoft"]),
    ("ia", 103, 119, 1922, ["summatheologicao0005thom", "p1summatheologicao05thomuoft", "summatheologicao05thomuoft", "summatheologicao05thom", "summatheologic05thom"]),
    ("iaiiae", 1, 48, 1927, ["summatheologicao0006thom", "summatheologicao0006fath", "in.ernet.dli.2015.52352", "thesummatheologi01thomuoft", "thesummatheologi05thomuoft"]),
    ("iaiiae", 49, 89, 1927, ["summatheologicao0007thom", "summatheologica07thomuoft", "summatheologicao0007fath"]),
    ("iaiiae", 90, 114, 1915, ["summatheologi08thom", "summatheologicao0008fath"]),
    ("iiaiiae", 1, 46, 1917, ["summatheologi09thom", "summatheologicao09thomuoft", "summatheologicao221thom", "in.ernet.dli.2015.188904"]),
    ("iiaiiae", 47, 79, 1929, ["summatheologicao0010thom", "summatheologicao0000vari_s9x1", "thesummatheologi10aquiuoft"]),
    ("iiaiiae", 80, 100, 1922, ["summatheologicao0000stth", "summatheologicao223thom", "summatheologicao11thomuoft", "summatheologi11thom", "in.ernet.dli.2015.188676"]),
    ("iiaiiae", 101, 140, 1922, ["summatheologicao12thomuoft", "summatheologicao0012thom", "summatheologicao224thom", "summatheologic12thom", "summatheologi12thom"]),
    ("iiaiiae", 141, 170, 1921, ["summatheologicas0000stth_p8v6", "summatheologicao0013thom", "summatheologi13thom", "summatheologicao225thom", "summatheologicao13thomuoft"]),
    ("iiaiiae", 171, 189, 1922, ["summatheologicas0000stth", "summatheologicao0000thom_v3w8", "sumatheologicaof0014unse", "summatheologi14thom", "summatheologicao226thom"]),
    ("iiia", 1, 26, 1913, ["bwb_S0-BMB-880", "summatheologicao31thom", "summatheologicao0000aqui_m2m9", "summatheologicao15thomuoft", "summatheologi15thom"]),
    ("iiia", 27, 59, 1914, ["summatheologicao00thomuoft", "bwb_S0-BMB-670", "summatheologicao0000unse_j3x3", "summatheologicao16thomuoft", "summatheologic16thom"]),
    ("iiia", 60, 83, 1914, ["summatheologicao17thomuoft", "summatheologicao0000unse_y9e9", "summatheologicao0017thom", "summatheologi17thom", "summatheologicao33thom"]),
    ("iiia", 84, 90, 1917, ["summatheologicao18thomuoft", "bwb_S0-BMB-669", "summatheologi18thom", "summatheologicao34thom"]),
    ("suppl", 1, 33, 1917, ["summatheologicao18thomuoft", "bwb_S0-BMB-669", "summatheologi18thom", "summatheologicao34thom"]),
    ("suppl", 34, 68, 1922, ["bwb_S0-BMB-667", "summatheologicao0019thom_h4n7", "summatheologicao19thomuoft", "summatheologi19thom", "summatheologicao35thom", "summatheologicao0019thom"]),
    ("suppl", 69, 86, 1921, ["summatheologi20thom", "summatheologicao0020thom_q5p9", "summatheologicao0020thom", "summatheologicao36thom", "summatheologicao20thomuoft", "bwb_S0-BMB-665"]),
    ("suppl", 87, 99, 1922, ["summatheologicao0000unse_f4n0", "bwb_S0-BMB-668", "summatheologicao0021thom", "summatheologicao37thom", "summatheologi21thom", "sumatheologicaof0021unse"]),
]
# Of these, the scans whose title page or its back prints no year before 1931: undated impressions, and reprints of 1941
# and 1942. They helped to settle what the OCR misreads, but a word or a reference that only they have is not proved.
NOT_PROOF = set("""summatheologic01thom summatheologi01thom summatheologi02thom summatheologi03thom summatheologicao003thom
    summatheologica03thom summatheologicao04thom summatheologicao004thom summatheologi04thom thesummatheologi04thomuoft
    summatheologicao05thomuoft summatheologicao05thom in.ernet.dli.2015.52352 thesummatheologi05thomuoft
    summatheologicao0007fath in.ernet.dli.2015.188904 summatheologicao223thom summatheologicao11thomuoft summatheologi11thom
    summatheologicao224thom summatheologicao0013thom summatheologicao225thom summatheologicao13thomuoft summatheologi14thom
    summatheologicao226thom bwb_S0-BMB-670""".split())


def proof(vol): return [item for item in vol[4] if item not in NOT_PROOF]


def fetched(d, item, name, sha=None):
    f = os.path.join(d, name)
    os.makedirs(d, exist_ok=True)
    if not os.path.exists(f): urllib.request.urlretrieve(f"https://archive.org/download/{item}/{name}", f)
    if sha:
        with open(f, "rb") as h:
            if hashlib.sha256(h.read()).hexdigest() != sha: sys.exit(f"{name} is not the file this was made from")
    return f


def scan_text(d, item):
    with open(fetched(d, item, item + "_djvu.txt"), encoding="utf8", errors="replace") as f: return f.read()


def transcription(d, part):
    """{ (question, article): [(section, English), ...] }, as transcribed. The sections have the names the Latin's
    have: o1 (an objection), sc (On the contrary), r (I answer that), ad1 (a reply)."""
    item, name, sha = TEXTS[part]
    with open(fetched(d, item, name, sha), encoding="latin-1") as f: t = f.read().replace("\r", "")
    whole = t
    if part == "iaiiae":
        t = t.replace("\nOF MAN'S LAST END\n(", "\nQUESTION 1\n\nOF MAN'S LAST END\n(", 1)
        t = t.replace("\nQUESTION 23\n\nWhether", "\nFIRST ARTICLE\n\nWhether", 1)
    if part == "ia": t = t.replace("\nON FATE\n(In Four", "\nQUESTION 116\n\nON FATE\n(In Four", 1)
    if part == "iiaiiae": t = t.replace("\nOF MAN'S VARIOUS DUTIES AND STATES IN GENERAL\n(", "\nQUESTION 183\n\nOF MAN'S VARIOUS DUTIES AND STATES IN GENERAL\n(", 1)
    # (the transcription lacks these headings)
    t = t[t.index("\nQUESTION 1\n"):]
    t = t[:re.search(r"\n(\*\*\* ?END OF TH|End of (the )?Project Gutenberg)", t).start()]
    out, q = {}, 0
    if "\nPROLOGUE\n" in whole:
        p = whole[whole.rindex("\nPROLOGUE\n") + 10:]
        out[0, 0] = [("i", "\n".join(re.sub(r"\s+", " ", y).strip() for y in re.split(r"\n_{10,}\n|\nTREATISE|\nQUESTION", p)[0].split("\n\n") if y.strip()))]
    for num, body in zip(*[iter(re.split(r"\nQUESTION (\d+)\n", t)[1:])] * 2):
        q += 1
        if int(num) != q: sys.exit(f"{part}: question {q} is headed {num}")
        arts = re.split(r"\n(?:([A-Z]+) )?ARTICLE(?: \[[^\]]*\])?\n", body)
        head = [re.sub(r"\s+", " ", y).strip() for y in re.split(r"\n\s*\n", re.split(r"\n_{10,}\n", arts[0] if len(arts) > 1 else body[:re.search("\nWhether|\nObj", body).start()])[0])]
        head = [y for y in head if y and not re.match(r"[^a-z]{4,}(\(|\[|$)", y)]    # (without the question's title)
        if head: out[q, 0] = [("i", "\n".join(head))]
        if len(arts) == 1: arts = [body[:body.index("\nObj")], None, body[body.index("\nObj"):]]    # one article, no heading
        for n, (name, x) in enumerate(zip(arts[1::2], arts[2::2]), 1):
            if name and ORD.index(name) + 1 != n and (part, q, n) not in (("iiaiiae", 19, 7), ("iiaiiae", 19, 8)): sys.exit(f"{part} {q}: article {n} is headed {name}")
            x = re.split(r"\n_{10,}\n", x)[0]
            secs, k = [], None
            for y in re.split(r"\n\s*\n", x):
                y = re.sub(r"\s+", " ", y).strip()
                if not y: continue
                m = re.match(r"Obj(?:ection|\.) \[?(\d+)\]?[:.] ", y)
                r = re.match(r"Repl(?:y|ies) (?:to )?Obj(?:ection|\.) ?(\d+)(?: and (\d+))?\b", y)
                if m: k = "o" + m[1]
                elif r: k = "ad" + r[1] + ("+" + r[2] if r[2] else "")
                elif re.match("_?On the contrary", y): k = "sc"
                elif re.match("_?I answer", y): k = "r"
                elif secs and len(y) < 160 and (t := re.search(r"[Rr]epl(?:y|ies) to the (First|Second|Third|Fourth|Fifth)(?: and (Second|Third|Fourth))?\b", y)):
                    k = "ad" + "+".join(str(ORD.index(w.upper()) + 1) for w in t.groups() if w)
                elif k is None: continue    # the title, and a translator's note to it
                else: secs[-1] = (secs[-1][0], secs[-1][1] + "\n" + y); continue
                secs.append((k, y))
            out[q, n] = secs
    return out


def put_right(t, fixes, at):
    """the section with its corrections; each is looked for in the text as transcribed"""
    edits = []
    for old, new in fixes:
        if t.count(old) != 1: raise ValueError(f"nothing to correct at {at}: {old}")
        i, a, b = t.index(old), 0, 0
        while a < min(len(old), len(new)) and old[a] == new[a]: a += 1
        while b < min(len(old), len(new)) - a and old[-1 - b] == new[-1 - b]: b += 1
        edits.append((i + a, i + len(old) - b, new[a:len(new) - b]))
    for a, b, new in sorted(edits, reverse=True): t = t[:a] + new + t[b:]
    return t


# The corrections, in the order they are made: each file's are looked for in the text as the one before leaves it.
CORRECTIONS = ["summa-corrections.json", "summa-by-hand.json", "summa-references.json"]


def corrections():
    """[{section: [[old, new], ...]}, ...], one for each file"""
    out = []
    for name in CORRECTIONS:
        with open(os.path.join(HERE, name), encoding="utf8") as f: out.append(json.load(f))
    return out


def put_all_right(t, fixes, at):
    """the section with all its corrections, which are taken out of fixes. "at#2" is for the second section of that name"""
    for f in fixes:
        t = put_right(t, f.pop(at, []), at)
        if at + "#2" in f: f[at] = f.pop(at + "#2")
    return t
