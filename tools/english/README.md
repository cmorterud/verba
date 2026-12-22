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
- It is Project Gutenberg's etext 3296 (2001), a volunteer's transcription. It names Pusey as the translator and says it was made from the Chatto & Windus edition of 1921.
- The site's pages don't use Project Gutenberg's name, and none of the file's own header, notes or licence text is copied.

## Why it is in the public domain

Pusey's translation was published at Oxford in 1838, and he died in 1882. The transcription's own source, of 1921, is also older than 1931, before which everything published in the United States is out of copyright there. `compare_confessions.py` checks that the text is Pusey's, against scans at the Internet Archive:

| Printing | Words in the same place |
|---|---|
| [J. H. Parker, Oxford, 1838](https://archive.org/details/confessionsofsau00auguuoft), the first edition | 98.7% |
| [the same](https://archive.org/details/ofsau00auguconfessionsrich), a second scan (it has title pages of 1838 and 1842) | 98.4% |
| [the same](https://archive.org/details/confessionsofsau01augu), a third scan | 97.3% |
| [J. H. Parker, Oxford, 1853](https://archive.org/details/confessionssaug02augugoog) | 95.2% |
| [James Parker, Oxford, 1876](https://archive.org/details/confessionsrevfr00auguuoft) | 97.8% |
| [J. M. Dent, London, 1907](https://archive.org/details/confessionsofsta02augu) (a later reprint) | 98.7% |

The scans' text is raw OCR, so its misreadings count against the match.

## How it is lined up with the Latin

- The printed copies number the sections as the Latin on the site does. The transcription leaves the numbers out, but starts a new paragraph at each section. `build_confessions.py` counts the paragraphs and lists the exceptions (`GOES_ON`, `STARTS`).
- `compare_confessions.py` looks for each section's number in the scans: 446 of the 453 stand at the section's first words in at least two printings. The other seven (3.11, 8.1, 8.12, 10.1, 11.11, 12.19 and 13.23) are misprinted, misread or missing there, and were placed by the Latin.
- The first and last words of every section were then read beside the Latin's. At seven places Pusey begins a section a sentence or more away from where the Latin does. The English is divided there as the Latin is (`MOVED`).
- No section is without its English.

## What is changed

`confessions-corrections.json` holds 170 corrections in 140 sections. They are typing slips, such as "malicious birth" for "malicious mirth" (3.6), "often" for "ten" and "to" for "lo", mostly where at least four of the six scans agree on another word. The transcription's modern spellings ("show" for "shew") are kept. Pusey's notes and Scripture references are not in it. Smaller slips may remain.
