# Model review through the Message Batches API

Reviews that the subagent workflows did one batch at a time (tagger readings, example verses,
first-meaning order against the Douay-Rheims) can run here as Anthropic **batches**: asynchronous,
half price, up to 100,000 requests each. Built so a key is the only thing missing.

Two passes, as in the earlier rounds:

1. **Pass 1, Haiku 5.5** (`claude-haiku-5-5`) reads every item.
2. **Pass 2, Sonnet 5.5** (`claude-sonnet-5-5`) reads, independently (it is not shown the first answer or the
   baseline), every item where pass 1 failed, was unsure, said "none", or chose differently from the
   baseline (the tagger's reading; the card's current first meaning), **plus a random audit sample (5%)**
   of the items pass 1 was sure about and agreed with the baseline. The audit measures how often the cheap
   pass is wrong where it was confident; if that is over 10% the tool warns you to run `select --all`.
3. **Cody's list.** If the second read is unsure, says none fits, or fails, the item is not written; it goes
   to `for-cody.txt` with both reads.

## Signing in (no API key needed) or giving it a key

The tool makes the SDK's normal zero-argument client, which finds credentials in this order: `ANTHROPIC_API_KEY`,
`ANTHROPIC_AUTH_TOKEN`, then the browser sign-in that `ant auth login` stores in `~/.config/anthropic`. The tool
never writes any of them to a file, the run directory, a log or an error message (tests check this). Nothing in
the repository holds one. Batches are billed to the Claude Console account you sign in with (a Console account is
separate from claude.ai; use the one with the credit).

**Step by step on your own computer (browser sign-in, no key):**

```sh
# 1. once: the CLI. macOS: brew install anthropics/tap/ant
#    any system with Go: go install github.com/anthropics/anthropic-cli/v2/cmd/ant@latest   (put Go's bin folder on PATH)
#    Linux/WSL: the steps at https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
# 2. once: sign in; this opens your browser
ant auth login
# 3. check it worked: the Credentials block should show an (active) row
ant auth status
# 4. once, in the repository: the SDK this tool uses
cd tools/batch && npm install && cd ../..
# 5. make sure no key in your shell overrides the sign-in (a key always wins over a profile)
unset ANTHROPIC_API_KEY
# 6. try it: five real requests, then read what happened
node tools/batch/items/parse.js /tmp/pi --scg 3000 --summa 3000 --test 300
node tools/batch/batch.js plan parse /tmp/pi/items.json --run /tmp/pr
node tools/batch/batch.js sample /tmp/pr --n 5 --random --yes
cat /tmp/pr/sample-pass1/report.txt
```

If you would rather use a key: `export ANTHROPIC_API_KEY=...` (a Console API key) in your shell only. The tool
does not look at `ant auth status` or any file itself: it builds the SDK's client with no arguments and the SDK
finds the credential. With neither a key nor a sign-in, the first request fails locally (nothing is sent) with
instructions; `--mock` needs neither. The sign-in expires some weeks after login: run `ant auth login` again.
If the SDK still cannot use your sign-in, a short-lived token works as a stand-in:
`export ANTHROPIC_AUTH_TOKEN=$(ant auth print-credentials --access-token)` (about an hour; the SDK sends it as a
Bearer token).

Cloud sessions are a poor place for either: a key would sit in the environment's variables where every session
and command can read it (Network secrets cannot be used for Anthropic's own API), the sign-in is made in a
browser on your computer, and the sessions' network allowlist does not include `api.anthropic.com`.

## Steps

Try everything first with `--mock` (a fake API: no key, no network, no cost, never touches the review files):

```sh
node tools/batch/batch.js run tags items.json --run /tmp/run1 --mock
```

A real run, one step at a time, so you read each estimate before paying:

```sh
node tools/batch/batch.js plan    examples /tmp/ex-candidates.json --run /tmp/run1   # writes pass1-requests.jsonl, prints the estimate
node tools/batch/batch.js submit  /tmp/run1 --pass 1 --yes [--max-cost 5]            # without --yes it only prints the estimate
node tools/batch/batch.js collect /tmp/run1 --pass 1 --wait                           # polls each minute; most batches end within an hour
node tools/batch/batch.js select  /tmp/run1 [--audit 0.05] [--all] [--seed S] [--max-unsure N]       # picks pass 2 items, prints its estimate
node tools/batch/batch.js retry   /tmp/run1 [--yes] [--wait]   # pass 1 again for just the failed items; run it again to collect
node tools/batch/batch.js submit  /tmp/run1 --pass 2 --yes
node tools/batch/batch.js collect /tmp/run1 --pass 2 --wait
node tools/batch/batch.js finish  /tmp/run1 [--out FILE] [--dry]                      # writes the review file, for-cody.txt, audit result
```

Everything in the run directory is plain JSON/JSONL, so you can read or edit the request files before
submitting. A batch is submitted once per pass (`--again` to override). Results are keyed by `custom_id`,
never by position. Estimates are from character counts (about 3.2 per token) and the typical output
size; `collect` prints the cost from the real token counts.

## Looking at a few real requests first: `sample`

```sh
node tools/batch/batch.js sample /tmp/run1 --n 5 [--random --seed S] [--pass 1|2]          # prints the estimate, submits nothing
node tools/batch/batch.js sample /tmp/run1 --n 5 --random --yes                          # submits just those 5, waits, writes the files
```

`sample` sends the first `--n` items (or `--random` ones, chosen by a hash of `--seed`) as their **own small
batch**, read by pass 1's model (or pass 2's with `--pass 2`). It does not touch the run's own batches, so
the full `submit` is still open afterwards. It writes `DIR/sample-pass<N>/`: `requests.jsonl` (exactly what was
sent), `raw-responses.jsonl` (exactly what came back), `parsed.json` (what the tool made of each) and
`report.txt` (per item: prompt, raw answer, parsed answer, tokens), with the real cost and what the whole run
would cost at that rate. Do this before any big submit, to check the prompt, the answer shape and the money.
Batches are asynchronous, so even five requests usually take a few minutes; the command waits (30 s polls).

## Jobs (input -> review file the existing workflow already uses)

| Job | Items file | Writes |
|---|---|---|
| `tags` | `items-NNN.json` from `tools/tags/review_items.js` (comma-separate several) | `sources/tags/review.json` (pass `--out sources/tags/scg-review.json`); `{ "<book> <k> <i>": {w, sig, by} }`, the form `write_tags.js --review` reads |
| `examples` | `node tools/examples.js candidates out.json` | `tools/examples-review.json`: `{haiku, sonnet, final}` per headword |
| `senses` | `node tools/batch/items/senses.js` (below) | `tools/douay/review.json`: the sense number chosen and a proposed reordering. It does not edit `tools/corrections.json`: read it, then apply as in `tools/douay/REPORT.md` |
| `parse` | `node tools/batch/items/parse.js` (below) | `sources/parse/aquinas.json`: a dependency parse per sentence |
| `pages`, `judge` | `python3 tools/batch/items/pages.py` (below) | what the Vulgate's page images say where our text differs. Proposals only |
| `greek` | `node tools/batch/items/greek.js` (below) | `tools/greek-review.json` and `.txt`: words read as the wrong word, missing entries and wrong first meanings. Proposals only |

Existing entries in a review file are kept; the same item id is overwritten.

### `senses`: the Douay-Rheims check, over many more words

```sh
sh tools/douay/build.sh /tmp/douay-work          # about 25 s: downloads the Douay-Rheims (public domain), aligns it with the Vulgate
node tools/batch/items/senses.js /tmp/douay-work /tmp/senses-items.json [--min-uses 8] [--verses 5] [--cands /tmp/douay-work/cands1.json]
node tools/batch/batch.js plan senses /tmp/senses-items.json --run /tmp/senses-run
```

`build.sh` only needs `curl`, `python3` and `node`; every script takes the work directory as an argument
(nothing is read from `/tmp/verba` or `/tmp/work` any more). An entry gets an item when the Vulgate uses it at
least `--min-uses` times and it has two or more meanings: **2,897 entries** at 8 uses (1,834 at 20, 1,000 at
50), against the 160 of the first round. Each item has up to five verses, chosen by hash (the same every
time), with the word in `[[brackets]]` and the Douay English. `--cands` keeps only entries where
`analyze.py` found the first meaning scoring low (412 entries). The estimate for all 2,897 at pass 1 is about
$0.41 (worst case $3), and pass 2 reads the unsure and disagreeing ones.

### `greek`: the New Testament's words against the Greek

Checks that each word is read as the right word with the right meaning first, by the Greek it translates. It is
meant to find mistakes like James 1:13 *intentator* (Greek ἀπείραστος), which had no entry and was read as a
command of *intento*, "point (at)".

Everything below in one command, which stops before the trial if the known mistake is not found:
`sh tools/batch/greek_trial.sh` (about $0.80; it can be run again if interrupted).
Then the rest of the New Testament: `sh tools/batch/greek_full.sh` (about $15, in four parts, also safe to run again).
Then the wisdom books: `sh tools/batch/greek_wisdom.sh` (about $12, in four parts, also safe to run again).
Then the rest of the Old Testament: `sh tools/batch/greek_ot.sh trial` (200 items, about $0.55), then
`sh tools/batch/greek_ot.sh` (about $22, in four parts, also safe to run again).

The full New Testament run (2026-12-22) flagged 799 of its 5,669 items.

**The wisdom books** are checked against H. B. Swete's Septuagint (his 1909-1930 Cambridge printings, out of copyright), taken
at run time from https://github.com/eliranwong/LXX-Swete-1930 and not kept here. Psalms, Wisdom and Sirach were put into
Latin from the Greek. Job, Proverbs, Ecclesiastes and the Song of Songs came from the Hebrew, so there each item says that
the Greek is only a second witness. `--seen` leaves out the word forms the New Testament run already showed under the
same headword, which takes the seven books to about 5,100 items. Sirach's Latin has many verses the Greek lacks, so its verses
come with the Greek of their neighbors.

**The rest of the Old Testament** (39 books, 8,726 items not seen in the earlier runs) was mostly put into Latin from the
Hebrew, so the Douay-Rheims beside each verse is the main witness and the Greek the second one. Verses are paired chapter by
chapter, with the Greek Jeremiah's other chapter order put right. Where the two are too unlike to pair, the item says there is no
Greek: Tobit, Judith, Esther from chapter 10, Exodus 36-39, Jeremiah 25 and 49.

The trial (2026-12-22, Sonnet 5.6, 300 items, $0.753, none failed) flagged 40 items and was unsure of 2. Nearly all
of the 40 look like real mistakes, such as Lc 8:17 *palam* "the spade" and 1Ptr 2:9 *genus* "of the knee".

```sh
# once: the Greek (Robinson-Pierpont Byzantine text, public domain) and the Douay-Rheims work files
git clone --depth 1 https://github.com/byztxt/byzantine-majority-text /tmp/byz
sh tools/douay/build.sh /tmp/douay-work

# 1. the known mistake: James 1:13 read with the dictionary from before the fix. It should flag intentator.
git show fc24157c:data.json > /tmp/old-data.json
node tools/batch/items/greek.js /tmp/byz /tmp/douay-work /tmp/g-old.json --refs "Jac 1:13" --data /tmp/old-data.json
node tools/batch/batch.js plan greek /tmp/g-old.json --run /tmp/gr-old --model sonnet-5.6
node tools/batch/batch.js sample /tmp/gr-old --n 20 --yes
cat /tmp/gr-old/sample-pass1/report.txt

# 2. the trial: 300 random items, one read each by Sonnet 5.6
node tools/batch/items/greek.js /tmp/byz /tmp/douay-work /tmp/g300.json --sample 300
node tools/batch/batch.js plan greek /tmp/g300.json --run /tmp/gr300 --model sonnet-5.6
node tools/batch/batch.js submit /tmp/gr300 --pass 1 --yes
node tools/batch/batch.js collect /tmp/gr300 --pass 1 --wait
node tools/batch/batch.js finish /tmp/gr300 --out /tmp/gr300/review.json     # read /tmp/gr300/review.txt
```

- **Items.** An entry's forms are split into groups of five with one verse each, so every form in the New
  Testament is looked at once: 4,736 entries, 5,968 items. Words with no reading at all are items too.
  Prepositions, conjunctions, pronouns and numerals are left out.
- **Verses are paired by length and order**, not by number alone, because the Vulgate divides some chapters
  differently (Mt 17, Mc 9, Jo 6). A few pairs still take in a neighboring verse, and the prompt says so.
- **Words are read as the popup reads them**, with the verse's parse (`bible/parse`) helping to choose. The prompt
  says to ignore a wrong case or person and report only a wrong word or meaning.
- **One read.** With `--model sonnet-5.6` there is no second read: skip `select` and pass 2. Answers it was not sure
  of are listed apart in the `.txt`. Without `--model`, Haiku reads first and Sonnet 5.5 rereads what it flags.
- **Cost:** `plan` prints an estimate from a guess of the answer length. `collect` prints what was billed, and the
  trial's bill divided by 300 is the price of an item in a full run.

### `pages` and `judge`: the Vulgate proofread against its page images

A model types every page from its picture, without being shown our text. Where that differs from our text, Opus 5.6 looks at the
spot again and says which of the two is printed. It is not told which one is ours.

```sh
sh tools/batch/pages.sh trial          # 30 pages, read by Sonnet 5.6 and by Opus 5.6 (about $2)
sh tools/batch/pages.sh sonnet-5.6     # then all 1,208 pages, by whichever did better: Sonnet, about $30
sh tools/batch/pages.sh opus           # or Opus, about $55
```

Each can be run again after an interruption. It needs `curl` and Python 3.9 or later, and puts Pillow in its own folder,
`~/verba-pages`, with the pictures. All the pages take about 1.5 GB there, which can be deleted afterwards.

- **The trial's result** is at the top of `findings.txt`: for each model, how many mistakes it found in our text, how many only it
  found, and how many times it misread the page itself.
- **Pictures.** Each page's column is cut in two between printed lines, without the margin notes. The places of our words in the
  scan map say where the column is and what is laid beside what.
- **Not compared:** capitals, punctuation, headings and footnotes.
- **What it can miss.** The models may know the Vulgate by heart. If one types what it remembers and our text has the same
  mistake, nothing shows. The prompt warns against it, and the second look decides only from the picture.
- **Nothing is changed.** `findings.json` has each place's page, boxes, our words and the printed ones, for
  `sources/vulgate/corrections.json`.
- **Prices** are from guessed answer lengths. The trial's bill divided by 30 is the price of a page.

### `parse`: Aquinas sentences, parsed to learn from

```sh
node tools/batch/items/parse.js /tmp/parse-items --scg 3000 --summa 3000 --test 300     # about 30 s; same files every time
node tools/batch/batch.js plan parse /tmp/parse-items/items.json --run /tmp/parse-run
```

- **Fragments are dropped before sampling** and counted in the command's output: pieces that start in lowercase
  (cut from the middle of a sentence at a colon or semicolon: about 35% of the pieces), pieces whose first
  word is not a word, and pieces outside 5-60 words. Whole sentences remain in the thousands: 15,700 in the
  Contra Gentiles and 103,000 in the Summa.
- **Sentences** are sampled by hash from the site's Summa contra Gentiles and Summa Theologiae (the Leonine
  scan text), 5 to 60 words each, as `breakdown.js` splits them (full stops, colons, semicolons, question marks).
   the average sampled one has 12 words.
- **Answer:** for every word its head (the word it hangs on, -1 for the root), a relation and a part of speech,
  in Universal Dependencies' label names reduced to what Latin prose needs (`jobs/parse.js`). The tool
  rejects anything that is not a tree (one root, heads in range, no cycles, known labels) and treats it as failed.
- **Pass 1 Haiku 5.5** parses every sentence. **Pass 2 Sonnet 5.5** (not Opus) reparses, not shown the first
  answer, the sentences where pass 1 failed or was unsure, or where its subjects, verbs and objects differ from
  the rule-based breakdown's on more than half of the S/V/O words (`select --disagree 0.5`; `select` prints how
  many that is, so you can raise it before paying), **plus a 5% audit** of the rest. The audit counts a miss
  when the second read differs from the first on more than 10% of the words (labelled attachment).
  Sentences still unsure after pass 2 are not written; they are in `for-cody.txt`.
- **Hand-check set:** `--test 300` sets aside 300 sentences (half from each text, drawn first, so none is in
  `items.json`) and writes `test-set.json` and `test-sheet.txt` (numbered words). They are for Cody to parse
  by hand, or to correct from a model draft (`plan` and `run` the test set like any items file, into a
  separate run directory, then edit the output). `node tools/batch/parse_score.js gold.json parsed.json`
  gives unlabelled and labelled attachment scores and the share of sentences exactly right.
  **Never train on the test set**: keep its parses out of `sources/parse/aquinas.json`.
- **A provisional score on the 300 test sentences (model against model).** The test sentences were kept out of
  the parse run, so they have no parse yet. Have both models read all 300, then compare the two reads. **This
  measures how far two models agree, not whether either is right**: where both make the same mistake it still
  counts as agreement. It is a cheap stand-in until a person hand-corrects the set. From the repository root
  (`/tmp/pi/test-set.json` is the file `items/parse.js` wrote; use your own path if it differs):

  ```sh
  cd tools/batch && npm install && cd ../..            # once, if not done already
  node tools/batch/batch.js plan parse /tmp/pi/test-set.json --run /tmp/pt        # prints the estimate, sends nothing
  node tools/batch/batch.js submit /tmp/pt --pass 1 --yes                          # Haiku reads all 300 (about $0.1)
  node tools/batch/batch.js collect /tmp/pt --pass 1 --wait
  node tools/batch/batch.js select /tmp/pt --all                                   # prints the estimate for Sonnet reading all 300
  node tools/batch/batch.js submit /tmp/pt --pass 2 --yes                          # Sonnet reads all 300 (about $3 to $4)
  node tools/batch/batch.js collect /tmp/pt --pass 2 --wait
  node tools/batch/parse_agree.js /tmp/pt --show 10                                # the agreement numbers
  node tools/batch/parse_agree.js /tmp/pr --show 10                                # the same for the main run's 510 two-read sentences
  ```

  Do not run `finish` on `/tmp/pt`: it would write the test sentences into `sources/parse/aquinas.json`, and the
  test set must never be trained on. `parse_agree.js` prints, over the sentences with a usable answer in both
  passes, the share of words with the same head, the share with the same head and label, and the share of
  sentences whose two trees are identical, for all of them, per text (scg, summa) and by length. The main run's
  510 two-read sentences are the hard ones (they were picked because Haiku was unsure or disagreed with the
  rules), so expect lower numbers there than on the random test set. If Sonnet's parses are later hand-corrected,
  `parse_score.js` scores any parse file against the corrected one.
- **Prompt versions.** `run.json` records `promptVersion`. Version 1 (the first 6,000-sentence run) let Haiku make
  `est` the head of "X est Y" and call autem/enim/igitur `discourse`, while Sonnet followed the written rules.
  Version 2 states both rules outright with an example. `parse_agree.js` prints the version and how many sentences
  have a form of *sum* as head in each read (a flag to look at, not an error: "Deus est" is right).
  To compare, rerun the 300 test sentences into a **new** run directory, never an old one:

  ```sh
  git fetch origin claude/project-thread-6b66hv && git checkout claude/project-thread-6b66hv
  node tools/batch/batch.js plan parse /tmp/pi/test-set.json --run /tmp/pt2        # prints the estimate, sends nothing
  node tools/batch/batch.js submit /tmp/pt2 --pass 1 --yes                          # Haiku, about $0.10
  node tools/batch/batch.js collect /tmp/pt2 --pass 1 --wait
  node tools/batch/batch.js select /tmp/pt2 --all                                   # prints the estimate for Sonnet
  node tools/batch/batch.js submit /tmp/pt2 --pass 2 --yes                          # Sonnet, about $1 to $4
  node tools/batch/batch.js collect /tmp/pt2 --pass 2 --wait
  node tools/batch/parse_agree.js /tmp/pt2 --show 10
  ```

  Before (prompt 1, `/tmp/pt`): head 81.7%, head+label 73.2%, identical trees 12.4%, head is *sum* Haiku 50 and
  Sonnet 28 of 291. Still a measure of agreement between models, not of truth.
- **Readings as input (prompt version 3).** `items/parse.js --readings` adds to each sentence a line per word with the
  reading the site's popup shows first for it in that sentence (part of speech, case, number, gender, tense,
  mood, voice, person, and the dictionary word: `noun, ablative singular neuter (from os)`; `readings.js`). The
  prompt gives them as input ("take the readings as given, you decide only the structure"), so the model does not
  have to guess a case from an ending. The readings come from the context tags (`tools/tags`: UD LLCT/CIRCSE-trained
  tagger, plus model-reviewed words in Book I) and are right about 9 times in 10 (below), so the prompt tells the
  model to depart from one only when the sentence makes it impossible, and then to set `sure` to false. Items without
  `readings` get exactly the version 2 prompt, so `run.json` says `promptVersion` 3 only for runs whose items carry
  readings. The sentences sampled are the same with and without the flag (same seed, same test set).

  Rerun the same 300 test sentences with readings, into a **new** directory (`/tmp/pt3`; old run directories are
  not touched), and compare with the prompt 2 numbers (`/tmp/pt2`: Haiku vs Sonnet head 85.4%, head+label 79.0%,
  identical trees 27.1%, 0% identical at 20+ words):

  ```sh
  git fetch origin claude/project-thread-lxf7ln && git checkout claude/project-thread-lxf7ln
  node tools/batch/items/parse.js /tmp/pi3 --scg 3000 --summa 3000 --test 300 --readings   # same 300 sentences as /tmp/pi
  node tools/batch/batch.js plan parse /tmp/pi3/test-set.json --run /tmp/pt3        # estimate (~$0.11 Haiku); sends nothing
  node tools/batch/batch.js submit /tmp/pt3 --pass 1 --yes
  node tools/batch/batch.js collect /tmp/pt3 --pass 1 --wait
  node tools/batch/batch.js select /tmp/pt3 --all                                   # estimate for Sonnet, about $1 to $4
  node tools/batch/batch.js submit /tmp/pt3 --pass 2 --yes
  node tools/batch/batch.js collect /tmp/pt3 --pass 2 --wait
  node tools/batch/parse_agree.js /tmp/pt3 --show 10                                # prints prompt version 3 and the numbers
  ```

  Agreement between the two models measures consistency, not truth: with readings given, both models could agree
  more simply because both lean on the same (sometimes wrong) readings. To check truth, score each model against the
  Index Thomisticus Treebank on the Contra Gentiles half of the test set (about 150 sentences; the treebank
  covers the work, so most have gold). **Measuring only; nothing is trained on the treebank.**

  ```sh
  git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-ITTB /tmp/ittb       # once
  for P in pt2 pt3; do for N in 1 2; do
    node tools/batch/parse_export.js /tmp/$P --pass $N /tmp/$P-pass$N.json
    echo "== $P pass $N (1 Haiku, 2 Sonnet)"; node tools/breakdown/measure.js ittb /tmp/ittb --parsed /tmp/$P-pass$N.json
  done; done
  ```

  `parse_export.js` writes one pass of a run to a file of your choosing and nothing else (no `finish`, so the test
  sentences never reach `sources/parse/`). `measure.js` skips sentences the treebank lacks or reads differently, and
  prints precision, recall and F1 for subjects (S), objects (O) and verbs (V); the rules score V 96, S 81, O 69.
- **How good are the readings?** `node tools/tags/ittb_scg.js /tmp/ittb /tmp/ittb-scg.jsonl`, then
  `node tools/tags/measure_features.js /tmp/ittb-scg.jsonl --tags scg/tags`: per feature, against the treebank's
  hand tags (measuring only). Result on 293,761 Contra Gentiles words (Dec 2026): right dictionary word 91.7%;
  part of speech 96.6% for nouns, 99.9% finite verbs, 92% pronouns and adverbs, 82.8% for participles; case 90.1%
  (noun 91.6, adjective 86.7, determiner 87.5, participle 88.5); number 98.0; gender 95.2; mood 99.4; tense 99.0;
  voice 98.8; person 99.8. The weak spot is **case, mostly nominative vs accusative** (about 1,700 nouns and 1,000
  determiners that are nominative in the treebank are read as accusative, and 770 the other way), which is the
  subject/object decision itself, so a wrong reading here costs the parser exactly where it matters. Next:
  participle vs adjective vs noun (about 3,000 words), conjunction vs pronoun (quod, quia: 1,300), neuter
  adjectives and determiners (gender masculine read as neuter, 650). Books II-IV are tagger only (88-89%); the
  Summa's readings have never been measured (no hand-tagged text).
- **Checking the pipeline against the Index Thomisticus first.** The treebank's Contra Gentiles sentences
  can score the model's parses with the existing tool, as it scores the rules:
  `node tools/batch/items/parse.js /tmp/pp --scg 300 --summa 0 --books 1-1,1-2,1-3,1-4,1-5 --test 0`, run it, then
  `node tools/breakdown/measure.js ittb /tmp/UD_Latin-ITTB --parsed <review file>` (compare with the rules'
  numbers: V 96.0, S 81.1, O 69.4). The treebank is read only to count right and wrong.
- **Licence rule.** The parser (and anything trained on `sources/parse/`) must be trained on nothing but these
  model parses, plus CC BY-SA text if wanted (UD LLCT, CIRCSE). **No Index Thomisticus, PROIEL, Perseus or
  UDante data, which are CC BY-NC-SA, goes into training or into these files; they are for measuring only.**
- **Anthropic's terms.** Anthropic's terms restrict using outputs to train AI models that compete with Anthropic's.
  A small parser built from these outputs may or may not fall under that: this tool does **not** assume it is
  permitted. Read the current Commercial/Consumer Terms (and the Usage Policy) yourself before training
  anything on `sources/parse/` or publishing it, and ask Anthropic if unsure. Until then the parses are a
  review aid (checking the rule-based breakdown), which is a different use.

Estimated cost, from this tool's own `plan` on real sampled sentences (about 1,030 input and 1,100 output
tokens per sentence at pass 1; Sonnet about 1,030 in and 2,200 out): **pass 1 about $0.33 per 1,000
sentences; pass 2 about $12 per 1,000 sentences it reads.** **Real billing has been lower for Sonnet: about
$0.004 per Aquinas sentence, a third of the printed $0.012** (the printed output size is a cautious guess), so read
the printed Sonnet figures for `parse` as roughly 3x too high. Haiku's real figure has not been reported yet. The
disagreement rate is the unknown for a second read; `sample --pass 1` and `select` tell you before the big spend.
These are estimates from character counts, not billed amounts.

### `vulgate`: the whole Vulgate, parsed offline (trial first, then the overnight run)

The same dependency parse as `parse`, for the Latin Vulgate the site shows (the Hetzenauer 1914 scan text in
`bible/*.json`). Results are kept offline (a file, not a Release yet, and **not wired into the site**); nothing
calls an API at runtime. Build on `parse`: `jobs/vulgate.js` takes the parse job's instructions and swaps only
the two Aquinas-specific sentences, so rule changes in `jobs/parse.js` (a new prompt version, new input fields in
`prompt`) reach it too. A test fails if those two sentences are reworded there, so the swap cannot silently stop.

```sh
node tools/batch/items/vulgate.js /tmp/vi        # about 1 minute; same files every time
```

- **Items.** One per verse: **35,759 items from 35,809 verses** (633k words, 17.7 words on average, 45 at most).
  A verse over 45 words (86 of them) is cut at its own stops, joined up to 45 words, and a single stretch still too
  long is cut at a comma. An item's id is `bible <book> <chapter>:<verse> <first word index>` (`bible jo 1:1 0`);
  `w` is its word range in the verse, so a result maps straight back onto the reader's word numbers. Every item
  carries the rule-based breakdown's S/V/O guesses (`baseline`) for the second-read rule.
- **Skipped** (in `skipped.json` with the reason, never silently): empty verses, any verse with a digit in it, and
  verses where over 80% of the words are unknown to the dictionary (143 today, all lists of names in Genesis, 1 Par,
  Neh, Esr, Jos, Nm: a list of names is not a sentence). OCR damage that still spells real words cannot be seen from
  here; the second read and the unsure flag are what catch it.
- **Trial** `trial.json`: 500 items, John 1:1-18 (the 18 hand-written verses, `gold`) plus 482 shared equally among
  eight book groups (pentateuch, history, wisdom/psalms, prophets, gospels, Paul, Acts + Catholic epistles,
  apocalypse). Pick is by hash, so the same every time.

**Who reads first.** Cody's choice (2026-12-20) is **Sonnet 5.5 up front, no Haiku first pass**: on the 300 Aquinas
test sentences scored against the Index Thomisticus Sonnet beat Haiku on subjects and objects (S 89.8 vs 84.2,
O 96.0 vs 90.9, old prompt). Add `--model sonnet` to `plan` (batch.js or overnight.js) and pass 1 uses Sonnet with the
same settings as a Sonnet second read; the choice is recorded in `run.json` (`firstModel`) and in `overnight.json`, so
every later step (`submit`, `collect`, `select`, `second`, `merge`, `vulgate_score.js`) follows it without the flag.
`--model opus` does the same with Opus 5.6 (5.5 before 2026-12-22, same price; batch price $2 in / $10 out per million tokens, twice Sonnet's, so about twice the cost per verse; its output size is estimated like Sonnet's until a sample shows the real tokens). It is meant for a small comparison on the trial, not for the whole Bible. Without `--model` pass 1 is Haiku, as before. A second read is then **optional**: skip it, or run `second --max-read N`
for a capped, independent second Sonnet read of the verses where pass 1 failed, was unsure or disagrees with the rule
parser, plus a small audit sample. `--readings` stays optional too: it helped Sonnet's subjects but hurt Haiku in the
Index Thomisticus check.

`--model sonnet-5.6` reads with Sonnet 5.6 (same batch price as 5.5, $1 in / $5 out per million tokens, same medium
effort; checked 2026-12-22). `sonnet` still means 5.5, so runs already made keep their model. It writes about
30% more per verse, so a verse costs about a fifth more: the 78-verse trial billed $0.493 where 5.5's numbers print
$0.406. The printed estimate for 5.6 includes this. On John 1:1-18 it scored V 97.3, S 87.9, O 96.0 (5.5: 96.5, 89.6,
91.7), with no failed answers and 26% unsure.

#### The rest of the Old Testament (39 books, Sonnet 5.6)

The New Testament, Job, the Psalms and the wisdom books are done (`bible/parse/index.json`). What is left, estimated:
Genesis to Deuteronomy 5,853 items, **$38**; the histories and prophets 15,206 items, **$111**. Trial first (John 1:1-18
against the hand-written breakdowns, plus 30 Gospel and 30 Pentateuch verses, about $0.50), then the Pentateuch:

```sh
node tools/batch/items/vulgate.js /tmp/v56 --books jo,gn,ex,lv,nm,dt --trial 258
node tools/batch/overnight.js plan vulgate /tmp/v56/trial.json --run /tmp/v56t --chunk 500 --model sonnet-5.6
node tools/batch/overnight.js submit /tmp/v56t --pass 1 --max-cost 1 --yes
node tools/batch/overnight.js collect /tmp/v56t --pass 1 --wait
node tools/batch/vulgate_score.js /tmp/v56t/chunk-01
node tools/batch/items/vulgate.js /tmp/vpent --books gn,ex,lv,nm,dt
node tools/batch/overnight.js plan vulgate /tmp/vpent/items.json --run /tmp/vpentp --chunk 5000 --model sonnet-5.6
node tools/batch/overnight.js submit /tmp/vpentp --pass 1 --max-cost 57 --yes
node tools/batch/overnight.js collect /tmp/vpentp --pass 1 --wait
node tools/batch/overnight.js retry /tmp/vpentp --model opus --yes --wait          # Opus 5.6 reads only the failed items
node tools/batch/overnight.js merge /tmp/vpentp --out /tmp/vulgate-pentateuch-parse.json
```

#### Trial: 500 verses, Sonnet only, about $3

```sh
git pull && cd tools/batch && npm install && cd ../..            # once
ant auth login && ant auth status                                 # once; browser sign-in, see the credentials note above
unset ANTHROPIC_API_KEY
node tools/batch/overnight.js check                              # one tiny read-only call: is the sign-in good?
node tools/batch/items/vulgate.js /tmp/vi                        # add --readings to try prompt 3; use the same choice overnight
node tools/batch/overnight.js plan vulgate /tmp/vi/trial.json --run /tmp/vt --chunk 500 --model sonnet   # prints the estimate (about $2.7); sends nothing
node tools/batch/batch.js sample /tmp/vt/chunk-01 --n 5 --random --yes             # five real requests, a few minutes, cents
cat /tmp/vt/chunk-01/sample-pass1/report.txt                                        # read the prompts, the raw answers, the real tokens and cost
node tools/batch/overnight.js submit /tmp/vt --pass 1 --max-cost 5                  # no --yes: prints the estimate and the cap check only
node tools/batch/overnight.js submit /tmp/vt --pass 1 --max-cost 5 --yes
node tools/batch/overnight.js collect /tmp/vt --pass 1 --wait
node tools/batch/vulgate_score.js /tmp/vt/chunk-01 --show 10
```

The `--max-cost 5` is a ceiling, not a prediction: the tool refuses unless (printed estimate x 1.5) is under it
($2.71 x 1.5 = $4.07), so a cap of $5 passes and a cap of $3 would not. The sample (1% of the trial) tells you the real
tokens; if its report shows the whole trial would cost much less than printed, that is the number to believe.
`vulgate_score.js` prints: (1) V/S/O precision, recall and F1 of the parse and of the rule parser, each against the
hand-written John 1:1-18 (18 verses: a rough guide, not a benchmark); (2) per book group, how often Sonnet failed or
was unsure and how far it agrees with the rules; (3) a comparison with a second read, if you ran one; (4) what the
trial billed, and what the whole Vulgate would cost at that rate. To compare Haiku-only, Sonnet-only and a mixed run,
make a second plan of the same trial file without `--model` and run it the same way (about $0.25).

#### Smaller budget: the New Testament first

`items/vulgate.js --testament NT` makes the same files for the 27 New Testament books only (7,953 items, 127k words).
Its printed estimate is **$41** (about $0.0052 per item), so `--max-cost 62` passes. Add the Old Testament later, in
whatever pieces the budget allows (the Pentateuch is about $32, the Psalms and wisdom books about $27, estimates):

```sh
node tools/batch/items/vulgate.js /tmp/vnt --testament NT
node tools/batch/overnight.js plan vulgate /tmp/vnt/items.json --run /tmp/vntp --chunk 5000 --model sonnet
node tools/batch/overnight.js submit /tmp/vntp --pass 1 --max-cost 62 --yes
```

#### Overnight: all 35,759 items

`overnight.js` cuts the items into chunks of 5,000 (8 chunks, about 28 MB each; the API takes 100,000 requests or
256 MB per batch). Each chunk is an ordinary run directory, so everything above works on one chunk too.

```sh
node tools/batch/overnight.js plan vulgate /tmp/vi/items.json --run /tmp/vo --chunk 5000 --model sonnet   # prints the whole estimate (about $193); sends nothing
node tools/batch/overnight.js check
node tools/batch/overnight.js submit /tmp/vo --pass 1 --max-cost 300                       # no --yes: prints the estimate and the cap check only
node tools/batch/overnight.js submit /tmp/vo --pass 1 --max-cost 300 --yes                 # sends the 8 batches, then you can close the lid
```

To spend less first, send part of it: `--chunks 1-4` (Genesis to the Kings, about $106 printed; `--max-cost 165`),
check the results in the morning, then run `submit ... --chunks 5-8` for the rest (about $87).

Next morning:

```sh
node tools/batch/overnight.js check                    # if it fails: ant auth login, then check again
node tools/batch/overnight.js collect /tmp/vo --pass 1 --wait      # safe to run again; skips chunks already collected
node tools/batch/overnight.js status /tmp/vo
node tools/batch/overnight.js retry /tmp/vo --yes --wait           # only if some items failed (status or collect says so)
node tools/batch/overnight.js merge /tmp/vo --out /tmp/vulgate-parse.json      # one file keyed by verse; a second read is optional
```

Optional capped second read (a second independent Sonnet read; skip it if the trial shows the first read is good enough):

```sh
node tools/batch/overnight.js second /tmp/vo --max-read 2000       # picks the sample over ALL chunks and prints its estimate
node tools/batch/overnight.js submit /tmp/vo --pass 2 --max-cost 40 --yes
node tools/batch/overnight.js collect /tmp/vo --pass 2 --wait
node tools/batch/overnight.js merge /tmp/vo --out /tmp/vulgate-parse.json
```

- **What it costs (estimates; the trial replaces them).** Calibrated on real billing, the printed estimate for
  Sonnet is now about **$0.0054 per average verse** (17.7 words): **about $193 for all 35,759 items** (first four
  chunks $106), with the 500-verse trial at **$2.71**. Real Sonnet billing on Aquinas ran at a third of the old
  printed estimate (about $0.004 per sentence), and the numbers here are that calibration, so expect the bill to land
  at or somewhat below the printed figure: roughly $120-190 for everything, if the Vulgate behaves like Aquinas. The
  worst case, if every answer ran to its token cap, is thousands of dollars and cannot happen in practice; that is why
  the cap is checked against the estimate, and why the Console limit below matters. Haiku first
  (`--model haiku`, the default): about $16 for everything, and a second Sonnet read costs about $0.0055 per item
  read ($0.017 was the old, three times too high figure). On Aquinas the first read was unsure of 60-98% of
  sentences, so with a cap the sample is random and spread over book groups and lengths. Items where pass 1 failed or
  disagrees with the rules, plus the audit sample, are always included and count toward the cap. Estimates come from
  character counts and a typical answer size scaled by words per verse, not from real tokens: `sample` and the trial
  give the real ones.
- **The spend cap.** `submit` needs `--max-cost USD` (the total you accept for the run) and `--yes`. It refuses
  unless (already billed or committed) + (this step's estimate x 1.5) is under the cap, and re-checks before each
  chunk. This is a guard on the estimate, not a promise: the API itself says batches "might go slightly over" a
  workspace spend limit. **The hard limit is the one in the Claude Console**: before launching, set a monthly or
  workspace spend limit there a little above the cap (Console > Spending > Spend limits).
- **Resumable.** Each chunk's state is in its own `run.json`. `submit` skips chunks already sent, `collect` skips
  chunks already collected and carries on past a failed one, `status` shows where everything is. Nothing in an
  existing run directory is overwritten (`plan` refuses a directory that already holds a run). Batch results are
  kept by Anthropic for **29 days after creation**; a batch not finished in 24 hours expires and its unprocessed
  requests are not billed (they show as failed: `retry` resubmits just those). Most batches finish within an hour.
- **Queue limits.** The Start tier lets 200,000 requests wait in the batch queue at once (Build 300,000), so all
  35,759 can be submitted together; pass 2 comes after pass 1 is collected.
- **Signing in overnight.** `ant auth login` stores a short-lived access token and a refresh token in
  `~/.config/anthropic/credentials/<profile>.json`; the SDK renews the access token from the refresh token by
  itself (the docs call `ant auth print-credentials --access-token` tokens short-lived and say nothing renews them
  in `ANTHROPIC_AUTH_TOKEN`, so do not use that for this run). **The docs do not give the refresh token's lifetime.**
  So: run `check` right before you leave, and again in the morning. Submitting needs the credential once, at
  launch; the batches then run on Anthropic's side without it. `collect` needs it again, but you can run it any
  time in the next 29 days, so an expired sign-in only costs you `ant auth login` and rerunning the same command.
  A key (`ANTHROPIC_API_KEY`) does not expire but should be used only in your own shell.
- **Merged file.** `merge` writes `FILE.json` and `FILE.json.gz`: `{ format, job, promptVersion, models, counts,
  unparsed, spentUsd, verses: { "<book> <chapter>:<verse>": [ { w, tokens: [[head, rel, pos], ...], sure, by, why? } ] } }`.
  A verse cut into pieces has several entries ordered by `w`. `by` is `haiku-5.5` or `sonnet-5.5 (after haiku)`;
  `sure: false` means the answer was unsure and not settled by a second read. `unparsed` lists items with no usable
  answer (kept out rather than guessed). The audit rate is printed; over 10% is flagged. Nothing is written into
  `sources/parse/` or the site: the file is for you to read, and later to attach to a Release hash-pinned like the
  OCR data (about 16 MB raw, a few MB gzipped) rather than commit.
- **Anthropic's terms.** The note under `parse` applies unchanged: this tool does not assume anything about what
  the outputs may be used for beyond reviewing and checking the rule-based breakdown; read the current terms yourself
  before training on or publishing them.
- **Prompt version 3 (case readings).** PR 67 adds each word's popup reading to the parse input (`items/parse.js
  --readings`). `items/vulgate.js --readings` does the same here, once that PR is merged (it needs
  `tools/batch/readings.js`; checked by merging both locally: tests pass and the prompt carries the readings). The
  plan records `promptVersion` 3 for such items and 2 otherwise. **Decide before the trial and use the same choice
  overnight**: run the trial with the prompt you will use for the whole Bible. The readings come from the site's
  tagger, which on Aquinas is weakest at nominative against accusative, and the Vulgate has no tag files yet, so
  compare the two trial scores (the John 1 numbers) before choosing.

## Notes for changing it

- One answer shape for all jobs: `{pick, sure, why}`, `pick` 0 = none of the options; validated against the
  number of options, otherwise the item counts as failed and goes to pass 2.
- Requests use structured output (`output_config.format`), effort `low` (Haiku) and `medium` (Sonnet), no
  sampling parameters, no forced `tool_choice`, no `thinking` setting (Sonnet 5.5 rejects `disabled`).
  Server-side fallbacks cannot be used in batches, so a refusal is recorded as failed and re-read in pass 2.
- Prices and model ids are in `lib.js` (`MODELS`); update them there.
- To add a pick job, add `{system, load, prompt, nOptions, write}` to `jobs/index.js` and a test in `tests/batch.test.js`.
  A job with another answer shape (`jobs/parse.js`) also brings `schema`, `validate(answer, item)`, `differs`,
  `same`, `none`, `mock`, and may set `maxTokens` and `expectOut`.

### `confessions`: the Confessions, parsed sentence by sentence

The same parse as `vulgate`, one item per sentence of the site's text (3,995 items). Sonnet 5.6 reads each once.

```sh
sh tools/batch/confessions.sh trial    # about 200 sentences (about $1.50)
sh tools/batch/confessions.sh          # the rest (about $28)
```

Both are safe to run again, and nothing is sent that could take the two past $45 (`MAX_USD`). Each writes
`~/verba-confessions/confessions-<part>.json.gz`; `node tools/breakdown/export_parse.js FILE...` turns those into
`confessions/parse/`, which the reader uses for breakdowns and popups (done December 2026).

### `walk` and `walkcheck`: walk-throughs for the Gospels

A written walk-through (`bible/breakdown/`) for each Gospel verse that has none (3,387 verses). Sonnet 5.6 writes it
and Opus 5.6 checks it, correcting what is wrong. An answer that does not fit the verse's words is refused.

```sh
sh tools/batch/walk.sh trial    # 40 verses (about $0.70)
sh tools/batch/walk.sh          # the rest, John, Luke, Matthew, Mark (about $54)
```

Both are safe to run again, and no batch is sent that could take the total past $60 (`MAX_USD`). Each part writes
`~/verba-walk/walk-<part>.json.gz`. Unzip them and run `node tools/batch/items/walk.js apply FILE...`.
