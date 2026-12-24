// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// One page per question of the Summa Theologiae (summa/<part>/<q>.json, made by
// tools/aquinas/summa.py), at summa/<part>/<q>/, with each article at #a<n>; question 0 is a
// part's prologue. The list of parts and questions is at summa/. The pages are drawn from the
// data at build time, so corrections to the text reach them on the next deploy.
"use strict";

const WORK = {
  "@type": "Book",
  name: "Summa Theologiae",
  author: { "@type": "Person", name: "Thomas Aquinas" },
  inLanguage: "la",
  bookEdition: "Leonine edition, Opera omnia iussu impensaque Leonis XIII P. M. edita, tomes IV-XII (Rome, 1888-1906)",
  isAccessibleForFree: true,
};

module.exports = {
  name: "summa",
  order: 25,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb } = ctx;
    const idx = readJSON("summa/index.json");
    const work = Object.assign({ url: abs("summa/") }, WORK);
    const partMenu = S.summaPartOptions(idx);
    const all = idx.parts.flatMap((p) => p.qs.map((q) => [p, q[0]]));
    const route = (x) => x && `summa-${x[0].id}-${x[1]}`;
    let k = 0;
    for (const part of idx.parts) {
      const qMenu = S.summaQOptions(part);
      const ab = S.SUMMA_AB[part.id] || part.id;
      for (const [q, qTitle] of part.qs) {
        const d = readJSON(`summa/${part.id}/${q}.json`);
        const english = S.summaHasEnglish(part.id) ? readJSON(`summa/en/${part.id}-${q}.json`) : undefined;
        const p = `summa/${part.id}/${q}/`;
        const heading = S.summaHeading(part, q, d.title || qTitle);
        const arts = d.arts.map((a) => a.title).filter(Boolean);
        const about = arts.length
          ? `Articles: ${arts.map((t, i) => `${i + 1}. ${t}`).join("; ")}.`
          : `“${clip(plain(d.intro || ""), 140)}”`;
        yield {
          path: p,
          priority: 0.7,
          html: page.summa({
            path: p,
            title: S.title.summa(part, q, d.title || qTitle),
            description: clip(`Thomas Aquinas, Summa Theologiae ${heading}, in Latin${english ? " and English" : ""}, every Latin word tappable for its meaning. ${about}`, 300),
            h1: heading,
            key: `${part.id}-${q}`,
            parts: partMenu,
            qs: qMenu,
            arts: d.arts.length ? S.summaArtOptions(d) : "",
            text: S.summaHTML(norm, part.id, q, d, english),
            prev: route(all[k - 1]),
            next: route(all[k + 1]),
            jsonld: [
              {
                "@context": "https://schema.org", "@type": "Chapter",
                name: `Summa Theologiae ${heading}`, url: abs(p), inLanguage: english ? ["la", "en"] : "la",
                isPartOf: work, isAccessibleForFree: true,
                hasPart: d.arts.map((a) => ({ "@type": "CreativeWork", name: `${ab}, q. ${q}, a. ${a.n}${a.title ? ": " + a.title : ""}`, url: abs(p) + "#a" + a.n })),
              },
              breadcrumb([["Verba", "./"], ["Summa Theologiae", "summa/"], [heading, p]]),
            ],
          }),
        };
        k++;
      }
    }
    yield {
      path: "summa/",
      priority: 0.9,
      html: page.list({
        path: "summa/",
        tab: "summa",
        title: "Summa Theologiae in Latin and English, question by question | Verba",
        description: "Read St. Thomas Aquinas's Summa Theologiae in Latin (Leonine edition), every part and question, with an English translation of Parts I to III. Tap any word for its meaning and grammar.",
        h1: "Summa Theologiae in Latin",
        body: `<p class="lead">St. Thomas Aquinas’s big book of questions about God and how to live. Pick a question. Then tap any word to see what it means.</p><p class="note">From the Leonine edition (Rome, 1888 to 1906). A computer read the pages and not every word has been checked, so expect some mistakes.</p>` +
          idx.parts.map((part) => `<h2 class="lh">${esc(part.la)} <span>(${esc(part.en)})</span></h2><ul class="lbooks">${part.qs.map(([q, t]) =>
            `<li><a href="${S.routeURL(`summa-${part.id}-${q}`)}">${q ? `Q. ${q} <span>${esc(t)}</span>` : "Prologus"}</a></li>`).join("")}</ul>`).join(""),
        jsonld: [Object.assign({ "@context": "https://schema.org" }, work), breadcrumb([["Verba", "./"], ["Summa Theologiae", "summa/"]])],
      }),
    };
  },
};
