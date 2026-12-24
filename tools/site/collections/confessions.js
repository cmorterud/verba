// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// One page per book of Augustine's Confessions (confessions/<n>.json), at confessions/<n>/, and the
// list of books at confessions/.
"use strict";

const WORK = {
  "@type": "Book",
  name: "Confessiones",
  alternateName: "The Confessions",
  author: { "@type": "Person", name: "Augustine of Hippo" },
  inLanguage: "la",
  bookEdition: "S. Aurelii Augustini Confessiones (Leipzig: Tauchnitz, 1837)",
  isAccessibleForFree: true,
};

module.exports = {
  name: "confessions",
  order: 20,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb } = ctx;
    const books = readJSON("confessions/books.json");
    const work = Object.assign({ url: abs("confessions/") }, WORK);
    for (let i = 0; i < books.length; i++) {
      const b = books[i];
      const data = readJSON(`confessions/${b.id}.json`);
      const english = readJSON(`confessions/en/${b.id}.json`);
      const p = `confessions/${b.id}/`;
      const opening = clip(plain(data.caps[0].secs.map((s) => s[1]).join(" ")), 60);
      const openingEn = clip(english[data.caps[0].secs[0][0]] || "", 90);
      yield {
        path: p,
        priority: 0.8,
        html: page.conf({
          path: p,
          title: S.title.conf(b),
          description: `St. Augustine's Confessions, ${b.en} (${b.la}), in Latin and English (Pusey's translation), section by section. “${opening}” “${openingEn}” Tap any Latin word for its meaning.`,
          h1: S.confTitle(b),
          book: b.id,
          books: S.confBookOptions(books),
          caps: S.confCapOptions(data),
          text: S.confHTML(norm, data, english),
          prev: i > 0 && `conf-${books[i - 1].id}`,
          next: i < books.length - 1 && `conf-${books[i + 1].id}`,
          jsonld: [
            {
              "@context": "https://schema.org", "@type": "Chapter",
              name: `Confessions, ${b.en} (${b.la})`, url: abs(p), inLanguage: ["la", "en"], position: i + 1,
              isPartOf: work, isAccessibleForFree: true,
            },
            breadcrumb([["Verba", "./"], ["Confessions", "confessions/"], [b.en, p]]),
          ],
        }),
      };
    }
    yield {
      path: "confessions/",
      priority: 0.9,
      html: page.list({
        path: "confessions/",
        tab: "conf",
        title: "Augustine's Confessions in Latin and English, book by book | Verba",
        description: "Read St. Augustine's Confessions (Confessiones) in Latin, all 13 books, with Pusey's English translation for each section. Tap any word for its meaning and grammar.",
        h1: "Augustine's Confessions in Latin",
        body: `<p class="lead">St. Augustine tells the story of his life, as a prayer to God. Pick a book. Then tap any word to see what it means.</p><p class="note">All 13 books of the <i>Confessiones</i>, from the Leipzig (Tauchnitz) edition of 1837.</p><ul class="lbooks">` +
          books.map((b) => `<li><a href="${S.routeURL(`conf-${b.id}`)}">${esc(b.en)} <span>(${esc(b.la)})</span></a></li>`).join("") + `</ul>`,
        jsonld: [Object.assign({ "@context": "https://schema.org" }, work), breadcrumb([["Verba", "./"], ["Confessions", "confessions/"]])],
      }),
    };
  },
};
