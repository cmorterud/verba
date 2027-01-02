# How Verba works

This document explains every part of [Verba](https://verbalatin.org/) in plain English: what it does, how each part
decides what it decides, and why it was built that way. It is written for people. A programmer who has never seen the
code, and who knows no Latin, should be able to build the whole site again from it.

It describes the site as it was on **2 January 2027**. [Keeping this document true](#33-keeping-this-document-true) says
how to update it.

**If you have five minutes,** read [part 1](#1-verba-in-one-page) and [part 2](#2-the-ideas-behind-it).
**If you want to change something,** find its part below. Each part starts with the main point and names its files.
**If you want to rebuild it all,** read straight through, then follow [part 31](#31-building-it-all-again-from-nothing).

Other documents go deeper on one subject: [README.md](README.md) (which file does what, and the commands),
[PROVENANCE.md](PROVENANCE.md) (where every text comes from), [PROVENANCE-DETAILS.md](PROVENANCE-DETAILS.md) (the
measurements), [ACCESSIBILITY.md](ACCESSIBILITY.md), and the `README.md` files inside `tools/`.

## Contents

**The whole**
1. [Verba in one page](#1-verba-in-one-page)
2. [The ideas behind it](#2-the-ideas-behind-it)
3. [The Latin you need to follow this](#3-the-latin-you-need-to-follow-this)
4. [How the parts fit together](#4-how-the-parts-fit-together)

**Understanding one word**

5. [The dictionary data](#5-the-dictionary-data)
6. [The engine: what could this word be?](#6-the-engine-what-could-this-word-be)
7. [Ranking: what is it most likely to be?](#7-ranking-what-is-it-most-likely-to-be)
8. [Saying it in English](#8-saying-it-in-english)
9. [The dictionary page and the word popup](#9-the-dictionary-page-and-the-word-popup)

**Understanding a word in its sentence**

10. [Context: what is it here?](#10-context-what-is-it-here)
11. [Case colors and grammar hints](#11-case-colors-and-grammar-hints)
12. [Breaking down a sentence](#12-breaking-down-a-sentence)
13. [Where the sentence data comes from](#13-where-the-sentence-data-comes-from)
14. [Checking a parse without AI](#14-checking-a-parse-without-ai)

**Extras in the text**

15. [Aquinas's own meanings](#15-aquinass-own-meanings)
16. [The books Aquinas cites](#16-the-books-aquinas-cites)
17. [Finding Bible quotations](#17-finding-bible-quotations)
18. [Places where editions differ](#18-places-where-editions-differ)

**From a scanned book to a web page**

19. [Reading the scans (OCR)](#19-reading-the-scans-ocr)
20. [From recognized words to a text](#20-from-recognized-words-to-a-text)
21. [Showing the printed word](#21-showing-the-printed-word)
22. [Fixing one word](#22-fixing-one-word)
23. [The English beside the Latin](#23-the-english-beside-the-latin)

**Learning**

24. [Word list, flashcards, reading path, lessons](#24-word-list-flashcards-reading-path-lessons)

**The website**

25. [The app in the browser](#25-the-app-in-the-browser)
26. [Making 12,000 pages](#26-making-12000-pages)
27. [Publishing and storage](#27-publishing-and-storage)
28. [Tests](#28-tests)
29. [Privacy, accessibility and safety](#29-privacy-accessibility-and-safety)
30. [Rights](#30-rights)

**Doing it yourself**

31. [Building it all again from nothing](#31-building-it-all-again-from-nothing)
32. [What it gets wrong](#32-what-it-gets-wrong)
33. [Keeping this document true](#33-keeping-this-document-true)

Appendices: [A. File formats](#appendix-a-file-formats) · [B. Exact rules](#appendix-b-exact-rules) · [C. Words used here](#appendix-c-words-used-here)

---

# The whole

## 1. Verba in one page

Verba helps people learn Latin by reading real Latin. You open a page of the Bible in Latin and tap a word. A small box
tells you what the word means, what it is doing in that sentence, and, if you want, shows you a photograph of that word
in the printed book the text came from.

Here is what a visitor can do:

- **Look up any Latin word**, in any of its forms, and see how every form of it is made. Or type an English word and get Latin ones.
- **Read** six collections: the Vulgate (the Latin Bible, 73 books), Augustine's *Confessions*, 13 prayers, Aquinas's
  talks on the Creed, the Our Father, the Hail Mary and the Ten Commandments, and his two big works, the *Summa Theologiae* and the
  *Summa contra Gentiles*. Most have an old English translation that opens beside each paragraph.
- **Tap a word** for its meaning in that sentence, and **break down the sentence** into parts, one at a time.
- **Turn on color**, so that each noun shows its job by its color.
- **Learn**: a list of the 500 commonest words, flashcards, a reading path from easy chapters to hard ones, and 38 short grammar lessons.

And here is how it is built, in six sentences:

1. It is a **static website**: plain files, with no server program, no database, no accounts, and no framework.
2. A **dictionary engine** written in JavaScript runs in the reader's browser. It works out what any Latin word could be.
3. **Sentence data**, made in advance and stored as files, tells the engine which of those possibilities is right in this sentence.
4. The Latin **texts are read from photographs of old printed books** by software, corrected by logged fixes, and each word remembers where on which page it was printed.
5. A **build step** turns all that into about 12,000 ready-made web pages, so that search engines and readers on slow phones get real text at once.
6. **Nothing asks an AI anything while you read.** AI models helped to prepare some of the data, in batches, beforehand. What they made is stored in files, checked, and labeled as AI work where readers see it.

The size of it, measured on a build of the site on the date above:

| | |
|---|---|
| Dictionary | 40,539 entries, 1,799 endings, 1,956 names |
| Bible | 35,809 verses, about 633,000 words |
| *Summa Theologiae* | 611 questions and 3,119 articles, about 1.8 million words |
| *Summa contra Gentiles* | 455 chapters |
| Web pages built | 12,081 |
| Size of the built site | 553 MB (the limit at the host is 1 GB) |
| Time to build it | about 2 minutes |

## 2. The ideas behind it

Most of the decisions in this document follow from a few ideas. When two designs both seemed fine, these chose between them.

**The printed page decides.** Every Latin word must come from a real printed book that is in the public domain, and we must
be able to show it. If the computer misread a word, the fix is logged with who read it and where on the page. Nobody
corrects a text from memory, or because another edition has something else.

**Nothing made by a program is edited by hand.** The texts, the dictionary file and the word maps are all *built*. To change
them, you change what they are built from and build again. A check on every pull request builds them once more and compares.

**Say less when unsure.** A confident wrong answer hurts a learner more than an honest "X or Y". So the popup offers two
words when two are close, leaves out a line it can't support, and labels what came from a machine.

**Decide each thing in one place.** What a word is in its sentence is worked out once, in `sentence.js`. The popup and the
colors both ask it, so they can't disagree. In the same way, the app and the ready-made pages are drawn by the same code.

**Stay plain.** No framework, no bundler, no packages to install. The scripts are loaded in order by `index.html` and can
also be run by Node, which is how the tests use them. There is nothing to upgrade and little that can break by itself.

**Write for a tired beginner.** What readers see is written for someone who knows almost no Latin and finds it hard to
focus. The main point comes first. Sentences are short. Grammar words are explained where they stand. Details fold away.

**Measure, then ship.** Changes to how words are chosen are measured against sentences that scholars had analyzed by
hand. Several clever ideas were dropped because the numbers got worse.

## 3. The Latin you need to follow this

You can skip this if you know Latin. If not, five facts explain nearly everything Verba does.

**Endings do the work of word order.** English shows who did what by order: "the dog sees the man" is not "the man sees the
dog". Latin shows it by changing the ends of words. *Canis hominem videt* and *hominem canis videt* both mean "the dog
sees the man", because *hominem* has the ending of the one acted on.

**A noun's job is called its *case*.** There are six common ones. This table uses *dominus*, "lord":

| Case | Form | What it usually says | Short name in the code |
|---|---|---|---|
| nominative | domin**us** | the one doing it: "the lord sees" | `NOM` |
| genitive | domin**i** | "of the lord" | `GEN` |
| dative | domin**o** | "to" or "for the lord" | `DAT` |
| accusative | domin**um** | the one it is done to: "I see the lord" | `ACC` |
| ablative | domin**o** | "by", "with" or "from the lord" | `ABL` |
| vocative | domin**e** | calling someone: "O lord!" | `VOC` |

(A seventh, the *locative*, `LOC`, says "at" a place, and only a few words have it.)

**One form can be several things.** *Domino* is dative and ablative. *Domini* is "of the lord" and also "the lords". This is
the central problem of the whole project: the spelling alone often can't tell you, and only the sentence can.

**Other words have to match.** An adjective takes the same case, number (one or many) and gender (masculine, feminine or
neuter) as its noun. That is called *agreement*, and it is a strong clue about which words belong together.

**A verb carries its own subject.** *Amo* is "I love", *amat* is "he, she or it loves", *amabat* "was loving", *amatur* "is
loved". One verb has well over a hundred forms. A *participle* is a verb form used like an adjective: "loved", "loving".

Words are built from a **stem** (the part that stays, *domin-*) and an **ending** (the part that changes, *-us*). Small
words can also be stuck on the end: *senatus**que*** is "**and** the senate". Those are called *enclitics*.

## 4. How the parts fit together

Work happens at three different times. Keeping them apart is what makes the site cheap, fast and safe.

```mermaid
flowchart TB
  subgraph A["1. Before: on a developer's computer or in GitHub Actions"]
    scans["Scanned books"] --> ocr["Text recognition (OCR)"]
    ocr --> fix["Logged corrections"]
    fix --> texts["Latin texts + place of every word"]
    whit["Whitaker's WORDS dictionary"] --> data["data.json"]
    texts --> ctx["Sentence data: parses, tags, breakdowns"]
    data --> ctx
    old["Old English translations"] --> eng["English paragraphs"]
  end
  subgraph B["2. At publishing time: about 2 minutes"]
    build["tools/site/build.js"] --> pages["12,000 pages + packed data files"]
  end
  subgraph C["3. In the reader's browser"]
    read["Read the page"] --> tap["Tap a word"]
    tap --> engine["engine.js: what could it be?"]
    engine --> sentence["sentence.js: what is it here?"]
    sentence --> popup["popup.js: say it"]
  end
  A --> B
  B --> C
```

1. **Before.** Slow work: reading page photographs, training a tagger, asking AI models for sentence analyses. Its results
   are files in the repository. It is run only when something changes.
2. **At publishing time.** One Node script reads those files and writes the website. Its output is never committed.
3. **In the browser.** The page is already readable without any script. The scripts add the popup, the dictionary, colors,
   cards and so on, and fetch only the data for the chapter that is open.

The repository is laid out the same way:

| Folder or file | What is in it |
|---|---|
| `index.html`, `app.css`, `*.js` at the top | The app. This is all the code that runs in a browser. |
| `data.json`, `wordlist.json`, `readpath.json` | The dictionary, the commonest words, the reading path. Built. |
| `bible/`, `confessions/`, `prayers/`, `talks/`, `summa/`, `scg/` | One folder per text: the Latin, and folders beside it for the English (`en/`), word places (`scan/`), sentence data (`tags/`, `parse/`, `breakdown/`). Built. |
| `sources/` | What the texts are built from: which scans, and the log of every correction. Edited by people. |
| `ocr/` | What text recognition made of each page, and reports about it. |
| `tools/` | Everything that builds the above. |
| `tests/` | The tests. |
| `.github/workflows/` | What GitHub runs by itself. |

**The browser scripts** each do one thing and share a few global names (`VerbaPopup`, `VerbaMarks` and so on). `index.html`
loads them in this order, and the order matters, because later ones use earlier ones:

| Script | Its one job |
|---|---|
| `engine.js` | From a word to every reading it could have, scored |
| `english.js` | From a reading to English words |
| `grammar.js`, `verbcharts.js` | The Endings page: charts of endings and of whole verbs |
| `site.js` | Addresses, titles and the HTML of a chapter. Shared with the page builder |
| `visits.js` | Which page names may be counted |
| `lookup.js` | The HTML of a dictionary entry. Shared with the page builder |
| `tags.js` | Applies a stored context tag to a word's readings |
| `breakdown.js` | Breaks a sentence into parts and explains them |
| `parsecheck.js` | Finds grammar mistakes in a machine's parse |
| `casectx.js` | Turns a parse into the case each word must have |
| `job.js` | "The object of *videt*": a word's job in words |
| `marks.js` | The case colors and hints |
| `cards.js`, `start.js` | Flashcards and the "Start here" path |
| `references.js` | The books Aquinas cites by a short name |
| `sentence.js` | What each word is in its sentence. The colors and the popup ask it |
| `aquinas.js` | Meanings that are Aquinas's own |
| `popup.js` | The HTML of the word popup |
| `scanmap.js` | Unpacks the files that say where words are printed |
| `quotes.js`, `variants.js` | Labels for Bible quotations and for places where editions differ |
| `reader.js` | One reading view, used six times: once for each text |
| `homescreen.js` | The bar shown when Verba is opened from a phone's Home Screen |
| `app.js` | Joins everything: taps, typing, history, loading |

---

# Understanding one word

## 5. The dictionary data

**In short:** one file, `data.json` (4.6 MB), holds every dictionary word, every ending, and the rules for which ending may
follow which stem. It is made from a free Latin dictionary program of the 1990s, plus our own logged corrections.

*Files: `tools/generate.js` runs it and `tools/build_dictionary.py` does the work; `tools/corrections.json` goes in; `data.json` comes out.*

### Where it comes from

William Whitaker, a US Air Force colonel, wrote a program called **WORDS** and let anyone use it for any purpose. We use
its data files, from one fixed version of [its repository](https://github.com/mk270/whitakers-words) (commit `e958a5bb`).
The generator downloads it each time it runs. There are four files:

| File | Holds | Example |
|---|---|---|
| `DICTLINE.GEN` | the words: up to four stems each, the part of speech, its pattern, its gender or kind, five letters about how common it is, and the meaning | `abjici  abjic  abjec  abject  V 3 1 TRANS  X X X A S  throw/cast away…` |
| `INFLECTS.LAT` | the endings | noun, pattern 2 5, accusative singular masculine, stem 2, ending `-um` |
| `UNIQUES.LAT` | odd forms that follow no pattern | `aforem` |
| `ADDONS.LAT` | beginnings and ends that can be added to a word | `ab-`, `-que` |

Each word has **up to four stems** because Latin words change their stem. *Rex*, "king", has the stem *rex-* and the stem
*reg-* (*regis*, "of the king"). A verb has four: *am-*, *am-*, *amav-*, *amat-*. Each ending says which stem it goes on.

The five letters say: the age it was used in, its field, its region, **how common it is** (A is very common, F is very
rare), and which dictionary it came from. Only the age and how common it is are used for choosing.

### What the generator does

```text
read the four Whitaker files
add the verb esse, "to be", which Whitaker's program had in its code and not in its data
apply tools/corrections.json:
    corrections   about 1,700: change a meaning, or how common a word is, or push it up a little ("rank")
    adds          about 540 whole new words, written as Whitaker would have
    names         Bible names, with the pattern of endings each follows
    yields        about 730: "when a form could be either of these two words, this one steps back"
write data.json     → then the word list, the reading path and the Vulgate check (they depend on it)
```

Each correction has a `match` that must find exactly the entry it is meant for, so a correction can't silently miss.
`node tools/generate.js --check` builds everything in memory and fails if the committed files differ.

Corrections mostly do one of two things. They put the sense a *reader of these texts* needs first (Whitaker's first
meaning for a word is often a rare ancient one), or they settle a fight between two words that share a form.

### The file itself

Arrays instead of objects keep it small. The server compresses it again, to about a quarter.

```js
{
  e: [ [["abjici","abjic","abjec","abject"], "V", ["3","1","TRANS"], "XXXAS", "throw/cast away/down/aside;…"], … ],  // words
  i: [ ["N", ["2","5","ACC","S","M"], 2, "um", "XA"], … ],   // endings: part of speech, grammar, stem number, ending, age + how common
  u: [ ["aforem", "V", ["5","1","IMPF","ACTIVE","SUB","1","S","TO_BEING"], "XXXCX", "be absent…"], … ],                // odd forms
  pre: […], suf: […],   // beginnings and ends that make new words
  r: {…}, y: {…}, n: […]   // the pushes up, the words that step back, and the names
}
```

## 6. The engine: what could this word be?

**In short:** cut the word in two in every possible place. If the left piece is a known stem, the right piece is a known
ending, and the two are allowed together, that is a reading. Try harder tricks only if nothing was found.

*File: `engine.js`. It knows nothing about the page, and runs in Node too.*

### First, make spelling the same

Latin books spell in different ways. *Jesus* and *Iesus*, *vita* and *uita*, *cælum* and *caelum* are the same words. So
before anything else every word is **normalized**, and so is every stem and ending:

```text
norm(word):  æ → ae,  œ → oe,  take off accents,  lower case,  j → i,  v → u,  drop everything that is not a letter
```

### The main step

Two indexes are made when the dictionary loads: from each stem to its entries, and from each ending to its rules. Then:

```text
analyzeBare(word):
  for every place to cut, with a right piece no longer than the longest ending (it may be empty):
      for every entry that has the left piece as its stem number k:
          for every ending rule that fits the right piece:
              keep it if the rule is for stem k, and the two MATCH
  add any odd forms spelled exactly like this

MATCH:  the same part of speech and the same pattern numbers (0 in a rule means "any")
        genders agree ("common" fits masculine and feminine)
        a deponent verb (passive in form, active in meaning) has no active finite forms
        an impersonal verb ("it rains") has only the "he, she, it" forms
        …and a few more of the same kind
        "at a place" (locative) only for towns and for domus, rus, humus, militia, bellum
```

**An example.** *Populi* is cut as *popul* + *i*. *Popul* is a stem of *populus*, "people", and also of *populus*, "poplar
tree". The ending *-i* for that pattern can be the genitive singular ("of the people") or the nominative plural ("the
peoples"). So the engine returns several readings, each with its grammar.

### Little words stuck on the end

If the word ends in *-que* ("and"), *-ne* (a question), *-ve* ("or"), *-cum* ("with") and a few more, the rest is analyzed
too, and each reading found is marked as having that piece on its end. Every piece is allowed only on the words that
really take it: *-cum* only on pronouns (*mecum*, "with me"), *-dem*, *-met* and *-cumque* only on theirs. It can go two
deep.

Some words are also built like *-que* words but have their own forms inside (*quisque*, *quicumque*). Whitaker calls
these packed words, and they have their own list.

### When nothing is found

Only then does the engine try tricks. It tries them in this order and **stops at the first that works**, because each is
a bit wilder than the last:

1. **Shortened past forms.** *Amarunt* for *amaverunt*, *audisset* for *audivisset*, *dixti* for *dixisti*. Common in real texts.
2. **Spelling changes anywhere in the word**: a list of pairs (*e* for *ae*, *f* for *ph*), single for double letters, *y* for *i*. From here on only for words of four letters or more.
3. **Spelling changes at the start**: a list of pairs (*pre-* for *prae-*), then the last letter of a beginning made like the next one (*adsumo* for *assumo*).
4. **A known beginning** taken off (*re-*, *con-*), and the rest looked up.
5. **A known word-making end** taken off (*-tor*, "one who does it"), and the rest looked up.
6. **Medieval spellings.**
7. **Two words written as one.**

Whatever is found by a trick says so, scores a little lower, and the page tells the reader what was done. A Bible name is never the *result*
of a trick: a misspelled name would easily turn into the wrong person.

**Roman numerals** in capitals are read as numbers before all this.

### Nothing found at all

Then the page offers near spellings, "Did you mean…?". Changing one letter costs 1, a usual spelling swap costs half, and
two changed letters cost 2 and are tried only when little else was found and only for 0.7 seconds. Each suggestion is
ranked by its score less 14 for each point of cost. *gratai* suggests *gratia* before *grati*.

**English to Latin** is a search in the meanings: 10 points for each step of how common the Latin word is, 25 if the
English word is in the entry's first sense, 15 less for late or modern Latin. The best 25 are shown.

## 7. Ranking: what is it most likely to be?

**In short:** every reading gets a number. Common words and common endings get more. Tricks and rare things get less. The
highest is shown first, and the size of the gap decides whether a second one is shown.

*File: `engine.js`, `score()`, and the steps after it.*

### The score

```text
score = 10 × how common the word is     A 6, B 5, C 4, D 3, E 2, rarer 1, unknown 4
      +  3 × how common the ending is   the same letters, and +2 if used in every age
      + 18  instead, for a word that takes no ending ("but", "with")
      + the word's own push up from corrections.json
```

Then small adjustments. Each came from real mistakes on real pages:

| Adjustment | Points | Why |
|---|---|---|
| The basic form of a noun (nominative singular, a usual ending) | +15 | It is the form people look up most |
| A form of "to be" that can be a main verb | +10 | By far the commonest verb |
| An infinitive ("to love") | +2 | |
| A participle used as an adjective | −3 | A plain verb form is likelier |
| A supine (a rare verb form) | −25 | Really rare |
| A plural "at a place" form | −5 | |
| The plural of a person's name | −2 | |
| *-que*, *-ne* or *-ve* on the end | −12 | Most words that merely end in those letters are not *-que* words |
| Another piece on the end | −4 | |
| A shortened past form | −2 | Common, so nearly free |
| Another trick | −6, medieval −10 | |
| A word from late or modern Latin only | −15 | |
| A word from the oldest Latin only | −5 | |
| An odd form listed by itself | +20 | It was listed because it exists |

### Steps that compare readings with each other

**Words that step back.** If a form is a word of its own with a score of 62 or more, readings of it that take off *-que*, *-ne*,
*-ve* or *-cumque* lose 20 more. And each *yield* from the corrections names a pair: *populus* "poplar" steps back to
30 below *populus* "people" for the forms they share.

**Capitals.** If a word is written with a capital and a name on our list of Bible names fits it, the name is lifted just above
everything else. Without a capital, any name loses 40. So *Levi* is the man and *levi* is "light" (not heavy). Names that are
not on the list get no lift from a capital, since the first word of every sentence has one.

**Adverbs in -e.** *Certe* could be the adverb "certainly" or someone addressed as "O certain one!". The adverb wins.

### Four examples, with their real scores

| Word | Readings and scores | What decides |
|---|---|---|
| *sitis* | "you all may be" **90**, "thirst" 85, "having been allowed" 77 | 60 for a very common word, 18 + 2 for a very common ending, 10 for "to be" |
| *vero* | "but, truly" **103**, "true" (dative or ablative) 80 | 60 + 18 each (and 2 for the adjective's ending), but the little word has a push up of 25 |
| *audisset* | "had heard" **78** | Found as a shortened form of *audivisset* |
| *illi* | "to him" **80**, "those men" **80** | A tie. Only the sentence can tell, and [part 10](#10-context-what-is-it-here) does |

Dictionary order alone is right for about 74% of the words in a book of Aquinas and 81% in the New Testament. Everything
in part 10 exists to close that gap.

### What counts as confident

Two numbers are used again and again:

- **62** is the score below which a lookup is *weak*. The page then adds "Did you mean…?", and no page of its own is made for the word.
- **22** is the gap within which a second reading is *close*, and is shown too.

Nearly every other bonus is set to land on one side of these. A tag that is certain adds 23, one more than the gap.

## 8. Saying it in English

**In short:** a reading says "love, third person, singular, past, still going on". This part turns it into "he/she/it was
loving".

*File: `english.js`.*

**Find the English word.** Take the entry's meaning, cut off notes in brackets, take the first sense, and the first choice
where it says "a/b". *"throw/cast away/down/aside; …"* gives "throw away". If the entry has a second common sense (`also`),
both are joined with a slash.

**Bend it.** English verbs are bent by a few spelling rules (*stop → stopped*, *carry → carried*, *make → making*) and a
table of irregular ones (*go, went, gone*). The same for plurals (*city → cities*, *man → men*). In "throw away", only
"throw" is bent.

**Put it in a frame.** Each grammatical form has a template:

| Latin form | Template | Example |
|---|---|---|
| present | *subject* + verb | he/she/it loves |
| imperfect | was/were …ing | he/she/it was loving |
| future | will … | he/she/it will love |
| perfect | past form | he/she/it loved |
| pluperfect | had … | he/she/it had loved |
| future perfect | will have … | he/she/it will have loved |
| passive | is / was / will be / had been … | he/she/it is loved |
| subjunctive present, imperfect, pluperfect | may / would / would have | he/she/it may love |
| command | | (you) love! · let him/her/it love |
| infinitive | to … | to love · to have loved · to be about to love |
| participle | | loving · having been loved · about to love |
| noun, by its case | the X (as the subject) · of the X · to/for the X · the X (as the object) · by/with/from the X · O X! | of the king |

A few are special. A deponent verb looks passive and is given active English. After *cum*, "when", a subjunctive is given
as a plain statement ("when he had heard", not "would have heard"). Verbs such as *licet* say "it is allowed".

The same file holds the **short explanations** of every grammar word ("The one the action is done to"), which the
dictionary shows when a label is tapped.

## 9. The dictionary page and the word popup

### Grouping

The engine may return a dozen readings. Readers should see one or two *words*. `lookup.js` groups them:

```text
put readings of the same dictionary word together (and families that share forms)
show the top word
also show another word if it is within 22 points, or is a common word of another part of speech
if the top score is under 62, add "Did you mean…?"
fold the rest away
```

Inside one word, readings that differ only in case are joined: "**domini**: of the lord · the lords". The card shows the
dictionary form (*dominus, domini*), what sort of word it is, its meanings, this form in English, its grammar as small
labels you can tap, a verse where it occurs, and a closed table of every form with the endings marked. That table is made
by running the engine backwards: for each ending rule that matches the entry, join stem and ending.

**Verbs in two words.** *Amatus est*, "was loved", is two words in Latin. When a participle stands beside a form of *esse*,
each of them is shown as part of the whole.

### The popup

`popup.js` draws the same knowledge as small as it can. From top to bottom:

1. The word, with a "☆ Save" button for the flashcards.
2. **What it means here**: one answer, or "X or Y" when two words are close.
3. Its dictionary form and its grammar here, in short.
4. **Its job**: "the object of *videt*". The words it names are marked in the text.
5. "More", closed until tapped: all its meanings, other readings, and why this one was picked.
6. Buttons: "Break down this sentence", and "Full entry and tables", which opens the dictionary page.
7. "See it on the printed page", closed until tapped: the photograph ([part 21](#21-showing-the-printed-word)).

For the shortened name of a book that Aquinas cites, the popup says which book it is instead ([part 16](#16-the-books-aquinas-cites)).

**When "X or Y" appears.** Only if another word scores within 22 of the first, nothing has settled the matter, and their
English really differs. At most four are named. In the New Testament this fell from 13.0% of words to 4.4% when sentence
data arrived.

A few verses have a meaning or a note written for one word in one place (`verse-meanings.json`), where no general
rule could be right.

---

# Understanding a word in its sentence

## 10. Context: what is it here?

**In short:** the dictionary says what a word *could* be. Evidence from the sentence then takes points away from the
readings that don't fit. What is left on top is shown.

*Files: `sentence.js` (decides), `casectx.js` (from a parse to cases), `tags.js` (stored tags), `job.js` (the words).*

### Four kinds of evidence

From strongest to weakest:

1. **A parse**: a stored map of which word goes with which, for the Bible and the *Confessions*.
2. **Subjects and objects found by rules** in the browser, where there is no parse.
3. **A preposition just before the word.** *Ad* is always followed by an accusative.
4. **The dictionary's own order**, from part 7.

The two *Summas*, the prayers and the talks have no parses. They have **tags** instead: for each word whose first reading
is wrong, a stored note of the right one. There, tags come first.

### What a parse is

A parse gives every word three things: the number of the word it hangs on (its *head*), how it hangs on it, and what part of speech
it is. Here is the first verse of the Bible, *In principio creavit Deus cælum, et terram*, "In the beginning God created
heaven and earth":

| No. | Word | Hangs on | As its | So the popup says |
|---|---|---|---|---|
| 0 | In | 1 *principio* | preposition (`case`) | goes with *principio* |
| 1 | principio | 2 *creavit* | phrase (`obl`) | after *In*; the phrase goes with *creavit* |
| 2 | creavit | nothing | main word (`root`) | its subject is *Deus*, its object *cælum* |
| 3 | Deus | 2 *creavit* | subject (`nsubj`) | the subject of *creavit* |
| 4 | cælum | 2 *creavit* | object (`obj`) | the object of *creavit* |
| 5 | et | 6 *terram* | joining word (`cc`) | joins *cælum* and *terram* |
| 6 | terram | 4 *cælum* | joined word (`conj`) | joined to *cælum*; also the object of *creavit* |

The names in brackets are those of [Universal Dependencies](https://universaldependencies.org/), a shared standard that
scholars use to mark up sentences in many languages. Using it means our data can be measured against theirs.

### From a parse to a case

A parse says "subject". The dictionary says "nominative or accusative". Together they say "nominative". That is all
`resolveParse` does, and it does it for the whole sentence at once:

```text
for each word: start with every (case, number, gender) the dictionary allows
go down the tree from the main word, so that a word's head is settled before the word is:
    subject            keep nominative                 (accusative, if its verb is an infinitive)
                       and keep the number that its verb has
    object             keep accusative
    indirect object    keep dative
    person called to   keep vocative
    after a preposition keep the cases that this preposition takes
    adjective, "this", "joined to", "another name for"
                       keep what agrees with the head   (case; for adjectives also number and gender)
    "X is Y"           Y keeps nominative
    called, made, born keep nominative                 ("they will be called sons")
    a sentence with no verb
                       its main word keeps nominative, and so does what it speaks of
if a step would leave nothing, skip that step
```

A parse that was corrected by hand can also name a word's case outright. Some words need it: a noun that stands alone in
front of its sentence has no job that would tell.

The last line matters. It is a rule of the whole design that evidence may *narrow* but never *empty*. If the parse is
wrong, the word goes back to what the dictionary says.

### From a case to a reading

`rescore` then takes points from each reading:

| The reading… | Loses |
|---|---|
| is of a nearly fitting part of speech (an adjective where a noun is expected) | 25 |
| is of a wrong part of speech | 60 |
| has a case the sentence rules out | 40 |
| has a number the sentence rules out | 20 |

If even the best reading loses 60, the dictionary doesn't know the word the sentence means, and its own order stands.

**An example.** In 1 Thessalonians 1:9, *servire Deo vivo et vero*, "to serve the living and **true** God":

| Reading of *vero* | Dictionary score | After the parse says "adjective, joined to *vivo*" |
|---|---|---|
| adverb, "but, truly" | **103** | 103 − 60 = 43 |
| adjective, "true", dative or ablative | 80 | **80** |

And in Apocalypse 1:1, *quam dedit illi Deus*, "which God gave **to him**", *illi* ties at 80 between "to him" and "those".
The parse says it is the indirect object, so "those" drops to 20.

One last step, `settle`, makes sure the popup's first reading is one that the colors also show. They can never tell a
reader two different things.

### Stored tags

A tag is a short text that names one reading, for example `res, rei|N|ABL P C`: the dictionary word, its part of speech,
its grammar. Applying it is simple: the named reading gets the top score plus 1. Two signs can follow it:

- `!` means **sure**: lead by 23, so that no second word is offered.
- `~` means **sure of the word, not of its case**: the popup offers no second word, and the colors treat the tag as usual. A bare `~` confirms the dictionary's first word.

If the dictionary has changed and no reading has that name any more, the tag does nothing.

### Three special cases

- **After *cum*.** Look back up to ten words, within the clause. If there is a *cum* that means "when" and not "with", the verb after it is put into plain English.
- ***In* and *sub*** mean "into" before an accusative and "in" before an ablative. The case of the next word that can be either decides.
- **Verbs in two words with something between them** (*fundata enim erat*) are joined when the parse says they belong together.

### How well it works

| Measured on | Dictionary alone | With context |
|---|---|---|
| New Testament, right reading first | 81.1% | 93.9% |
| New Testament, right *word* | 96.3% | 99.0% |
| *Summa contra Gentiles* Book I, chapters 1–30 | 73.7% | 94.7% |
| *Summa contra Gentiles* Books II to IV | 75.6, 76.1, 78.0% | 91.7, 91.4, 91.3% |
| *Summa Theologiae* (the 16,000 of its words that scholars have marked) | 76.4% | 93.5% |

The measures are treebanks: texts whose every word was analyzed by scholars. [Part 13](#13-where-the-sentence-data-comes-from)
says which, and which of them we may only measure with.

## 11. Case colors and grammar hints

**In short:** a switch above the text colors each noun by its case. When the sentence leaves two cases open, the word gets
stripes, not a guess.

*File: `marks.js`, asking `sentence.js`.*

| Case | Color | Case | Color |
|---|---|---|---|
| nominative | blue | accusative | green |
| genitive | purple | ablative | pink |
| dative | orange | vocative | gray |
| verbs | bold on yellow | locative | brown |

Color is never the only sign. Each word also has a small hint under it, such as `acc sg`, so the marks work for readers
who can't tell the colors apart.

To decide what to show for a word:

```text
take the readings of its top dictionary word
if it is part of a two-word verb           → show it as a verb
if the text goes by tags and it has one    → that reading
if the parse or the rules gave it a case   → keep those cases
else if a preposition stands before it     → keep the cases that it takes
one case left?    color it
several left?     an underline in stripes of their colors, and a hint like "gen/dat sg"
```

A second switch shows **gender** and, for an adjective, lights up the noun that it goes with.

Coloring a long page takes time, because every word is looked up. So it is done 400 words at a time, with a pause between,
and the page never freezes. Each paragraph is worked out once and remembered.

## 12. Breaking down a sentence

**In short:** split a long sentence into small parts, each with one verb, and show them one at a time: who, does what, to what.

*File: `breakdown.js`. The button is "Break down this sentence" in the popup.*

Long Latin sentences are where beginners give up. The breakdown opens right under the sentence, says "Part 1 of 4", marks
that part in the Latin, and lists its roles in plain words: "Who or what", "Verb", "What it is", "Acts on", "Joining word".
Under each word is the same meaning that its popup gives. The English of the whole verse stays closed until the last part, so that the
reader can try first.

There are three ways to get one. The first that exists is used, and the panel says which it was.

**1. Written in advance.** For 9,648 Bible verses and the prayers, an AI model wrote a walk-through with a translation of
each part, and another model checked it against a list of rules. The panel says: "Written by AI, then checked by AI. It may
still have mistakes."

**2. Made from the parse.** For the rest of the Bible and the *Confessions*. Some links in a parse start a new part (a
clause): a relative clause, "that…", "when…", "if…", or a second main verb. So:

```text
part heads = the main word, and every word that hangs on another as a clause
every other word belongs to the nearest part head above it
kind of part: from how it hangs and from its joining word (ut → "so that", si → "if", quia → "because", …)
roles: the head and its helpers are the Verb; nsubj is the Subject; obj is the Object; …
```

**3. Worked out by rules in the browser.** Everywhere else, mainly Aquinas. No AI at all. The idea is to do what a reader
does with a pencil:

```text
1.  give each word one reading; after a preposition, take the case that it governs, until a word doesn't fit
2.  let adjectives take the case of the noun beside them, and mark them as belonging to it
3.  handle esse used as a noun ("being"), and dicendum quod… ("it must be said that…")
4.  go from left to right:
        a relative word or ut, si, cum, quia…    opens a new part inside the current one
        "and", "but" with another verb coming    starts a new main part
        a comma or stop, once the part has its verb, closes it
5.  tie each relative part to the nearest earlier noun that agrees, at most 12 words back
6.  "he says | God to be good": an accusative with an infinitive becomes a part of its own
7.  roles: the verb; a nominative that agrees is the subject; with "is", a second one is what it is; an accusative is the object
8.  add notes that explain the special forms found
```

On John 1:1–18, these rules find 84% of the verbs, 78% of the subjects and 83% of the objects that the written breakdowns
mark. The parses, tested on the Gospels and Acts, find 95% of verbs, 86% of subjects and 92% of objects.

**Checking one against the other.** When a breakdown comes from a parse, the rules are run too. Where both agree on a
subject or object, it is right 97.4% of the time; where only the AI says so, 89.1%. The panel tells the reader how many the rules agree with.

Grammar words in the notes, such as *ablative*, can be tapped for a short explanation with an example. Those explanations
are in one table, `TERMS`.

## 13. Where the sentence data comes from

**In short:** parses and written walk-throughs come from AI models, run once in batches. Most tags come from a small program we
trained ourselves. All of it is stored in files, and nothing is asked while you read.

### The tagger

*Files: `tools/tags/`. [Its README](tools/tags/README.md) has the steps and every measurement.*

The tagger learns from sentences that scholars have analyzed, then goes through our texts and picks one of the
dictionary's readings for each word. It is an **averaged perceptron**, one of the simplest learning methods that works: a big table of
clues, each with a weight.

```text
to tag a sentence, go from left to right; for each word:
    for each reading the dictionary offers:
        score = the sum of the weights of every clue that is true of this reading here
    choose the highest     (the lead over the second one says how sure it is)

to train: tag a sentence whose answers are known
    for each wrong choice:  +1 to the clues of the right reading,  −1 to those of the chosen one
    repeat over all sentences 5 times; use the average of each weight over the whole training
    throw away weights near zero
```

The clues are things a reader would look at: the reading itself and its dictionary score, the last three letters, the words one and
two places away and what they could be, punctuation, the nearest verb on each side, whether it agrees with the word
before, which preposition governs it, and what the sentence already has (a subject? a verb?). After a preposition, only
cases it can take are allowed.

It learns from two treebanks that may be freely reused (LLCT and CIRCSE, both CC BY-SA), and from Book I of the *Summa
contra Gentiles*, whose unsure words were reviewed by AI models and logged. Since that book is so much like the rest of
Aquinas, each of its sentences counts three times. Four other treebanks may not be used commercially, so we only *measure*
with them and never train on them.

After tagging come some **fix-ups**: rules for mistakes it always makes (*quintum* in "the fifth" is a number, not a man
named Quintus). Then `alone.js` adds the `~` sign where the tagger is sure of the word. Only tags that change what a
reader sees are kept, about 586,000 for 2.2 million words.

Two texts are different. For the prayers, which are short, an AI model chose the tag of every word. For
the talk on the Hail Mary, one checked the tagger's choices.

### The batch jobs

*Files: `tools/batch/`. [Its README](tools/batch/README.md) has each job's cost and results.*

For work that needs real reading, thousands of small questions are sent to an AI service at once, overnight. Every job has the same shape:

```text
items     one small question each, with a fixed number that ties the answer to its place
pass 1    a small, cheap model answers all of them, and says how sure it is
pass 2    a stronger model rereads what was unsure, where the answers disagree with the current data, and a random 5%
collect   answers must have an exact shape, or they are asked again
report    what would change, how many, samples; a person or a program decides what is taken
```

Three rules kept this cheap and safe. Each run has a limit on its cost. It can stop and go on where it stopped. And
**no answer changes the site by itself**: results are turned into data files, which come in by pull request.

| Job | What it made |
|---|---|
| `parse`, `vulgate`, `confessions` | the parse of every Bible verse and of the *Confessions* |
| `walk`, `walkcheck` | written breakdowns; one model writes, a stronger one checks |
| `tags` | the review of unsure tags |
| `senses`, `examples` | which meaning of a word should come first; example verses |
| `greek` | each New Testament word compared with the Greek it translates, to find wrong meanings |
| `pages` | places where two scans disagree, judged from the page image |

## 14. Checking a parse without AI

**In short:** some mistakes in a parse break the rules of Latin grammar. A small program looks for those and warns the
reader. It can't see the others.

*File: `parsecheck.js`. [Its README](tools/parsecheck/README.md) lists each rule and how often it is right.*

It asks the dictionary what each word can be at all, and compares. Some of its rules:

- A subject that can't be nominative. An object that can't be accusative.
- A preposition whose noun can't be in any case that it takes.
- An adjective that can't agree with its noun.
- A subject and a verb that differ in number or person.
- A verb with two subjects and nothing joining them.
- A helping "is" that is no form of "to be".

It flags 4% of the New Testament's verses. A word that it flags differs from what the scholars marked 82% of the time; any
word at all does 28% of the time, and that includes mere differences of labeling. But it finds **less than 1% of all such
differences**, because most wrong parses are good grammar: they tie a phrase to the wrong noun. So a flag means a
probable mistake, but a parse without one may still be wrong. (It flags 1.6% of sentences that scholars parsed.) Where a breakdown has a flag, its small print says why it may be wrong.

---

# Extras in the text

## 15. Aquinas's own meanings

**In short:** Aquinas uses common words in his own way. In his works, his meaning comes first.

*Files: `aquinas.js`, `aquinas.json`.*

*Intellectus* is usually "understanding" in the Bible, but in Aquinas it is the power of thinking, "the intellect". So
one file lists 417 words with his meaning, and the popup and the breakdowns use it only in his works. It also lists words
he never uses, where they share a form with one he does (*malus* is "bad" there, never "mast"), and forms that are always one
particular word. It may also give a better English word for the passive: *videtur* is "it seems", not "it is seen". The dictionary page is not changed.

## 16. The books Aquinas cites

**In short:** *in VI Ethic.* means "in book 6 of the *Ethics*". Tap it, and the popup says so, and who wrote it.

*File: `references.js`.*

To a dictionary, *Cor.* is the start of "heart". In Aquinas it is the letter to the Corinthians. The file holds a list of
authors, a list of books and the short names of the Bible's books. Each title is written in a tiny language: which words
it has, what each means, and how short it may be cut. Then:

```text
find a word that is the start of a known title word and is followed by a full stop
the words around it must fit the rest of that title
a Roman number before it is the book ("VI Ethic."); after it, the chapter
name the author only if the title has just one, or one is usual, or the sentence names him
if the book doesn't have that many parts, or two titles fit: say less
```

Some references in the printed talks are wrong. Those found are listed with what the page says and what it should say, and
the popup tells the reader.

## 17. Finding Bible quotations

**In short:** when Augustine or Aquinas quotes the Bible, a small label says where it is from. The places are found by
comparing the texts, with no AI.

*Files: `tools/quotes/find.js` (runs at each build), `tools/quotes/checked.json` (the mistakes found by reading them), `quotes.js` (draws the label).*

They quoted from memory and from other versions, so an exact search finds little. The method is borrowed from biology,
where it is used to compare strings of DNA: **local alignment**. Slide two lists of words along each other and find the
stretch where they match best, letting some words differ or be missing.

```text
make spelling alike in both texts (æ, ae, e → e;  j → i;  v → u;  and more)
every word has a weight: the fewer verses it is in, the heavier   (log of all verses ÷ verses with it)

score of a pair of words:   same word           + its weight
                            same first letters  + 0.6 of its weight
                            different           − 3
                            one left out        − 2.5
```

**When the author names the place** ("Psalm 22", "Rom. VIII"), only that chapter is compared, with the 45 words after
the name and the 30 before. A short match is enough.

**When he doesn't,** every pair of neighboring words that is rare in the Bible is a seed. Around each seed both texts are
aligned. Now much more is asked: at least four words exactly the same, three of them in a row, 70% of the stretch
matching, and enough rare words. Phrases that stand in many verses ("the Lord God said") are dropped.

An AI model then read every match beside its verse. It found mistakes in 1.2% of those without a named place and in 0.3% of the
others, and they are corrected in `checked.json`. The labels: 332 in the *Confessions*, 999 in the talks, 7,320 in the *Summa Theologiae*, 1,164 in the *Contra Gentiles*.

## 18. Places where editions differ

**In short:** in 49 places of the *Confessions*, a label says that a famous later edition reads something else, and what it
would change.

*Files: `variants.js`, `variants.json`.*

Our text is from a book of 1837. In 1896 Pius Knöll published an edition based on the oldest manuscripts. The two were
compared word by word, and the differences that change the meaning were kept and explained. The text itself stays as its
own book has it.

---

# From a scanned book to a web page

## 19. Reading the scans (OCR)

**In short:** libraries have photographed old books page by page. Software reads the letters in those photographs. Our own
steps then find most of its mistakes, and every fix is logged.

*Files: `tools/ocr/`, `.github/workflows/ocr.yml`, `sources/<book>/`, `ocr/<book>/`.*

"OCR" means *optical character recognition*: turning a picture of text into text.

### The books

| Text | Printed book we read | Second copy, to compare |
|---|---|---|
| Vulgate | Hetzenauer's edition, Pustet, 1914 | another scan of the same edition |
| *Confessions* | Tauchnitz, Leipzig, 1837 | the 1886 printing |
| Prayers | *Manual of Prayers*, 1896 | a breviary, a missal and a *Raccolta* of 1878–1889 |
| Talks | Parma edition of Aquinas, vol. XVI, 1865 | Vivès edition, vol. XXVII, 1875 |
| *Summa Theologiae* | Leonine edition, vols. IV–XII | other scans of the same volumes |
| *Summa contra Gentiles* | Leonine edition, vols. XIII–XV | other scans of the same volumes |

Each was chosen because it is in the public domain, well printed, and scanned in full at the
[Internet Archive](https://archive.org/). [PROVENANCE.md](PROVENANCE.md) gives the links and the reasons.

### The steps

```mermaid
flowchart LR
  plan["plan: list the pages, choose settings"] --> ocr["read: up to 48 computers at once"]
  ocr --> words["check every word with the dictionary"]
  words --> second["compare with a second scan"]
  second --> review["read what is left on the page image"]
  review --> log["corrections.json"]
```

**1. Name the pages.** A *manifest* lists the book, where each page's photograph is, and a hash (a fingerprint) of the
file. If the library ever changes the file, the hash no longer fits and the run stops.

**2. Choose settings.** On a few sample pages the program tries eight combinations: enlarge the page or not, two ways of
finding the lines, two ways of telling ink from paper. The one that gives the most words our dictionary knows wins.

**3. Read.** [Tesseract](https://github.com/tesseract-ocr/tesseract), a free program, reads each page and gives, for every
word, its letters, its box on the page (left, top, right, bottom), and how sure it is. It uses a Latin model that we
trained further on lines from these very books, because old type has letters that modern models misread. Improvement was
measured on pages kept out of the training.

**4. Check every word.** `build_words.js` treats the dictionary engine as a spell checker. A word that no Latin reading
fits is suspicious. In order, it tries:

| Rule | Example |
|---|---|
| join the halves of a word cut at the end of a line | *princi-* + *pio* |
| split two words read as one | *ethomo* → *et homo* |
| take the library's own OCR of the same spot, if that is a word and is close | *invocahunt* → *invocabunt* |
| swap one pair of letters that look alike (h/b, n/u, rn/m, f/s), if **exactly one** common word results | *bomo* → *homo* |
| remove a footnote mark stuck to a word | |
| fix *œ* read for *æ* | |

For this check, guesses such as "could be a medieval spelling" don't count as words, or nearly anything would pass.

The list of automatic fixes is then **frozen** in a file. Otherwise a new dictionary word could one day change the Bible's text.

**5. Compare two scans.** Two copies of one edition have the same words but different dirt. Both are read, and lined up: runs
of five words that occur on both find the same place, then the words between are matched. Where both agree, the reading is
trusted. Where they differ, one is wrong.

**6. Read what is left.** What the rules can't settle is looked at on the page image: by an AI model, then a stronger one where
the first was unsure, and by a person for the very few still in doubt. Each decision becomes one line in `corrections.json`:

```json
{ "leaf": 25, "bbox": [649,788,821,828], "ocr": "2creavit", "reading": "creavit", "by": "Claude Haiku 5.5 (read from the page image)", "dispute": "Gn 1:1" }
```

Here a verse number had stuck to the word. The line says *where on the page* the word is, so the line stays right even if words are counted differently later. There are
about 14,000 such lines for the Vulgate, 1,800 for the *Confessions*, 28,000 for the *Summa* and 4,300 for the *Contra
Gentiles*.

### Where the big files live

The data about every word of a scan is far too big for the repository. It is attached to a GitHub Release. The
repository keeps a small `.ref.json` file with its address and its hash, and `tools/ocr/bulk.py` downloads it when needed.

## 20. From recognized words to a text

**In short:** a page has much more on it than the text: page numbers, notes, titles, comments. Each book needs its own
program that keeps the author's words, in order, and marks where chapters start.

*Files: `tools/ocr/bible_text.py`, `tools/ocr/site_text.py`, `tools/aquinas/summa.py`, `summa_layout.py`, `scg.py`, `tools/prayers/build.py`, `tools/talks/build.py`.*

**The Bible.** Headings, the editor's summaries in the margin, footnotes and page numbers are left out, and listed in a
report. To know where each verse starts, the words were once lined up with another Latin Bible in the same verses, and each start was checked
against the printed number. The result, the place on the page of each verse's first word, is kept in `structure.json`. That other Bible
isn't used any more, and none of its words are in the text. Poetry keeps its lines.

**The *Confessions*** work the same way.

**The *Summas*.** These pages are the hardest. They hold Aquinas's text, another man's long commentary on it, and editors'
notes, in two columns. The trick is that each is set in its own size of type, so the **distance between lines** tells them apart:

| Distance from line to line (on an image 2,768 dots wide) | Whose words |
|---|---|
| about 53 (48.5 or more) | Aquinas |
| about 44 | the commentary |
| about 35 (under 39.5) | the editors' notes |

The order of the book gives a second opinion: from the heading "Commentary of Cardinal Cajetan" to the next article,
nothing is Aquinas's. If ten or so lines in a row disagree with the heading, a heading was missed, and the spacing wins.
Lines where the two disagree are reported and not silently guessed.

Columns are found by looking for an empty strip down the middle third of the page. Then the formula that every article follows
gives its parts: *Praeterea* opens an objection, *Sed contra* "on the contrary", *Respondeo dicendum* his answer, and *Ad
primum* the first reply.

**The prayers and talks** are short, so the process is turned around. The text was read from the page images and typed into
a file, then compared with the OCR of the same pages. **The build fails at any difference that isn't logged**, in both
directions. So nothing can be added that the page doesn't print, and no line can be skipped.

**Stray full stops.** Specks and ink from the other side of the paper look like full stops. `points.py` looks at the ink
itself: how big, how dark, how high on the line. A stop is removed only if the image is clear and a second scan, if any, agrees.

**All builds share one rule:** each word written to the text also writes its place on the page to the *scan map*. That
link is made while building and not added later, so for the main scan it is exact.

## 21. Showing the printed word

**In short:** each word of a text has a page number and a box. The popup shows that piece of the page photograph.

*Files: `<text>/scan/`, `scanmap.js`, `fillScan()` in `app.js`, `tools/ocr/scan_map.py`, `tools/aquinas/copy_maps.py`.*

For the word *in* of John 1:1, the map says `[1064, 516, 1038, 562, 1078]`: page image 1064, and the box's left, top,
right and bottom. `0` means that the word isn't there. A sixth item says what the scan reads if it differs, or how the computer's
reading was corrected, so the popup can say: "The computer first read “2creavit”. Corrected by…".

**Other copies.** For two scans of one edition, each pair of matching pages gets a simple map: "shift by so much, scale
by so much", worked out from words that stand once on both pages. Each box is carried across, and whatever that copy reads in the box
is its reading. Other printings are lined up word by word instead. The popup shows these smaller, below, with "Agrees" or
"This scan reads…".

**The picture** is the whole page image, placed behind a small window so that only the right strip shows. That way one
file serves every word of a page. It is about half a column wide and a few lines high.

**Keeping it small.** As plain numbers, the maps are far too big. But a word stands right after the one before it, so each
box is stored as the *difference* from the last one. All the lefts go together, all the tops, and so on, and it is
compressed. That makes them a sixth of the size. The browser unpacks them itself.

**The page images** are in a storage service (Cloudflare R2) at `scans.verbalatin.org`: about 150 KB a page, gray, in the
AVIF format. The originals are kept there too, without any loss.

## 22. Fixing one word

**In short:** log what the page says, run one command, and everything that depends on the word moves with it.

*Files: `tools/rebuild.py`, `tools/carry.js`.*

Suppose the text says *Dama scenum* and the page has *Damascenum*.

1. Open the word's page image. Read it.
2. Add a line to `sources/<book>/corrections.json`.
3. Run `python3 tools/rebuild.py <text>`. It builds the text again from the scan's words and all the corrections.

There is a catch. Tags, parses, breakdowns and the other copies' maps find a word by its *number* in its paragraph. Two
words became one, so every word after it has a new number. `carry.js` repairs that:

```text
for each paragraph that changed:
    match the equal words at its start and its end
    in the middle, find the longest run of words that both have
    what is still unmatched: compare letter by letter; 60% alike means "the same word, respelled"
move each tag, parse, breakdown and box to the new number
a tag that no longer fits, or a parse of a sentence that got a word more, is dropped and listed
a written breakdown is never dropped: the command stops and says which one needs a person
```

On each pull request, `rebuild.py --check` builds the texts again and fails if the result differs from what was committed.
That is how we know that nobody edited a text by hand.

## 23. The English beside the Latin

**In short:** each English paragraph is an old, public-domain translation, matched to its Latin paragraph, and shown only when asked.

*Files: `tools/english/` ([README](tools/english/README.md)), `<text>/en/`.*

| Latin | English | Checked against |
|---|---|---|
| Bible | Douay-Rheims, revised by Bishop Challoner about 1750 | 4 printed Bibles |
| *Confessions* | E. B. Pusey, 1838 | 6 printings |
| Prayers | the same book of 1896 as the Latin | |
| *Summa Theologiae* | the English Dominicans, 1913–1929 | the printed volumes |
| *Contra Gentiles*, talks, Supplement | none that is free and close enough | |

The texts come from volunteers' transcriptions. Since those often name no printed edition, each was compared with scans
of real old printings, word by word. That shows that it is the public-domain version, and finds typing slips, which are
corrected where the printings agree. The source files are fixed by hash, and a build stops if one changes.

Matching is by number: verse to verse, section to section, and in the *Summa* by question, article and part (22,930 of
22,960 paragraphs found their partner). A list of exceptions handles places where the two number differently, and
`check_alignment.py` looks for English that seems to be beside the wrong verse.

---

# Learning

## 24. Word list, flashcards, reading path, lessons

### The Endings page

*Files: `grammar.js`, `verbcharts.js`.*

It has charts of the noun and adjective endings, charts of every form of eleven model verbs, and an **ending finder**: type *-ibus* and see
what it can be, on which kinds of words, each with an example. The finder goes through the same ending rules that the engine uses.
The verb charts are made by the engine too. A short list fixes the few forms that it gets wrong, and a test compares every form with charts typed out in full.

### The word list

*Files: `tools/wordlist.js` → `wordlist.json`.*

Every word of the Vulgate is traced to its dictionary form and counted. Names are left out. The 500 commonest are the
word list, each with its meaning and its forms as they are met. Nearly all have an example verse. A program offered up to four short
verses for each, and an AI model chose one that shows the meaning the card teaches. *Et*, "and", is first,
with 51,050 uses.

### Flashcards

*File: `cards.js`.*

Each word is in a box from 0 to 4. The idea is *spaced repetition*: a word you know comes back later and later.

| You press | The word goes to | And comes back in |
|---|---|---|
| "Got it" | the next box up | 10 minutes, 1 day, 3 days, 7 days, 21 days, by the box it was in |
| "Missed it" | box 0 | 1 minute |

Box 3 or higher counts as learned. What to show next: the word that is most overdue; if none is, the first new word you saved while
reading; if none, the next commonest word. A saved word keeps the sentence you met it in. All of it stays in your browser.

### The reading path ("Start here")

*Files: `tools/readpath.js` → `readpath.json`, `start.js`.*

Every chapter of the Bible is ranked by how hard it is to read. Two things are measured:

```text
rare words      = the average, over the chapter's words, of log(how often that word is used in the whole Bible)
long sentences  = log(words per sentence)

put both on one scale: how far is this chapter from the average chapter, in standard deviations?
difficulty = long sentences − common words
```

Chapters that are over 20% names are left out (24 of them, lists of people). The other 1,310 are ranked. Then 40 famous chapters were
chosen by hand, and the ranking puts them in order, in five steps of eight. The first is Psalm 116, the shortest.

### Grammar lessons

*Files: `tools/lessons/data.js`, built into pages by `tools/site/collections/lessons.js`.*

There are 38 short lessons in a fixed order, from "Who does it" to "With this done". Each has one point, said first in
everyday words; examples taken word for word from the Bible; a small table; and a few questions whose answers open with a
tap. AI wrote them, and the pages say so.

---

# The website

## 25. The app in the browser

**In short:** one HTML page holds every view (dictionary, readers, cards), and scripts show one at a time. Each text and
chapter also has a real address of its own.

*Files: `index.html`, `app.js`, `reader.js`, `site.js`, `app.css`, `homescreen.js`.*

### One reader, six texts

All texts look different inside: a Bible has chapters and verses, the *Summa* has questions, articles and objections. But
reading them is the same: choose a book, choose a chapter, go to the next, come back where you were. So there is **one**
reader, and a table that describes each text: its files, its menus, how it draws a chapter, what a "mark" is (a verse, an
article), what its address looks like. To add a text, you add a row and a place in the page.

Every word of the text becomes a small element (`<span class="w">`), and every paragraph carries its key, such as
`data-k="1:1"`. Key and word number together (`1:1`, word 3) are how everything finds a word: tags, parses, boxes.

### Addresses

| Inside the app | As a page of its own |
|---|---|
| `bible-lc-1-28` | `/bible/lc/1/#v28` |
| `conf-1-5` | `/confessions/1/#s5` |
| `prayer-ave-maria-3` | `/prayers/ave-maria/#l3` |
| `summa-ia-2-3` | `/summa/ia/2/#a3` |
| `scg-1-13-4` | `/scg/1/13/#p4` |
| `talk-pater-2-3` | `/talks/pater/2/#p3` |
| a word, `gratia` | `/word/gratia/` if it has a page, otherwise `/#gratia` |

`site.js` turns one into the other. A word without a page stays after the `#`, which browsers never send to a server. So a
link to any word can be shared, and the word stays private.

**Back and forward** work as in any site. Each step stores how far down the page you were, so going back from a word to a
chapter puts you where you left.

### What is loaded, and when

The page itself is enough to read. The rest comes when needed:

```text
at once              the page with its text, the styles, the scripts
when idle, or at     the dictionary (data.json)
  the first tap
with the chapter     its tags or its parse, and written breakdowns where there are any
when asked           the English, the scan map, the page photograph, flashcard lists
```

If you tap a word before the dictionary is there, the popup says "Loading the dictionary…" and fills in by itself.

### Where the popup goes

It must never cover the line being read. So:

- **On a phone** (up to 600 wide, or 500 high): a sheet at the bottom. The page moves only if the sheet would cover the word.
- **On a wide screen** (1,000 or more): a panel beside the text.
- **In between**: above or below the whole line, on the side with more room, and it stays on that side while it is open.

### Keyboard and screen readers

Each text is one stop for the Tab key. Enter looks up the first word in sight, the arrow keys go from word to word, Tab goes into the popup and
Escape closes it. A hidden line reads the popup's answer aloud for screen readers.

### What the browser remembers

Only in the browser's own storage (`localStorage`), never sent anywhere: the place in each text, colors on or off, flashcards, saved words, steps
done on the reading path, and whether the photograph was open. The names all begin with `verba-`.

### On a phone's Home Screen

Opened from there, a site has no Back button and no address bar. So a bar with Back, a title, search and Share is added,
and the app opens where you left off.

### Looks

White with dark red, in a light and a dark version that follow the device, and three free fonts that come from our own
server: Cinzel for titles, Source Serif for Latin, Source Sans for the rest. The text is 17 dots high at least, in a column
880 wide at most.

## 26. Making 12,000 pages

**In short:** a script takes `index.html`, fills in one chapter or one word, writes it as a page, and does that 12,081 times.

*Files: `tools/site/build.js`, and one file for each kind of page in `tools/site/collections/`.*

Why make pages at all, if the app can draw everything? Because search engines and link previews read plain HTML, and because a page
with its text already inside is readable at once. When its scripts arrive, they see that the text is there
and keep it.

| Kind | Pages |
|---|---|
| Dictionary words | 9,588 |
| Bible chapters and lists | 1,335 |
| *Summa Theologiae* questions | 616 |
| *Contra Gentiles* chapters | 456 |
| Lessons | 33 |
| Talks, *Confessions*, prayers | 36, 14, 14 |
| Privacy, and the public-domain page | 2 |

```text
copy the app's files
pack the scan maps; split the Bible's parses and breakdowns into one file for each chapter
find the Bible quotations; write them beside the texts
for each collection, for each of its pages:
    take index.html
    show the right view, put the text in it
    set the title, the description, the one true address, and facts for search engines
    leave the other views empty (a shared script fills them in), which saves 9 KB a page
write the sitemaps, the "not found" page, the redirects from old addresses
```

**Which words get a page?** Every dictionary word that is at least fairly common (A, B or C), the 3,000 most frequent forms in the Bible
and *Confessions*, and a few examples. Only if its lookup is confident (62 or more).

Each word page shows the word in one or two Bible verses. They are picked by a program: a whole sentence of 25 to 130
letters, as near to 60 as can be, the New Testament first, and only where our own popup reads the word as *that* dictionary word.

**Old copies.** A browser may keep a script for ten minutes. If a new page met an old script, things could break. So each script's
address carries a piece of the hash of its contents (`app.js?v=1a2b3c4d`). If the script changes, so does its address.

**Nothing may go missing silently.** The builder changes the template with a helper that demands to find its text exactly
once. If someone edits `index.html` in a way that it doesn't expect, the build stops.

## 27. Publishing and storage

**In short:** merging to `main` publishes the site in about ten minutes. Four places hold everything, and one of them also holds a copy of the others.

| Where | What | Why there |
|---|---|---|
| GitHub repository | code, texts, corrections, small data | history of every change |
| GitHub Releases | data about every word of every scan | too big for the repository |
| Cloudflare R2 (`scans.verbalatin.org`) | page photographs, and the backup | too big for both |
| GitHub Pages (`verbalatin.org`) | the built site | free, and plain files |

**The workflows** (programs that GitHub runs for us):

| Workflow | When | What it does |
|---|---|---|
| `pages.yml` | each pull request, each merge | builds the site, tests it in three browsers, and publishes it if it was a merge |
| `tests.yml` | each pull request, each merge | the quick tests; checks that `data.json` and its like are up to date |
| `rebuild.yml` | a pull request that touches texts or their tools | builds the texts again and compares |
| `live.yml` | every day | looks at the real site: are pages, data, photographs there? Opens an issue if not |
| `backup.yml` | every Sunday | copies the whole repository with its history, and the release files, to R2, and checks the copy |
| `ocr.yml`, `ocr-train.yml`, two `…-probe.yml` | by hand | read scans, train the model, try things |
| `mirror.yml`, `web-pages.yml`, `web-clean.yml` | by hand | copy originals to R2, make small images for the web, tidy up |

**Keys.** The storage keys are only in a protected GitHub environment that nothing but `main` may use. So a program on any other branch
can't get them.

**Size.** GitHub Pages allows 1 GB. The site is 553 MB. A test warns at 800 and fails at 950.

## 28. Tests

**In short:** a page can look fine and be wrong, so nearly everything is checked by programs, and the known mistakes are counted.

| What | How |
|---|---|
| The logic | `tests/*.test.js`: quick tests with Node, under a minute. Among them: fixed words in real verses whose reading must stay right |
| The texts | every paragraph: no digits in words, no empty or cut paragraphs, numbers in order, every map as long as its paragraph |
| The built site | `check-site.js`: each page exists, is whole, is in the sitemap, and every link inside the site leads somewhere |
| In a browser | `browser.js`: about 45 things that readers do, in Chromium, Firefox and WebKit (Safari's engine) |
| For everyone | `a11y.js`: accessibility rules, in light, dark and phone size; the keyboard; large text |
| The real site | `live.yml`, each day |

**The ratchet.** The texts have known small problems, for example words the dictionary doesn't know. `known-issues.json` holds
how many there are of each kind. A change may lower a number, never raise it. So old problems don't block work, and
new ones can't slip in.

## 29. Privacy, accessibility and safety

**Privacy.** No accounts, no cookies, no ads. Fonts come from our own server. Visits are counted with
[GoatCounter](https://www.goatcounter.com/), which doesn't follow people. What it may be told is an **allow-list**, in `visits.js`: the page's
address if it is on the list, and otherwise just "main page". A word that someone looks up is never sent. `/privacy/` says this to readers.

**Accessibility.** The goal is WCAG 2.1 level AA. [ACCESSIBILITY.md](ACCESSIBILITY.md) has what is tested and the gaps that are known.

**Safety.** There is no server program to attack and no data of readers to steal. Everything put into a page is escaped.

## 30. Rights

Code: GNU GPL, version 3 or later. Dictionary: free for any use, by its author's words. Latin and English texts: in the public
domain, each with its proof in [PROVENANCE.md](PROVENANCE.md) and on the site's public-domain page. Training data for the tagger: CC BY-SA.
Fonts: the Open Font License.

The rule for adding anything: its rights must be *provable* with a real printed book and a date, before it goes in.

---

# Doing it yourself

## 31. Building it all again from nothing

This is the order that works. Each step gives something you can use, so you could stop at any of them and have a
working, smaller site.

**Step 1: the dictionary page.** Convert Whitaker's four files to `data.json` ([part 5](#5-the-dictionary-data)). Write
`norm`, the two indexes, `matches` and the main step ([part 6](#6-the-engine-what-could-this-word-be)). Add the
score ([part 7](#7-ranking-what-is-it-most-likely-to-be)), then the English ([part 8](#8-saying-it-in-english)). You
now have a page that explains any Latin word.
*Check:* *amavit*, *puellarum*, *senatusque*, *sitis*, *audisset* and *illi* should give what part 7 shows.

**Step 2: a text.** Get one public-domain book's pages from the Internet Archive. Read them with Tesseract. Check each word with
your engine. Log corrections. Write the text and the word boxes from the same program ([parts 19](#19-reading-the-scans-ocr) to
[21](#21-showing-the-printed-word)). Start with something short, such as the prayers.

**Step 3: the reader.** Draw a chapter with each word as an element with a key and a number. Add the popup, then the picture
of the page. ([Parts 9](#9-the-dictionary-page-and-the-word-popup), [21](#21-showing-the-printed-word),
[25](#25-the-app-in-the-browser).)

**Step 4: count and correct.** Run your engine over the whole text. List the words it can't read, and the commonest words
whose first meaning is wrong. Fix the dictionary through a corrections file. This is dull and helps more than anything clever.

**Step 5: context.** Add the rules for prepositions. Write the rule-based breakdown ([part 12](#12-breaking-down-a-sentence)).
Then train the tagger, or have a model parse the sentences ([part 13](#13-where-the-sentence-data-comes-from)).
Put the decision in one module ([part 10](#10-context-what-is-it-here)), and **measure against a treebank before and after every change**.

**Step 6: colors and breakdowns.** They are new ways to show what step 5 knows.

**Step 7: pages.** Draw the same HTML in Node, write one file for each chapter and word, add sitemaps
([part 26](#26-making-12000-pages)). Publish on any host for plain files.

**Step 8: safety nets.** Tests, the ratchet of known problems, the rebuild check, the daily check, the backup. Add them before the
site gets big. Each of ours exists because something once went wrong.

**Step 9: more texts, English, quotations, lessons, cards.** In any order.

### What you can't make again exactly

Most of the site comes out the same each time from the same files. These parts don't:

- **What AI models wrote or judged**: parses, written breakdowns, lessons, some corrections. A new run would give slightly different answers. Keep the files.
- **The trained letter reader.** Its training pages and settings are kept, but training again gives a slightly different model. The one in use is stored and named by its hash.
- **The decisions in `corrections.json` files.** They are some 48,000 small judgments, each made by looking at a page, and much of the project's real value. Back them up.

### What you need

Node 22 and Python 3 are enough to build the site and its texts. OCR also needs Tesseract 5, and some image tools use numpy
and Pillow. The browser tests use Playwright and axe-core. The commands are in [CLAUDE.md](CLAUDE.md) and [README.md](README.md).

## 32. What it gets wrong

To trust something, you need to know where it fails.

- **About 1 word in 16** in the New Testament still gets a wrong first reading, mostly the wrong case of the right word. In Aquinas it is about 1 in 11 to 1 in 19, by the book.
- **Parses can be wrong in a way that is good grammar.** In John 1:14, *Verbum caro factum est*, "the Word was made flesh", the AI's parse took *caro*, "flesh", as the subject, and the popup repeated it until it was corrected in January 2027. In January 2027 every verse that looked as if it had such a mistake, about 1,100 of them, was read again, and 460 more were corrected (`sources/parse/bible.json`). Nothing in the grammar checks forbids such a mistake, so others that showed no sign surely remain. Where the AI marked a verse as unsure, the popup says "probably".
- **Breakdowns by rules** miss about one subject in five. Long sentences with words far apart are worst.
- **Only the New Testament could be measured.** No scholars' markup was at hand for the Old Testament or the *Confessions*, so how right they are is a guess from the New.
- **Misread words remain** in the texts, mostly in the *Summas*. Rare words that look like other real words are the hardest to find.
- **Old translations** don't match the Latin word for word, and their English is old.
- **AI helped** with parses, walk-throughs, lessons and corrections, and no person has checked most of that. The site says so in each place.

## 33. Keeping this document true

- It describes *how things work*, not each file. Change it when a mechanism changes: a new step, a new rule, another order, another number in a table.
- A pull request that changes a mechanism should change its part here, in the same pull request.
- Numbers that only grow (pages, entries, corrections) needn't be updated each time. The date at the top says when they were true. Update them together, with the date.
- Measurements belong to [PROVENANCE-DETAILS.md](PROVENANCE-DETAILS.md) and the `tools/*/README.md` files. Here, give only the few that a reader needs.
- Write it for someone who knows neither Latin nor this code.

---

## Appendix A. File formats

A word's **number** counts from 0 in its paragraph. A paragraph's **key** is `chapter:verse` in the Bible, the section number
in the *Confessions*, the line in a prayer, `p1`, `p2`… in the *Contra Gentiles* and the talks, and `a1.o1` (article 1,
objection 1) in the *Summa*.

| File | Shape |
|---|---|
| `bible/books.json` | `[{ id:"gn", code:"Gn", la, en, chapters, testament }]` |
| `bible/<book>.json` | `{ code, id, la, en, ch: [ [ [1, "verse text"], … ], … ] }` |
| `confessions/<n>.json` | `{ id, la, en, caps: [{ n, rom, secs: [[1, "text"]] }] }` |
| `prayers/<id>.json` | `{ id, la, en, about, lines: [[1, "text"]] }` |
| `summa/<part>/<question>.json` | `{ part, q, title, intro?, arts: [{ n, title, secs: [["o1","…"], ["sc","…"], ["co","…"], ["r1","…"]] }] }` |
| `scg/<book>/<chapter>.json` | `{ book, ch, title, paras: ["…"] }` |
| `talks/<talk>/<n>.json` | `{ talk, n, label, title, paras: ["…"] }` |
| `<text>/en/…` | `{ "<key>": "English" }` |
| `<text>/parse/<book>.json` | `{ "<key>": [{ w: [first, last], t: [[head, "relation", "PART OF SPEECH"], …], s: 0 if unsure }] }`; heads count from the piece's first word, `-1` is the main word |
| `<text>/tags/<book>.json` | `{ "<key>": { "<word number>": "head\|PART\|grammar" } }`, and `!` or `~` at the end |
| `<text>/breakdown/…` | `{ "<key>": [{ w, en, clauses: [{ id, kind, parent, to, w: […], en, roles: { "<word>": "S" }, notes: […] }] }] }`; roles: `S` subject, `V` verb, `O` object, `C` what it is, `L` joining word |
| `<text>/scan/index.json` | the scans: citation, library, page sizes, address of the images |
| `<text>/scan/<scan>/<book>.json` | `{ words: { "<key>": [ [leaf, left, top, right, bottom, reading?, [ocr, rule, who]?], 0, … ] } }` |
| `sources/<id>/corrections.json` | `[{ leaf, bbox, ocr, reading, by }]` |
| `quotes` (built only) | `{ q: { "<key>": [[from, to, n]] }, v: [[book, chapter, verse, place, latin, english, …]] }` |

Signs inside Latin text: `/` ends a line of poetry, `\` starts a new paragraph, `[ … ]` marks a stretch of poetry, and
`<…>` is a label, such as the names of the Hebrew letters in Lamentations. None of these is a word.

## Appendix B. Exact rules

The parts above leave out some tables so that the ideas stay clear. To build the same thing again, you need these too.

**Which part of speech fits which** (`FITS` in `casectx.js`). A reading that only "nearly fits" loses 25, any other 60:

| The parse says | Fits | Nearly fits |
|---|---|---|
| noun | noun | adjective, participle, pronoun, number |
| name | noun | adjective |
| verb | verb, participle, supine | |
| helping verb | verb, participle | |
| adjective | adjective, number | participle, noun, pronoun |
| determiner ("this", "my") | pronoun, adjective, number | |
| pronoun | pronoun | adjective, number |
| number | number | adjective |
| adverb, particle | adverb | conjunction |
| preposition | preposition | adverb |
| joining word (and, but) | conjunction | adverb |
| joining word (that, when) | conjunction | adverb, pronoun |

**Which kind of part a clause is** (`fromParse` in `breakdown.js`). The first line that fits decides:

| How its main word hangs | Its joining word | Kind |
|---|---|---|
| `acl:relcl` | | relative: "who", "which" |
| `advcl:abs` | | ablative absolute: "with this done" |
| any clause | *ut, uti, ne, utinam* | "so that", "that not" |
| any clause | *cum* | "when", "since" |
| any clause | *si, nisi, etsi, sin* | "if" |
| any clause | *quod, quia, quoniam* | "that", "because" |
| `ccomp`, and it is an infinitive or has a subject | none | accusative and infinitive: "that he is good" |
| `conj` of a clause's main word | | the same kind as that clause |
| `parataxis`, `root` | | main |
| anything else | | other |

**The tagger's clues** (`fixedFeats` and `chosenFeats` in `tools/tags/tagger.js`). Each is a short text, looked up in the table of weights. "This reading" is the one being scored:

- the word with this reading; its dictionary word; its grammar; its rank in the dictionary's list; how far its score is behind the best (in steps of 5, at most 8); its last three letters with its grammar
- the words one and two before and after, with this reading's part of speech and case, or its tense and mood
- the punctuation just before and just after
- the next two words: their possible parts of speech, and whether one could agree with this reading
- the nearest verb on each side: which verb, its number, and whether it is passive
- the readings chosen for the two words before; whether this one agrees with each of them
- after "and" or "or": the reading of the word before it
- the nearest preposition within three words, and the case that it takes
- what was already chosen in this sentence, at most 12 words back: a subject, an object, a verb and its number

**When a stretch counts as a quotation** (`tools/quotes/find.js`). *Rare* is the sum of the weights of the matched words:

| | The place is named | No place is named |
|---|---|---|
| Same words in a row | 2 | 3 |
| Matched words | 3, or 2 if it is at most 4 words from the name | 4 |
| Of them exactly the same | 2 | 4 |
| Share of the stretch that matches | 60% | 70% |
| Rare | 13, within 14 words of the name; farther away 18, with 4 words | 22 |
| More | the matches are spread over 35% of the stretch | in Aquinas, also rare in his own works (14); dropped if over 3 places match as well, unless it is very rare (35) |

Among several named chapters, the best is the score less 0.3 for each word between the name and the quotation. Seeds without a
name are pairs of words that occur together in at most 60 places and whose weights add up to 5 or more.

**Letters that OCR confuses** (`CONFUSIONS` in `tools/ocr/build_words.js`), each way round:
h/b, n/u, rn/m, in/m, ni/m, ii/u, li/h, l/i, c/e, f/s, f/t, c/o, e/o, cl/d, r/t, s/g, n/m, v/y, and digits or signs for letters (1/l, 0/o, 5/s, !/l). Also o, c → œ and e → æ.
A swap is taken only if exactly one word results that the Vulgate also has.

**Spelling pairs of the engine**: `ANY_TRICKS`, `START_TRICKS`, `MEDIEVAL` and the syncope rules in `engine.js`. They come from Whitaker's program.

## Appendix C. Words used here

| Word | Meaning |
|---|---|
| **agreement** | two words having the same case, number and gender because they belong together |
| **alignment** | finding which word of one text matches which word of another |
| **case** | the form of a noun that shows its job ([part 3](#3-the-latin-you-need-to-follow-this)) |
| **clause** | a part of a sentence with its own verb |
| **deponent** | a verb that looks passive but means something active |
| **enclitic** | a little word stuck to the end of another: *-que*, "and" |
| **gloss** | a short translation of one word |
| **hash** | a short fingerprint of a file; if the file changes, so does the hash |
| **headword** | the form under which a word stands in a dictionary |
| **leaf** | one page image of a scan, by its number in the scan and not the number printed on it |
| **manifest** | the list of a book's scanned pages and their hashes |
| **OCR** | software that reads the letters in a picture |
| **parse** | a map of which word goes with which in a sentence |
| **reading** | one thing that a form could be: this word, in this case, in this number. Also: what a page prints at one spot |
| **scan map** | the file that says where on which page each word is printed |
| **stem, ending** | the part of a word that stays, and the part that changes |
| **tag** | a stored note of which reading is right at one place |
| **treebank** | a text in which scholars have marked the grammar of every word |
