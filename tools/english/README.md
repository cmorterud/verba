# The English beside the Vulgate

`bible/en/<book>.json` holds the Douay-Rheims Bible in Bishop Challoner's revision (1749-1752), one English verse for each of the 35,809 Latin verses. It was translated from the Vulgate, so it follows the Latin closely. The reader shows it only when asked.

```sh
python3 -I tools/english/build_douay.py          # bible/en/, from the source below
python3 -I tools/english/compare_scan.py         # against four printed Bibles
python3 -I tools/english/check_alignment.py      # finds English that may stand beside the wrong Latin verse
```

## Where the text comes from

- File: <https://archive.org/download/thebibledouayrhe08300gut/8300.txt>, SHA-256 `f160107f12cff3546801b94981f28bf55841c2cc40a9f0f78b5d28d1712b5f91`. The build stops if the file changes.
- It is Project Gutenberg's etext 8300, "The Bible, Douay-Rheims, Complete, The Challoner Revision" (2004), a volunteers' transcription.
- **The file names no printed edition.** Its terms say that the works it is made from are in the public domain in the United States, and that the text may be used freely without its name, which is a trademark. The site's pages don't use the name, and none of the file's own header, notes or licence text is copied.

## Why it is in the public domain

The translation is from 1582-1610 and the revision from 1749-1752. As the file names no edition, `compare_scan.py` checks the text itself against printed Bibles whose scans are at the Internet Archive:

| Printing | Words in the same place | Verses that match by 90% or more |
|---|---|---|
| [P.J. Kenedy & Sons, New York](https://archive.org/details/theholybibletran00unknuoft), copyright 1914 | 97.5% | 95.5% |
| [John Murphy Company, Baltimore, 1914](https://archive.org/details/holybibletransla00balt) | 96.5% | 87.8% |
| [John Murphy Company, Baltimore, 1914](https://archive.org/details/holybibletransl00balt), a second scan | 93.4% | 81.5% |
| [Patrick Donahoe, Boston, 1858](https://archive.org/details/holybibletransla00bost) | 94.2% | 81.3% |

The scans' text is raw OCR, so its misreadings count against the match. Everything published in the United States before 1931 is out of copyright there. The Kenedy printing carries the 1914 copyright notice of the Murphy edition it reprints and no date of its own.

## What is changed

- **Numbering.** Slips in the transcription's verse numbers are repaired, and `MAP` in `build_douay.py` moves the English where the 1914 Vulgate divides a chapter otherwise.
- **`from_scan.json`**: 47 verses that the transcription lacks or cuts short (2 Paralipomenon 32, Job 25 and eight single verses), read on the pages of the Kenedy printing. It lists the scan's pages.
- **`corrections.json`**: typing slips in 751 verses, such as "cursh" for "crush" (Genesis 3:15) and "Sabbath" for "Sabaoth" (Romans 9:29). Most are places where all four printings agree on another word (`compare_scan.py --fixes`). The rest are plain misspellings, and slips that three printings show, picked by hand.

Challoner's notes, the chapter summaries and the book introductions are left out. Smaller slips may remain where the scans don't agree.

# The English beside the Confessions

`confessions/en/<book>.json` holds E. B. Pusey's translation (1838), one piece of English for each of the 453 numbered sections of the Latin. It keeps close to the Latin's wording. The reader shows it only when asked.

```sh
python3 -I tools/english/build_confessions.py      # confessions/en/, from the source below
python3 -I tools/english/compare_confessions.py    # against six scanned printings, and their section numbers
```

## Where the text comes from

- File: <https://archive.org/download/theconfessionsof03296gut/tcosa10.txt>, SHA-256 `d2eaa086a13ebbfe06688646ce6c755c5787195579424b9dafc255f2bdf61ba5`. The build stops if the file changes.
- It is Project Gutenberg's etext 3296, *The Confessions of Saint Augustine*, edition 10, first posted on 19 March 2001 (file `tcosa10.txt`). The link is to the Internet Archive's copy, [item `theconfessionsof03296gut`](https://archive.org/details/theconfessionsof03296gut), downloaded on 22 December 2026.
- The file says where it comes from: "This etext was prepared by Robert S. Munday [...] from the 1921 Chatto & Windus edition", and, over the text, "Translated by Edward Bouverie Pusey". No scan of that 1921 edition was looked at. The text was checked against the first edition and later printings instead (below).
- The site's pages don't use Project Gutenberg's name, and none of the file's own header, notes or licence text is copied.

## Why it is in the public domain

1. **The translation was published in 1838.** The [title page of the first edition](https://iiif.archive.org/iiif/confessionsofsau00auguuoft$9/full/1200,/0/default.jpg) (leaf 9 of the [University of Toronto's copy](https://archive.org/details/confessionsofsau00auguuoft)) reads: "The Confessions of S. Augustine. Revised from a former translation, by the Rev. E. B. Pusey, D.D. With illustrations from S. Augustine himself. Oxford, John Henry Parker; J. G. and F. Rivington, London. MDCCCXXXVIII." His preface is signed "E. B. P. Oxford, Feast of St. Bartholomew. 1838."
2. **Its copyright has run out.** In the United States, everything published before 1931 is out of copyright. Where copyright lasts for the author's life and 70 years more, as in Britain and the European Union, it ended long ago: Pusey died in 1882. The 1921 edition the transcription was made from is older than 1931 too.
3. **The text here is that translation, not a later one.** `compare_confessions.py` checks it word by word against scans at the Internet Archive:

| Printing | Words in the same place |
|---|---|
| [J. H. Parker, Oxford, 1838](https://archive.org/details/confessionsofsau00auguuoft), the first edition | 98.7% |
| [the same](https://archive.org/details/ofsau00auguconfessionsrich), a second scan (it has title pages of 1838 and 1842) | 98.4% |
| [the same](https://archive.org/details/confessionsofsau01augu), a third scan | 97.3% |
| [J. H. Parker, Oxford, 1853](https://archive.org/details/confessionssaug02augugoog) | 95.2% |
| [James Parker, Oxford, 1876](https://archive.org/details/confessionsrevfr00auguuoft) | 97.8% |
| [J. M. Dent, London, 1907](https://archive.org/details/confessionsofsta02augu) (a later reprint) | 98.7% |

The scans' text is raw OCR, so its misreadings count against the match. So do the transcription's modern spellings. Anyone can run the check again: it downloads the same files.

## How it is lined up with the Latin

- The printed copies number the sections as the Latin on the site does. The transcription leaves the numbers out, but starts a new paragraph at each section. `build_confessions.py` counts the paragraphs and lists the exceptions (`GOES_ON`, `STARTS`).
- `compare_confessions.py` looks for each section's number in the scans: 446 of the 453 stand at the section's first words in at least two printings. The other seven (3.11, 8.1, 8.12, 10.1, 11.11, 12.19 and 13.23) are misprinted, misread or missing there, and were placed by the Latin.
- The first and last words of every section were then read beside the Latin's. At seven places Pusey begins a section a sentence or more away from where the Latin does. The English is divided there as the Latin is (`MOVED`).
- No section is without its English.

## What is changed

Every change to the transcription's words is written down:

- **[`confessions-corrections.json`](confessions-corrections.json)** lists all 170 corrections, in 140 sections, each with the words before and after. They are typing slips, such as "malicious birth" for "malicious mirth" (3.6), "often" for "ten" and "to" for "lo". Nearly all are places where at least four of the six scans agree on another word; a few are plain misprints picked by hand.
- **`build_confessions.py`** leaves out the file's header and end, joins the lines, and removes a stray ">" and stray spaces before closing quotation marks. It also divides the sections (`GOES_ON`, `STARTS`, `MOVED`), which changes no words.

The transcription's modern spellings ("show" for "shew") are kept. Pusey's notes and Scripture references are not in it. Smaller slips may remain.

# The English beside the Summa

`summa/en/<part>-<question>.json` holds the translation by the Fathers of the English Dominican Province, in the wording of its printings of 1913 to 1929: one piece of English for 22,928 of the 22,960 paragraphs of the Latin in Parts I, I-II, II-II and III. **The Supplement has no English**: no transcription of it was found, only scans. The reader shows the English only when asked.

```sh
python3 -I tools/english/build_summa.py              # summa/en/, from the source below
python3 -I tools/english/compare_summa.py            # the corrected text against the scanned printings
python3 -I tools/english/compare_summa.py --fixes    # makes summa-corrections.json again
python3 -I tools/english/compare_summa.py --unproved # makes summa-not-in-scans.json again
```

## Where the text comes from

| Part | File | Project Gutenberg etext, released | SHA-256 |
|---|---|---|---|
| I | <https://archive.org/download/summatheologicap17611gut/17611.txt> | 17611, 26 January 2006 | `42c63460f754e61caeaf551d15142064fdafa597f682f220f3835f350ecf9630` |
| I-II | <https://archive.org/download/summatheologicap17897gut/17897.txt> | 17897, 1 March 2006 | `0f4dd4447dc604fe18f5d4b308b4c2458103263dc7fa3f07b6b05c744d2c4f76` |
| II-II | <https://archive.org/download/summatheologicap18755gut/18755-8.txt> | 18755, 4 July 2006 | `28bb30f1b07d4ef0219192cd7b6160745d7ea5b2cce46ad3f26cac757fd8bdd5` |
| III | <https://archive.org/download/summatheologicap19950gut/19950.txt> | 19950, 28 November 2006 | `3730bef6765fe6b9ea927ade376614a282638ccb3c43e4260cc636b0eefde28a` |

- The links are to the Internet Archive's copies, downloaded on 22 December 2026. The build stops if a file changes.
- Each file says it was produced by Sandra K. Perry, with corrections by David McClamrock, from "the printed translation published by Benziger Brothers". It names no year. **It follows a later printing than the ones below**, because it has wording that they don't. So the text was not taken as it stands: it was put back to the wording of the dated printings (see "What is changed").
- The site's pages don't use Project Gutenberg's name, and none of the files' own headers, notes, contents or licence text is copied.

## Why it is in the public domain

In the United States, everything published before 1931 is out of copyright. The translation came out in volumes, by R. & T. Washbourne (later Burns Oates & Washbourne) in London and Benziger Brothers in New York. For each volume a scan whose own pages carry a date before 1931 was looked at:

| Part, questions | Date (link: the page that prints it) | Scan | Words in the same place | Scans compared |
|---|---|---|---|---|
| I, 1-26 | [1920, second and revised edition](https://iiif.archive.org/iiif/summatheologicao011thom$9/full/1200,/0/default.jpg) | [summatheologicao011thom](https://archive.org/details/summatheologicao011thom) | 99.1% | 3 |
| I, 27-49 | [1921, second and revised edition](https://iiif.archive.org/iiif/summatheologicao0002unse$9/full/1200,/0/default.jpg) | [summatheologicao0002unse](https://archive.org/details/summatheologicao0002unse) | 99.6% | 3 |
| I, 50-74 | [1922, second and revised edition](https://iiif.archive.org/iiif/summatheologicao0003unse$7/full/1200,/0/default.jpg) | [summatheologicao0003unse](https://archive.org/details/summatheologicao0003unse) | 99.6% | 5 |
| I, 75-102 | [1922, second and revised edition](https://iiif.archive.org/iiif/summatheologicao0004thom$7/full/1200,/0/default.jpg) | [summatheologicao0004thom](https://archive.org/details/summatheologicao0004thom) | 99.6% | 5 |
| I, 103-119 | [1922](https://iiif.archive.org/iiif/summatheologicao0005thom$9/full/1200,/0/default.jpg) | [summatheologicao0005thom](https://archive.org/details/summatheologicao0005thom) | 99.6% | 5 |
| I-II, 1-48 | first published 1914, second edition 1927 (on the [back of the title page](https://iiif.archive.org/iiif/summatheologicao0006thom$6/full/1200,/0/default.jpg)) | [summatheologicao0006thom](https://archive.org/details/summatheologicao0006thom) | 99.5% | 5 |
| I-II, 49-89 | first published 1915, second edition 1927 (on the [back of the title page](https://iiif.archive.org/iiif/summatheologicao0007thom$8/full/1200,/0/default.jpg)) | [summatheologicao0007thom](https://archive.org/details/summatheologicao0007thom) | 99.6% | 3 |
| I-II, 90-114 | [1915](https://iiif.archive.org/iiif/summatheologi08thom$7/full/1200,/0/default.jpg) | [summatheologi08thom](https://archive.org/details/summatheologi08thom) | 98.7% | 2 |
| II-II, 1-46 | [1917](https://iiif.archive.org/iiif/summatheologi09thom$9/full/1200,/0/default.jpg) | [summatheologi09thom](https://archive.org/details/summatheologi09thom) | 98.7% | 4 |
| II-II, 47-79 | [1929](https://iiif.archive.org/iiif/summatheologicao0010thom$9/full/1200,/0/default.jpg) | [summatheologicao0010thom](https://archive.org/details/summatheologicao0010thom) | 99.2% | 3 |
| II-II, 80-100 | [1922](https://iiif.archive.org/iiif/summatheologicao0000stth$9/full/1200,/0/default.jpg) | [summatheologicao0000stth](https://archive.org/details/summatheologicao0000stth) | 98.6% | 5 |
| II-II, 101-140 | [1922](https://iiif.archive.org/iiif/summatheologicao12thomuoft$9/full/1200,/0/default.jpg) | [summatheologicao12thomuoft](https://archive.org/details/summatheologicao12thomuoft) | 98.9% | 5 |
| II-II, 141-170 | [1921](https://iiif.archive.org/iiif/summatheologicas0000stth_p8v6$9/full/1200,/0/default.jpg) | [summatheologicas0000stth_p8v6](https://archive.org/details/summatheologicas0000stth_p8v6) | 98.7% | 5 |
| II-II, 171-189 | [1922](https://iiif.archive.org/iiif/summatheologicas0000stth$7/full/1200,/0/default.jpg) | [summatheologicas0000stth](https://archive.org/details/summatheologicas0000stth) | 97.7% | 5 |
| III, 1-26 | [1913](https://iiif.archive.org/iiif/bwb_S0-BMB-880$7/full/1200,/0/default.jpg) | [bwb_S0-BMB-880](https://archive.org/details/bwb_S0-BMB-880) | 98.9% | 5 |
| III, 27-59 | [1914](https://iiif.archive.org/iiif/summatheologicao00thomuoft$7/full/1200,/0/default.jpg) | [summatheologicao00thomuoft](https://archive.org/details/summatheologicao00thomuoft) | 98.7% | 5 |
| III, 60-83 | [1914](https://iiif.archive.org/iiif/summatheologicao17thomuoft$7/full/1200,/0/default.jpg) | [summatheologicao17thomuoft](https://archive.org/details/summatheologicao17thomuoft) | 99.5% | 5 |
| III, 84-90 | [1917](https://iiif.archive.org/iiif/summatheologicao18thomuoft$7/full/1200,/0/default.jpg) | [summatheologicao18thomuoft](https://archive.org/details/summatheologicao18thomuoft) | 99.3% | 4 |

"Words in the same place" is the share of the text's words, as the site shows them, that stand in the same place in that scan. The scans' text is raw OCR, so its misreadings, British spellings and differently printed references count against the match. All the scans used are listed in `VOLUMES` in [`summa_source.py`](summa_source.py).

Two things to know:

1. **Later editions were not used as proof.** Some volumes were revised again. The revised [II-II, 171-189](https://archive.org/details/thesummatheologi14aquiuoft) is dated 1934, too late for the rule above, and the second editions of III, 1-26 and III, 27-59 have no year on the title page. Those three volumes are held to the printings of 1922, 1913 and 1914 instead.
2. **Only the United States was checked.** The title pages name no single translator, only "Fathers of the English Dominican Province", so the rule of the author's life and 70 years more, as in Britain and the European Union, was not worked out.

## What is changed

Every change to the transcription's words is written down:

- **[`summa-corrections.json`](summa-corrections.json)**: 4,458 corrections in 3,436 paragraphs, each with the words before and after. They are the places where the scans of the dated printing agree on other words than the transcription: at least three scans of a volume that has five, or two where there are fewer. About a fifth are "It seems" for "It would seem". Where a whole passage was reworded, it is replaced as one piece.
- **[`summa-by-hand.json`](summa-by-hand.json)**: 436 more, read from the scans' text one at a time: every other place where the text had words that no dated scan has.
- **Added** (`ADDED` in [`build_summa.py`](build_summa.py)): the third objection of I, 76, 3 and the prologue of II-II, which the printings have and the transcription lacks.
- **Left out** (`LEFT_OUT`): the reply to the third objection in III, 22, 2 and in II-II, 184, 5, which the printings of 1913 and 1922 don't have.
- Footnotes and marks of italics are left out. A few words in square brackets, such as "[not]", are the transcriber's or the translators' own additions.

## What still differs from the old printings

After the corrections, every word of the text was looked for in all the dated scans of its volume. In 3,635 places, out of about 2 million words, no scan has the word there. **[`summa-not-in-scans.json`](summa-not-in-scans.json)** lists them all. They were sorted, and those that are not plainly references were read against the scans' text. What is left is of these kinds, and none is a rewording:

- **References**, about 3,200 places: "Isa." for "Isaias", "Phys." for "Physic.", and the book, letter or canon by name where the old printings have "loc. cit." or give it in a footnote. The numbers in the references also follow the later printing. They were not checked one by one.
- **Greek and Latin words**, about 215: the old printings have the Greek in Greek letters, which the scans' OCR can't read.
- **Spelling and the OCR's misreadings**, about 200: "ecstasy" for "extasy", "Judah" for "Juda", "color" for "colour".
- **Single words in square brackets**, about 10, such as "[not]": the transcriber's repairs of what looks like a misprint.

Two limits of this check. It finds words that were put in or changed, not words that were left out, and not a change of order. And it counts a word as proved if one dated scan has it, so where the printings of 1913 to 1929 differ among themselves the text may follow any of them. American spelling and quotation marks (the old printings have italics) are the transcription's throughout.

## How it is lined up with the Latin

- The printed copies number the sections as the Latin on the site does. The transcription leaves the numbers out, but starts a new paragraph at each section. `build_confessions.py` counts the paragraphs and lists the exceptions (`GOES_ON`, `STARTS`).
- `compare_confessions.py` looks for each section's number in the scans: 446 of the 453 stand at the section's first words in at least two printings. The other seven (3.11, 8.1, 8.12, 10.1, 11.11, 12.19 and 13.23) are misprinted, misread or missing there, and were placed by the Latin.
- The first and last words of every section were then read beside the Latin's. At seven places Pusey begins a section a sentence or more away from where the Latin does. The English is divided there as the Latin is (`MOVED`).
- No section is without its English.

## What is changed

Every change to the transcription's words is written down:

- **[`confessions-corrections.json`](confessions-corrections.json)** lists all 170 corrections, in 140 sections, each with the words before and after. They are typing slips, such as "malicious birth" for "malicious mirth" (3.6), "often" for "ten" and "to" for "lo". Nearly all are places where at least four of the six scans agree on another word; a few are plain misprints picked by hand.
- **`build_confessions.py`** leaves out the file's header and end, joins the lines, and removes a stray ">" and stray spaces before closing quotation marks. It also divides the sections (`GOES_ON`, `STARTS`, `MOVED`), which changes no words.

The transcription's modern spellings ("show" for "shew") are kept. Pusey's notes and Scripture references are not in it. Smaller slips may remain.

# The English beside the Summa

`summa/en/<part>-<question>.json` holds the translation by the Fathers of the English Dominican Province, in the wording of its printings of 1913 to 1929: one piece of English for 22,928 of the 22,960 paragraphs of the Latin in Parts I, I-II, II-II and III. **The Supplement has no English**: no transcription of it was found, only scans. The reader shows the English only when asked.

```sh
python3 -I tools/english/build_summa.py              # summa/en/, from the source below
python3 -I tools/english/compare_summa.py            # the corrected text against the scanned printings
python3 -I tools/english/compare_summa.py --fixes    # makes summa-corrections.json again
python3 -I tools/english/compare_summa.py --unproved # makes summa-not-in-scans.json again
```

## Where the text comes from

| Part | File | Project Gutenberg etext, released | SHA-256 |
|---|---|---|---|
| I | <https://archive.org/download/summatheologicap17611gut/17611.txt> | 17611, 26 January 2006 | `42c63460f754e61caeaf551d15142064fdafa597f682f220f3835f350ecf9630` |
| I-II | <https://archive.org/download/summatheologicap17897gut/17897.txt> | 17897, 1 March 2006 | `0f4dd4447dc604fe18f5d4b308b4c2458103263dc7fa3f07b6b05c744d2c4f76` |
| II-II | <https://archive.org/download/summatheologicap18755gut/18755-8.txt> | 18755, 4 July 2006 | `28bb30f1b07d4ef0219192cd7b6160745d7ea5b2cce46ad3f26cac757fd8bdd5` |
| III | <https://archive.org/download/summatheologicap19950gut/19950.txt> | 19950, 28 November 2006 | `3730bef6765fe6b9ea927ade376614a282638ccb3c43e4260cc636b0eefde28a` |

- The links are to the Internet Archive's copies, downloaded on 22 December 2026. The build stops if a file changes.
- Each file says it was produced by Sandra K. Perry, with corrections by David McClamrock, from "the printed translation published by Benziger Brothers". It names no year. **It follows a later printing than the ones below**, because it has wording that they don't. So the text was not taken as it stands: it was put back to the wording of the dated printings (see "What is changed").
- The site's pages don't use Project Gutenberg's name, and none of the files' own headers, notes, contents or licence text is copied.

## Why it is in the public domain

In the United States, everything published before 1931 is out of copyright. The translation came out in volumes, by R. & T. Washbourne (later Burns Oates & Washbourne) in London and Benziger Brothers in New York. For each volume a scan whose own pages carry a date before 1931 was looked at:

| Part, questions | Date (link: the page that prints it) | Scan | Words in the same place | Scans compared |
|---|---|---|---|---|
| I, 1-26 | [1920, second and revised edition](https://iiif.archive.org/iiif/summatheologicao011thom$9/full/1200,/0/default.jpg) | [summatheologicao011thom](https://archive.org/details/summatheologicao011thom) | 99.1% | 3 |
| I, 27-49 | [1921, second and revised edition](https://iiif.archive.org/iiif/summatheologicao0002unse$9/full/1200,/0/default.jpg) | [summatheologicao0002unse](https://archive.org/details/summatheologicao0002unse) | 99.6% | 3 |
| I, 50-74 | [1922, second and revised edition](https://iiif.archive.org/iiif/summatheologicao0003unse$7/full/1200,/0/default.jpg) | [summatheologicao0003unse](https://archive.org/details/summatheologicao0003unse) | 99.6% | 5 |
| I, 75-102 | [1922, second and revised edition](https://iiif.archive.org/iiif/summatheologicao0004thom$7/full/1200,/0/default.jpg) | [summatheologicao0004thom](https://archive.org/details/summatheologicao0004thom) | 99.6% | 5 |
| I, 103-119 | [1922](https://iiif.archive.org/iiif/summatheologicao0005thom$9/full/1200,/0/default.jpg) | [summatheologicao0005thom](https://archive.org/details/summatheologicao0005thom) | 99.6% | 5 |
| I-II, 1-48 | first published 1914, second edition 1927 (on the [back of the title page](https://iiif.archive.org/iiif/summatheologicao0006thom$6/full/1200,/0/default.jpg)) | [summatheologicao0006thom](https://archive.org/details/summatheologicao0006thom) | 99.5% | 5 |
| I-II, 49-89 | first published 1915, second edition 1927 (on the [back of the title page](https://iiif.archive.org/iiif/summatheologicao0007thom$8/full/1200,/0/default.jpg)) | [summatheologicao0007thom](https://archive.org/details/summatheologicao0007thom) | 99.6% | 3 |
| I-II, 90-114 | [1915](https://iiif.archive.org/iiif/summatheologi08thom$7/full/1200,/0/default.jpg) | [summatheologi08thom](https://archive.org/details/summatheologi08thom) | 98.7% | 2 |
| II-II, 1-46 | [1917](https://iiif.archive.org/iiif/summatheologi09thom$9/full/1200,/0/default.jpg) | [summatheologi09thom](https://archive.org/details/summatheologi09thom) | 98.7% | 4 |
| II-II, 47-79 | [1929](https://iiif.archive.org/iiif/summatheologicao0010thom$9/full/1200,/0/default.jpg) | [summatheologicao0010thom](https://archive.org/details/summatheologicao0010thom) | 99.2% | 3 |
| II-II, 80-100 | [1922](https://iiif.archive.org/iiif/summatheologicao0000stth$9/full/1200,/0/default.jpg) | [summatheologicao0000stth](https://archive.org/details/summatheologicao0000stth) | 98.6% | 5 |
| II-II, 101-140 | [1922](https://iiif.archive.org/iiif/summatheologicao12thomuoft$9/full/1200,/0/default.jpg) | [summatheologicao12thomuoft](https://archive.org/details/summatheologicao12thomuoft) | 98.9% | 5 |
| II-II, 141-170 | [1921](https://iiif.archive.org/iiif/summatheologicas0000stth_p8v6$9/full/1200,/0/default.jpg) | [summatheologicas0000stth_p8v6](https://archive.org/details/summatheologicas0000stth_p8v6) | 98.7% | 5 |
| II-II, 171-189 | [1922](https://iiif.archive.org/iiif/summatheologicas0000stth$7/full/1200,/0/default.jpg) | [summatheologicas0000stth](https://archive.org/details/summatheologicas0000stth) | 97.7% | 5 |
| III, 1-26 | [1913](https://iiif.archive.org/iiif/bwb_S0-BMB-880$7/full/1200,/0/default.jpg) | [bwb_S0-BMB-880](https://archive.org/details/bwb_S0-BMB-880) | 98.9% | 5 |
| III, 27-59 | [1914](https://iiif.archive.org/iiif/summatheologicao00thomuoft$7/full/1200,/0/default.jpg) | [summatheologicao00thomuoft](https://archive.org/details/summatheologicao00thomuoft) | 98.7% | 5 |
| III, 60-83 | [1914](https://iiif.archive.org/iiif/summatheologicao17thomuoft$7/full/1200,/0/default.jpg) | [summatheologicao17thomuoft](https://archive.org/details/summatheologicao17thomuoft) | 99.5% | 5 |
| III, 84-90 | [1917](https://iiif.archive.org/iiif/summatheologicao18thomuoft$7/full/1200,/0/default.jpg) | [summatheologicao18thomuoft](https://archive.org/details/summatheologicao18thomuoft) | 99.3% | 4 |

"Words in the same place" is the share of the text's words, as the site shows them, that stand in the same place in that scan. The scans' text is raw OCR, so its misreadings, British spellings and differently printed references count against the match. All the scans used are listed in `VOLUMES` in [`summa_source.py`](summa_source.py).

Two things to know:

1. **Later editions were not used as proof.** Some volumes were revised again. The revised [II-II, 171-189](https://archive.org/details/thesummatheologi14aquiuoft) is dated 1934, too late for the rule above, and the second editions of III, 1-26 and III, 27-59 have no year on the title page. Those three volumes are held to the printings of 1922, 1913 and 1914 instead.
2. **Only the United States was checked.** The title pages name no single translator, only "Fathers of the English Dominican Province", so the rule of the author's life and 70 years more, as in Britain and the European Union, was not worked out.

## What is changed

Every change to the transcription's words is written down:

- **[`summa-corrections.json`](summa-corrections.json)**: 4,458 corrections in 3,436 paragraphs, each with the words before and after. They are the places where the scans of the dated printing agree on other words than the transcription: at least three scans of a volume that has five, or two where there are fewer. About a fifth are "It seems" for "It would seem". Where a whole passage was reworded, it is replaced as one piece.
- **[`summa-by-hand.json`](summa-by-hand.json)**: 436 more, read from the scans' text one at a time: every other place where the text had words that no dated scan has.
- **Added** (`ADDED` in [`build_summa.py`](build_summa.py)): the third objection of I, 76, 3 and the prologue of II-II, which the printings have and the transcription lacks.
- **Left out** (`LEFT_OUT`): the reply to the third objection in III, 22, 2 and in II-II, 184, 5, which the printings of 1913 and 1922 don't have.
- Footnotes and marks of italics are left out. A few words in square brackets, such as "[not]", are the transcriber's or the translators' own additions.

What still differs from the old printings: American spelling ("honor"), the form of references ("as stated above (A. 1)" where some printings have "in the foregoing Article"; "Isa." for "Isaias"), quotation marks, and some single words and short phrases beside a reference. In about 350 more places the scans' text was too poor or too different to settle the wording, and the transcription's stands. Smaller slips may remain.

## How it is lined up with the Latin

- Both texts divide each article into objections, "On the contrary", the answer and the replies. The build pairs them by those names.
- In some 200 articles the Latin on the site runs two of these together, or one text numbers them otherwise. There `fit()` pairs them in order by number, kind and length, and every reply is checked by the number it gives itself ("Ad secundum", "Reply Obj. 2"). The paragraphs that differ most in length were then read side by side.
- 32 paragraphs have no English of their own. They are listed in `summa/en/index.json`. In most of them the English has the words in the paragraph above or below.
