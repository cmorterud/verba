// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// One page per chapter of the Vulgate (bible/<book>.json), at bible/<book>/<chapter>/, and the list
// of books and chapters at bible/.
"use strict";

const EDITION = {
  "@type": "Book",
  name: "Biblia Sacra Vulgatae Editionis",
  alternateName: "Latin Vulgate",
  inLanguage: "la",
  bookEdition: "Clementine Vulgate, ed. Michael Hetzenauer (Ratisbon and Rome: Pustet, 1914)",
  isAccessibleForFree: true,
};

module.exports = {
  name: "bible",
  order: 10,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb } = ctx;
    const books = readJSON("bible/books.json");
    const check = readJSON("vulgate-check.json");
    const unknown = new Set(check.missing.filter((x) => x.cat !== "name").map((x) => x.n));
    const edition = Object.assign({ url: abs("bible/") }, EDITION);
    const all = books.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => [b, i + 1]));
    const route = (x) => x && `bible-${x[0].id}-${x[1]}`;
    const bookMenu = S.bookOptions(books);
    let k = 0;
    for (const b of books) {
      const data = readJSON(`bible/${b.id}.json`);
      const english = readJSON(`bible/en/${b.id}.json`);
      const chapterMenu = S.chapterOptions(b);
      for (let c = 1; c <= b.chapters; c++, k++) {
        const verses = data.ch[c - 1] || [];
        const name = S.chapterTitle(b, c);
        const p = `bible/${b.id}/${c}/`;
        const opening = clip(plain(verses.map((v) => v[1]).join(" ")), 60);
        const openingEn = clip(verses.map((v) => english[`${c}:${v[0]}`] || "").join(" ").trim(), 90);
        yield {
          path: p,
          priority: 0.8,
          html: page.read({
            path: p,
            title: S.title.bible(b, c),
            description: `${name} in Latin and English: the Vulgate with the Douay-Rheims, verse by verse. “${opening}” “${openingEn}” Tap any Latin word for its meaning.`,
            h1: name,
            key: `${b.id}-${c}`,
            books: bookMenu,
            chapters: chapterMenu,
            text: S.chapterHTML(norm, b.id, c, verses, unknown, english),
            prev: route(all[k - 1]),
            next: route(all[k + 1]),
            jsonld: [
              {
                "@context": "https://schema.org", "@type": "Chapter",
                name, alternateName: `${b.la} ${c}`, url: abs(p), inLanguage: ["la", "en"], position: c,
                isPartOf: edition, isAccessibleForFree: true,
              },
              breadcrumb([["Verba", "./"], ["Bible", "bible/"], [name, p]]),
            ],
          }),
        };
      }
    }
    // the list of books and chapters
    const group = (t, label) => `<h2 class="lh">${label}</h2>` + books.filter((b) => b.testament === t).map((b) =>
      `<div class="lbook"><h3>${esc(b.en)} <span>(${esc(b.la)})</span></h3><p class="lch">${Array.from({ length: b.chapters }, (_, i) =>
        `<a href="${S.routeURL(`bible-${b.id}-${i + 1}`)}">${i + 1}</a>`).join(" ")}</p></div>`).join("");
    yield {
      path: "bible/",
      priority: 0.9,
      html: page.list({
        path: "bible/",
        tab: "read",
        title: "The Latin Vulgate Bible with English, chapter by chapter | Verba",
        description: "Read the whole Latin Vulgate Bible (Hetzenauer's 1914 edition), every book and chapter, with the Douay-Rheims English for each verse. Tap any word for its meaning and grammar.",
        h1: "The Latin Bible (Vulgate)",
        body: `<p class="lead">Pick a chapter. Then tap any word to see what it means. New to Latin? <a href="./#start">Start here</a>.</p><p class="note">The text is the Clementine Vulgate, from Hetzenauer's edition of 1914. Most psalms are one number lower than in English Bibles.</p>` + group("OT", "Old Testament") + group("NT", "New Testament"),
        jsonld: [Object.assign({ "@context": "https://schema.org" }, edition), breadcrumb([["Verba", "./"], ["Bible", "bible/"]])],
      }),
    };
  },
};
