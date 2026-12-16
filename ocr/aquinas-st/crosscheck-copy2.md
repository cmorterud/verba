## Cross-check: aquinas-st vs aquinas-st-copy2

| tomus | pages A | pages B | pages paired | words compared | agree | differ |
|---|---|---|---|---|---|---|
| 4 | 531 | 539 | 515 | 457915 | 96.8% | 14641 |
| 5 | 599 | 584 | 577 | 535693 | 79.6% | 109089 |
| 6 | 487 | 491 | 468 | 362378 | 94.6% | 19650 |
| 7 | 375 | 379 | 357 | 287276 | 95.5% | 12861 |
| 8 | 467 | 463 | 443 | 360797 | 93.9% | 22169 |
| 11 | 615 | 615 | 599 | 503442 | 93.0% | 35011 |
| 12 | 727 | 727 | 705 | 698010 | 92.0% | 56059 |

A = `aquinas-st` (University of Toronto copies), B = `aquinas-st-copy2` (other scanned copies of the same Leonine volumes; see `sources/aquinas-st-copy2/scan-manifest.json`). Made by `tools/aquinas/compare_copies.py`; every disagreement, with both readings, both leaves and both word boxes, is in `crosscheck-copy2.json.gz`. Marginal notes are left out. Where both copies' OCR agrees, a misreading would have to happen the same way twice; where they disagree, one of them is wrong and a person should look at the page images. Tomus V's second copy (`operaomniaiussui5thom`) is a weaker scan, so its disagreements are mostly that copy's errors; another copy exists (`sanctithomaeaqui0005unse`, 1889). No second copy of tomi IX and X was found.
