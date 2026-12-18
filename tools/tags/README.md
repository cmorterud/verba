# Context tags: the reading a word has in its sentence

The word popup ranks a word's dictionary readings (engine.js) by how common they are. Context
tags put the reading the word has *in its sentence* first: *in rebus* is ablative, not dative.

Files: `tags.js` (signatures and `apply`, used by the page), `<text>/tags/<book>.json`
(`{ "<paragraph key>": { "<word index>": "<signature>" } }`, only words whose first reading changes).

## Making them

```sh
git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-ITTB /tmp/ittb
node tools/tags/ittb_scg.js /tmp/ittb /tmp/ittb-scg.jsonl          # line the treebank up with scg/
node tools/tags/write_tags.js /tmp/ittb-scg.jsonl scg/tags --books 1-1,1-2 --review sources/tags/scg-review.json
node tools/tags/measure.js /tmp/ittb-scg.jsonl --books 1-1,1-2 [--tags scg/tags]   # popup's first reading right, before/after
```

## The context tagger (for texts no treebank covers)

`tagger.js` is an averaged perceptron that chooses among the dictionary's own readings from the
word, its neighbours and the readings chosen before it. Trained on UD Latin treebanks:

```sh
node tools/tags/tagger.js train model.json.gz UD_Latin-*/*.conllu [--exclude <sentence ref regex>]
node tools/tags/tagger.js tag model.json.gz scg out.jsonl --books 1-1   # {book,k,i,w,sig,margin}
node tools/tags/write_tags.js out.jsonl scg/tags
```

`margin` is its confidence: on Contra Gentiles Book I (held out of training) the lowest 10% of
margins hold 63% of its errors, the lowest 20% hold 87%, so a review of those words catches most.

Measured on Contra Gentiles Book I (Dec 2026), popup's first reading right: dictionary alone
72.9%; tagger trained on all UD Latin treebanks except that book 93.6%; tagger trained only on
the CC BY-SA ones (LLCT, CIRCSE) 84.5%; treebank tags 100% by construction (a review of the
disagreements found the treebank right almost everywhere).

Licenses: ITTB, PROIEL, Perseus and UDante are CC BY-NC-SA; LLCT and CIRCSE are CC BY-SA 4.0.
Tags derived from an NC treebank carry its license (see PROVENANCE.md).
