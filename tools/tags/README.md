# Context tags: the reading a word has in its sentence

The word popup ranks a word's dictionary readings (engine.js) by how common they are. Context
tags put the reading the word has *in its sentence* first: *in rebus* is ablative, not dative.

Files: `tags.js` (signatures and `apply`, used by the page), `<text>/tags/<book>.json`
(`{ "<paragraph key>": { "<word index>": "<signature>" } }`, only words whose first reading changes).

## Now (2026-12-30): one tagger for both Summas

Contra Gentiles II–IV and the whole Summa Theologiae have tags from the newer tagger (the one described under
*Confessions* below), with no model review. Contra Gentiles Book I keeps its reviewed tags. To make them again:

```sh
node tools/tags/site_training.js /tmp/own1.jsonl      # the reviewed Contra Gentiles Book I
node tools/tags/tagger.js train /tmp/m.json.gz /tmp/UD_Latin-{LLCT,CIRCSE}/*.conllu --site /tmp/own1.jsonl --site-times 3 --epochs 5
node tools/tags/tagger.js tag /tmp/m.json.gz summa /tmp/summa.jsonl   # and scg, --books 2-1,2-2,... (never Book I)
node tools/tags/write_tags.js /tmp/summa.jsonl summa/tags
node tools/tags/fixups.js scg summa
node tools/tags/alone.js /tmp/m.json.gz scg summa     # last: where one answer is enough (all of Contra Gentiles, Book I too)
```

First reading right, against the Index Thomisticus (`ittb_scg.js`, `ittb_summa.js`, then `measure.js`):

| | Words judged | Dictionary alone | Older tagger | Now |
|---|---|---|---|---|
| Contra Gentiles II | 74,678 | 75.6% | 88.5% | 91.7% |
| Contra Gentiles III | 106,468 | 76.1% | 86.3% | 91.4% |
| Contra Gentiles IV | 80,661 | 78.0% | 87.3% | 91.3% |
| Summa Theologiae | 16,044 | 76.4% | 90.1% | 93.5% |

- The settings (Book I counted 1, 3 or 5 times; every tag or only the `--careful` ones) were compared on all three
  books. Three times and every tag was best or within 0.1 points in each. `--careful` was 2 points worse: its limits
  were set on the New Testament.
- The Summa's words are 772 sentences about *forma*, nearly all from the First Part and the Supplement. Two of the
  fix-ups (*dicendum*, *cuius*) were found partly in these same sentences; without them the Summa measures 92.9%.
- In the parts of the Summa that have no treebank, 60 changed words picked at random were read in their sentences (one
  reader, Claude): 35 were fixed, 7 broken, and the other 18 no better or worse.
- The case marks go by these tags. Where a word is shown in one case, it is the right one 95.1% of the time in the Summa
  (90.9% before) and 93.5% in Contra Gentiles II (90.2% before).

The sections below tell how the earlier tags were made.

### One answer or "X or Y" (`alone.js`, 2026-12-31)

The popup says "X or Y" where two dictionary words are close. `alone.js` puts `~` at the end of a word's tag (or `~` alone,
where the dictionary's first word is the one) if the tagger is sure of the *word*; the popup then gives one answer. The case
may still be wrong, so the case marks don't use it. Sure means: a lead of 40 over the other words offered; or 30, if the
tagger takes the form for that word at least 95% of the time in both texts; or 20, if 98%. A few words are left out by name.
The limits were chosen on all the measured books together, so the table is not a held-out test; the four books and the Summa agree.

| | One answer: words | Right word | Still "X or Y": the first is right |
|---|---|---|---|
| Contra Gentiles I | 3,988 | 96.0% | 75.6% |
| Contra Gentiles II | 5,769 | 97.5% | 73.6% |
| Contra Gentiles III | 7,065 | 97.0% | 75.0% |
| Contra Gentiles IV | 4,465 | 95.9% | 73.3% |
| Summa Theologiae | 1,147 | 97.9% | 78.2% |

Many of the misses are two names for nearly the same thing (*praedictis* the adjective or the participle, *numero* "by number").
On a sample of chapters, "X or Y" fell from 18.6% to 8.8% of the words in Contra Gentiles and from 17.8% to 9.3% in the Summa.

*in, sub, super* need no tag: `sentence.js` takes the case of the next word that can be accusative or ablative (*in mundum*
"into", *in mundo* "in"). On a tenth of Contra Gentiles II-IV, 1,334 of 1,344 such *in* were right.

Four fix-ups were added: *quintum, sextum* are numbers, not names (*Ad quintum dicendum*); *unus* is "one", never "alone" (the treebank's lemma can't tell these, so `measure.js` counts
every "one" as wrong and its totals fall by about 0.1 points); *quod* the relative, not the adverb; *agens* the noun also where it had no tag.

## Making them (Verba's own tags)

```sh
# UD treebanks: the CC BY-SA ones to train on, the Index Thomisticus only to measure
for t in LLCT CIRCSE ITTB; do git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-$t /tmp/UD_Latin-$t; done
node tools/tags/tagger.js train /tmp/model.json.gz /tmp/UD_Latin-{LLCT,CIRCSE}/*.conllu [--site reviewed.jsonl]
node tools/tags/tagger.js tag /tmp/model.json.gz scg /tmp/tagged.jsonl --books 1-1,1-2   # {book,k,i,w,sig,margin}
# review the low-margin words (see below), record them in sources/tags/scg-review.json, then
node tools/tags/write_tags.js /tmp/tagged.jsonl scg/tags --review sources/tags/scg-review.json
# measure against the treebank
node tools/tags/ittb_scg.js /tmp/UD_Latin-ITTB /tmp/ittb-scg.jsonl
node tools/tags/measure.js /tmp/ittb-scg.jsonl --books 1-1,1-2 [--tags scg/tags]
```

The first round (I 1–10) used the model trained on LLCT and CIRCSE alone; the next round trains
with `--site` on the reviewed I 1–10 (tag output with the review applied: `{book,k,i,w,sig}`).

## Review

Words with the lowest `margin` (the tagger's lead over its runner-up) go to review: on Book I,
the lowest 30% hold 87% of its errors. Each is shown in its sentence with up to six numbered
readings (the dictionary's, as the popup words them) and the reviewer answers a number, or 0 if
none is right. Haiku reads them all; Opus rereads every word where Haiku was unsure or chose
other than the tagger. The reviewer never sees the treebank.

## Rounds so far (Contra Gentiles Book I)

| Round | Chapters | Tagger trained on | Reviewed words |
|---|---|---|---|
| 1 | I 1–10 | LLCT + CIRCSE | 1,360 of 4,085 (Opus reread 780) |
| 2 | I 11–30 | + reviewed I 1–10 (`--site`, x5) | 4,135 of 13,786 (Opus reread 1,954) |
| 3 | I 31–60 | + reviewed I 1–30, new dictionary | 3,029 of 13,287 (Sonnet reread 1,153) |
| 4 | I 61–102 | + reviewed I 1–60 | 4,222 of 20,154 (Sonnet reread 1,817) |

To redo a round's tags, retrain its tagger, `tag` the chapters and `write_tags.js` with the
review file; the next round trains with `--site` on every reviewed chapter so far.

## Books II–IV (tagger only; replaced 2026-12-30)

Books II–IV have no model review (Cody's choice, 2026-12-19: review all uncertain words by one
launched run per 150 words was too costly for the remaining texts). The tagger was trained on
LLCT + CIRCSE + the reviewed Book I (`--site`; the training file is the tagger's output for Book I
with `sources/tags/scg-review.json` applied) and tagged every word; `write_tags.js` wrote the tags.
`review_items.js` makes the files a reviewer reads, should a review be wanted later (10 of the 107
files for Book II were reviewed in a trial and not used). Measured against the Index Thomisticus:

| | Dictionary alone | Shipped |
|---|---|---|
| Book II | 73.5% | 88.7% |
| Book III | 73.6% | 87.9% |
| Book IV | 76.4% | 89.1% |

Most remaining misses: *quod* as conjunction (the reading is often missing from the dictionary's
first six), *unus* as numeral vs adjective, *omnia* nominative vs accusative.

## Summa Theologiae (tagger only; replaced 2026-12-30)

Same model as Books II–IV (LLCT + CIRCSE + reviewed Book I), no model review:
`node tools/tags/tagger.js tag model scg|summa out.jsonl --books <ids>` then
`node tools/tags/write_tags.js out.jsonl summa/tags` (files are `<part>-<question>.json`, e.g.
`ia-2.json`; paragraph keys are the section keys). 1,825,192 words, 490,000 tagged, 19 MB. Not
measured: the Index Thomisticus has no matching Summa text. Expect about the 88-89% of Books II-IV.

## Measured (popup's first reading right, against the Index Thomisticus)

| | I 1–10 | I 11–30 | I 31–60 | I 61–102 | I 31–102 |
|---|---|---|---|---|---|
| Dictionary alone | 74.2% | 73.6% | 72.0% | 72.2% | 72.4% |
| Tagger, CC BY-SA treebanks only | 81.4% | | | | |
| Tagger + reviewed I 1–10 | | 86.6% | | | 86.6% |
| Tagger + reviewed I 1–30 | | | 88.8% | | 88.5% |
| Tagger + reviewed I 1–60 | | | | 89.1% | |
| **Shipped: tagger + model review** | **93.8%** | **94.9%** | **93.0%** | **93.9%** | |
| (Tagger on all UD treebanks, incl. NC ones, Book I held out) | | | | | 93.6% |

On the reviewed words alone: round 1 tagger 50%, Haiku 82%, Haiku + Opus 84%; round 2 tagger
61%, Haiku 82%, Haiku + Opus 87%; round 3 (dictionary fixed, a lower bar for review) tagger
61%, Haiku 75%, Haiku + Sonnet 79%. Round 3 used Sonnet instead of Opus for the second read;
round 4 tagger 59%, Haiku 80%, Haiku + Sonnet 82%. All of Book I together: 93.8%. Many of the I 31–60 misses are *Amplius* ("Moreover"), read as the
adverb *amplius* where the treebank lemmatizes it under *ample*: the same sense.

Many of the remaining errors were readings missing from Whitaker's dictionary. Those are now
added (`"add"` in `tools/corrections.json`, plus gerunds in engine.js): the relative *quae* as
a neuter plural, *aliqua*, *quaedam*, *quaeque*, *ipsa* ablative, *quam* "than", *uterque*,
*plerusque*, *unusquisque*, *perfecte*, *secundo*. Across the whole Contra Gentiles, words
whose treebank reading the dictionary could not give fell from 3,549 to 1,992. The 212 tagged
words that had lacked their reading were reviewed again (Opus); I 1–30 measures 94.6% over
17,258 judged words (more words are now judged, since more readings exist).

## Confessions (2026-12-22)

The *Confessions* were tagged this way, and part of the Old Testament, until each got a parse
(`confessions/parse/`, `bible/parse/`), which is the better guide. No text is tagged with `--careful` now.

```sh
node tools/tags/site_training.js /tmp/own1.jsonl      # the reviewed Contra Gentiles Book I
node tools/tags/tagger.js train /tmp/model.json.gz /tmp/UD_Latin-{LLCT,CIRCSE}/*.conllu --site /tmp/own1.jsonl --site-times 1 --epochs 5
```

The tagger now also sees punctuation, the nearest verbs, whether the next word could agree, and what the sentence
already has (a subject, a verb); and right after a preposition it only takes a case the preposition governs.

`--careful` (`careful.js`) writes a tag only where the tagger is worth more than the dictionary: a case or number
needs a small lead, another word, gender or tense a larger one, a rare word the largest; names and words the
dictionary steps back are left alone. A tag ending in `!` is sure, so the popup drops its "X or Y".

Measured on the New Testament (tagged for the test only; the site uses its parses there) with
`measure_nt.js` against PROIEL. The limits were set on the train part, the model never saw any of it:

| PROIEL test part, 6,418 words | Dictionary (popups before) | Tagger, every word | Shipped (`--careful`) |
|---|---|---|---|
| Right word | 96.3% | 97.3% | 98.0% |
| Right word and form | 81.8% | 90.6% | 91.2% |
| "X or Y" | 11.7% | 13.5% | 10.3% |

Shipped tags fix 727 of those words and break 126. There is no treebank of the Confessions or the Old Testament.
Reading a random 100 changed words of the Confessions in their sentences (one reader, Claude, on a slightly earlier
draft), about 75 were fixed, 19 broken and 6 wrong both ways; of 60 in the Old Testament, about 54, 5 and 1.
Usual misses: dative for ablative in the plural, nominative for accusative, vocatives.

The case colors do not use these tags (`tools/parsecheck/cases.js --tags`: a word shown in one case would be right
92% of the time instead of 98%). The rule-made breakdowns do: against PROIEL's dev and test parts, subjects found
rise from 65.7% to 67.2% and objects from 69.8% to 74.4%, with no loss in precision.

## Licenses

ITTB, PROIEL, Perseus and UDante are CC BY-NC-SA, so they are not trained on or shipped. LLCT
and CIRCSE are CC BY-SA 4.0, which may be used under GPLv3.

## Fix-ups (2026-12-19)
`node tools/tags/fixups.js scg summa` applies deterministic corrections to existing tags where the
tagger is wrong the same way every time (measured against the Index Thomisticus, never copied from it):
*aliquid* is the pronoun, *quasi* the adverb, *cum* a preposition only before an ablative, *modo* the
ablative of *modus* after *hoc, alio, uno*, *dicendum* the subject in *Ad primum ergo dicendum quod*, *cuius* and
*quorum* "whose" and not "of anyone", *quod* the conjunction after verbs of saying and knowing, *agens*
a noun unless an accusative follows, *esse* the noun "being" after a preposition, *ipsum/suum/divinum* and
*et/sed*, *contra* the adverb in *Sed contra est*, *secundum* "the second" after *ad*. Re-run it after remaking tags; it is idempotent. Contra Gentiles, first reading right: 89.4% →
89.7% of the words judged (the noun *esse*, which the dictionary lacked, adds 1,000 judged words, half of
them now right).

A tags file holds only the words whose first reading the tag changes, so a change to the dictionary's
first reading (`"rank"`, `"yields"` in `tools/corrections.json`) also moves every untagged use in these
texts. After one, check the untagged uses of the words it moved, and run the fix-ups again.

After a dictionary change that corrects which word a form belongs to, `node tools/tags/refresh.js changes.txt`
(the before/after file of `tools/audit/snapshot.js`) moves the tags that named the old word, without retraining.
