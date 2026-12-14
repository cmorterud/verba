#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Convert the Latin Wikisource EPUB of Augustine's Confessiones (ed. Migne) into JSON.

Underlying text: Aurelius Augustinus, Confessiones, J.-P. Migne, Patrologia Latina
Vol. 32 (Paris, 1841), public domain.
Digital transcription: TEI XML encoding by Ph. Roelli (2013) for Corpus Corporum
(https://www.mlat.uzh.ch/), formatted on Latin Wikisource
(https://la.wikisource.org/wiki/Confessiones_(ed._Migne)) and exported under
CC BY-SA 3.0 / GFDL.

usage: python3 tools/convert_confessions.py <path-to-epub> <output-dir, e.g. confessions>
"""
import html
import json
import os
import re
import sys
import zipfile

ROMAN_BOOKS = [
    "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII",
]

ROMAN_ORDINALS = {
    "PRIMUM": ("I", 1),
    "SECUNDUM": ("II", 2),
    "TERTIUM": ("III", 3),
    "QUARTUM": ("IV", 4),
    "QUINTUM": ("V", 5),
    "SEXTUM": ("VI", 6),
    "SEPTIMUM": ("VII", 7),
    "OCTAVUM": ("VIII", 8),
    "NONUM": ("IX", 9),
    "DECIMUM": ("X", 10),
}


def parse_caput_num(token):
    token = token.strip().rstrip(".")
    if token in ROMAN_ORDINALS:
        return ROMAN_ORDINALS[token]
    vals = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}
    total = 0
    prev = 0
    for ch in reversed(token):
        v = vals[ch]
        total += -v if v < prev else v
        prev = v
    return token, total


def strip_tags(fragment):
    text = re.sub(r"<[^>]+>", "", fragment)
    return html.unescape(text)


def extract_paragraphs(xhtml):
    body_match = re.search(r"<body[^>]*>(.*)</body>", xhtml, re.S)
    body = body_match.group(1) if body_match else xhtml
    raw_ps = re.findall(r"<p[^>]*>(.*?)</p>", body, re.S)
    out = []
    for p in raw_ps:
        plain = strip_tags(p)
        lines = [re.sub(r"\s+", " ", line).strip() for line in plain.splitlines()]
        lines = [line for line in lines if line]
        if not lines:
            continue
        # Some book intro paragraphs have "CAPUT PRIMUM..." merged into the same <p>.
        expanded = []
        for line in lines:
            cap_idx = line.find("CAPUT ")
            if cap_idx > 0:
                before = line[:cap_idx].strip()
                if before:
                    expanded.append(before)
                expanded.append(line[cap_idx:].strip())
            else:
                expanded.append(line)
        out.append(expanded)
    return out


def parse_book(xhtml, book_num):
    paragraphs = extract_paragraphs(xhtml)
    summary_parts = []
    caps = []
    cur_cap = None
    cur_sec = None
    expected_sec = 1

    def flush_sec():
        nonlocal cur_sec
        if cur_sec is not None and cur_cap is not None:
            num, blocks = cur_sec
            cur_cap["secs"].append([num, "\\".join(blocks)])
            cur_sec = None

    for lines in paragraphs:
        # Handle "LIBER ..." header and book summary line(s) before Chapter 1
        if not caps and cur_cap is None:
            if len(lines) == 1 and re.match(r"^LIBER\s+[A-Z\s]+\.?$", lines[0]):
                continue
            if lines[0].startswith("LIBER "):
                lines = [re.sub(r"^LIBER\s+[A-Z]+(?:\s+[A-Z]+)?\.?\s*", "", lines[0]).strip()] + lines[1:]
                lines = [line for line in lines if line]
            cap_pos = next((i for i, line in enumerate(lines) if line.startswith("CAPUT ")), None)
            if cap_pos is None:
                summary_parts.extend(lines)
                continue
            summary_parts.extend(lines[:cap_pos])
            lines = lines[cap_pos:]

        idx = 0
        if lines[0].startswith("CAPUT "):
            flush_sec()
            cap_m = re.match(r"^CAPUT\s+([A-Z]+)\.?\s*(.*)$", lines[0])
            if not cap_m:
                raise ValueError(f"Book {book_num}: unexpected CAPUT line: {lines[0]!r}")
            rom, cap_num = parse_caput_num(cap_m.group(1))
            cur_cap = {
                "n": cap_num,
                "rom": rom,
                "title": cap_m.group(2).strip(),
                "secs": [],
            }
            caps.append(cur_cap)
            idx = 1

        if idx >= len(lines):
            continue

        body_lines = lines[idx:]
        sec_m = re.match(r"^(\d+)\.\s*(.*)$", body_lines[0])
        if sec_m:
            flush_sec()
            sec_num = int(sec_m.group(1))
            if sec_num != expected_sec:
                raise ValueError(
                    f"Book {book_num}: expected section {expected_sec}, got {sec_num}"
                )
            expected_sec += 1
            text = " ".join([sec_m.group(2).strip()] + body_lines[1:]).strip()
            cur_sec = [sec_num, [text]]
        else:
            if cur_sec is None:
                raise ValueError(f"Book {book_num}: orphan paragraph {body_lines!r}")
            text = " ".join(body_lines).strip()
            # Format St. Ambrose's quoted hymn stanzas (Book 9, section 32) as verse lines
            if book_num == 9 and cur_sec[0] == 32 and (
                text.startswith("Deus, creator omnium,")
                or text.startswith("Artus solutos ut quies")
            ):
                # Split capitalized poetic lines while keeping the opening line intact
                verses = re.sub(r"\s+(?=[A-Z])", "/", text)
                text = "[" + verses + "]"
            cur_sec[1].append(text)

    flush_sec()
    summary = " ".join(summary_parts).strip()
    rom_book = ROMAN_BOOKS[book_num - 1]
    return {
        "id": str(book_num),
        "la": f"Liber {rom_book}",
        "en": f"Book {book_num}",
        "summary": summary,
        "caps": caps,
        "sections": expected_sec - 1,
    }


def main(epub_path, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    with zipfile.ZipFile(epub_path) as zf:
        index = []
        for book_num in range(1, 14):
            pattern = re.compile(rf"^OPS/c{book_num + 1}_Confessiones__ed\._Migne__{book_num}_?\.xhtml$")
            matches = [name for name in zf.namelist() if pattern.match(name)]
            if len(matches) != 1:
                raise RuntimeError(f"Book {book_num}: expected 1 XHTML file, found {matches}")
            xhtml = zf.read(matches[0]).decode("utf-8")
            book = parse_book(xhtml, book_num)
            sections = book.pop("sections")
            with open(os.path.join(out_dir, f"{book_num}.json"), "w", encoding="utf-8") as f:
                json.dump(book, f, ensure_ascii=False, separators=(",", ":"))
            index.append({
                "id": book["id"],
                "la": book["la"],
                "en": book["en"],
                "chapters": len(book["caps"]),
                "sections": sections,
            })

    with open(os.path.join(out_dir, "books.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(len(index), "books written to", out_dir)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
