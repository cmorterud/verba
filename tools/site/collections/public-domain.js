// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The page at public-domain/ that shows each text is out of copyright: the book it comes from, the
// year printed in that book, and a photo of the page that prints it. Every photo listed here was
// opened and its year read. tests/public-domain.test.js checks the list against the scans' records.
"use strict";

// [what the book holds, year, Internet Archive item, leaf that prints the year, the year as printed if in Roman numerals]
const BOOKS = {
  bible: [["The whole Bible", 1914, "bibliasacravulga00helzuoft", 5, "MCMXIV"]],
  confessions: [["All 13 books", 1837, "saureliiaugustin00augu", 7]],
  prayers: [["All 13 prayers", 1896, "AManualOfPrayersCatholicLaity", 8]],
  // the second books, which check the Latin
  prayersBreviary: [["A Roman Breviary, for 8 of the prayers", 1888, "p2breviariumroma00cathuoft", 9, "MDCCCLXXXVIII"]],
  prayersMissal: [["A Roman Missal, for 3 of them", 1889, "missaleromanumex1889cath", 7, "MDCCCLXXXIX"]],
  prayersRaccolta: [["The Raccolta, an official prayer collection, for 2 of them", 1878, "TheRaccolta1878", 7]],
  talks: [["Aquinas’s talks on the prayers", 1865, "sanctithomaeaqui16thom", 7, "MDCCCLXV"]],
  talksVives: [["Another edition of the talks, to check them against", 1875, "doctorisangelici27thom", 7, "MDCCCLXXV"]],
  summa: [
    ["Part I, questions 1 to 49", 1888, "operaomniaiussui04thom", 7, "MDCCCLXXXVIII"],
    ["Part I, questions 50 to 119", 1889, "operaomniaiussu05thom", 9, "MDCCCLXXXIX"],
    ["Part I-II, questions 1 to 70", 1891, "operaomniaiussui06thom", 7, "MDCCCXCI"],
    ["Part I-II, questions 71 to 114", 1892, "operaomniaiussui07thom", 7, "MDCCCXCII"],
    ["Part II-II, questions 1 to 56", 1895, "operaomniaiussui08thom", 9, "MDCCCXCV"],
    ["Part II-II, questions 57 to 122", 1897, "operaomniaiussui09thom", 7, "MDCCCXCVII"],
    ["Part II-II, questions 123 to 189", 1899, "operaomniaiussui10thom", 7, "MDCCCXCIX"],
    ["Part III, questions 1 to 59", 1903, "operaomniaiussui11thom", 7, "MCMIII"],
    ["Part III, questions 60 to 90, and the Supplement", 1906, "operaomniaiussui12thom", 7, "MCMVI"],
  ],
  scg: [
    ["Books 1 and 2", 1918, "operaomniaiussui13thom", 9, "MCMXVIII"],
    ["Book 3", 1926, "ilide.info-sancti-thomae-aquinatis-doctoris-angelici-opera-omnia-iussu-impensaqu", 6, "MCMXXVI"],
    ["Book 4", 1930, "sanctithomaeaqui0015unse", 7, "MCMXXX"],
  ],
  bibleEn: [
    ["Printed in Boston", 1858, "holybibletransla00bost", 5],
    ["Printed in Baltimore (the year is near the bottom, after “Copyright”)", 1914, "holybibletransla00balt", 6],
  ],
  confessionsEn: [["All 13 books", 1838, "confessionsofsau00auguuoft", 9, "MDCCCXXXVIII"]],
  prayersEn: [["All 13 prayers", 1896, "AManualOfPrayersCatholicLaity", 8]], // the same book: Latin and English side by side
  summaEn: [
    ["Part I, questions 1 to 26", 1920, "summatheologicao011thom", 9],
    ["Part I, questions 27 to 49", 1921, "summatheologicao0002unse", 9],
    ["Part I, questions 50 to 74", 1922, "summatheologicao0003unse", 7],
    ["Part I, questions 75 to 102", 1922, "summatheologicao0004thom", 7],
    ["Part I, questions 103 to 119", 1922, "summatheologicao0005thom", 9],
    ["Part I-II, questions 1 to 48", 1927, "summatheologicao0006thom", 6],
    ["Part I-II, questions 49 to 89", 1927, "summatheologicao0007thom", 8],
    ["Part I-II, questions 90 to 114", 1915, "summatheologi08thom", 7],
    ["Part II-II, questions 1 to 46", 1917, "summatheologi09thom", 9],
    ["Part II-II, questions 47 to 79", 1929, "summatheologicao0010thom", 9],
    ["Part II-II, questions 80 to 100", 1922, "summatheologicao0000stth", 9],
    ["Part II-II, questions 101 to 140", 1922, "summatheologicao12thomuoft", 9],
    ["Part II-II, questions 141 to 170", 1921, "summatheologicas0000stth_p8v6", 9],
    ["Part II-II, questions 171 to 189", 1922, "summatheologicas0000stth", 7],
    ["Part III, questions 1 to 26", 1913, "bwb_S0-BMB-880", 7],
    ["Part III, questions 27 to 59", 1914, "summatheologicao00thomuoft", 7],
    ["Part III, questions 60 to 83", 1914, "summatheologicao17thomuoft", 7],
    ["Part III, questions 84 to 90", 1917, "summatheologicao18thomuoft", 7],
  ],
};
const photo = ([, , item, leaf]) => `https://iiif.archive.org/iiif/${item}$${leaf}/full/1200,/0/default.jpg`;

// one row of the main table; where a text comes from several books, the newest one is shown
function row(name, key) {
  const years = BOOKS[key].map((b) => b[1]), last = Math.max(...years), first = Math.min(...years);
  const newest = BOOKS[key].find((b) => b[1] === last);
  const many = BOOKS[key].length > 1;
  return `<tr><th scope="row">${name}</th><td>${first === last ? last : `${first} ${BOOKS[key].length === 2 ? "and" : "to"} ${last}`}</td>` +
    `<td><a href="${photo(newest)}">See ${many ? "the newest: " : ""}${last}${newest[4] ? ` (${newest[4]})` : ""}</a></td></tr>`;
}
const table = (caption, rows) => `<table class="pdtab"><caption>${caption}</caption>
<thead><tr><th scope="col">Text</th><th scope="col">Printed</th><th scope="col">Photo of the year</th></tr></thead>
<tbody>${rows.join("\n")}</tbody></table>`;
const volumes = (title, ...keys) => `<details class="forms"><summary>${title}: all ${keys.flatMap((k) => BOOKS[k]).length} books</summary>
<ul>${keys.flatMap((k) => BOOKS[k]).map((b) => `<li>${b[0]}: <a href="${photo(b)}">${b[1]}${b[4] ? ` (${b[4]})` : ""}</a></li>`).join("\n")}</ul></details>`;

const BODY = `<div class="prose">
<p class="lead"><b>Yes, in the United States.</b> Every text you read here was printed in a book that is now out of copyright. “Public domain” means that nobody owns it: anyone may copy it and share it.</p>
<h2 class="lh">The one rule</h2>
<p><b>In the US, a book published before 1931 is in the public domain.</b> That is what the <a href="https://www.copyright.gov/circs/circ22.pdf">US Copyright Office</a> says.</p>
<p>So you only need to know one thing: what year was the book printed?</p>
<h2 class="lh">Check the years yourself</h2>
<p>Tap a link. You see a photo of a page in the old book, with its year near the bottom. Some books write the year in Roman numerals, like MCMXIV for 1914.</p>
${table("Latin", [row("Bible", "bible"), row("Confessions", "confessions"), row("Prayers", "prayers"), row("Aquinas on the prayers", "talks"), row("Summa", "summa"), row("Contra Gentiles", "scg")])}
${table("English", [row("Bible", "bibleEn"), row("Confessions", "confessionsEn"), row("Prayers", "prayersEn"), row("Summa", "summaEn")])}
<p>Some texts have several books. The table shows the newest one. If that one is old enough, they all are.</p>
<p>To see every book, tap a line below. Its list opens.</p>
${volumes("Prayers", "prayers", "prayersBreviary", "prayersMissal", "prayersRaccolta")}
${volumes("Aquinas on the prayers", "talks", "talksVives")}
${volumes("Summa in Latin", "summa")}
${volumes("Contra Gentiles in Latin", "scg")}
${volumes("Bible in English", "bibleEn")}
${volumes("Summa in English", "summaEn")}
<h2 class="lh">Are these really the words in those books?</h2>
<p><b>Latin:</b> yes. A computer read them from photos of the books. You can check any word: tap it while you read, then tap “See it on the printed page”.</p>
<p><b>Prayers:</b> the Latin and the English are printed side by side in one book, a prayer book from 1896. Three other old books have the same Latin prayers. We checked the Latin against them too.</p>
<p><b>English of the other texts:</b> it took one more step. We started from copies that volunteers had typed. Then we compared them with the old books:</p>
<ul>
<li><b>Bible:</b> the typed copy doesn't say which book it came from. It matches the old printed Bibles closely, and we fixed the slips we found.</li>
<li><b>Confessions:</b> it matches the book of 1838 almost word for word.</li>
<li><b>Summa:</b> the typed copy followed a newer book. We changed its words back to those of the old books.</li>
</ul>
<p>Every change to those three is <a href="https://github.com/cmorterud/verba/blob/main/tools/english/README.md">written down here</a>. That page is long and technical.</p>
<h2 class="lh">Doesn't it depend on when the author died?</h2>
<p><b>Not in the US, for books this old.</b> There, the year the book came out decides.</p>
<p>In many other countries it does. In Britain and the European Union, copyright usually lasts until 70 years after the author's death. A translator counts as an author too.</p>
<p>Augustine died in 430 and Thomas Aquinas in 1274. So the question is only about the people who translated or edited the books.</p>
<h2 class="lh">Outside the US</h2>
<ul>
<li><b>Confessions in English:</b> out of copyright under that rule too. The translator, E. B. Pusey, died in 1882.</li>
<li><b>Bible in English:</b> the same. The translation was finished by 1610, and Richard Challoner, who revised it, died in 1781.</li>
<li><b>Prayers in Latin:</b> the words are centuries old.</li>
<li><b>Prayers in English: we haven't settled this.</b> The book doesn't name the translators.</li>
<li><b>Aquinas on the prayers:</b> the words are Thomas’s, as his listeners wrote them down. The book is from 1865. Its title page doesn’t name an editor.</li>
<li><b>Bible in Latin:</b> the same. The editor, Michael Hetzenauer, died in 1928.</li>
<li><b>Confessions in Latin:</b> the book is from 1837. We haven't looked up when its editor died.</li>
<li><b>Summa in English: we haven't settled this.</b> The books don't name the translators. They only say “Fathers of the English Dominican Province”.</li>
<li><b>Summa and Contra Gentiles in Latin: we haven't settled this.</b> The words are Thomas's, but the books don't name their editors on the title page. A few countries also protect an editor's work for a time.</li>
</ul>
<h2 class="lh">What doesn't come from an old book</h2>
<p><b>The dictionary</b> is newer. It is William Whitaker's <i>Words</i>. It is not in the public domain, but he let <a href="https://github.com/cmorterud/verba/blob/main/WHITAKER-LICENCE.txt">anyone use it for any purpose</a>.</p>
<p><b>The notes and grammar help</b> were made for Verba.</p>
<h2 class="lh">Good to know</h2>
<p>This page shows what we checked. It is not legal advice.</p>
<p>See a mistake? Email <a href="mailto:contact@verbalatin.org">contact@verbalatin.org</a>.</p>
<p class="note">Years checked on the photos: December 23 and 25, 2026, and January 1, 2027.</p>
</div>`;

module.exports = {
  name: "public-domain",
  order: 91,
  BOOKS, photo,
  *pages(ctx) {
    yield {
      path: "public-domain/",
      priority: 0.3,
      html: ctx.page.list({
        path: "public-domain/",
        title: "Are the texts in the public domain? | Verba",
        description: "Yes, in the United States: every text on Verba comes from a book published before 1931. See each book's year on a photo of its own page.",
        h1: "Are these texts in the public domain?",
        body: BODY,
        jsonld: [ctx.breadcrumb([["Verba", "./"], ["Public domain", "public-domain/"]])],
      }),
    };
  },
};
