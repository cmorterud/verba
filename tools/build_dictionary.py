#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Build data.json (the dictionary the site loads) from William Whitaker's WORDS data files.

Source: https://github.com/mk270/whitakers-words (DICTLINE.GEN, INFLECTS.LAT, UNIQUES.LAT, ADDONS.LAT).
usage: python3 tools/build_dictionary.py <whitakers-words folder> [output, default data.json]
"""
import json, re, sys
src = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else "data.json"
def lines(fn):
    with open(f"{src}/{fn}", encoding="latin-1") as f:
        for l in f:
            yield l.rstrip("\r\n")
def dictline(l):
    stems = [l[i*19:(i+1)*19].strip() for i in range(4)]
    rest = l[76:].split()
    pos = rest[0]
    # find flags: 5 single-char tokens followed by meaning
    i = 1 + {"N":4,"PRON":3,"PACK":3,"ADJ":3,"NUM":4,"V":3,"ADV":1,"PREP":1}.get(pos,0)
    # attrs between
    attrs = rest[1:i]
    flags = rest[i:i+5]
    meaning = l[76:]
    # meaning = text after the 5 flags
    m = re.match(r"\s*\S+(\s+\S+){%d}\s+([A-Z]\s+){5}(.*)$" % (len(attrs)), l[76:])
    if m: meaning = m.group(3).strip()
    else: meaning = " ".join(rest[i+5:])
    return [[s for s in stems], pos, attrs, "".join(flags), meaning]
def inflect(l):
    t = l.split("--")[0].split()
    age, freq = t[-2], t[-1]
    t = t[:-2]
    # t ends with key len [ending]
    if t[-1].isdigit() and t[-1]=="0":
        key, ln, end = t[-2], 0, ""
        attrs = t[1:-2]
    else:
        end = t[-1]; ln = int(t[-2]); key = t[-3]; attrs = t[1:-3]
        assert len(end)==ln, l
    return [t[0], attrs, int(key), end, age+freq]
entries = []
for l in lines("DICTLINE.GEN"):
    if not l.strip() or l.startswith("--"): continue
    entries.append(dictline(l))
# lines whose meaning starts with "|" continue the previous entry's meaning
merged = []
for e in entries:
    if e[4].startswith("|") and merged and merged[-1][0] == e[0] and merged[-1][1] == e[1]:
        merged[-1][4] = (merged[-1][4] + " " + e[4].lstrip("|")).strip()
    else:
        if e[4].startswith("|"): e[4] = e[4].lstrip("|")
        merged.append(e)
entries = merged
# corrections kept in this repository (tools/corrections.json)
import os
corr_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "corrections.json")
if os.path.exists(corr_path):
    applied = 0
    ranked = []  # (entry, points): "rank" in a correction, a bonus engine.js adds to the entry's score
    for c in json.load(open(corr_path, encoding="utf-8"))["corrections"]:
        m, st = c["match"], c["set"]
        hits = [e for e in entries if e[0][0] == m["stem"] and e[1] == m["pos"] and e[4].startswith(m.get("mean_starts", "")) and ("kind" not in m or e[2][2] == m["kind"])]
        if not hits:
            print("warning: correction matched nothing:", m)
        for e in hits:
            if "freq" in st:
                e[3] = e[3][:3] + st["freq"] + e[3][4:]
            if "mean" in st:
                e[4] = st["mean"]
            if "also" in st:  # a second common sense shown beside the first ("by / from")
                while len(e) < 5: e.append("")
                e[5:] = [st["also"]]
            if "rank" in st:
                ranked.append((e, st["rank"]))
            applied += 1
    print(applied, "corrections applied")
# esse (added in code by Whitaker's makedict)
entries.append([["s","","fu","fut"],"V",["5","1","TO_BE"],"XXXAX","be; exist; (also used to form some passive verb tenses)"])
infl = []
for l in lines("INFLECTS.LAT"):
    if not l.split("--")[0].strip(): continue
    infl.append(inflect(l))
uniq = []
L = [l for l in lines("UNIQUES.LAT") if l.strip() and not l.startswith("--")]
for i in range(0, len(L)-2, 3):
    t = L[i+1].split()
    uniq.append([L[i].strip(), t[0], t[1:-5], "".join(t[-5:]), L[i+2].strip()])
# PREFIX / SUFFIX add-ons: header line, then attributes line, then meaning
pre, suf = [], []
A = [l for l in lines("ADDONS.LAT") if l.strip() and not l.startswith("--")]
for i, l in enumerate(A):
    t = l.split()
    if t[0] in ("PREFIX", "SUFFIX") and i + 2 < len(A):
        text = t[1]; conn = t[2] if len(t) > 2 else ""
        attrs = A[i+1].split("--")[0].split()
        mean = A[i+2].strip()
        if t[0] == "PREFIX":
            if attrs[0] == "PACK": continue
            pre.append([text, conn, attrs[0], attrs[1], mean])
        else:
            suf.append([text, conn, attrs, mean])
# readings Whitaker's data lacks (tools/corrections.json "add"): whole dictionary lines,
# inflection lines and unique forms in Whitaker's own formats, appended so no entry moves
if os.path.exists(corr_path):
    C = json.load(open(corr_path, encoding="utf-8"))
    for a in C.get("add", []):
        if "dictline" in a:
            entries.append(dictline(a["dictline"]))
            if "rank" in a: ranked.append((entries[-1], a["rank"]))  # a rank for an added reading too
            if "also" in a: entries[-1][5:] = [a["also"]]  # and a second common sense
        if "inflection" in a: infl.append(inflect(a["inflection"]))
        if "unique" in a:
            form, attrs, mean = a["unique"]
            t = attrs.split()
            uniq.append([form, t[0], t[1:-5], "".join(t[-5:]), mean])
    print(len(C.get("add", [])), "additions")
# "names": Bible names by declension; one the dictionary has is marked, the rest are appended
names = []
NOM = {"1 1": "a", "1 7": "es", "1 8": "as", "2 1": "us", "2 2": "um"}
if os.path.exists(corr_path):
    for decl, listed in C.get("names", {}).items():
        which, var, gender, kind = decl.split()
        for item in listed.split():
            name, _, english = item.partition("=")
            nom, _, stem = name.partition("/")
            end = NOM.get(which + " " + var, "")
            assert nom.endswith(end), item
            if end: stems = [nom[:-len(end)]] * 2 + ["", ""]
            else: stems = [nom, stem, "", ""]
            have = [i for i, e in enumerate(entries) if e[0] == stems and e[1] == "N" and (e[2][:2] == [which, var] or (which + var, e[2][1]) == ("11", "6"))]
            if not have:
                have = [len(entries)]
                entries.append([stems, "N", [which, var, gender, kind], "EEXCE", (english or nom) + " (a name in the Bible);"])
            names += have
    print(len(names), "names")
rank = {}
if os.path.exists(corr_path):
    pos_of = {id(e): i for i, e in enumerate(entries)}
    rank = {str(pos_of[id(e)]): pts for e, pts in ranked}
# "yields": {entry: [[entries it yields to], [forms it holds for], points]}, read by Engine.prototype.analyze
yields = {}
if os.path.exists(corr_path):
    def find(m):
        hits = [i for i, e in enumerate(entries) if e[0][0] == m["stem"] and e[1] == m["pos"] and e[4].startswith(m.get("mean_starts", "")) and ("attrs" not in m or " ".join(e[2]) == m["attrs"])]
        if not hits: print("warning: yields matched nothing:", m)
        return hits
    for y in C.get("yields", []):
        to = sorted({i for m in y.get("to", []) for i in find(m)})
        for i in find(y["word"]):
            yields.setdefault(str(i), []).append([[t for t in to if t != i], [f.replace("v", "u").replace("j", "i") for f in y.get("forms", [])], y.get("by", 0)])
json.dump({"e":entries,"i":infl,"u":uniq,"pre":pre,"suf":suf,"r":rank,"y":yields,"n":names}, open(OUT,"w"), separators=(",",":"), ensure_ascii=False)
print(len(entries), "entries,", len(infl), "inflections,", len(uniq), "unique forms ->", OUT)
