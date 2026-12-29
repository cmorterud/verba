# Bible quotes

Augustine and Aquinas quote the Bible all the time. `find.js` finds those quotations in the
*Confessions*, the *Summa Theologiae* and the *Summa contra Gentiles* and matches each to its
Vulgate verse. `quotes.js` (top folder) draws the label after a quote and the verse it opens.

Nothing it finds is kept in git: `tools/site/build.js` runs it at each build (about 80 seconds),
so a corrected text gets corrected links.

```sh
node tools/quotes/find.js /tmp/quotes   # writes /tmp/quotes/<text>/quotes/<chapter>.json
```

## How a quote is matched

Words are compared with the spelling differences between the printed books taken out
(*coelum* / *caelum*, *charitas* / *caritas*). A quote may drop, add or change a word.

- **The text names the place** (*dicitur Matth. xx, quod…*). The words near the name are matched
  against that chapter only, so two or three words can be enough.
- **It names none.** At least four words must match exactly, three of them in a row, and they must
  be rare enough together not to be chance. A stock phrase found in many verses is left alone.

A doubtful match is left out. A learner can't tell a wrong link from a right one.

## How good it is (December 2026)

About 9,100 links: 340 in the *Confessions*, 7,600 in the *Summa*, 1,200 in the *Contra Gentiles*.

- Claude read 130 random links beside their verses. None pointed to an unrelated verse. A few
  point to one of two Gospels or Psalms with the same words.
- The 1837 *Confessions* prints the editor's own references in the text. Of 171 of them, 139
  (81%) have a link. The rest are mostly loose allusions, or an older Latin translation.
- Augustine quotes far more than is linked: short echoes of a few words are skipped.
