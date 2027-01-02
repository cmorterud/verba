// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// One page per part of Aquinas's talks (talks/<talk>/<n>.json, made by
// tools/talks/build.py), at talks/<talk>/<n>/, with each paragraph at #p<n>, and the list at talks/.
"use strict";

const BOOK = {
  "@type": "Book",
  name: "Sancti Thomae Aquinatis Opera omnia, tomus XVI",
  author: { "@type": "Person", name: "Thomas Aquinas" },
  bookEdition: "Parma: Fiaccadori, 1865",
  inLanguage: "la",
  isAccessibleForFree: true,
};

module.exports = {
  name: "talks",
  order: 22,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, plain, page, breadcrumb } = ctx;
    const idx = readJSON("talks/index.json");
    const menu = S.talkOptions(idx);
    const all = idx.talks.flatMap((t) => t.chs.map((c) => `talk-${t.id}-${c[0]}`));
    for (const talk of idx.talks) {
      for (const part of talk.chs) {
        const n = part[0], d = readJSON(`talks/${talk.id}/${n}.json`), at = all.indexOf(`talk-${talk.id}-${n}`);
        const p = `talks/${talk.id}/${n}/`, heading = S.talkHeading(talk, part);
        yield {
          path: p,
          priority: 0.7,
          html: page.talk({
            path: p,
            title: S.title.talk(talk, part),
            description: clip(`St. Thomas Aquinas explains ${talk.en}, in Latin${d.title ? `: “${plain(d.title)}”` : "."} From a book of 1865. Tap any word for its meaning. “${plain(d.paras[0])}”`, 300),
            h1: heading,
            key: `${talk.id}-${n}`,
            talks: menu,
            parts: S.talkPartOptions(talk),
            text: S.talkHTML(norm, talk.id, n, d),
            prev: all[at - 1],
            next: all[at + 1],
            jsonld: [
              {
                "@context": "https://schema.org", "@type": "Chapter", name: heading, alternateName: `${talk.la}${d.label ? ", " + d.label : ""}`,
                url: abs(p), inLanguage: "la", isPartOf: BOOK, isAccessibleForFree: true,
              },
              breadcrumb([["Verba", "./"], ["Aquinas’s talks", "talks/"], [heading, p]]),
            ],
          }),
        };
      }
    }
    const names = idx.talks.map((t) => t.en), list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
    yield {
      path: "talks/",
      priority: 0.8,
      html: page.list({
        path: "talks/",
        tab: "prayers",
        title: "Thomas Aquinas on the prayers and the Ten Commandments, in Latin | Verba",
        description: `Read St. Thomas Aquinas's talks on ${list} in Latin, from a book printed in 1865. Tap any word for its meaning and grammar in plain English.`,
        h1: "Thomas Aquinas on the prayers and the Ten Commandments",
        body: `<p class="lead">St. Thomas Aquinas gave talks on ${esc(list)}. He takes each one a phrase at a time. He says what it means and why it matters. Pick a part, then tap any word to see what it means.</p>` +
          `<p class="note">New to Latin? Start with the Hail Mary. It is the shortest. There is no English beside these talks yet.</p>` +
          idx.talks.map((t) => `<h2 class="lh">${esc(t.en[0].toUpperCase() + t.en.slice(1))} <span lang="la">(${esc(t.la)})</span></h2><ul class="lbooks">${t.chs.map(([n, label, title]) =>
            `<li><a href="${S.routeURL(`talk-${t.id}-${n}`)}"${label || title ? ` lang="la">${label ? `${esc(label)} ` : ""}<span>${esc(title)}</span>` : ">The opening"}</a></li>`).join("")}</ul>` +
            (t.prayer ? `<p class="note"><a href="${S.routeURL(`prayer-${t.prayer}`)}">Read the prayer itself</a>, in Latin and English.</p>` : "")).join("") +
          `<p class="note">The Latin is from volume 16 of Thomas’s works (Parma, 1865). People who heard the talks wrote them down.</p>`,
        jsonld: [Object.assign({ "@context": "https://schema.org" }, BOOK), breadcrumb([["Verba", "./"], ["Aquinas’s talks", "talks/"]])],
      }),
    };
  },
};
