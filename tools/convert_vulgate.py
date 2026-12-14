#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Convert the Clementine Vulgate Project's .lat files into the JSON the Bible reader loads.

Source text: https://github.com/BibleGet-I-O/Clementine-Vulgate (src/utf8), from the
Clementine Vulgate Project (https://vulsearch.sourceforge.net/), released into the public domain.

usage: python3 tools/convert_vulgate.py <folder of .lat files> <output folder, e.g. bible>

Markup kept in the verse text:  "/" poetry line break, "\\" paragraph break,
"[" and "]" start and end of a poetic or quoted block, "<Name>" speaker or heading label.
"""
import json, os, re, sys

# Vulgate book code, Latin title, English title (Catholic canon order)
BOOKS = [
    ("Gn", "Genesis", "Genesis"), ("Ex", "Exodus", "Exodus"), ("Lv", "Leviticus", "Leviticus"), ("Nm", "Numeri", "Numbers"),
    ("Dt", "Deuteronomium", "Deuteronomy"), ("Jos", "Josue", "Joshua"), ("Jdc", "Judicum", "Judges"), ("Rt", "Ruth", "Ruth"),
    ("1Rg", "Regum I", "1 Samuel"), ("2Rg", "Regum II", "2 Samuel"), ("3Rg", "Regum III", "1 Kings"), ("4Rg", "Regum IV", "2 Kings"),
    ("1Par", "Paralipomenon I", "1 Chronicles"), ("2Par", "Paralipomenon II", "2 Chronicles"), ("Esr", "Esdrae", "Ezra"),
    ("Neh", "Nehemiae", "Nehemiah"), ("Tob", "Tobiae", "Tobit"), ("Jdt", "Judith", "Judith"), ("Est", "Esther", "Esther"),
    ("Job", "Job", "Job"), ("Ps", "Psalmi", "Psalms"), ("Pr", "Proverbia", "Proverbs"), ("Ecl", "Ecclesiastes", "Ecclesiastes"),
    ("Ct", "Canticum Canticorum", "Song of Songs"), ("Sap", "Sapientia", "Wisdom"), ("Sir", "Ecclesiasticus", "Sirach"),
    ("Is", "Isaias", "Isaiah"), ("Jr", "Jeremias", "Jeremiah"), ("Lam", "Lamentationes", "Lamentations"), ("Bar", "Baruch", "Baruch"),
    ("Ez", "Ezechiel", "Ezekiel"), ("Dn", "Daniel", "Daniel"), ("Os", "Osee", "Hosea"), ("Joel", "Joel", "Joel"), ("Am", "Amos", "Amos"),
    ("Abd", "Abdias", "Obadiah"), ("Jon", "Jonas", "Jonah"), ("Mch", "Michaea", "Micah"), ("Nah", "Nahum", "Nahum"),
    ("Hab", "Habacuc", "Habakkuk"), ("Soph", "Sophonias", "Zephaniah"), ("Agg", "Aggaeus", "Haggai"), ("Zach", "Zacharias", "Zechariah"),
    ("Mal", "Malachias", "Malachi"), ("1Mcc", "Machabaeorum I", "1 Maccabees"), ("2Mcc", "Machabaeorum II", "2 Maccabees"),
    ("Mt", "Matthaeus", "Matthew"), ("Mc", "Marcus", "Mark"), ("Lc", "Lucas", "Luke"), ("Jo", "Joannes", "John"),
    ("Act", "Actus Apostolorum", "Acts"), ("Rom", "ad Romanos", "Romans"), ("1Cor", "ad Corinthios I", "1 Corinthians"),
    ("2Cor", "ad Corinthios II", "2 Corinthians"), ("Gal", "ad Galatas", "Galatians"), ("Eph", "ad Ephesios", "Ephesians"),
    ("Phlp", "ad Philippenses", "Philippians"), ("Col", "ad Colossenses", "Colossians"), ("1Thes", "ad Thessalonicenses I", "1 Thessalonians"),
    ("2Thes", "ad Thessalonicenses II", "2 Thessalonians"), ("1Tim", "ad Timotheum I", "1 Timothy"), ("2Tim", "ad Timotheum II", "2 Timothy"),
    ("Tit", "ad Titum", "Titus"), ("Phlm", "ad Philemonem", "Philemon"), ("Hbr", "ad Hebraeos", "Hebrews"), ("Jac", "Jacobi", "James"),
    ("1Ptr", "Petri I", "1 Peter"), ("2Ptr", "Petri II", "2 Peter"), ("1Jo", "Joannis I", "1 John"), ("2Jo", "Joannis II", "2 John"),
    ("3Jo", "Joannis III", "3 John"), ("Jud", "Judae", "Jude"), ("Apc", "Apocalypsis", "Revelation"),
]

def main(src, out):
    os.makedirs(out, exist_ok=True)
    index = []
    for i, (code, la, en) in enumerate(BOOKS):
        with open(os.path.join(src, code + ".lat"), encoding="utf-8") as f:
            raw = f.read()
        # the files store oe as the Windows-1252 byte 0x9C (0x8C for capital); restore it
        raw = raw.replace("\u009c", "œ").replace("\u008c", "Œ").replace("\r", "")
        chapters = []
        for line in raw.split("\n"):
            m = re.match(r"^(\d+):(\d+)\s+(.*)$", line)
            if not m:
                continue
            c, v, text = int(m.group(1)), int(m.group(2)), m.group(3).strip()
            while len(chapters) < c:
                chapters.append([])
            chapters[c - 1].append([v, text])
        slug = code.lower()
        with open(os.path.join(out, slug + ".json"), "w", encoding="utf-8") as f:
            json.dump({"code": code, "id": slug, "la": la, "en": en, "ch": chapters}, f, ensure_ascii=False, separators=(",", ":"))
        index.append({"id": slug, "code": code, "la": la, "en": en, "chapters": len(chapters), "testament": "OT" if i < 46 else "NT"})
    with open(os.path.join(out, "books.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(len(index), "books written to", out)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
