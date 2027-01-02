# Checking model parses with grammar rules

The Vulgate's sentence breakdowns come from dependency parses made by an AI model (`tools/batch`,
`bible/parse/`). These tools check each parse against rules of Latin grammar and Verba's dictionary,
with no model, no network and no training data, and flag parses that break a rule.

```sh
node tools/parsecheck/check.js                       # the site's parses (bible/parse/)
node tools/parsecheck/check.js merged.json.gz --show 30 --rule agree-verb --json flags.json
git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-PROIEL /tmp/proiel
node tools/parsecheck/proiel.js /tmp/proiel [--split test] [--rule pos --show 20]   # measure the rules
```

## What is checked

Every rule asks what a word **can** be (all its dictionary readings, not the one the popup shows first),
so a flag means no reading of the word fits what the parse makes it do. The rules (`parsecheck.js` at the top of the repository, which the page also runs):

| rule | flags |
|---|---|
| `pos` | the parse's part of speech fits none of the word's readings (a noun called a verb) |
| `subj-case` | a subject that can't be nominative (accusative is allowed under an infinitive or participle, ablative in an ablative absolute) |
| `obj-case` | an object that can't be accusative (or genitive) |
| `prep-case` | a preposition whose noun can't be in a case it takes (*ad* + a word that can't be accusative) |
| `agree-mod` | an adjective that can't agree with its noun in case, number and gender |
| `agree-verb` | a subject and its finite verb that can't agree in number (or person, for *ego/tu/nos/vos*) |
| `two-subj` | one verb with two subjects not joined by *et* |
| `cop`, `aux-pass`, `aux-head` | a copula or passive auxiliary that is no form of *sum*, or an auxiliary on a word that is no participle |
| `abl-abs`, `nom-only`, `prep-order` | an ablative absolute that can't be ablative; a nominative-only word as an oblique; a preposition after its noun |
| soft: `two-obj`, `iobj-case`, `agree-pred` | weaker signs (double accusatives and agreement by sense are real Latin); listed, but don't flag a verse |

Names (PROPN) and words the Vulgate leaves undeclined (*pascha*, *Israel*, *manna*...) are not case-checked:
the dictionary often has them as some unrelated Latin word.

## How well it works (2026-12-20, New Testament parses of PR 71)

Measured against PROIEL, the hand-made treebank of the Vulgate New Testament (CC BY-NC-SA 4.0: read from a clone
outside the repository, only to count right and wrong; nothing is trained on it or copied here). The rules were
tuned by looking at its train and dev parts; its test part was held out and gave the same picture.

- **On hand-made parses** the rules flag 1.6% of sentences, mostly dictionary gaps and the treebank's own
  conventions. That is the false-alarm floor.
- **On the model's parses** 315 of 7,951 verses (4.0%) are flagged: 1.4% of pieces the model called sure, 5.9% of
  those it called unsure.
- **Precision: a flag is usually a real error.** Of 246 flagged words that line up with the treebank, 82% have a
  different head or relation there, against 28% of all words. `pos`, `agree-mod`, `obj-case`, `cop`, `prep-case`
  are right about 90-100% of the time; `two-subj` about half.
- **Verses with a flag are worse:** head right 77.0% vs 84.1%, head and relation right 64.6% vs 72.7%.
- **Recall: the rules catch very few errors.** 233 of 28,238 words the treebank disagrees with sit in a flag
  (under 1%). Most mistakes are attachments grammar allows (which noun a phrase hangs on, which verb a clause
  belongs to), and no grammar rule can tell those apart.
- John 1:1-18 (the hand-written breakdowns): one verse flagged, 1:14, where the model made *caro* the subject
  of *Verbum caro factum est* and hung *plenum* on *gloriam*: both real errors, corrected in `bible/parse/jo.json`
  in January 2027 (see "Machine parses" in `PROVENANCE-DETAILS.md`).

The numbers above are from December 2026, before the corrections. In January 2027 every
subject that looked wrong in the whole Bible was read again (`two-subj`, `subj-case`, `agree-verb`, `agree-pred`, a noun as
the subject of an *I* or *you* verb, and verses where a written walk-through disagreed), and 451 verses were corrected.
They are in `sources/parse/bible.json`, and `node tools/breakdown/parse_fixes.js` puts them back. Flagged verses went
from 848 to 622 of 35,757, and no verb has two subjects any more. Correct a parse there, not only in `bible/parse/`.

So the checker finds a short list of near-certain errors to fix (by hand or by a second read), but a parse it
passes is not confirmed: it is as good as any other parse, about 84% of heads right.

"Head or relation differs" counts the treebank's labelling conventions as errors too, so the 28% baseline overstates
how often the model is really wrong; the comparison between flagged and unflagged words is fair either way.

## On the site

The breakdown panel runs the same checks live for an AI parse (app.js `breakdownAt`, breakdown.js `verify`):

- **✓ confirmed**: a subject or object that the rule-based breakdown (`auto()`, dictionary and rules, no AI) also
  found. Against PROIEL (`proiel.js`, section 4): confirmed words 97.4% right (10,754 words), AI-only 89.1%
  (6,020 words). About two thirds of the subjects and objects shown are confirmed.
- **⚠ grammar break**: a hard rule of `parsecheck.js` fires; the words are underlined and the rule is named.
- Anything else stays "read by an AI model", as before.

## The popup's choice of reading

`casectx.js` `rescore` uses the same parse to put a word's right reading first in the popup: readings of
another part of speech or case lose points. `node tools/parsecheck/readings.js /tmp/proiel` measures it. Over the
whole New Testament (101,161 words, 2026-12-21): right word and form 81.1% -> 93.9%, right word 96.3% -> 99.0%,
"X or Y" popups 13.0% -> 4.4%. The held-out test part gives the same picture (94.3%).
