# Working on Verba

Verba (verbalatin.org) helps people learn Latin by reading: the Vulgate, the Confessions, 13 prayers, Aquinas's talks (on the prayers and the Ten Commandments) and his two Summas, with a popup for every word. `README.md` describes each part, and `DESIGN.md` explains how each works. These are the rules that aren't obvious from the code.

## Never edit these by hand

- **The Latin texts and scan maps** (`bible/`, `confessions/`, `prayers/`, `talks/`, `summa/`, `scg/`) are built from the scans' OCR. To fix a word, log the reading in `sources/<id>/corrections.json`, then run `python3 tools/rebuild.py <text>`. It also carries the tags, parses and other copies' maps along. A check on the pull request builds the texts again and compares.
- **`data.json`, `wordlist.json`, `vulgate-check.json`** are made by `node tools/generate.js`. A wrong meaning is fixed in `tools/corrections.json`; run it after.
- **`tests/known-issues.json`** counts the problems the texts already have. `node tests/known-issues.js --update` lowers the counts. Never raise one to get a check to pass.
- Every reading must come from the printed page. Never correct a text from memory or from another edition: show it in the scan, and log who read it.
- The scans' originals are kept exactly as downloaded. Don't recompress or delete them.

## The code

- No framework, no bundler, no packages: plain scripts that `index.html` loads in order, sharing globals (`VerbaPopup`, `VerbaMarks`, ...). Most also run in Node, which is how the tests use them.
- A new script at the top level goes in four places: `index.html`, `APP_FILES` in `tools/site/build.js`, the list in `tests/check-site.js`, and the README if it is a new part.
- `sentence.js` decides what a word is in its sentence. The colors and the popup both ask it. Don't decide it again elsewhere.
- `site.js` and `lookup.js` draw both the app and the generated pages, so a change shows in both.
- Generated pages are made at deploy time and never committed. The built site must stay under GitHub Pages' 1 GB; `tests/check-site.js` warns at 800 MB and fails at 950 MB.
- Data about every word of a scan goes in GitHub Releases, pinned by hash (`tools/ocr/bulk.py`), not in git.

## Before a pull request

```sh
node --test "tests/*.test.js"                                    # under a minute
node tools/generate.js --check                                   # if the dictionary or a text changed
python3 tools/rebuild.py --check bible confessions prayers talks summa scg  # if a text, its sources or its tools changed
node tools/site/build.js /tmp/site && node tests/check-site.js /tmp/site
node tests/browser.js /tmp/site && node tests/a11y.js /tmp/site  # if anything a reader sees changed
```

- One subject to a pull request, squash-merged. Merging to `main` publishes the site, in about ten minutes.
- What readers see meets WCAG 2.1 AA (`ACCESSIBILITY.md`) and works on a phone.
- **Explanations are written for someone who knows almost no Latin and has ADHD.** The main point comes first, in everyday words. Short sentences, one idea each. An example beats a definition. Say what a grammar word means where it is used, or make it tappable (`TERMS` in `breakdown.js`). Fold away what only some readers want (`<details>`): editions, methods, exceptions.
- `DESIGN.md` explains the mechanics to people, in plain English. A change to how something works changes its part there, in the same pull request.
- A new source or license is recorded in `PROVENANCE.md`, in plain words. Files, methods and measurements go in `PROVENANCE-DETAILS.md`.
- A workflow that uses the scan bucket (`environment: r2-mirror`) runs only on `main`.
- A workflow that commits what it made (`ocr.yml`, `ocr-train.yml`, the two `probe` ones) is started by hand on a branch and merged by pull request, never on `main`. Its commit doesn't start the checks; your next push does.
