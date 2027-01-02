# Verba

**Look up any Latin word, in any form, and read the Latin texts with tap-to-translate.**

Live site: **https://verbalatin.org/** (old `codymorterud.com/verba/` links forward here.)

Verba is a free website for learning and reading Latin. There is no server and no account: everything runs in your browser.

## Jump to

- [What you can do](#what-you-can-do)
- [Run it on your computer](#run-it-on-your-computer) (2 minutes)
- [Link to a word or verse](#link-to-a-word-or-verse)
- [Where the texts come from](#where-the-texts-come-from)
- [How it all works](DESIGN.md): every part explained in plain English, enough to build the site again
- [Which file does what](#which-file-does-what)
- [Rebuild the data](#rebuild-the-data)
- [Tests](#tests)
- [Licences](#licences)

---

## What you can do

| Feature | In one line |
| --- | --- |
| **Dictionary** | Type any form (`estis`, `amavit`, `senatusque`). Get the entry, what form it is, and a literal translation of that exact form. Typos get "did you mean". English-to-Latin works too. |
| **Read the Bible** | The whole Latin Vulgate. Tap any word to see what it means and what it is doing in its sentence. "English" under a verse checks your reading. |
| **Start here** | Forty well-known Bible chapters in order, from the easiest Latin to the hardest, with a tick for each one read. Every other chapter is ranked too. |
| **Prayers** | Thirteen prayers in Latin, such as the *Ave Maria* and the *Te Deum*, from old prayer books. Same tap-to-look-up. |
| **Aquinas on the prayers** | St. Thomas Aquinas's talks on the Hail Mary, the Our Father and the Apostles' Creed, in Latin. Find them under Prayers. |
| **Read other texts** | Augustine's *Confessions*, Aquinas's *Summa Theologiae* and *Summa contra Gentiles*. Same tap-to-look-up. |
| **Bible quotes** | Augustine and Aquinas quote the Bible constantly. A label such as *Romans 10:14* marks a quote; tap it to see the verse beside it. |
| **Another edition** | In 49 places of the *Confessions*, a later scholarly edition has words that change the meaning. A label there shows both wordings. |
| **Sentence breakdown** | Walk through a sentence step by step. Tap a grammar term to see it explained in plain English. |
| **Case colors** | An optional switch that colors words by case, with a small hint under each (like *abl sg · f · 1st*). |
| **Word list** | Flashcards of the 500 most common Vulgate words, and of the words you save from the popup. |
| **Grammar lessons** | 32 short lessons, each with practice questions from real verses. Written by an AI model. |
| **Declension charts** | All five noun declensions and the adjective patterns. |
| **Ending finder** | Type `-ibus` to see every case, number and declension it can be. |
| **Bible check** | A report on how much of the Vulgate the dictionary recognizes (96.9% of words; nearly all the rest are proper names). |

The word popup is meant to stay small. It shows the likeliest meaning for that word in that sentence, and "Full entry and tables" opens the long version. On a wide screen it is a panel beside the text; in a narrower window it opens above or below the line, never over it; on a phone it is a sheet over the foot of the screen.

---

## Run it on your computer

You need Python 3 (and Node.js only for the tests and site build).

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/.

> Do not just double-click `index.html`. The page loads its data with `fetch`, which browsers block for local files.

That runs the app alone. To also try the generated pages (one per chapter and word):

```sh
node tools/site/build.js /tmp/www/verba
cd /tmp/www && python3 -m http.server 8000
# open http://localhost:8000/verba/bible/ps/22/
```

---

## Link to a word or verse

Every view has its own address, so other sites can link straight to it.

| Link | Opens |
| --- | --- |
| `https://verbalatin.org/#gratia` | Dictionary lookup of *gratia* (any form works) |
| `https://verbalatin.org/word/gratia/` | The page for *gratia* |
| `https://verbalatin.org/bible/lc/1/` | Luke, chapter 1 |
| `https://verbalatin.org/bible/lc/1/#v28` | Luke 1:28, highlighted |
| `https://verbalatin.org/confessions/1/#s1` | *Confessions*, Book 1 §1 |
| `https://verbalatin.org/prayers/ave-maria/#l2` | The *Ave Maria*, line 2 |
| `https://verbalatin.org/talks/pater/2/#p3` | Aquinas's talk on the Our Father, part 2, paragraph 3 |
| `https://verbalatin.org/summa/ia/2/#a3` | *Summa Theologiae*, I q.2 a.3 |
| `https://verbalatin.org/scg/1/13/#p4` | *Summa contra Gentiles*, I.13 paragraph 4 |
| `https://verbalatin.org/#declensions-3` | 3rd declension chart |
| `https://verbalatin.org/#endings-ibus` | Ending finder for *-ibus* |

Bible book ids are the Vulgate abbreviations in lower case (`gn`, `ps`, `mt`, `jo`, `1cor`, `apc`). The full list is in `bible/books.json`. Psalms use Vulgate numbering. Older links (`#bible-lc-1-28`, `#conf-1-1`) still work.

---

## Where the texts come from

Short version: every Latin text is read by OCR from a scan of a public-domain printed edition, then checked against a second scan. Every correction is logged word by word. How each text was made and checked, in plain words, is in [`PROVENANCE.md`](PROVENANCE.md). Every technical step is in [`PROVENANCE-DETAILS.md`](PROVENANCE-DETAILS.md). The short proof that each text is in the public domain is at [verbalatin.org/public-domain](https://verbalatin.org/public-domain/) (`tools/site/collections/public-domain.js`).

| Text | Edition | Checked? |
| --- | --- | --- |
| Vulgate | Hetzenauer, Pustet, 1914 | Word by word against a second scan |
| *Confessions* | Tauchnitz, Leipzig, 1837 | Against the page images |
| Prayers | *A Manual of Prayers*, New York, 1896 (Latin and English) | Against the page images, and the Latin against a second book (1878–1889) |
| Aquinas's talks on the prayers | *Opera omnia*, volume 16, Parma, 1865 | Against the page images, and compared with a second edition (Paris, 1875) |
| *Summa Theologiae* | Leonine edition, tomes IV–XII (1888–1906) | **Not yet** word by word |
| *Summa contra Gentiles* | Leonine edition, tomes XIII–XV | **Not yet** word by word |

Scan links and fuller credits are in [Licences](#licences) below.

---

## Which file does what

**The app** (all in the top folder):

| File | Job |
| --- | --- |
| `index.html` | The page, and the template for generated pages |
| `app.js`, `app.css` | Interface: views, addresses, keyboard and taps, opening the word popup |
| `reader.js` | The reader the texts share: menus, previous and next, drawing a chapter. `TEXTS` describes each text |
| `sentence.js` | Decides what each word is in its sentence. The case colors and the popup both take their answer from it |
| `popup.js` | What the word popup says |
| `quotes.js`, `tools/quotes/` | The Bible quotations in the *Confessions* and the two Summas: the label after a quote and the verse it opens. The list of quotations is made at each build |
| `variants.js`, `variants.json` | The "another edition" notes in the *Confessions*. The list is written by hand from the printed pages: add a place there |
| `scanmap.js` | Packs and unpacks the files that place each word on its scan page |
| `site.js` | Addresses and reader HTML, shared with the page generator |
| `visits.js` | What the visit counter (GoatCounter) is told: the page, never a word someone looked up |
| `homescreen.js` | Verba opened from a phone's Home Screen, as an app: the bar with Back and Share, and opening where the reader left off |
| `lookup.js` | Draws a dictionary lookup as HTML |
| `engine.js` | Splits a word into stem and ending and checks it against the dictionary (ported from Whitaker's WORDS) |
| `english.js` | Plain-English explanations and rough translations of each form |
| `grammar.js` | Declension guidance, charts, ending finder |
| `verbcharts.js` | The Grammar page's verb charts: every form of eleven model verbs |
| `tools/lessons/data.js` | The grammar lessons and their questions (the pages at `lessons/`, made by `tools/site/collections/lessons.js`) |
| `marks.js` | Optional case colors and hints |
| `breakdown.js` | Sentence breakdowns and tap-to-explain grammar terms |
| `verse-meanings.json` | The few verses where a word needs another meaning than its usual one, or a note of its own, shown in the popup |
| `aquinas.js`, `aquinas.json` | What about 420 words mean in Aquinas, shown first in the two Summas only (*intellectus* is "the intellect" there, "the comprehension" elsewhere). The list is written by hand: add a word there |
| `references.js` | The books Aquinas names in short: tapping *Ethic.* in "in VI *Ethic.*" says "Ethics, book 6", by Aristotle. Two lists, written by hand, of about 120 books and the Bible's. In the talks (*Jac. 1, 6*: James, chapter 1, verse 6) it also has the places where the 1865 book prints the wrong chapter or verse |
| `tags.js` | Picks a word's reading from its sentence |
| `cards.js`, `wordlist.json` | The Word list and flashcards, and the words a reader saves |
| `start.js`, `readpath.json` | "Start here": the reading path, and the ranking behind it (`tools/readpath.js` says how it is measured) |
| `job.js` | The popup's line on what a word is doing in its sentence |
| `bible/en/`, `confessions/en/`, `prayers/en/`, `summa/en/`, `tools/english/` | The English beside each Bible verse (Douay-Rheims), each section of the *Confessions* (Pusey), each line of the prayers (the same book as the Latin) and each paragraph of the *Summa Theologiae* (English Dominicans, 1913-1929), and how it was made. The generated pages hold it too, hidden until asked for, so that search engines can find it |

**The data:**

| Folder or file | Holds |
| --- | --- |
| `data.json` | The dictionary, built from Whitaker's WORDS |
| `bible/`, `confessions/`, `prayers/`, `talks/`, `summa/`, `scg/` | The texts, one JSON file per book or part |
| `vulgate-check.json` | Output of the Bible check |
| `sources/`, `ocr/` | Scan manifests, OCR results, correction logs |

**The tools:** `tools/` has scripts that rebuild the data. `tools/site/` is the page generator.

### How the published site is built

`.github/workflows/pages.yml` builds the site on every push to `main` and publishes it with GitHub Pages. (Settings > Pages > Source must be "GitHub Actions".)

- The build is `node tools/site/build.js _site` and takes about 2 minutes.
- It writes one page per Bible chapter, *Confessions* book, prayer, part of a talk, Summa question, SCG chapter and common dictionary word, plus index lists, `sitemap.xml` and `404.html`. Each page has its own title, description and structured data, and the text is already drawn, so it shows before any script runs.
- About 12,000 pages, 550 MB. They are not stored in git (`_site/` is ignored).
- GitHub Pages publishes at most 1 GB. To save room, the build packs the scan maps (`<text>/scan/`, by `scanmap.js`), and a page carries only its own view: `views.js`, made by the build, fills in the others. `check-site.js` prints the size, warns past 800 MB and fails past 950 MB.
- To add a new kind of page, add a file to `tools/site/collections/`. `build.js` explains the interface.
- Each word page shows its word in a verse or two of the Vulgate, with the Douay-Rheims. `tools/site/verses.js` picks them when the site is built.

---

## Rebuild the data

Most people never need this. Everything below is already built and committed.

<details>
<summary><b>Dictionary</b></summary>

```sh
node tools/generate.js           # the dictionary, the word list, the reading path and the Bible check
node tools/generate.js --check   # change nothing; fail if one is out of date
```

It downloads the pinned version of Whitaker's WORDS, then rebuilds whatever depends on the dictionary or the Bible text. `tests.yml` runs the check on pull requests.

**Fixing a wrong meaning:** Whitaker's data is very good but not perfect (it left out the common "that" sense of *quod*, for example). Corrections live in `tools/corrections.json`. Each entry matches a dictionary line by stem and part of speech, replaces its meaning and/or frequency, and says why. Edit it, then rerun the command above.

</details>

<details>
<summary><b>The texts</b></summary>

```sh
python3 tools/rebuild.py                 # all of them, or name them: bible confessions prayers talks summa scg
python3 tools/rebuild.py --check         # change nothing; fail if a rebuild would differ
```

Each text is built from its OCR and its logged corrections, both under `sources/`. See `PROVENANCE-DETAILS.md`. To fix a word, log the reading in the source's `corrections.json` and rebuild; never edit the text files by hand. `rebuild.yml` checks on pull requests that a rebuild gives exactly the text in the repository.

A rebuild also moves everything that finds a word by its number in the paragraph (context tags, parses, breakdowns, the other copies' scan maps) with `tools/carry.js`, and lists what it had to drop.

The automatic fixes of OCR slips are kept in `sources/<id>/auto-fixes.json`, so a change to the dictionary can't change a text. `build_words.js --new-fixes` works them out again.

Full stops the OCR read from specks in the two Summas (`sed statim. potest`) are listed in `sources/<id>/points.json`, each settled against the page image and, where there is one, a second scan. `python3 tools/aquinas/points.py summa` looks for more.

</details>

<details>
<summary><b>Running the OCR itself (from scans)</b></summary>

```sh
python3 tools/ocr/fetch_scans.py sources/confessions/manifest.json scans/confessions
python3 tools/ocr/tune_ocr.py sources/confessions/manifest.json scans/confessions ocr/confessions
python3 tools/ocr/ocr_pages.py sources/confessions/manifest.json scans/confessions ocr/confessions
python3 tools/ocr/second_opinion.py sources/confessions/manifest.json ocr/confessions
node tools/ocr/build_words.js sources/confessions/manifest.json ocr/confessions
python3 tools/ocr/crosscheck.py sources/confessions-1837/manifest.json ocr/confessions-1837 \
    sources/confessions/manifest.json ocr/confessions ocr/confessions
```

</details>

---

## Tests

The same checks run on every pull request and again before every deploy: the unit tests (`tests.yml`, which `pages.yml` also calls) and the built site in three browsers (`pages.yml`). The unit tests need nothing installed; the browser checks need Playwright.

The checks that can be required on `main` are `test`, `generated`, `build`, `firefox` and `webkit`: they run on every pull request. Those of `rebuild.yml` (`bible`, `confessions`, `prayers`, `talks`, `summa`, `scg`) can't be, because they run only when a text or its tools change.

```sh
node --test "tests/*.test.js"                                    # about 40 seconds
node tools/site/build.js /tmp/site && node tests/check-site.js /tmp/site
npm install --no-save playwright && npx playwright install chromium firefox webkit
node tests/browser.js /tmp/site                                  # about 15 seconds; add --browser=firefox or --browser=webkit
node tests/reading-report.js reading-report.md                   # every broken word, to fix from
```

What they catch:

- **`lookup.test.js`**: the first meaning shown for about fifty common forms (*sitis* is "you all may be", not "thirst").
- **`popup.test.js`**: every one of the ~105,000 word forms in the texts gets a popup that reads as English (no empty “” translation, no "undefined"), and well-formed case and gender marks.
- **`sentence.test.js`**: the case colors and the popup never give a word two different cases, in a sample of every text.
- **`reader.test.js`**: Previous and Next walk every chapter of every text in order, and each chapter's address opens it.
- **`texts.test.js`**: the texts are whole and in order, with no new OCR junk (glued footnote numbers like *4Abel*, stray symbols, broken-off paragraphs).
- **`reading.test.js`**: no new words broken at a line end (*sum- mitate*), split in two (*pec catum*), printed twice, or missing from the dictionary (*guartum*).
- **`scan-maps.test.js`**: every word points to a real spot on a scan page.
- **`site.test.js`**: every chapter's address leads back to it, and every script the page loads is in the build.
- **`check-site.js`**: the built site has every page, the sitemap matches, and no internal link is dead. A failure stops the deploy.
- **`browser.js`**: the built site in Chromium, Firefox and WebKit (Safari's engine), with no internet: each reader draws its text, tapped words open a popup that fits the screen, case colors, hints, gender and the sentence breakdown work, as do the dictionary, the word list and the grammar tab. Phone screens don't scroll sideways, and no page throws an error or asks for a missing file. A failure stops the deploy.
- Also `breakdown`, `casectx`, `cards`, `readpath`, `parsecheck` and `tags` tests for those features.

**After it is published**, `live.yml` checks the real site every day (`tools/live/check.js`): its files, a sample of its pages, photos from every scan, whether the last deploy worked, and a word tapped in a browser. `backup.yml` copies git and the Releases to Cloudflare every week and tests the copy ([how to restore](tools/backup/README.md)). A failure in either opens an issue.

**Known OCR problems** are counted in `tests/known-issues.json`. A change only fails if it makes them worse. After fixing some, run `node tests/known-issues.js --update` to lower the counts.

---

## Link previews

`assets/og.png` (1200x630) is the picture shown when the site is shared, set by the `og:` tags in `index.html`. `.github/social-preview.png` (1280x640) is the one for the GitHub repo. Both are taken from the built site, so make them again when the reader or the popup changes its look:

```sh
node tools/site/build.js /tmp/site && node tools/preview/make.js /tmp/site
```

Then raise the `?v=` number on `og:image` in `index.html`, so apps that kept the old picture fetch the new one. GitHub's has to be uploaded by hand, under Settings > General > Social preview.

---

## Licences

**Code** (site, engine, tools): GNU General Public License v3.0 or later. See `LICENSE`. Copyright (C) 2026 cmorterud. This program is free software, distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; see the GPL for details. The licence covers the code only. The dictionary data and texts keep their own terms.

**Dictionary data** is from *WORDS* by William Whitaker (1936–2010), who released it for any use. His licence is in `WHITAKER-LICENCE.txt`. Source: https://github.com/mk270/whitakers-words

**Texts** (all public domain):

- **Bible**: Clementine Vulgate as printed in *Biblia sacra vulgatae editionis*, ed. Michael Hetzenauer (Ratisbon and Rome: Pustet, 1914). Read from the University of Toronto copy: https://archive.org/details/bibliasacravulga00helzuoft. Cross-checked word by word against a second scan. Every change is logged (`sources/vulgate/corrections.json`, `ocr/vulgate/words.json`). The editor's section titles, margin summaries and footnotes are left out. The Clementine Vulgate Project's text (https://vulsearch.sourceforge.net/), which the site showed before, was used only to find where chapters and verses start and to compare.
- **Confessions**: *S. Aurelii Augustini Confessiones, ad fidem codicum Lipsiensium et editionum antiquiorum recognitae* (Leipzig: Tauchnitz, 1837). Read from the Wellesley College Library copy: https://archive.org/details/saureliiaugustin00augu and checked against the page images. Every change is logged (`sources/confessions-1837/corrections.json`, `ocr/confessions-1837/words.json`). Only the section numbers come from elsewhere: the Maurist numbering, as in Migne's *Patrologia Latina* vol. 32.
- **Prayers**: *A Manual of Prayers for the Use of the Catholic Laity* (New York: Christian Press Association, 1896), Latin and English. Read from Harvard's copy: https://archive.org/details/AManualOfPrayersCatholicLaity. The Latin was compared with a Roman Breviary (1888), a Roman Missal (1889) and *The Raccolta* (1878). See [`PROVENANCE.md`](PROVENANCE.md#the-prayers).
- **Aquinas's talks on the prayers**: *Sancti Thomae Aquinatis Opera omnia*, tome XVI (Parma: Fiaccadori, 1865), opuscula V, VI and VII. Read from the University of Toronto (PIMS) copy: https://archive.org/details/sanctithomaeaqui16thom. Compared with volume XXVII of the Vivès edition (Paris, 1875). See [`PROVENANCE.md`](PROVENANCE.md#aquinass-talks-on-the-prayers).
- **Summa Theologiae**: Leonine edition, *Opera omnia iussu impensaque Leonis XIII P. M. edita*, tomes IV–XII (Rome, 1888–1906). Read from the University of Toronto (Robarts) copy: https://archive.org/details/operaomniaiussui04thom and the other tomes. Only Thomas's text is kept, without Cajetan's commentary or the editors' notes. Not yet checked word by word.
- **Summa contra Gentiles**: Leonine edition, tomes XIII–XV, read the same way. Not yet checked word by word.

**Fonts** (`assets/fonts/`): Cinzel, Source Sans 3 and Source Serif 4, under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).

**English translations** shown for each form are generated by templates from each entry's first meaning. They are rough literal guides, not a translation of the Bible or of the other texts.
