# Where Verba's texts come from

**Every Latin text on Verba was read from photos of an old printed book.** You can check any word yourself: tap it while you read, then tap "See it on the printed page".

Three things to know:

- **The books are out of copyright in the United States.** See each book's year on [this page](https://verbalatin.org/public-domain/). It also says what isn't settled in other countries.
- **Computers did nearly all the reading and checking.** Much of that was Claude, an AI model. A person checked only a small part.
- **Some mistakes remain.** If you find one, [tell us](https://github.com/cmorterud/verba/issues) or email <contact@verbalatin.org>.

**On this page:** [The books](#the-books) · [From photo to website](#from-photo-to-website) · [How well each text was checked](#how-well-each-text-was-checked) · [The prayers](#the-prayers) · [Aquinas's talks](#aquinass-talks) · [The English](#the-english) · [How the popup picks a meaning](#how-the-popup-picks-a-meaning) · [What AI wrote](#what-ai-wrote) · [Check it yourself](#check-it-yourself)

## The books

| Text | The book we read | Photos |
| --- | --- | --- |
| Bible (the Vulgate) | Edited by Hetzenauer, printed by Pustet, 1914 | [See the book](https://archive.org/details/bibliasacravulga00helzuoft) |
| Augustine's *Confessions* | Printed by Tauchnitz in Leipzig, 1837 | [See the book](https://archive.org/details/saureliiaugustin00augu) |
| 13 prayers | *A Manual of Prayers*, New York, 1896 | [See the book](https://archive.org/details/AManualOfPrayersCatholicLaity) |
| Aquinas's talks | His complete works, volume 16, Parma, 1865 | [See the book](https://archive.org/details/sanctithomaeaqui16thom) |
| Aquinas's *Summa Theologiae* | The Leonine edition, 9 volumes, Rome, 1888 to 1906 | [See the first volume](https://archive.org/details/operaomniaiussui04thom) |
| Aquinas's *Summa contra Gentiles* | The Leonine edition, 3 volumes, Rome, 1918 to 1930 | [See the first volume](https://archive.org/details/operaomniaiussui13thom) |

The photos are at the Internet Archive, a free online library. The [public domain page](https://verbalatin.org/public-domain/) links every volume.

"Leonine" means the edition that Pope Leo XIII ordered.

## From photo to website

1. **We start with photos** of every page we use.
2. **A program reads the photos** and types out the words. This is called OCR. The program is Tesseract. (For the prayers and Aquinas's talks, Claude read the photos first.)
3. **We look for mistakes.** OCR mixes up letters that look alike. It once read *invocabunt* ("they will call upon") as *invocahunt*, which isn't a word.
4. **We fix them.** A program fixes the obvious ones. For the others, AI (or sometimes a person) looks at the photo again. Every fix goes in a list.
5. **The website is built** from what the program read and that list.

**The printed page always wins.** We never change a word just because another book has it differently.

We leave out what isn't part of the text, such as page numbers, footnotes and other writers' comments.

## How well each text was checked

| Text | What was done | What to expect |
| --- | --- | --- |
| Bible | Compared with a second copy of the same book. Then AI read every page again. | Few mistakes |
| *Confessions* | Compared with an 1886 printing of the same book. Every doubtful word was looked at again. | Few mistakes |
| Prayers | Read twice, by two different programs. Then compared with a second old book. | Very few mistakes |
| Aquinas's talks | Read twice, by two different programs. Then compared with a second old book. | Very few mistakes |
| *Summa Theologiae* | AI read every line again. | Some mistakes |
| *Summa contra Gentiles* | AI read every line again. | Some mistakes |

The last column is our own judgment. We haven't measured it.

<details>
<summary>More about the Bible</summary>

- The [second copy](https://archive.org/details/biblia_sacra_vulgatae_etitionis_1914) is from the same 1914 printing. Where the two readings differed, AI looked at the photos of the likeliest mistakes. The other differences were not all looked at.
- In December 2026, AI typed out every page without seeing our text. Where it differed, a second look at the photo decided. Capitals and punctuation were not compared.
- The chapters and verse numbers are the book's own. Another text, from the Clementine Vulgate Project, only helped us find where each verse starts.

</details>

<details>
<summary>More about the Confessions</summary>

- The [1886 printing](https://archive.org/details/saureliiaugustin0000carh) was made from the same metal plates as the 1837 one. The two readings agreed on 98.4% of words. AI looked at the rest on the photos.
- A person made about 45 of the roughly 1,800 logged decisions about the 1837 book. AI made the others.
- The small section numbers are not in the 1837 book. They are the usual ones, from an older edition by French monks (the Maurists).
- **"Another edition" labels:** in 49 places, a label shows different words from another book, [edited by Pius Knöll in 1896](https://archive.org/details/corpusscriptoru11wiengoog). Claude picked places where the difference changes the meaning, and read both books' photos. No Latin expert has checked them.

</details>

<details>
<summary>More about the two Summas</summary>

- In December 2026, AI typed out all the printed lines without seeing our text: about 287,000 in the *Summa Theologiae* and 50,000 in the *Summa contra Gentiles*. Where it differed, a second look at the photo decided.
- That fixed about 9,750 words and numbers in the first and 2,960 in the second. Many were short words the first reading had missed, such as *se* and *ex*.
- Punctuation was not compared in that reading. A few unclear places were left as they were.
- The printed pages also hold long comments by other writers. We left those out. Only Thomas's text is here.
- In the *Summa contra Gentiles*, the book prints a few chapters as pairs, such as I, 51 and 52. So do we.

</details>

## The prayers

**The Latin and the English come from the same book.** It prints them side by side.

1. Claude read each prayer from the photos.
2. Tesseract read the same pages.
3. Where the two differed, Claude looked at the photo again.
4. Each prayer's Latin was then compared with a second old book.

Sometimes the second book has a different word. We keep the 1896 book's word, and the popup shows the other one.

<details>
<summary>The second books, and what we left out</summary>

| Second book | Prayers we compared |
| --- | --- |
| [A Roman Breviary](https://archive.org/details/p2breviariumroma00cathuoft), 1888 (daily prayers for priests) | Gloria Patri, Pater noster, Ave Maria, Apostles' Creed, Confiteor, Te Deum, Veni Creator, Pange lingua |
| [A Roman Missal](https://archive.org/details/missaleromanumex1889cath), 1889 (the prayers of the Mass) | Sign of the Cross, Nicene Creed, Adoro te devote |
| [The Raccolta](https://archive.org/details/TheRaccolta1878), 1878 (a collection of prayers) | Angelus, Salve Regina (lines 1 to 6) |

We left out small crosses, the stars that tell a choir where to pause, and directions such as "kneel here".

The titles, the line numbers and the sentence about each prayer are ours.

</details>

## Aquinas's talks

St. Thomas Aquinas preached to ordinary people, too. In these talks he takes a prayer, or the Ten Commandments, one phrase at a time and explains it. People who heard him wrote the talks down.

You can read four of them here: the **Hail Mary**, the **Our Father**, the **Creed** (the Apostles' Creed) and the **Ten Commandments**. The last one starts with the two great commandments: love God, and love your neighbor.

**The book is from 1865.** It is volume 16 of Thomas's complete works, printed in Parma, Italy. Here is [its title page](https://iiif.archive.org/iiif/sanctithomaeaqui16thom$7/full/1200,/0/default.jpg). The year is at the bottom: MDCCCLXV.

1. Claude read each talk from the photos.
2. Tesseract read the same pages.
3. Where the two differed, Claude looked at the photo again.
4. The Latin was then compared with a second old book.

<details>
<summary>The second book, misprints and newer editions</summary>

- **The second book** is [volume 27 of another edition](https://archive.org/details/doctorisangelici27thom), printed in Paris in 1875 ([title page](https://iiif.archive.org/iiif/doctorisangelici27thom$7/full/1200,/0/default.jpg)). For the prayers, its editor used other handwritten copies. So it often says the same thing in other words. About 9 words in 10 are the same and in the same place. For the Ten Commandments it mostly follows the 1865 book, so it is a weaker check there. We keep the words of the 1865 book.
- **Misprints.** The 1865 book has a few plain ones, such as *ventri* for *ventris*. We fixed about thirty. The popup shows what the book printed.
- **Newer editions.** Scholars have since compared many more handwritten copies. Their editions can read differently. They are newer, so we can't be sure they are free to copy.
- **The Internet Archive gives the wrong year** for both books, 1852 and 1871. Those are the years the two sets began. We went by the title pages.
- **The paragraph numbers** are ours.
- **No person has checked every word yet.**

</details>

## The English

**The English is by real translators, from old books.** Tap "English" while you read to see it.

| Text | Translation |
| --- | --- |
| Bible | The Douay-Rheims Bible, revised by Bishop Challoner |
| *Confessions* | E. B. Pusey, 1838 |
| Prayers | The same 1896 book as the Latin |
| *Summa Theologiae* | Fathers of the English Dominican Province, printed 1913 to 1929 |

The last part of the *Summa Theologiae* (the Supplement) and the *Summa contra Gentiles* have no English yet.

For all but the prayers, we started from copies that volunteers had typed. Then we compared them with photos of old printed books and fixed what we found. [Every change is listed here](tools/english/README.md). That page is long and technical.

## How the popup picks a meaning

**Many Latin words can mean more than one thing.** The popup tries to show the meaning that fits the sentence.

For example, *rebus* can mean "to the things" or "in the things". After *in*, it means "in the things". So the popup shows that first.

How the choice is made depends on the text:

| Text | Who chooses | How often it is right |
| --- | --- | --- |
| Bible, *Confessions* | AI worked out the grammar of each sentence. The popup uses that. | About 94 times in 100, tested on the New Testament only |
| Both Summas | A small program looks at the words nearby. AI also checked the doubtful words in Book 1 of the *Summa contra Gentiles*. | About 91 to 94 times in 100, where we could test it |
| Prayers | Claude chose, word by word. | Not tested |
| Aquinas's talks | The same small program as for the Summas. Claude then checked its choices in the talk on the Hail Mary. | Not tested |

We test by comparing with sentences that language experts marked by hand.

**Sometimes the popup gives two answers**, like "that" or "which". It does this when it can't tell. In the two Summas it gives one answer only when the program is very sure. In our tests that one answer was the right word 96 to 98 times in 100.

**So the popup is sometimes wrong.** If a meaning looks odd, open "More" to see the others.

The meanings themselves come from a dictionary, [Whitaker's *Words*](WHITAKER-LICENCE.txt). We have changed some of them.

## What AI wrote

AI wrote these parts of the site. No Latin teacher has checked them.

- **Sentence walk-throughs** ("Break down this sentence") with an English translation. The "Start here" chapters, the prayers, nearly all of the four Gospels, all 150 Psalms, all of Genesis, Exodus and Acts, and the first few sentences of the *Summa contra Gentiles* have them. One AI model wrote most of them, and a second one corrected them. For the Psalms, Genesis, Exodus and Acts, one model did both: it wrote them, then read each one again against the Latin.
- **Sentence grammar** for the rest of the Bible and the *Confessions*: which word is the subject, the object and so on. Tested on the Gospels and Acts, it found 95% of verbs, 92% of objects and 86% of subjects correctly. We couldn't test it on the *Confessions*.
- **The line that says what a word is doing**, such as "the object of *existimate*". It uses the same sentence grammar.
- **What some words mean in Aquinas.** Claude chose about 420 meanings for his two books. *Intellectus*, for example, opens as "the intellect". A program compared the choices with the English *Summa*. No person has checked them all.
- **Which book Aquinas is citing.** Tap *Ethic.* and the popup says "Ethics", by Aristotle. Claude wrote the list of books and the line about each one. Where the sentence doesn't say who wrote a book, the popup says so. In his talks, the 1865 book sometimes prints the wrong chapter or verse. There the popup gives both: what the page says, and where the words really are. No person has checked the list.
- **The grammar lessons.** One AI model wrote them, and a second one corrected them.

Everywhere else, "Break down this sentence" uses fixed grammar rules, with no AI. It is wrong more often: about 1 in 5 subjects in our test.

## Check it yourself

**The quick way:** tap a word, then "See it on the printed page". You see the photo with the word boxed.

**The full way:** everything we did is public.

- [`sources/`](sources) lists every photo we used and every fix we made.
- [`ocr/`](ocr) has what the program read.
- [PROVENANCE-DETAILS.md](PROVENANCE-DETAILS.md) explains every step for programmers and researchers: the file formats, the tools and the test results.
