# Provenance: the technical record

**New here? Read [PROVENANCE.md](PROVENANCE.md) first.** It says the same in plain words, in a few minutes. This page is the full record, for programmers and researchers: every step, file and measurement.

<details>
<summary>Contents</summary>

- [Where the per-word data is kept](#where-the-per-word-data-is-kept)
- [Status](#status)
- [The site's text, built from the scan](#the-sites-text-built-from-the-scan)
  - [The Vulgate](#the-vulgate)
  - [The Summa Theologiae](#the-summa-theologiae)
  - [The Summa contra Gentiles](#the-summa-contra-gentiles)
- [The prayers](#the-prayers)
- [Aquinas's talks](#aquinass-talks)
- [Which reading a word has in its sentence (context tags)](#which-reading-a-word-has-in-its-sentence-context-tags)
- [Mirroring scans to Cloudflare R2 (optional)](#mirroring-scans-to-cloudflare-r2-optional)
- [Seeing the printed word in the reader](#seeing-the-printed-word-in-the-reader)
- [Corrections format](#corrections-format)
- [Cross-checking two scans of the same text](#cross-checking-two-scans-of-the-same-text)
- [Trained OCR model](#trained-ocr-model)
- [What gets flagged for review](#what-gets-flagged-for-review)
- [Sentence breakdowns](#sentence-breakdowns)
- [Grammar lessons](#grammar-lessons)
- [The English beside the Bible](#the-english-beside-the-bible)
- [The English beside the Confessions](#the-english-beside-the-confessions)
- [Another edition's words in the Confessions](#another-editions-words-in-the-confessions)
- [The English beside the Summa](#the-english-beside-the-summa)
- [What a word is doing in its sentence](#what-a-word-is-doing-in-its-sentence)
- [The fonts](#the-fonts)

</details>

Verba aims to show, for every text it hosts, that the words come from a public domain
printed edition. Each text is traced back to page images of that edition:

1. **The edition.** `sources/<id>/manifest.json` names the printed edition, when it was
   published and why it is in the public domain, and links its title page.
2. **The scans.** The manifest lists every page image used: where the library hosts it
   (and our mirror, if any) and its sha256 hash. The images are not stored in this
   repository. `tools/ocr/fetch_scans.py` downloads them and stops if any image no
   longer matches its hash, so anyone can fetch exactly the pages that were read.
3. **The OCR.** `ocr/<id>/` holds what Tesseract read from each page (the title page
   included), word by word with its position on the page. `settings.json` records the
   image settings, chosen by trying several and keeping the one whose output the
   Verba engine parses best, and `run.json` the Tesseract version, a hash of the Latin
   model it used and the GitHub Actions run that produced it.
4. **The word list.** `ocr/<id>/words.json` (kept out of git, see below) keeps, for every word, what the OCR read
   (`ocr`), the final reading (`text`) and, where they differ, why (`rule`):
   - `split` / `joined`: words the OCR ran together or broke apart ("ethomo" to "et homo")
   - `letter-swap`: the only common Latin word one typical OCR confusion away
     ("invocahunt" to "invocabunt", "Agypti" to "Ægypti"), checked with the Verba engine
     and the forms that occur in the Clementine Vulgate Project's text
     (`tools/ocr/vulgate-forms.json`, counts only)
   - `second-opinion`: the Internet Archive's own OCR of the same spot, when it parses
     and is within two letters of ours (that OCR is only ever a second opinion;
     `ocr/<id>/ia/source.json` names the file)
   - `ligature`: œ for æ, where the form with œ occurs in the Vulgate and the one with æ
     (almost) never does: the OCR reads nearly every œ of the 1914 printing as æ
   - `note-mark`: a footnote letter or a mark printed through from the other side of the
     leaf, read glued to the front of a word ("bFiat", "wquem"); only for printings whose
     manifest sets `"note_marks"` (the 1914 Vulgate), and only when the rest is a word
   - `review`: a reviewer's reading (nearly always Claude, an AI model; `by` says who), from `sources/<id>/corrections.json`
   Anything doubtful is flagged rather than changed: words that don't parse, words the
   two OCRs read differently, and words Tesseract was unsure of. The text can always
   be rebuilt from the page images, the settings and these rules.
5. **The review.** `ocr/<id>/word-check.md` lists every automatic fix and every flag, and
   `ocr/<id>/compare-*.md` every place where the scan and the site's current text
   disagree. A reviewer checks the flagged words against the page image and records the
   reading in `sources/<id>/corrections.json`. The scan is the authority: readings are
   never taken from a modern edition, whose editorial choices may be protected.

The whole chain runs in the "OCR from scans" GitHub Actions workflow
(`.github/workflows/ocr.yml`), so the step from image to text is public and repeatable.
One workflow serves every source. A plan job lists the pages and splits them into
parallel jobs of about 25 pages (at most 24 jobs; `shard_pages` and `max_shards` in a
manifest change that, and the Aquinas manifests allow 48). Each job downloads, checks and
reads only its own pages, and one collect job per source merges them, runs the word and
grammar checks, writes the comparison and commits to `ocr/<id>/`. Aquinas's two-column
pages are put into reading order first (`tools/ocr/reorder_columns.py`) and written out as
plain text per volume; the grammar check is skipped for them. Run it by hand with a list
of sources (for example `confessions-1837 vulgate`); it can also read only the pages with
no OCR yet, only copy pages to the scan mirror, or collect an earlier run's jobs again.
Pushes don't start it, and `mirror.yml` and `ocr-train.yml` are manual too.

## Where the per-word data is kept

The page files (`ocr/<id>/NNNN.json`), the word list (`words.json`) and the cross-check and
grammar files (`crosscheck*.json`, `grammar.json`) hold data about every single word: for
the Vulgate about 100 MB a run, for Aquinas's opera omnia several GB, and git would keep
every run forever. To keep the repository within GitHub's limits (about 1 GB), they are
stored as assets of a GitHub Release, one per source (tag `ocr-data-<id>`), and git keeps a
pointer next to where each file would be: `words.json.ref.json`, `pages.ref.json` (with the
sha256 of every page file), and so on. Each pointer names the asset and its sha256; assets
are named by the hash of what they hold and never replaced, so every commit still names
exactly the data it was built from, and `tools/ocr/bulk.py` refuses a download whose hash
doesn't match. `python3 tools/ocr/bulk.py fetch ocr/<id>` downloads them (the Python tools
and `build_words.js` do this by themselves when a file is missing); `ocr.yml` uploads a
run's data and commits the pointers. The text (`ocr/<id>/text/`), corrections, manifests,
reports and the reader's scan maps stay in git. Files committed before this (up to commit
4d135034) are still in the git history.

## Status

| Text | Edition | Scans | OCR | Reviewed |
| --- | --- | --- | --- | --- |
| *Confessions* (primary; **the site's text**) | Leipzig: Tauchnitz, 1837 (first printing) | Internet Archive `saureliiaugustin00augu`, leaves 27-314 (`sources/confessions-1837`) | done, Books 1-13 | yes: flagged words, disputes with the 1886 scan, and every place that differs from Migne |
| *Confessions* (cross-check) | Leipzig: Tauchnitz, 1886, same plates | Internet Archive `saureliiaugustin0000carh`, leaves 27-316 (`sources/confessions`) | done, Books 1-13 | Book 1 |
| Vulgate (primary; **the site's text**) | Ratisbon/Rome: Pustet, 1914 (Hetzenauer) | Internet Archive `bibliasacravulga00helzuoft`, leaves 25-1232 (`sources/vulgate`) | done | disputes with the second copy where the earlier text sided with neither scan or with the second; not yet: the places in `ocr/vulgate/site-text-changes.md` |
| Vulgate (cross-check) | the same 1914 printing, another copy | Internet Archive `biblia_sacra_vulgatae_etitionis_1914`, leaves 23-1230 (`sources/vulgate-1914b`) | done | (used to cross-check) |
| *Summa Theologiae* (**the site's text**) | Rome: Leonine edition, tomes IV to XII, 1888-1906 | nine Internet Archive items, one a tome (`sources/aquinas-st/scan-manifest.json`) | done | in part: logged in `sources/aquinas-st/corrections.json`; not word by word against the second scans |
| *Summa contra Gentiles* (**the site's text**) | Rome: Leonine edition, tomes XIII to XV, 1918, 1926, 1930 | three Internet Archive items, one a tome (`sources/aquinas-scg/scan-manifest.json`) | done | in part: logged in `sources/aquinas-scg/corrections.json` |

The years of the Leonine tomes were read on their title pages. The Internet Archive's own records say 1882 for many of them, the year the series began.

All six texts on the site are built from their scans (below). The prayers and Aquinas's talks have their own sections, [The prayers](#the-prayers) and [Aquinas's talks](#aquinass-talks).

## The site's text, built from the scan

`tools/ocr/site_text.py build confessions` writes the reader's book files
(`confessions/<book>.json`) from `ocr/confessions-1837/words.json` alone: every word on the
site is a word read from the page, with its logged correction, if any, applied. It leaves
out what isn't text: running heads, page numbers and the printer's signatures at the foot
of a page (`"signature"` in the manifest), the chapter marks ("C. II.", shown as the
chapter heading instead), specks the OCR read as punctuation, and marks the printing
never uses (`|`, `$`, `£` and the like). Spelling, punctuation, the editor's bracketed
notes and Scripture references, and the chapter divisions are the 1837 edition's.

The printing has no numbered sections, so the site keeps the Maurist section numbers
(as in Migne's *Patrologia Latina*, the site's earlier text) for links. Where each book,
chapter and section starts is stored in `sources/confessions-1837/structure.json`, as the
first word of each on the scan; it was made once (`site_text.py structure`) by lining
the OCR up with the earlier text and starting each section at a sentence. Where the two
editions start a chapter at a different sentence, the printing's chapter mark wins and the
section numbers move with it.

The same script writes `confessions/scan/confessions-1837/<book>.json`, which places every
word exactly on the page it was read from (no alignment), so the reader's "See it on the
printed page" boxes the word itself; `scan_map.py` keeps those files and lines up only the
cross-check scan.

`site_text.py changes confessions <git-rev>` compares the site's text at a revision with
the built text and writes `ocr/confessions-1837/site-text-changes.md`: what changed from the
Migne transcription, separating spelling (*literas* for *litteras*, *adquiescere* for
*acquiescere*), spacing (*quo modo* for *quomodo*) and the places where the words differ.
Each of those was checked on the page image: either the print reads so (an edition
difference, logged in `corrections.json` as a confirmed reading, or in
`migne-only-checked.json` where the print has no word), or it was an OCR error, corrected
and logged.

### The Vulgate

`tools/ocr/bible_text.py build` writes `bible/<book>.json` from `ocr/vulgate/words.json`
and `sources/vulgate/structure.json` alone, the same way. A page of the 1914 printing holds
more than Scripture, and the script sorts it by its place on the page
(`page_layout`): the Scripture text, with its chapter numbers and superscript verse numbers
(used to place the verses, not shown as text); the editor's section titles ("Creatio cæli
et terræ, 1, 1—2, 3.", "26(27). Protector derelicti."), his summaries in the outer margin,
the footnotes of cross-references, his references in parentheses in Psalm titles, and the
printer's signature, all left out. Lines of the text column in which no word is in the
Clementine text at all are left out too, as titles or notes the layout rules missed;
`structure.json` lists them (`left_out_lines`) and the report counts every word left out
and why. The poetical books are set one line of verse to a printed line, run-over lines
indented: the site keeps those line breaks. Labels the printing sets as headings before a
verse (ALEPH., BETH. in Lamentations and Psalm 118) become the reader's labels.

`structure.json` holds where every verse starts, as the first word of each on the scan. It
was made once (`bible_text.py structure <git-rev>`) by lining the OCR up with the
Clementine Vulgate Project's text, which has the same chapters and verses, and then
moving each start to the printed verse number next to it: 33,594 of 35,809 verses start
at their printed number, 2,209 by the words alone, and 6 had no word read from the scan
(the OCR missed their lines; they have been read since, and none is empty now). The chapters and verse numbers are the printing's; the
Clementine text only helped find them.

`bible/scan/vulgate/<book>.json` places every word exactly on the page it was read from,
and `scan_map.py bible` lines up the second copy of the printing. `bible_text.py changes
<git-rev>` writes `ocr/vulgate/site-text-changes.md`: every place where the built text
differs from the Clementine Vulgate Project's, with the page, the logged correction and
what the second copy reads.

In December 2026 every page image was proofread: an AI model typed each page without being shown the site's text, and
where the two differed Claude Opus 5.6 looked at the spot again. Capitals, punctuation, headings and footnotes were not
compared. The readings are in `sources/vulgate/corrections.json`; the method is in
[tools/batch/README.md](tools/batch/README.md) (`pages` and `judge`).

### The Summa Theologiae

`tools/aquinas/summa.py build` writes `summa/` from the Leonine OCR page files
(`ocr/aquinas-st/<leaf>.json`, tomes IV to XII; leaf = volume index x 10000 + leaf in that
volume's Internet Archive item). The stretches of each tome that hold the Summa, and the
question each starts at, are in `sources/aquinas-st/summa.json`. Nothing on the Leonine
pages but Thomas's text is kept, and the script sorts each page in four steps:

1. Reading order: every page is re-read from its word boxes by
   `tools/ocr/reorder_columns.py`, with a line set across the gutter kept whole only if it
   looks like a heading (capitals, or the references under an article's title).
2. Whose text: Thomas is set larger than Cardinal Cajetan's commentary, and the editors'
   notes and readings at the foot of the page are smaller still. The line pitch of each
   column tells them apart (`tools/aquinas/summa_layout.py`: about 53 px for Thomas, 44 for
   Cajetan, 35 for the notes, at the width of tome IV's scans), helped by the book's
   order: the commentary of an article starts under the heading "Commentaria Cardinalis
   Caietani" and lasts until the next ARTICULUS. Running heads, marginal references and the
   note marks in the text (digits, asterisks, raised letters) are left out. The Supplement
   (end of tome XII) has no commentary and is set in the smaller type, with run-in article
   heads ("ART. IV. UTRUM ...") and line numbers between the columns.
3. Structure: QUAESTIO and ARTICULUS headings (the OCR's misreadings matched by edit
   distance and their ordinal numbers parsed), the article's title (UTRUM ...), and its
   sections: the objections (AD PRIMUM SIC PROCEDITUR, PRAETEREA), SED CONTRA, RESPONDEO
   DICENDUM and the replies (AD PRIMUM ERGO DICENDUM). Where the OCR lost a heading, an
   article is started from its first line, or from an objection that follows replies.
   Hand fixes checked on the page images are in `sources/aquinas-st/summa-fixes.json`.
4. Every word keeps its place on the scan: `summa/scan/aquinas-st/<part>-<question>.json`
   boxes each word exactly where it was read, so the reader's "See it on the printed page"
   shows it. A word split by a hyphen at a line end is joined (logged with the rule
   "joined"); marks removed from a word, the restored "Ad" of an ornamented initial, and
   similar changes are logged per word with their rule.

`ocr/aquinas-st/summa-report.md` counts the questions and articles of each part against
the Summa's (Ia 119 questions, 584 articles; Ia-IIae 114, 619; IIa-IIae 189, 917; IIIa 90,
549; Supplement 99) and lists every place the script was unsure of. Nothing of the Summa is
missing from the Leonine tomes IV to XII: tome XII ends IIIa at question 90 and prints the
Supplement after it. The text has not yet been checked word by word against the second
scans (`ocr/aquinas-st-copy2`, which has no copy of tomes IX and X).

In December 2026 every place in the two Summas where a word was not in the dictionary, was split
or doubled, or had a stray letter or number stuck to it (8,568 places) was read again from the page
images by AI models (Claude), with no person checking. A first model read each boxed word without
being shown the site's text; where it differed, a second read it the same way, a third settled
disagreements, and about 600 riskier changes (words removed, joined or much longer) were checked once
more against the page. Each change is in the two `corrections.json` files with who read it. Places the
readings did not agree on were left as they were.

### The Summa contra Gentiles

`tools/aquinas/scg.py build` writes `scg/` from the Leonine OCR page files
(`ocr/aquinas-scg/<leaf>.json`: tome XIII, books I and II, 1918; tome XIV, book III, 1926;
tome XV, book IV, 1930). The stretches of each tome that hold each book are in
`sources/aquinas-scg/scg.json`; the editors' prefaces, the appendices that reproduce the
autograph's drafts, and the indices are left out. The Leonine pages are made like its Summa
Theologiae pages, so the script reuses `summa.py`'s steps:

1. Reading order as for the Summa, and where the column split cut a heading in two
   ("Commentaria" | "Ferrariensis", "CAPITULUM" | "SEPTIMUM") both columns above it are
   read before the heading and both below it after. Pieces of one printed line that the
   OCR read as two (a run of italics) are put back together.
2. Whose text: Thomas's text in the larger type, then the editors' readings of the
   manuscripts ("7 ordinatorum] ordinandorum Gbcd"), then, from the heading "Commentaria
   Ferrariensis", the commentary of Francis Sylvester of Ferrara, until the next CAPITULUM.
   The line pitch tells the three types apart; each tome's scans are scaled to the Summa's
   sizes (`pitch_scale` in scg.json). The editors' note under a heading on where the
   autograph has the chapter ("A 4r a 42.", "sine titulo") is left out. The Leonine prints
   the commentary on a long chapter in parts: Thomas's text that resumes after commentary
   without a heading stays in the same chapter.
3. Structure: books from the stretches; chapters from their CAPITULUM headings (ordinals
   read by edit distance; a number the OCR cut short is taken from the order); paragraphs
   from the printed indentation. Where the Leonine prints two chapters as one (I 51-52,
   II 13-14, 28-29, 80-81, III 5-6, 8-9, 95-96, 136-137) the reader shows them as one. The
   big ornamented initial that opens every chapter is not read by the OCR: the first word
   is completed with the letter that makes it a word the volumes print elsewhere
   ("ULTITUDINIS" -> "Multitudinis", rule "initial").
4. Every word keeps its place on the scan in `scg/scan/aquinas-scg/<book>-<chapter>.json`.
   Reviewed readings are in `sources/aquinas-scg/corrections.json`.

`ocr/aquinas-scg/scg-report.md` counts chapters per book against the work's (102, 101, 163,
97) and lists every place the script was unsure of.

The Contra Gentiles was then read again line by line, all of it (December 2026): an AI model (Claude
Opus) typed each of the 49,609 printed lines from the page image without being shown the site's
text, and where its typing differed from the text, a second reading of the same model compared the
two against the page. About 2,960 words and numbers were put right, many of them short words the
first OCR had dropped ("se", "ex", "eo") and chapter numbers of Bible references. No person has
checked them. Punctuation was not compared, the editors' margin notes and footnotes were left out,
and a few places the readings could not settle were left as they were, so errors remain.

The First Part (Prima Pars) of the Summa Theologiae was then read the same way (December 2026): all
57,166 printed lines, and about 1,260 words and numbers put right. The first half of the Second Part
(Prima Secundae) followed: all 56,863 printed lines, and about 1,490 words and numbers put right.
Then the second half of the Second Part (Secunda Secundae): all 82,593 printed lines, and about 4,100
words and numbers put right. Last came the Third Part and its Supplement: all 90,149 printed lines,
and about 2,900 words and numbers put right. So the whole Summa has now been read this way.

## The prayers

`prayers/` holds 13 prayers. The Latin and the English come from the same book, which prints them in facing columns, so both have the same proof.

**The book.** *A Manual of Prayers for the Use of the Catholic Laity: the Official Prayer Book of the Catholic Church* (New York: Christian Press Association, 1896), in [Harvard's copy](https://archive.org/details/AManualOfPrayersCatholicLaity). Its [title page](https://iiif.archive.org/iiif/AManualOfPrayersCatholicLaity$8/full/1200,/0/default.jpg) is dated 1896, and the back of it says copyright 1888 and 1896. The Archive's record says 1898; the title page is trusted. A book published before 1931 is in the public domain in the United States. It doesn't name the translators, so outside the United States the English isn't settled.

**The second books.** Each prayer's Latin was compared with another old printing, and the popup shows that page too:

| Book | Prayers |
| --- | --- |
| [*Breviarium Romanum*](https://archive.org/details/p2breviariumroma00cathuoft), Ratisbon: Pustet, 1888 ([title page](https://iiif.archive.org/iiif/p2breviariumroma00cathuoft$9/full/1200,/0/default.jpg), MDCCCLXXXVIII) | Gloria Patri, Pater noster, Ave Maria, Apostles' Creed, Confiteor, Te Deum, Veni Creator, Pange lingua |
| [*Missale Romanum*](https://archive.org/details/missaleromanumex1889cath), Tournai: Desclée, 1889 ([title page](https://iiif.archive.org/iiif/missaleromanumex1889cath$7/full/1200,/0/default.jpg), m.dccc.lxxxix) | Sign of the Cross, Nicene Creed, Adoro te devote |
| [*The Raccolta*](https://archive.org/details/TheRaccolta1878), Woodstock, Maryland, 1878 ([copyright page](https://iiif.archive.org/iiif/TheRaccolta1878$7/full/1200,/0/default.jpg)) | Angelus, Salve Regina (lines 1 to 6) |

**How they were read.**

1. Claude (an AI model) read each prayer, in both languages, from the page images into `sources/prayers/text.json`. No text was taken from memory or another edition.
2. `tools/prayers/read.py` read the same parts of the pages with Tesseract: `ocr/prayers*/words.json`, every word with its place. The parts are in `sources/prayers*/regions.json`. These files are small, so they are in git.
3. `tools/prayers/build.py` lines the two readings up. A word the OCR read differently must be in that book's `corrections.json`, looked at again on the page image; otherwise the build fails. So every one of the 1,099 Latin words, and every English one, is on its page.
4. The second books go through the same steps. Where one prints another word (*vos, fratres* for *vobis, fratres* in the Confiteor), its log says so and the popup shows it. The text keeps the 1896 book's word.

Left out: crosses, the choir's asterisks, and stage directions. Printed capitals that only decorate are written small. The titles, the line numbers and the sentence about each prayer are Verba's own.

**Which reading each word has** (`prayers/tags/`) was set word by word by Claude, not by the tagger below, so every tag is a sure one. Where a word means something else in a prayer than it usually does (*ventris*: womb, not stomach), `verse-meanings.json` gives the meaning and the 1896 book's English that shows it.

Page images are fetched with `tools/ocr/fetch_scans.py` and checked against the SHA-256 in each `manifest.json`.

## Aquinas's talks

`talks/` holds four of Aquinas's sermon-commentaries (*collationes*): on the Hail Mary (`ave`, one part), on the Our Father (`pater`, nine parts), on the Apostles' Creed (`creed`, twelve parts) and on the two precepts of charity and the Ten Commandments (`precepts`, thirteen parts). The parts are the book's own; the first part of `precepts` is the opening, which has no heading there. They survive as reports by listeners, in Latin. Benedict XVI's [general audience of 23 June 2010](https://www.vatican.va/content/benedict-xvi/en/audiences/2010/documents/hf_ben-xvi_aud_20100623.html) places the preaching on the prayers and the Ten Commandments in Lent 1273, at San Domenico Maggiore in Naples. There is no English beside them.

**The book.** *Sancti Thomae Aquinatis Doctoris Angelici ordinis praedicatorum Opera omnia*, tomus XVI (Parma: Fiaccadori, 1865), in the [University of Toronto's copy](https://archive.org/details/sanctithomaeaqui16thom) (the PIMS library).

- Its [title page](https://iiif.archive.org/iiif/sanctithomaeaqui16thom$7/full/1200,/0/default.jpg) (leaf 7) reads *Parmae, typis Petri Fiaccadori, MDCCCLXV*. The title page of the part inside it, *Opuscula theologica et philosophica, volumen primum* ([leaf 11](https://iiif.archive.org/iiif/sanctithomaeaqui16thom$11/full/1200,/0/default.jpg)), says MDCCCLXIV. The Archive's record says 1852, when the series began; the title pages are trusted.
- Published before 1931, so in the public domain in the United States. The title page names no editor.
- Opusculum III, *In duo praecepta caritatis et in decem legis praecepta, expositio*: leaves 117 to 134, pages 97 to 114.
- Opusculum V, *In orationem dominicam, videlicet Pater noster, expositio*: leaves 143 to 152, pages 123 to 132. Opusculum VI, *In salutationem angelicam, vulgo Ave Maria, expositio*: leaves 153 and 154, pages 133 and 134. Opusculum VII, *In symbolum apostolorum, scilicet Credo in Deum, expositio*: leaves 155 to 171, pages 135 to 151.

**The second book.** *Doctoris Angelici divi Thomae Aquinatis ... Opera omnia*, volume XXVII, ed. Stanislas Édouard Fretté (Paris: Vivès, 1875), also [Toronto's copy](https://archive.org/details/doctorisangelici27thom). Its [title page](https://iiif.archive.org/iiif/doctorisangelici27thom$7/full/1200,/0/default.jpg) says M DCCC LXXV (the Archive's record: 1871). The Ten Commandments are at leaves 152 to 178, the Our Father at 191 to 206, the Hail Mary at 207 to 210, the Creed at 211 to 237. It isn't a reprint of Parma: it follows manuscripts that its footnotes name, and says there where "Parm." reads otherwise. So where the two agree, they agree independently. The Ten Commandments are the exception. There it follows the 1865 text closely, even in some of its misprints, and takes only the division into chapters and their titles from a manuscript, as its footnote says. Its agreement proves less there; what proves those words is the 1865 page itself.

**How they were read.**

1. Claude (an AI model) read each talk from the page images into `sources/talks/text.json`. No text was taken from memory or another edition.
2. `tools/prayers/read.py` read the same parts of the pages with Tesseract: `ocr/talks*/words.json`, every word with its place. The parts are in `sources/talks*/regions.json`, without running heads and footnotes.
3. `tools/talks/build.py` lines the two readings up. In the 1865 book, a word the OCR read differently must be in `sources/talks/corrections.json`, looked at again on the page image; otherwise the build fails. So every one of the 40,482 words is on its page. One word, an *o* the OCR didn't see, was placed by eye (`at` in the log). The numbers in the references were checked on the page images too.
4. The second book goes through the same alignment, but a difference there doesn't stop the build, because it words many passages in its own way. 23,316 of the words of the three talks on the prayers are in the same place in it, and 14,792 of the 15,488 on the Ten Commandments. For the Hail Mary, every difference was read on the page image; for the Our Father and the Creed, a difference is logged only where Tesseract and the Internet Archive's own OCR agree, or where the Archive's OCR has our word. In the Creed, the 43 where both programs read another word than ours were read on the page image as well; so were the 39 such places in the Ten Commandments. Any other word is shown as not found there.

**Misprints put right**, each logged with what the book prints: *ventri* (ventris), *ad eamus* (adeamus), *pedem* (pedum), *feceret* (faceret), *Quiamdiu* (Quamdiu), *pena* (poena), *adversa* (adversus), *petionum* (petitionum); in the Creed *vitutem* (virtutem), *Chsistus* (Christus), *erat* (erant), *effectnm* (effectum) and *totius* printed twice. The second book has the right word in all of them but the first, which it misprints the same way, and *petitionum*, where it has another sentence. (*Ad eamus* is a wrong space, so it needs no entry in the log.) In the Ten Commandments: *amautem* (amantem), *dum* (cum), *Prime* (Primo), *contendis* (condendis), *jnstitia* (justitia), *occupationis* (occupationibus), *disiderabile* (desiderabile), *tamem* (tamen), *Domiuum* (Dominum), *pracepto* (praecepto), *nntrimentum* (nutrimentum), *Omnes* (Omnis), *effundat* (effundant), *adnlterium* (adulterium), *eum* (cum), *sieut* (sicut), *di-dilatastis* (dilatastis), *armatoria* (amatoria), *Hunc* (Hanc), and *ad* and *dicitur* each printed twice. *Zach. 8, 17: Ibidem 13, 3* is left as printed, though the verse of Zach. 8 is missing after it.

*Qui sunt caelo* for *qui sunt in caelo* is left as printed. So are *in judicii*, which the second book has too, and a reference to Proverbs 10:24 in the last part of the Creed with no quotation after it.

**Left out:** footnotes, running heads, and the title lines over each talk. The Vulgate labels beside the quotations are matched by program (`tools/quotes/`); Claude read all of them.

**Which reading each word has** (`talks/tags/`) comes from the tagger below. Claude then read every word's tag in the Hail Mary in its sentence. The corrections are in `sources/tags/talks-review.json`.

## Which reading a word has in its sentence (context tags)

The dictionary alone ranks a word's readings by how common they are, so *in rebus* showed the
dative first. `scg/tags/<book>-<ch>.json` names, for the words where it matters, the reading the
word has in its sentence; the popup puts it first (`tags.js`, made by `tools/tags/`, see
`tools/tags/README.md`). The tags are Verba's own:

1. **Tagger.** `tools/tags/tagger.js` chooses among the dictionary's readings of each word from the
   word and its neighbours. It is trained only on openly licensed Latin treebanks, the Late Latin
   Charter Treebank and CIRCSE's Seneca (both CC BY-SA 4.0, via
   [Universal Dependencies](https://universaldependencies.org/)), plus Verba's own reviewed tags.
2. **Review.** The words the tagger is least sure of (about a third) were read in their sentence
   by a model (Claude Haiku, then Claude Opus on every word where Haiku was unsure or disagreed
   with the tagger), choosing among the dictionary's readings. The choices are in
   `sources/tags/scg-review.json` (`by` says which model; `sig: null` where no reading is right).
3. **Retraining.** Reviewed chapters are added to the tagger's training, so each round tags the
   next chapters better.

The Index Thomisticus Treebank (CC BY-NC-SA) is used only to *measure* the tags, never shipped:
on Contra Gentiles I 1–30 the popup's first reading agrees with it for 94.7% of words (73.7% from
the dictionary alone). Where they still differ it is often the dictionary that lacks the right
reading (the relative *quae* as a neuter plural, *aliqua* as a neuter plural).

**Done so far:** Contra Gentiles Book I (four rounds, tagger plus model review; 93.8% agreement with the treebank) and Books II–IV (tagger only, no model review: 91.7%, 91.4% and 91.3% agreement, against about 76–78% from the dictionary alone), and the whole Summa Theologiae (`summa/tags/<part>-<question>.json`, tagger only, about 24% of its 1.8 million words tagged: 93.5% agreement on the 16,044 words of it that the treebank has, nearly all in the First Part and the Supplement). See `tools/tags/README.md`.

**In the Bible and the *Confessions*** there are no tags. Every book has a machine parse (`bible/parse/`, `confessions/parse/`; see "Machine parses" below), and the popup works the reading out from the parse when a word is tapped
(`casectx.js`, `rescore`): readings of the wrong part of speech or case step back, so *Deo vivo et
vero* shows "true" and *Reges eos* "you will rule". Measured on the New Testament against the
hand-made PROIEL treebank (used to measure only, never shipped; `tools/parsecheck/readings.js`), the
first reading is right in word and form for 94.0% of words (81.3% from the dictionary alone), and
the popup offers "X or Y" for 4.1% of words instead of 12.7%.

## Mirroring scans to Cloudflare R2 (optional)

If a library ever removes a scan, a mirror keeps the evidence. To turn it on, create an
R2 bucket and an R2 API token with write access to it, then in the repository's
Settings, Secrets and variables, Actions add:

- variable `R2_BUCKET`: the bucket name
- secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`

The workflow then copies each source's scans to `<bucket>/<id>/`. To use the mirror as
a fallback, make the bucket public (or give it a custom domain) and set `mirror_base` in
the manifest to `https://<public-bucket-url>/<id>`.

## Seeing the printed word in the reader

In the *Confessions* reader, a word's popup has "See it on the printed page": a crop of
the page the word was read from with the word boxed, the edition and the library copy,
a link to the whole page at the Internet Archive, and the same spot in the other scans of
the edition ("Other copies"), each marked as agreeing or reading the word differently.
Where the OCR's reading was changed by a logged rule, the popup says so.
The link names the page by the number printed on it (`sources/page-numbers.json`: the
Archive's own page numbers, checked against page images).

- `tools/ocr/scan_map.py` lines up the site's words with each scan's OCR (the
  same alignment the OCR checks use) and writes `confessions/scan/index.json` (the scans, primary
  first, with each page's size and text column) and `confessions/scan/<source>/<book>.json`
  (every word's page and box, paragraph by paragraph, in the reader's word order). The OCR
  workflow reruns it. A word the alignment can't place shows its neighbours' spot instead,
  and says so. When the site's text becomes the OCR text, every word places exactly; the
  Vulgate and other texts add an entry to `TEXTS` in the script.
- Browsers can't show JPEG 2000, so `mirror.yml` also makes grayscale AVIF copies of the
  pages (`tools/mirror/web_pages.py`, about 150 kB a page) and uploads them to
  `<bucket>/web/<source>/<leaf>.avif` with a 30-day cache lifetime.
  `web-pages.yml` does the same in parallel jobs for the bigger books. These copies are for
  display; the originals in the mirror stay byte for byte.
- The reader loads them from `image_base` in `confessions/scan/index.json` (set
  `IMAGE_BASE` in `scan_map.py`). Until that is set, the popup links to the pages at the
  Archive instead of showing them. To set it, give the bucket public read access in the
  Cloudflare dashboard (R2, the bucket, Settings, Public access): a custom domain on a zone
  in the same Cloudflare account gets Cloudflare's cache; the `r2.dev` address is
  rate-limited and meant for testing. Then `IMAGE_BASE = "https://<that address>/web/"`.
  Verba's bucket is served at `https://scans.verbalatin.org/`. The older address
  `https://verba-scans.codymorterud.com/` stays attached to the bucket as an alias, so links
  saved before the move still work.

Cost: R2 has no egress fees. The free tier is 10 GB-month of storage and 10 million reads
a month; a page image is read once per visitor and then cached by the browser (and by
Cloudflare's cache, with a custom domain).

## Corrections format

`sources/<id>/corrections.json` is a list of entries like:

```json
{"leaf": 671, "bbox": [412, 1880, 560, 1925], "ocr": "laudabilia", "reading": "laudabilis",
 "note": "OCR misread; checked against the page image"}
```

Other fields:

- `by`: who read the word on the page image, e.g. `Claude (read from the page image)` or
  `Cody (checked on the review page)`. `confirmed_by` is a second reader who agreed.
- `reading: ""` drops the OCR word. It is used for the second half of a word hyphenated
  across lines or pages when the OCR did not join the halves itself.
- `supplied: true` means part of the reading is not visible on this scan (for example a
  letter cut off at the page edge) and was supplied from the sense. Such words are never
  used to train the OCR model.

- `carried_from` and `carried_by`: the reading was made on another scan of the same text
  and carried here by `tools/ocr/carry_corrections.py` (see below). `carried_from` gives
  the source, leaf, box and OCR it was recorded on; `by` is still the person who read it.

## Cross-checking two scans of the same text

When a source's manifest names another scan of the same text (`crosscheck_with`), the
collect job runs `tools/ocr/crosscheck.py`: it lines the two OCR passes up word by word.
A word both scans read the same way is trusted, and each disagreement is listed with its
leaf and box in both scans (`ocr/<id>/crosscheck.json`, summary in `crosscheck.md`). The
Confessions are read from two printings of the same plates: the 1837 first printing
(primary) and the 1886 reprint. The Vulgate's two 1914 scans are cross-checked the same way.

`crosscheck-words.json` records which word pairs with which. `tools/ocr/carry_corrections.py`
uses it to carry readings from one scan's `corrections.json` to the other's, but only where
the reading plainly applies there. That means the other scan's OCR made the same misreading,
or already reads what the reading says, or made a close misreading of the same single word.
The two halves of a hyphenated word are carried together or not at all. Everything else is
listed for a person to read on the new scan.

## Trained OCR model

`.github/workflows/ocr-train.yml` fine-tunes Tesseract's `tessdata_best` Latin model on
lines whose every word has been checked (`tools/ocr/training_lines.py`): no word still
flagged, no running heads, and nothing supplied from outside the image (a word a reviewer
read from the page image counts as checked). A few pages are held out of training, and
`tools/ocr/eval_model.py` scores the stock model, the model the source is read with now,
and the new one on those pages' lines. The same workflow trains for any source: the
Confessions model was trained on every checked page; the Vulgate's on the pages with the
most reviewed words, plus the Confessions' training lines (`tools/ocr/cut_lines.py`) so it
keeps reading that book.

The run commits `ocr/<id>/train/`: `lines.json` (every training and test line with its
page and position), `eval.json` (error rates and the worst lines per model) and
`model.json` (the model's sha256, the pinned start model and tesstrain commit, and the
run that made it). The model itself is kept as a run artifact, and optionally as a GitHub
Release. It is used for OCR only if it scores better on the held-out pages, by naming it in
`sources/<id>/model.json` (one source) or `tools/ocr/model.json` (every other source);
`ocr.yml` then downloads it from its GitHub Release and checks its sha256 before OCR.
Readings in `corrections.json` belong to a place on the page, so they still apply after
a new model changes the OCR there; `run.json` records which model read each run.

## What gets flagged for review

Flags are generous on purpose: a person sees some words that turn out fine, so that few
real errors slip through. Besides words the engine can't parse, low OCR confidence and
disagreement with the Archive's OCR, `build_words.js` flags words that are valid Latin
but may still be wrong: words at the scan's edge (letters may be cut off), a line-final
word that forms a word with the next line's first, a word with a much more common
look-alike ("it" / "et"), and places where `grammar_check.py` (the Stanza parser) finds
disagreement or can't place a word. Tested on Book 1's OCR before review, these flags
covered all but 8 of the 142 words the review corrected; the 8 were running heads and the
second halves of split words, whose first halves were flagged.

## Sentence breakdowns

"Break down this sentence" in a word's popup takes a sentence apart into its clauses (breakdown.js).

- **Written breakdowns** (`bible/breakdown/`, `scg/breakdown/`, `prayers/breakdown/`, listed in each folder's `index.json`), in the format described at the top of breakdown.js (the site's build cuts the Bible's into one file per chapter), each with a translation and teaching notes. No person has checked them. Those of the Psalms (December 2026) and of Genesis, Exodus and Acts outside the Start here chapters (January 2027) were written by Claude Opus 5.6, which then read each verse again, clause by clause, against the Latin and compared its subjects, verbs and objects with the machine parse below; no second model read them. `tests/breakdown.test.js` checks that each still fits its sentence.
  - All 40 chapters of the [Start here](https://verbalatin.org/#start) path and all 13 prayers: written by Claude Sonnet 5.6 from the site's Latin (December 2026). Claude Opus then read every clause against the Latin and listed mistakes, mostly role marks, clause kinds and the order of the English, which were fixed. Claude Sonnet 5.6 then read the whole-sentence translations over. Both readers are AI, so mistakes may remain.
  - The rest of the four Gospels, except Mark 12:25: written verse by verse by Claude Sonnet 5.6, then each read against the Latin and corrected by Claude Opus 5.6 (`tools/batch/walk.sh`, December 2026).
  - John 1:1–18 was written earlier by Claude Haiku, then read through and corrected; the first three sentences of Contra Gentiles I, 1 were written by Claude.
- **Machine parses** (`bible/parse/<book>.json`, made by `tools/breakdown/export_parse.js` from the merged Vulgate parse files of `tools/batch`): for every book of the Vulgate, the breakdown is built from a dependency parse made by an AI model (Claude Sonnet 5.5 for the New Testament, Job, the Psalms and the wisdom books, and Claude Sonnet 5.6 for the rest of the Old Testament, with Claude Opus 5.5 re-reading the few that failed), not checked by a person. Since then, 461 verses have been corrected by Claude Opus 5.6 (January 2027), not by a person. First John 1:14, where the subject of *factum est* is *verbum*, not *caro*. Then about 1,100 verses picked out because something in them looked wrong: one verb with two subjects, a subject that can't agree with its verb, *I* or *you* verbs with a noun as subject, a written walk-through that disagreed. Each was read again, and 460 had a wrong subject or something close to it (*Quis es*, "Who are you?", with *quis* as the subject; psalm titles as the subject of the first verse). The corrections are kept in `sources/parse/bible.json`; `tools/breakdown/export_parse.js` puts them in again when the parses are remade, and `tests/job.test.js` checks that they are there. Verses with no such sign were not read again. Measured against the hand-made PROIEL parse of the Vulgate Gospels and Acts (used for measuring only), verbs agree about 95%, objects 92% and subjects 86%. The panel says so, and says when the model marked a verse unsure. The *Confessions* (`confessions/parse/`) were parsed the same way, sentence by sentence, by Claude Sonnet 5.6, one read each (December 2026); it marked 3 in 10 as unsure, and their accuracy could not be measured, because no hand-made parse of the book exists. A written breakdown wins over a parse, and a parse over the rules below. **Checks with no AI** (`parsecheck.js`, `tools/parsecheck/`): the panel marks with ✓ each subject and object that Verba's own grammar rules (the rule-based breakdown below, from the dictionary) also found; measured against PROIEL, those are right about 97% of the time, against about 89% for words only the model found. It also runs grammar rules on the parse itself (a subject must be able to be nominative, an adjective must agree with its noun, a preposition must take its noun's case...) against every dictionary reading of each word, and warns where the parse breaks one; about 8 in 10 such warnings were real errors, but they catch under 1% of all errors, so a parse with no warning is not thereby confirmed.
- **Everywhere else**, Verba works the breakdown out itself, with no AI, from its dictionary (each word's readings, with the context tags where a text has them) and the sentence's punctuation. These are rules, not understanding: on John 1:1–18 they find 84% of the verbs, 78% of the subjects and 83% of the objects that the written breakdowns mark, and get the number of clauses right in 78% of sentences. They give no translation.

## Grammar lessons

The lessons at `lessons/` (`tools/lessons/data.js`) were written by an AI model (Claude Sonnet 5.6), and read through by a second (Claude Opus), whose corrections were made. The 15 from “Him, his, to him” on were written by Claude Opus 5.6 and read through by Claude Sonnet 5.6. Their topics are the ones the machine parses (`bible/parse/`) and the dictionary find most often in the four Gospels among those the first 14 lessons left out. No Latin teacher has checked them, and each page says so. The Latin is quoted from the Vulgate as this site has it. The English in the lessons is the model's own, not the Douay-Rheims. `tests/lessons.test.js` checks that each quotation is in its verse and that each answer is one the dictionary (and, where a question asks a word's job, the verse's machine parse) allows.

## The English beside the Bible

The "English" button under a verse shows the Douay-Rheims Bible in Challoner's revision (`bible/en/`), from the transcription at <https://archive.org/download/thebibledouayrhe08300gut/8300.txt> (SHA-256 `f160107f12cff3546801b94981f28bf55841c2cc40a9f0f78b5d28d1712b5f91`). That file names no printed edition, so the text was compared with four scanned printings of 1858 and 1914: 97.5% of its words stand in the same place in the closest one ([P.J. Kenedy & Sons, copyright 1914](https://archive.org/details/theholybibletran00unknuoft)). 47 missing verses were read from that printing's pages, and typing slips in 751 verses corrected from the printings. The comparison, the terms and every change are in [tools/english/README.md](tools/english/README.md).

## The English beside the Confessions

The "English" button under a section shows E. B. Pusey's translation of 1838 (`confessions/en/`), from Project Gutenberg's etext 3296 at <https://archive.org/download/theconfessionsof03296gut/tcosa10.txt> (SHA-256 `d2eaa086a13ebbfe06688646ce6c755c5787195579424b9dafc255f2bdf61ba5`). The text was compared with six scans of printed copies: 98.7% of its words stand in the same place in the [first edition](https://archive.org/details/confessionsofsau00auguuoft) (Oxford: J. H. Parker, 1838). All 453 sections have their English, divided by the section numbers those copies print. It is in the public domain: its [title page](https://iiif.archive.org/iiif/confessionsofsau00auguuoft$9/full/1200,/0/default.jpg) is dated 1838, and Pusey died in 1882. The full record, with every change, is in [tools/english/README.md](tools/english/README.md#the-english-beside-the-confessions).

## Another edition's words in the Confessions

The site's *Confessions* are the 1837 Tauchnitz printing, and stay as that book prints them. In 49 places a small label, "another edition", shows what Pius Knöll's critical edition has instead (`variants.json`): *Corpus Scriptorum Ecclesiasticorum Latinorum* 33 (Prague, Vienna and Leipzig, 1896). It is in the public domain: it was printed in 1896.

- **Scans:** the [1896 printing](https://archive.org/details/corpusscriptoru11wiengoog), and a [photographic reprint of 1962](https://archive.org/details/corpusscriptorum0033unse), whose scan is the clearer one. The note links to its page.
- **How the places were chosen:** the scans' OCR was compared with the site's text, word by word, in all 13 books. About 1,260 places have different words. Claude chose 49 where the difference changes the meaning and can be shown in a few words. Many others are word order, spelling or small words, and are not on the site.
- **How they were checked:** Claude read each one on the page images of both books, with Knöll's footnote. The line on the old copies ("Ten old copies have our wording") counts the manuscripts that footnote lists. No Latinist has checked them.
- Knöll prints *u* for *v*. The notes spell his words as the site does.
- The English of both wordings was written by Claude.

## The English beside the Summa

The "English" button under a paragraph shows the translation by the Fathers of the English Dominican Province (`summa/en/`), for Parts I, I-II, II-II and III. The Supplement has none yet. The text comes from Project Gutenberg's etexts [17611](https://archive.org/details/summatheologicap17611gut), [17897](https://archive.org/details/summatheologicap17897gut), [18755](https://archive.org/details/summatheologicap18755gut) and [19950](https://archive.org/details/summatheologicap19950gut). Those follow a later printing, so the text was compared word by word with scans of the printings dated 1913 to 1929, and put back to their wording and their references in about 10,000 places. Every reference was found in a dated scan, 236 of them by reading the page image. 952 words could not be found in the scans' text, and are listed: they are spelling, Greek, or misread by the scans' OCR. It is in the public domain in the United States because those printings are older than 1931. The files' hashes, the dated page of every volume, and every change are in [tools/english/README.md](tools/english/README.md#the-english-beside-the-summa).

## What words mean in Aquinas

`aquinas.json` holds the meanings the popup puts first in the *Summa Theologiae* and the *Summa contra Gentiles*. Claude went
through the dictionary words used most in the two books and picked those whose first meaning (the Bible's) doesn't fit Aquinas.
Each choice was then compared with the English *Summa* beside the Latin: how often the paragraphs with the Latin word have the
new meaning's English, against the old one's. Nearly all matched more often than before (*patet*: "clear" in 27% of its paragraphs,
"stand" or "open" in 4%). The dictionary's own meanings are still shown after his. No other text on the site uses the list.
The words and names of his that the dictionary lacked (*praelatus*, *metaphorice*, *Averroes*) are in `tools/corrections.json`.

## The books Aquinas names in short

`references.js` holds the titles he shortens (*Ethic.*, *de Div. Nom.*, *I ad Cor.*), what each stands for and who wrote it. Claude
wrote the list from what the two Summas print; no edition's index was copied. About 14,200 shortened words are matched (December 2026).

- **Who wrote it.** Several writers have an *On the Trinity* or an *On Duties*. There the popup names the one the sentence names. Where it
  names none, the popup lists those it could be. The one exception is the *Rhetoric* and the *Topics*: with no name they are taken for Aristotle's.
  Claude read the fifteen places where the *Rhetoric* has no name and recognized each as his (not looked up in an edition).
- **Books believed to be someone else's.** The note says who Aquinas thought wrote it, and who is thought to have written it now.
- **Chapters.** A chapter or book number is shown only if the book has that many. It is the number the text prints, or what the scan read there.
- **Checks.** In about 4,900 places a writer is named just before the title. All agree with the list but six, and those six were read: in five Aquinas names
  the writer he believed in, and in one the name belongs to another point. The Bible references were compared with those `tools/quotes/find.js` reads by
  its own rules: the 6,000 and more that both find all agree (`tests/references.test.js`). Claude also read 490 places, two or three for every book, and found none wrong.
- **The talks.** Their print (Parma, 1865) spells with J and uses ordinary numbers: "Jac. 1, 6" is James, chapter 1, verse 6. So `find()` reads them in a mode of
  its own, and what it says of the Summas is the same with or without it. 984 references are matched, those with the name in full before a number included ("Oseae 2, 20").
  Each was compared with the Bible verse whose words stand beside it, by program, and Claude read those the program could not settle. 48 name the wrong place ("Joan. 1" for 1 John 2:1), and Claude
  checked each of these on the page image: the book prints it so. They are listed in `SLIPS`, and the popup gives what is printed and where the words are. The text itself is left as
  printed. In four more the verse is right but has another number in our Bible (Psalm 115), so the popup names only the chapter.
- **Left out.** A title the scan misread (*Efhic.*, *Melaphys.*) is not matched. The cure is to correct the text.

## What a word is doing in its sentence

The line in the popup such as "the object of existimate" (`job.js`) is worded by rule from the same AI-made parses that pick the word's reading (`bible/parse/`, `confessions/parse/`). No person has checked them. The line is left out where the word's form can't do that job. Texts without a parse show no line.

In a few verses the parse's answer misleads, and a note written by Claude takes its place (`verse-meanings.json`, which names each note's source). So far that is *quæ* in Matthew 28:1, and *sicut* and *in quo* in Romans 5:12. The Romans note quotes two words of the Nova Vulgata (*eo quod*), which is under copyright; the verse itself stays as the 1914 book prints it.

## The fonts

`assets/fonts/` holds Cinzel, Source Sans 3 and Source Serif 4, downloaded from Google Fonts (`fonts.gstatic.com`) on 2026-12-23 and served from this site, so a visit isn't reported to Google. They are the files the site loaded from Google before, unchanged: the Latin and Latin Extended parts only. All three are under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
