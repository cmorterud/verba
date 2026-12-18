# Context tags: the reading a word has in its sentence

The word popup ranks a word's dictionary readings (engine.js) by how common they are. Context
tags put the reading the word has *in its sentence* first: *in rebus* is ablative, not dative.

Files: `tags.js` (signatures and `apply`, used by the page), `<text>/tags/<book>.json`
(`{ "<paragraph key>": { "<word index>": "<signature>" } }`, only words whose first reading changes).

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

## Measured (Contra Gentiles Book I, popup's first reading right)

| | I 1–10 | I 11–102 |
|---|---|---|
| Dictionary alone | 74.2% | 72.8% |
| Tagger, CC BY-SA treebanks only | 81.4% | 83.0% |
| + model review of the least-sure 33% | 93.8% | |
| Tagger retrained with the reviewed I 1–10 | | 86.6% |
| (Tagger on all UD treebanks, incl. NC ones, Book I held out) | | 93.6% |

On the reviewed words alone the tagger was right 50% of the time, Haiku 82%, Haiku + Opus 84%.

## Licenses

ITTB, PROIEL, Perseus and UDante are CC BY-NC-SA, so they are not trained on or shipped. LLCT
and CIRCSE are CC BY-SA 4.0, which may be used under GPLv3.
