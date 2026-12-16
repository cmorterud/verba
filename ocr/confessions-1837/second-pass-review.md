# Second pass on the 1837 / 1886 Confessions disputes

Read by Claude (Opus 5.5) from the page images of both scans (the Archive's IIIF copies of
`saureliiaugustin00augu` and `saureliiaugustin0000carh`), after Claude Haiku 5.5's first pass.
Every reading is logged in `sources/confessions-1837/corrections.json` with
`by: "Claude (read from the page image)"`.

## Haiku's 223 switches to the 1886 reading

All 223 were checked against both crops. None overturned. One of Haiku's confirmations of the 1837
OCR was wrong and is fixed: leaf 45 `custo.` is the first half of *custo-diebam* (the hyphen was
read as a period); it now reads `custodiebam`, and the second half `diebam` reads as empty.

## The disputes Haiku left open

461 open disputes (the 460 Haiku left, plus one on leaf 129, *liberum voluntatis arbitrium*, that
was counted as covered because its box overlapped Haiku's `retCtum` → `rectum` on the next line):

- 442 resolved and logged (559 entries; some disputes cover several OCR words).
- 18 need no entry: the 1837 OCR already has the word right and the cross-check just didn't pair
  it (verse references), or the 1886 OCR read a speck where the 1837 page has nothing.
- 1 truly ambiguous, decided by Cody (2026-12-16) as *monstrosius*:
  - leaf 140 (`monsíruosius,`): one damaged letter between *r* and *s*, the same on both
    printings (same plate). It reads *monstrosius* or *monstrusius*; the site's current text has
    *monstruosius*.

Headings (LIBER, chapter and page numbers) are left out of the log: the word list skips them.

## The 64 Book 1 readings that didn't carry over

All 64 checked on the 1837 page. 17 were the same spots as open disputes (above). Of the other 47,
36 need nothing (the 1837 OCR already reads them right, mostly words the 1886 OCR ran together),
and 11 are logged, including the running heads `AUGUST.` / `CONFESS.`, *ominem* on leaf 43
(Augustine's example of a word said without the aspirate; the OCR split it `o / mine / m`), and a
wrong automatic split `placitatene at` → `placita teneat`.

After this pass, `build_words.js` matches every correction but one that was already unmatched
before (leaf 32 `disti`).
