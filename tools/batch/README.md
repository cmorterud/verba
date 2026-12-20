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
sentences; pass 2 about $12 per 1,000 sentences it reads.** If 45% go to pass 2, 6,000 sentences cost about
$2 + $32 = **$35**; 3,000 about $17. The disagreement rate is the unknown; `sample --pass 1` and `select` tell
you before the big spend. These are estimates from character counts, not billed amounts.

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
