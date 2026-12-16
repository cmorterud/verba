# Review of the Vulgate cross-check disputes

Read from the page images of both 1914 Hetzenauer scans (the Archive's IIIF copies of
`bibliasacravulga00helzuoft`, the first pass, and `biblia_sacra_vulgatae_etitionis_1914`, the
cross-check copy), the same way as the 1837 Confessions disputes. Every reading is logged in
`sources/vulgate/corrections.json` with who read it in `by`. The site's Vulgate text
(`bible/*.json`) is not changed by this.

## What was reviewed

`ocr/vulgate-1914b/crosscheck.json` lists 32,092 places where the two scans' OCR disagree.
This review covers the 7,297 small ones (not headings or large gaps) where the site's current
text sides with the second scan (2,490) or with neither scan (4,807). Those are the places
where the first pass is most likely wrong. Not reviewed: the 14,600 where the current text
agrees with the first scan, and the 10,112 with no current text to compare (headings, margin
notes, footnotes).

## How

1. **First pass, Claude Haiku 5.5**, on all 7,132 disputes where both scans have a word. Each
   item showed scan A's line with the word boxed and the same line from scan B, plus both OCR
   readings; the current transcription was not shown. Spot-checked first on 50 spots with
   known answers: right on all of them once the rules covered raised reference letters
   (ᵃcreavit → creavit), words hyphenated across lines, and margin notes.
2. **Sorting.** 5,116 of Haiku's changes agree letter for letter with the current
   transcription (ligatures æ/œ kept distinct), so two independent sources back them. They
   were kept as Haiku's readings; 20 picked at random were checked by Claude Opus 5.5 on the
   page images and all were right. 308 places where Haiku kept the first scan's OCR, and the
   current text differs only by the transcription's own spelling (nuncios / nuntios), were
   kept too.
3. **Second pass, Claude Opus 5.5**, on the other 1,873: Haiku's unclear ones (434), readings
   that didn't fit the OCR word boxes (217), changes the current text doesn't back (1,046),
   confirmations where the current text sides with the second scan, and the 165 words only
   the first scan has. Opus agreed with Haiku 1,048 times and corrected 781. Most corrections
   were word-box mix-ups in margin notes, hyphenated words Haiku left unfinished, and æ/œ.
4. The 44 Opus left ambiguous were settled from full-width crops of both scans, except one.

## Results

- 7,296 disputes resolved: 9,790 entries in `corrections.json` (one per OCR word box), of which
  7,938 change the OCR reading and 1,852 confirm it.
- Credit: 8,004 entries by Claude Haiku 5.5 (1,048 of them checked by Opus, noted), 1,786 by
  Claude Opus 5.5.
- Rebuilt locally with `build_words.js`: 9,677 corrections apply. Words the engine can't parse
  went from 31,842 to 26,699, and low-confidence flags from 24,993 to 19,803. 69 corrections
  fall on words OCR marked as headings, which can't take corrections (same as the Confessions);
  42 are confirmations that need no change.
- `words.json` is not committed (it lives in the GitHub Release); the next Vulgate OCR run, or
  `ocr.yml` dispatched with `sources=vulgate`, rebuilds it with these corrections.

## Left for Cody

- **Ps 27:1, leaf 523**: both copies print *clamaho,* with what looks like an h (A clean, B
  blotted), where the Latin is *clamabo*. A broken b, or a misprint? Not logged until decided.
  Crop: `vulgate-review/ps27-1-clamaho.jpg` in the project files.

## Worth knowing

- **Scan A is torn on leaves 511-512 (Psalms 4-7).** Pieces of another page lie over the text.
  For those 14 spots the reading comes from scan B (same printing), and the words on the
  overlying scrap are read as empty.
- **Margin note glued to a main-text word.** In 34 places the first scan's OCR made one word
  of a margin note and the first word of the next verse ("veriInterrogate"). The reading keeps
  both as two words ("veritate Interrogate") so the verse word isn't lost.
- Running heads, page numbers and italic footnote verse numbers inside a box are kept as
  printed; raised reference letters and raised verse numbers are dropped.
