# Bible quotes

Augustine and Aquinas quote the Bible all the time. `find.js` finds those quotations in the
*Confessions*, Aquinas's talks, the *Summa Theologiae* and the *Summa contra Gentiles* and matches each to its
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
  against that chapter only, so two or three words can be enough if they are rare ones.
- **It names none.** At least four words must match exactly, three of them in a row, and they must
  be rare enough together not to be chance. A stock phrase found in many verses is left alone.
  In Aquinas the words must also be rare in Aquinas: *non solum … sed etiam ex* is his own everyday
  phrase, not Romans 9:24. A few such phrases that still passed are listed in `NOT_QUOTES`.

A doubtful match is left out. A learner can't tell a wrong link from a right one.

## Labels corrected by hand

`checked.json` lists the labels that were read beside their verse and were wrong: where (`at`), the
quoted words (`says`), the verse the program found (`was`), and the right verse (`verse`, or `null` for
no quote). Where the text names a place and that verse does say it, the label goes there, even if
another book has it in closer words (*Levit. xix, Sancti eritis*: Leviticus, not 1 Peter).

Where a text is printed with quotation marks (the talks), the label stands at the closing one.

The talks on the Hail Mary, the Our Father and the Creed have 547 labels. Claude read them all (2027-01-01): six were wrong.
The talk on the Ten Commandments has 452. Claude read them all (2027-01-02), and ten entries in `checked.json` came of it.

If a correction to a text changes the quoted words, `tests/quotes.test.js` says which entry to copy again.

## How good it is (December 2026)

About 8,800 links: 330 in the *Confessions*, 7,300 in the *Summa*, 1,200 in the *Contra Gentiles*.

- Claude read about 140 random links in the *Confessions* and the *Summa* beside their verses, and
  they looked right. A wider check then found wrong ones among the weakest matches: about 100
  everyday phrases of Aquinas taken for quotes, and some two-word matches in a named chapter. The
  rules above were tightened to leave those out.
- After that, Claude read 48 of the weakest links left in the *Summa*. One pointed to the verse
  next to the right one. Strong matches are safer than these.
- The 1837 *Confessions* prints the editor's own references in the text. Of 170 of them, 133
  (78%) have a link. The rest are mostly loose allusions, or an older Latin translation.
- Augustine quotes far more than is linked: short echoes of a few words are skipped.
- Claude then read all 2,401 links the program made where it saw no chapter named. 29 (1.2%) were wrong:
  6 were no quote, and 23 had the wrong verse. 27 more gave the same words from another book than the one
  the text names. All are corrected in `checked.json`.
- Claude read the other 6,400 or so as well, where the text names the chapter. 21 (0.3%) needed
  correcting: 16 pointed to the wrong verse, most often a near neighbor, and 5 gave the same words from
  another place than the one meant. Long quotes were read against their reference, short and loose ones
  against the verse's own words.
