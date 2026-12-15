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
