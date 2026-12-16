# Provenance of the Latin texts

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
4. **The word list.** `ocr/<id>/words.json` keeps, for every word, what the OCR read
   (`ocr`), the final reading (`text`) and, where they differ, why (`rule`):
   - `split` / `joined`: words the OCR ran together or broke apart ("ethomo" to "et homo")
   - `letter-swap`: the only common Latin word one typical OCR confusion away
     ("invocahunt" to "invocabunt"), checked with the Verba engine and the forms that
     occur in the Vulgate
   - `second-opinion`: the Internet Archive's own OCR of the same spot, when it parses
     and is within two letters of ours (that OCR is only ever a second opinion;
     `ocr/<id>/ia/source.json` names the file)
   - `review`: a person's reading, from `sources/<id>/corrections.json`
   Anything doubtful is flagged rather than changed: words that don't parse, words the
   two OCRs read differently, and words Tesseract was unsure of. The text can always
   be rebuilt from the page images, the settings and these rules.
5. **The review.** `ocr/<id>/word-check.md` lists every automatic fix and every flag, and
   `ocr/<id>/compare-*.md` every place where the scan and the site's current text
   disagree. A person checks the flagged words against the page image and records the
   reading in `sources/<id>/corrections.json`. The scan is the authority: readings are
   never taken from a modern edition, whose editorial choices may be protected.

The whole chain runs in the "OCR from scans" GitHub Actions workflow
(`.github/workflows/ocr.yml`), so the step from image to text is public and repeatable.

## Status

| Text | Edition | Scans | OCR | Reviewed |
| --- | --- | --- | --- | --- |
| *Confessions*, Book 1 | Leipzig: Tauchnitz, 1886 | Internet Archive `saureliiaugustin0000carh`, leaves 27-46 | done (89% word-for-word match with the current text) | not yet |
| *Confessions*, Books 2-13 | same | | | |
| Vulgate | to be chosen (Hetzenauer 1914 or Vercellone 1861) | | | |

Until a text is reviewed, the site's text still comes from the transcriptions credited
in the README.

## Mirroring scans to Cloudflare R2 (optional)

If a library ever removes a scan, a mirror keeps the evidence. To turn it on, create an
R2 bucket and an R2 API token with write access to it, then in the repository's
Settings, Secrets and variables, Actions add:

- variable `R2_BUCKET`: the bucket name
- secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`

The workflow then copies each source's scans to `<bucket>/<id>/`. To use the mirror as
a fallback, make the bucket public (or give it a custom domain) and set `mirror_base` in
the manifest to `https://<public-bucket-url>/<id>`.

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

## Trained OCR model

`.github/workflows/ocr-train.yml` fine-tunes Tesseract's `tessdata_best` Latin model on
lines whose every word has been checked (`tools/ocr/training_lines.py`): no word still
flagged, no running heads, and nothing supplied from outside the image. A few pages are
held out of training, and `tools/ocr/eval_model.py` scores the stock models and the
trained one on those pages' lines.

The run commits `ocr/<id>/train/`: `lines.json` (every training and test line with its
page and position), `eval.json` (error rates and the worst lines per model) and
`model.json` (the model's sha256, the pinned start model and tesstrain commit, and the
run that made it). The model itself is kept as a run artifact. It is used for OCR only
if it scores better than the stock model on the held-out pages, by naming it in
`tools/ocr/model.json`; `ocr.yml` then downloads it from a GitHub Release (publishing
the release from the training run on first use) and checks its sha256 before OCR.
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

## Preparing pages

The Archive's processed page images are cropped, sometimes through the first letters of
a line, and downscaled. Where an item keeps the camera's originals (`_orig_jp2.tar`),
`add_originals.py` lists them in the manifest, and `fetch_scans.py` downloads them and
pins their sha256 like any page. `prepare_pages.py` finds the processed page inside its
original by matching image features, cuts the page out of the original with a margin at
full resolution, keeping the processed pixels inside the page (with the original's tones
matched to them). OCR reads that prepared image, and every
position is mapped back into the processed image's coordinates. `prepared.json` records
each page's source image, the transform and the measured tilt, so the step can be
repeated and checked. Words recovered from the margin have positions just outside the
processed image.

Straightening tilted pages was tried and left out: on Book 1 it lost more letters at line
starts than it gained, and Tesseract handles a tilt of about a degree by itself.
