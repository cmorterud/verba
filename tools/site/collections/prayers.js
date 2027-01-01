// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// One page per prayer (prayers/<id>.json, made by tools/prayers/build.py), at prayers/<id>/, with each
// line at #l<n>, and the list of prayers at prayers/.
"use strict";

const BOOK = {
  "@type": "Book",
  name: "A Manual of Prayers for the Use of the Catholic Laity",
  bookEdition: "New York: Christian Press Association, 1896",
  inLanguage: ["la", "en"],
  isAccessibleForFree: true,
};
// prayers the site has in its Bible
const IN_BIBLE = [
  ["bible-lc-1-46", "Magnificat", "Mary’s song, Luke 1"],
  ["bible-lc-1-68", "Benedictus", "Zechariah’s song, Luke 1"],
  ["bible-lc-2-29", "Nunc dimittis", "Simeon’s song, Luke 2"],
];

module.exports = {
  name: "prayers",
  order: 21,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb } = ctx;
    const list = readJSON("prayers/index.json");
    const menu = S.prayerOptions(list);
    for (let i = 0; i < list.length; i++) {
      const e = list[i], d = readJSON(`prayers/${e.id}.json`), english = readJSON(`prayers/en/${e.id}.json`);
      const p = `prayers/${e.id}/`;
      yield {
        path: p,
        priority: 0.8,
        html: page.prayer({
          path: p,
          title: S.title.prayer(e),
          description: `${S.prayerHeading(e)} in Latin and English, line by line, from a prayer book of 1896. “${clip(plain(d.lines[0][1]), 70)}” “${clip(plain(english[1]), 80)}” Tap any Latin word for its meaning.`,
          h1: S.prayerHeading(e),
          id: e.id,
          prayers: menu,
          text: S.prayerHTML(norm, d, english),
          prev: i > 0 && `prayer-${list[i - 1].id}`,
          next: i < list.length - 1 && `prayer-${list[i + 1].id}`,
          jsonld: [
            {
              "@context": "https://schema.org", "@type": "CreativeWork", name: e.la, alternateName: e.en,
              url: abs(p), inLanguage: ["la", "en"], isPartOf: BOOK, isAccessibleForFree: true,
            },
            breadcrumb([["Verba", "./"], ["Prayers", "prayers/"], [e.la, p]]),
          ],
        }),
      };
    }
    const items = (rows) => `<ul class="lbooks">${rows.map(([route, la, en]) => `<li><a href="${S.routeURL(route)}"><span lang="la">${esc(la)}</span> <span>(${esc(en)})</span></a></li>`).join("")}</ul>`;
    yield {
      path: "prayers/",
      priority: 0.9,
      html: page.list({
        path: "prayers/",
        tab: "prayers",
        title: "Catholic prayers in Latin and English | Verba",
        description: `Read ${list.length} old prayers and hymns in Latin with their English: the Pater noster, Ave Maria, Salve Regina, Te Deum and more, from a prayer book of 1896. Tap any word for its meaning.`,
        h1: "Prayers in Latin and English",
        body: `<p class="lead">Short texts that many people already know in English. That makes them a good way into Latin. Pick one, then tap any word to see what it means.</p><p class="note">The Latin and the English are from a Catholic prayer book printed in 1896.</p>` +
          S.PRAYER_KINDS.map(([kind, label]) => `<h2 class="lh">${label}</h2>` + items(list.filter((x) => x.kind === kind).map((x) => [`prayer-${x.id}`, x.la, x.en]))).join("") +
          `<h2 class="lh">What the prayers mean</h2><p class="note">St. Thomas Aquinas gave talks on some of them, in the 1200s. The talks are here in Latin.</p>` +
          `<ul class="lbooks">${readJSON("talks/index.json").talks.map((t) => `<li><a href="${S.routeURL(`talk-${t.id}-1`)}">Aquinas on ${esc(t.en)}</a></li>`).join("")}</ul>` +
          `<h2 class="lh">Prayers in the Bible</h2><p class="note">These three songs are in Luke’s Gospel. The links open them there.</p>` + items(IN_BIBLE),
        jsonld: [Object.assign({ "@context": "https://schema.org" }, BOOK), breadcrumb([["Verba", "./"], ["Prayers", "prayers/"]])],
      }),
    };
  },
};
