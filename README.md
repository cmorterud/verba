# Verba

A Latin-to-English dictionary that understands every form of a word, plus the complete Latin Bible and St. Augustine's *Confessions* with tap-to-look-up.

Live site: https://verbalatin.org/ (it was at codymorterud.com/verba/ until December 2026; old links forward)

## What it does

- **Dictionary.** Type any inflected Latin word (`estis`, `amavit`, `senatusque`) and get the dictionary entry, what form it is, a rough literal translation of that exact form, and a plain-English explanation of each grammar term. Full conjugation and declension tables show stems and endings. No macrons or Latin keyboard needed; typos get "did you mean" suggestions. English-to-Latin search is included.
- **Read the Bible.** The full Clementine Vulgate, chapter by chapter, as printed in Hetzenauer's 1914 edition and read from its scan. Tap any word for an inline lookup; "Full entry and tables" opens the dictionary with a link back to the verse.
- **Confessions.** All 13 books of St. Augustine's *Confessiones* in the Leipzig (Tauchnitz) edition of 1837, read word by word from a scan of the printed book, organized by book and chapter with tap-to-look-up on every word. Each word links to the spot on the printed page it was read from (see `PROVENANCE.md`).
- **Case colors.** A switch above each text (off by default) colors every noun, adjective, pronoun and participle by its case, and can add a short hint under each word, such as *abl sg · f · 1st*. A form that could be several cases (*rosae*) gets a striped underline and a hint naming every possibility; nothing is guessed from context.
- **Declensions.** Charts of all five noun declensions and the adjective patterns, generated from the same data as the lookups.
- **Ending finder.** Type an ending such as `-ibus` to see every case, number and declension it can be.
- **Bible check.** A report of how much of the Vulgate the dictionary recognizes (96.9% of all words; nearly all the rest are proper names), with every missing word and its references.

## Linking to it

Every view has its own link, so other sites (for example a rosary or prayer page) can link straight to a lookup or a verse:

| Link | Opens |
| --- | --- |
| `https://verbalatin.org/#gratia` | Dictionary lookup of any form, here *gratia* |
| `https://verbalatin.org/word/gratia/` | The page for *gratia* (common words and the commonest forms have their own pages; see below) |
| `https://verbalatin.org/bible/lc/1/` | Luke, chapter 1 |
| `https://verbalatin.org/bible/lc/1/#v28` | Luke 1:28, highlighted |
| `https://verbalatin.org/confessions/1/` | *Confessions*, Book 1 |
| `https://verbalatin.org/confessions/1/#s1` | *Confessions*, Book 1 §1, highlighted |
| `https://verbalatin.org/#declensions-3` | 3rd declension chart |
| `https://verbalatin.org/#endings-ibus` | Ending finder for *-ibus* |

Book ids are the Vulgate abbreviations in lower case (`gn`, `ps`, `mt`, `jo`, `1cor`, `apc`); see `bible/books.json`. Psalms use the Vulgate numbering. The older one-page links (`#bible-lc-1-28`, `#conf-1-1`) still work and move to the new addresses.

## How it works

Everything runs in the browser; there is no server. The app is one page (`index.html`), and for search engines (and fast first visits) every Bible chapter, Confessions book and common dictionary word also has a page of its own, written out in HTML when the site is deployed (below).

| File | Purpose |
| --- | --- |
| `index.html` | The page, and the template for the generated pages |
| `app.js`, `app.css` | The interface: views, addresses, the readers, the word popup |
| `site.js` | Addresses and the readers' HTML, shared by the app and the page generator |
| `lookup.js` | A dictionary lookup drawn as HTML (cards, labels, tables), shared by the app and the page generator |
| `marks.js` | The readers' optional grammar marks: words colored by case, with a short hint under each (case, number, gender, declension) |
| `engine.js` | Morphology engine: splits a word into stem and ending, checks it against the dictionary, handles enclitics, spelling variants, shortened perfects, prefixes and suffixes (ported from Whitaker's WORDS) |
| `english.js` | Plain-English explanations and rough translations of each form |
| `grammar.js` | Declension guidance, reference charts and the ending finder |
| `data.json` | The dictionary, built from Whitaker's WORDS data |
| `bible/` | The Vulgate text, one JSON file per book, plus `books.json` |
| `confessions/` | St. Augustine's *Confessiones*, one JSON file per book (Books 1–13), plus `books.json` |
| `vulgate-check.json` | Results of the Bible check (`tools/check_vulgate.js` over `bible/`) |
| `tools/` | Scripts that rebuild the data (below) |
| `tools/site/` | The page generator and its collections (`collections/bible.js`, `confessions.js`, `words.js`) |

### The published site

`.github/workflows/pages.yml` builds the site on every push to `main` and publishes it with GitHub Pages (Settings > Pages > Source must be "GitHub Actions"). The build, `node tools/site/build.js _site`, takes about 15 seconds and writes:

- the app's files, and a page per Bible chapter (`bible/ps/22/`), Confessions book (`confessions/10/`), question of the Summa (`summa/ia/2/`, articles at `#a3`), chapter of the Summa contra Gentiles (`scg/1/13/`, paragraphs at `#p4`) and dictionary word (`word/amo/`: headwords Whitaker marks as common, and the 3,000 commonest forms in the texts), with its own title, description, canonical link and structured data (schema.org), and the text already drawn, so it shows before any script runs;
- lists that link them all (`bible/`, `confessions/`, `summa/`, `scg/`, `words/a/`...), `sitemap.xml`, and `404.html`, which sends old or mistyped chapter addresses to the main page.

About 11,550 pages, 575 MB. The generated pages stay out of git (`_site/` is ignored). To add a kind of page (the Summa, say), add a file to `tools/site/collections/`; `build.js` explains the interface.

## Rebuilding the data

```sh
# Dictionary: from William Whitaker's WORDS data files
git clone https://github.com/mk270/whitakers-words
python3 tools/build_dictionary.py whitakers-words data.json

# Bible text: built from the OCR of the 1914 Hetzenauer scan (ocr/vulgate) and its
# corrections log; see PROVENANCE.md.
python3 tools/ocr/bible_text.py build

# Confessions text: built from the OCR of the 1837 scan (ocr/confessions-1837) and its
# corrections log; see PROVENANCE.md.
python3 tools/ocr/site_text.py build confessions

# Texts from scans (OCR), for provenance: see PROVENANCE.md
python3 tools/ocr/fetch_scans.py sources/confessions/manifest.json scans/confessions
python3 tools/ocr/tune_ocr.py sources/confessions/manifest.json scans/confessions ocr/confessions
python3 tools/ocr/ocr_pages.py sources/confessions/manifest.json scans/confessions ocr/confessions
python3 tools/ocr/second_opinion.py sources/confessions/manifest.json ocr/confessions
node tools/ocr/build_words.js sources/confessions/manifest.json ocr/confessions
python3 tools/ocr/crosscheck.py sources/confessions-1837/manifest.json ocr/confessions-1837 \
    sources/confessions/manifest.json ocr/confessions ocr/confessions

# Bible check: rerun after changing the dictionary, the engine or the Bible text
node tools/check_vulgate.js
```

### Fixing dictionary mistakes

Whitaker's data is very good but not perfect (for example it left out the common "that" meaning of the conjunction *quod*). Corrections live in `tools/corrections.json`: each entry matches a dictionary line by stem and part of speech and replaces its meaning and/or frequency, with a note on why. After editing it, rerun `python3 tools/build_dictionary.py whitakers-words data.json`.

To try the site locally, serve the folder (the page loads its data with `fetch`, so opening `index.html` directly will not work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

That serves the app alone. To try the generated pages too, build them under the site's path:

```sh
node tools/site/build.js /tmp/www/verba
cd /tmp/www && python3 -m http.server 8000
# then open http://localhost:8000/verba/bible/ps/22/
```

## Tests

A small set of checks runs on every pull request (`.github/workflows/tests.yml` and `pages.yml`), aimed at the things that break quietly:

```sh
node --test "tests/*.test.js"       # about 5 seconds, nothing to install
node tools/site/build.js /tmp/site && node tests/check-site.js /tmp/site
```

- `tests/lookup.test.js`: the meaning shown first for about fifty forms readers meet all the time (*sitis* is "you all may be", not "thirst"). Forms still read wrongly are listed as to-do tests.
- `tests/texts.test.js`: the four texts are whole (every chapter, article and paragraph their indexes promise, numbered in order) and get no new OCR leftovers: empty or broken-off paragraphs, footnote letters or numbers glued to words (*eEt*, *4Abel*), stray symbols, unclosed markup, garbled titles.
- `tests/scan-maps.test.js`: every word the scan maps place lands inside a page the scan has, and the primary scan places every word of the text, one box per word.
- `tests/check-site.js`: the built site has a page for every chapter, book, question and common word, the sitemap lists exactly those pages, each page is whole, and every link inside the site leads somewhere. A failure stops the deploy.

The texts still have problems from the OCR; `tests/known-issues.json` counts them per book, question or chapter, and a change fails only where it adds to them. After fixing some, run `node tests/known-issues.js --update` to lower the counts.

## Link previews and GitHub social preview

`assets/og.png` is the 1200x630 image shown when the site is shared (set by the `og:` tags in `index.html`). To use it for the repository too, upload it under the repository's Settings, General, Social preview.

## Sources and licences

- **Code** in this repository (the site, engine and tools): GNU General Public License v3.0 or later (see `LICENSE`).

  Copyright (C) 2026 cmorterud. This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

  The licence covers the code only. The dictionary data and the texts below keep their own terms.
- **Dictionary data** comes from *WORDS* by William Whitaker (1936-2010), which he released for any use; his licence is in `WHITAKER-LICENCE.txt`. Source: https://github.com/mk270/whitakers-words
- **Bible text** is the Clementine Vulgate as printed in *Biblia sacra vulgatae editionis*, edited by Michael Hetzenauer (Ratisbon and Rome: Pustet, 1914), which is in the public domain. It was read with OCR from the scan of the University of Toronto copy at the Internet Archive (https://archive.org/details/bibliasacravulga00helzuoft) and cross-checked word by word against a second scanned copy; every change to what the OCR read is logged word by word (`sources/vulgate/corrections.json`, `ocr/vulgate/words.json`). The editor's section titles, margin summaries and footnotes are left out. The Clementine Vulgate Project's text (https://vulsearch.sourceforge.net/, public domain), which the site showed before, was used only to find where chapters and verses start and to compare; how the text was made is in `PROVENANCE.md`.
- **Confessions text** is St. Augustine's *Confessiones* as printed in *S. Aurelii Augustini Confessiones, ad fidem codicum Lipsiensium et editionum antiquiorum recognitae* (Leipzig: Tauchnitz, 1837), which is in the public domain. It was read with OCR from the scan of the Wellesley College Library copy at the Internet Archive (https://archive.org/details/saureliiaugustin00augu) and checked against the page images; every change to what the OCR read is logged word by word (`sources/confessions-1837/corrections.json`, `ocr/confessions-1837/words.json`). Only the section numbers come from elsewhere: the Maurist numbering, as in Migne's *Patrologia Latina* Vol. 32. How the text was made is in `PROVENANCE.md`.
- **Summa Theologiae text** is St. Thomas Aquinas's *Summa Theologiae* as printed in the Leonine edition, *Opera omnia iussu impensaque Leonis XIII P. M. edita*, tomes IV to XII (Rome, 1888-1906), which is in the public domain. It was read with OCR from the scans of the University of Toronto (Robarts Library) copy at the Internet Archive (https://archive.org/details/operaomniaiussui04thom and the other tomes); only Thomas's text is kept, without Cajetan's commentary or the editors' notes. It has not yet been checked word by word. How the text was made is in `PROVENANCE.md`.
- The English translations shown for each form are generated by templates from each entry's first meaning. They are rough literal guides, not a translation of the Bible or of *Confessiones*.
