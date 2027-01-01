// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What the visit counter (GoatCounter) is told about a visit. privacy/ promises readers this:
//   - a word someone types is never sent. The app keeps it after # in the address (#gratia,
//     #en-love, #endings-ibus) and in the tab's title, so neither is sent as it stands: only the
//     addresses listed below are, and any other counts as the main page.
//   - a visit that came from another page of this site doesn't say which.
// index.html loads this before GoatCounter's own script, which calls the functions set here.
(function (root) {
  // the views on the main page that have a fixed name, and old links to a chapter
  const VIEW = /^#(?:start|flashcards|bible-check|declensions(?:-[1-5])?|(?:bible-[0-9a-z]{1,4}|conf|summa-[a-z]{1,4}|scg|talk-[a-z]{1,5})(?:-\d{1,3}){1,2})$/;
  const PLACE = /^#[vsapl]\d{1,3}$/; // a verse, section, article, paragraph or line of a chapter's page
  // rel: the address below the site's root ("", "bible/jo/1/"); hash: what follows it ("#v3")
  function path(rel, hash) {
    rel = rel.replace(/(^|\/)index\.html$/, "$1");
    if (rel) return "/" + rel + (PLACE.test(hash) ? hash : "");
    if (/^#endings(-|$)/.test(hash)) return "/#endings";
    return "/" + (VIEW.test(hash) ? hash : "");
  }
  // the main page's title can hold the word looked up
  const title = (p, now, home) => (p === "/" || p === "/#endings" ? home : now);
  const referrer = (from, origin) => (from === origin || from.startsWith(origin + "/") ? "" : from);

  root.VerbaVisits = { path, title, referrer };
  if (typeof module !== "undefined") { module.exports = root.VerbaVisits; return; }
  const here = () => path(location.pathname.slice(new URL(document.baseURI).pathname.length), location.hash);
  root.goatcounter = {
    path: here,
    title: () => title(here(), document.title, root.VerbaSite.title.home),
    referrer: () => referrer(document.referrer, location.origin),
  };
})(typeof window !== "undefined" ? window : globalThis);
