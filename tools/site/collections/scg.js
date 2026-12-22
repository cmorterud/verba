// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// One page per chapter of the Summa contra Gentiles (scg/<book>/<ch>.json, made by
// tools/aquinas/scg.py), at scg/<book>/<ch>/, with each paragraph at #p<n>. Where the Leonine
// prints two chapters as one (I 51-52, III 5-6...), the page is at the first number. The list of
// books and chapters is at scg/. The pages are drawn from the data at build time, so corrections
// to the text reach them on the next deploy.
"use strict";

const WORK = {
  "@type": "Book",
  name: "Summa contra Gentiles",
  alternateName: "Liber de veritate catholicae fidei contra errores infidelium",
  author: { "@type": "Person", name: "Thomas Aquinas" },
  inLanguage: "la",
  bookEdition: "Leonine edition, Opera omnia iussu impensaque Leonis XIII P. M. edita, tomes XIII-XV (Rome, 1918-1930)",
  isAccessibleForFree: true,
};

module.exports = {
  name: "scg",
  order: 26,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb } = ctx;
    const idx = readJSON("scg/index.json");
    const work = Object.assign({ url: abs("scg/") }, WORK);
    const bookMenu = S.scgBookOptions(idx);
    const all = idx.books.flatMap((b) => b.chs.map((c) => [b, c[0]]));
    const route = (x) => x && `scg-${x[0].n}-${x[1]}`;
    let k = 0;
    for (const book of idx.books) {
      const chMenu = S.scgChOptions(book);
      const R = S.ROMAN4[book.n];
      for (const entry of book.chs) {
        const ch = entry[0];
        const d = readJSON(`scg/${book.n}/${ch}.json`);
        const p = `scg/${book.n}/${ch}/`;
        const heading = S.scgHeading(book, entry, d.title || entry[1]);
        yield {
          path: p,
          priority: 0.7,
          html: page.scg({
            path: p,
            title: S.title.scg(book, entry, d.title || entry[1]),
            description: clip(`Thomas Aquinas, Summa contra Gentiles ${heading}, in Latin (Leonine edition), every word tappable for its meaning and grammar. “${plain(d.paras[0] || "")}”`, 300),
            h1: heading,
            key: `${book.n}-${ch}`,
            books: bookMenu,
            chs: chMenu,
            text: S.scgHTML(norm, book.n, ch, d),
            prev: route(all[k - 1]),
            next: route(all[k + 1]),
            jsonld: [
              {
                "@context": "https://schema.org", "@type": "Chapter",
                name: `Summa contra Gentiles ${heading}`, url: abs(p), inLanguage: "la",
                isPartOf: work, isAccessibleForFree: true,
                hasPart: d.paras.map((_, i) => ({ "@type": "CreativeWork", name: `SCG ${R}, c. ${S.scgChLabel(entry)}, n. ${i + 1}`, url: abs(p) + "#p" + (i + 1) })),
              },
              breadcrumb([["Verba", "./"], ["Summa contra Gentiles", "scg/"], [heading, p]]),
            ],
          }),
        };
        k++;
      }
    }
    yield {
      path: "scg/",
      priority: 0.9,
      html: page.list({
        path: "scg/",
        tab: "scg",
        title: "Summa contra Gentiles in Latin, chapter by chapter | Verba",
        description: "Read St. Thomas Aquinas's Summa contra Gentiles in Latin (Leonine edition), all four books chapter by chapter, and tap any word for its meaning and grammar in plain English.",
        h1: "Summa contra Gentiles in Latin",
        body: `<p class="lead">St. Thomas Aquinas explains and defends the Christian faith, step by step. Pick a chapter. Then tap any word to see what it means.</p><p class="note">From the Leonine edition (Rome, 1918 to 1930). A computer read the pages and not every word has been checked, so expect some mistakes.</p>` +
          idx.books.map((book) => `<h2 class="lh">${esc(book.la)} <span>(Book ${S.ROMAN4[book.n]})</span></h2><ul class="lbooks">${book.chs.map((c) =>
            `<li><a href="${S.routeURL(`scg-${book.n}-${c[0]}`)}">Cap. ${S.scgChLabel(c)}${c[1] ? ` <span>${esc(c[1])}</span>` : ""}</a></li>`).join("")}</ul>`).join(""),
        jsonld: [Object.assign({ "@context": "https://schema.org" }, work), breadcrumb([["Verba", "./"], ["Summa contra Gentiles", "scg/"]])],
      }),
    };
  },
};
