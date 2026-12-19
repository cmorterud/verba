# Measuring the rule-based sentence breakdown

`breakdown.js` (`auto()`) works out a sentence's clauses, verbs, subjects and objects by rules, with
no model and no network call. `measure.js` scores it so each change shows a number:

```sh
node tools/breakdown/measure.js john                 # against the hand-written John 1:1-18
git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-ITTB /tmp/ittb
node tools/breakdown/measure.js ittb /tmp/ittb --book-prefix 1-   # Summa contra Gentiles I vs the treebank
node tools/breakdown/measure.js ittb /tmp/ittb --book-prefix 1- --conf [--key "<one line of the list>" --dump 1]   # where it goes wrong
```

More flags: `--show 40 --by-word` lists the words the rules get wrong most often, and
`--word esse --dump 20` prints sentences where one word's role differs from the treebank's
(`word{treebank/Verba}`).

Scores are per word (verbs V, subjects S, objects O: precision, recall, F1) and, per sentence,
whether the number of clauses with a verb matches the number of finite verbs. A relative pronoun
or other linking word is marked L by design and is not scored as S or O.

**Licence.** The Index Thomisticus Treebank is CC BY-NC-SA 3.0. It is only read here to count
right and wrong: nothing is trained on it, and none of it is copied into the repository (the gold
roles are worked out from it each time). Rules and word lists in `breakdown.js` come from Latin
grammar, not from the treebank's counts.

## A learned step: tried, not shipped (2026-12-19)
A perceptron on top of the rules (features: the rules' guess, each word's dictionary readings and its neighbours) was trained on the only Latin treebanks that may be shipped, UD LLCT (medieval charters) and CIRCSE (Seneca's verse), both CC BY-SA 4.0. On their own dev sets it lifted subject+object F1 from 31 to 66. On Aquinas it made things worse: subjects F1 79.6 → 62–72 whatever the confidence margin (objects fell to 48 in the first run, before margins were tried). The other Latin treebanks (ITTB, UDante, PROIEL, Perseus) are all CC BY-NC-SA, so no licence-clean training text is close to the Summa's prose. The rules stay as they are; a trained parser needs such text first (a hand-parsed sample of Aquinas, say). The code was removed from the repository; the dev-set numbers above are from that run.

## Round 2 (2026-12-19)
Rules added: *esse* as the noun "being"; an accusative before *esse*, or after it (*oportet esse actum*), is
its subject; a neuter that looks nominative (*aliquid*) can be an accusative; a noun that is also a
participle (*actus est*, *intellectus est*) stays a noun; *seipsum* is a reflexive of any gender; in
"X est Y" word order, a pronoun before the verb and nouns that ask for a genitive (*causa medii*) decide
which is the subject; Aquinas's fixed openings (*Utrum*, *Videtur quod*, *Sed contra est quod*, *Respondeo
dicendum quod*, *Ad primum ergo dicendum quod*, *Ad primum sic proceditur*) are recognised, with
*dicendum* and the like as the clause's verb and a note linking the "Summa article" term. The Index
Thomisticus gold now also counts the infinitive copula of an accusative + infinitive (*Deum esse bonum*) as
a verb, as the treebank hangs the subject on the predicate; numbers before and after:

| Gold as in round 1 | V | S | O | clauses |
|---|---|---|---|---|
| Round 1 (main at PR 57) | 95.5 | 80.1 | 69.3 | 87.9 |
| Round 2 | 96.0 | 81.1 | 69.4 | 88.3 |

The Summa openings have no treebank here (the Index Thomisticus part used covers the Contra
Gentiles), so they are checked by `tests/breakdown.test.js` instead.
