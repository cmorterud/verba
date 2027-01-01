// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The reader behind the six texts: which book and chapter is open, its menus, Previous and Next,
// its address, drawing it, and going back to it. There is one reader (create); what differs between
// the texts is described in TEXTS. To add a text, describe it there and give index.html its view.
//
// "book" and "chapter" stand for whatever a text is divided into: a Summa part and question, a
// Contra Gentiles book and chapter. The Confessions have books only (flat), read as chapter 0,
// and so do the prayers: each is a book.
// view is the text's place in index.html, tab the tab it belongs to (left out: the one named like the view).
// A "mark" is a place inside the chapter: a verse, a section, an article, a paragraph.
//
// The pages tools/site/build.js generates arrive with their text drawn and named in a data attribute
// of the text's element (`drawn`), and are kept as they are.
(function (root) {
  const S = root.VerbaSite || require("./site.js");
  const norm = (root.LatinEngine || require("./engine.js")).norm;
  const esc = S.esc;

  const TEXTS = [
    {
      view: "read", text: "bible", route: "bible", p: "r", noun: "book", store: ["verba-read", "b", "c"], first: ["gn", 1],
      selects: ["rBook", "rCh"], drawn: "ch", menuOf: "b",
      index: "bible/books.json",
      books: (idx) => idx.map((b) => ({ id: b.id, entry: b, chs: Array.from({ length: b.chapters }, (_, i) => i + 1) })),
      fit: (book, c) => Math.min(Math.max(1, c), book.chs.length),
      bookMenu: S.bookOptions, chapterMenu: S.chapterOptions,
      heading: S.chapterTitle, docTitle: S.title.bible,
      file: (b) => "bible/" + b + ".json",
      html: (book, c, data, unknown) => S.chapterHTML(norm, book.id, c, data.ch[c - 1], unknown),
      markId: "v", highlight: true, returnsToMark: true,
      backTo: (book, c, mark) => (book.id === "ps" ? "Psalm " : book.entry.en + " ") + c + (mark ? ":" + mark : ""),
    },
    {
      view: "conf", text: "confessions", route: "conf", p: "c", noun: "book", store: ["verba-conf", "b", null, "s"], first: ["1", 0],
      flat: true, selects: ["cBook"], drawn: "book",
      index: "confessions/books.json",
      books: (idx) => idx.map((b) => ({ id: b.id, entry: b, chs: [0] })),
      bookMenu: S.confBookOptions,
      heading: S.confTitle, docTitle: S.title.conf,
      file: (b) => "confessions/" + b + ".json",
      html: (book, c, data) => S.confHTML(norm, data),
      // the menu of chapter titles inside the book; keepsPlace: the tab returns to the section last read
      jump: { id: "cCap", target: "ccap-", options: S.confCapOptions },
      markId: "s", highlight: true, keepsPlace: true, returnsToMark: true,
      validBook: /^(?:[1-9]|1[0-3])$/,
      backTo: (book, c, mark) => "Confessions " + book.id + (mark ? "." + mark : ""),
    },
    {
      view: "prayers", text: "prayers", route: "prayer", p: "p", noun: "prayer", store: ["verba-prayers", "b", null], first: ["sign-of-the-cross", 0],
      flat: true, selects: ["pBook"], drawn: "prayer",
      place: S.PRAYER_ROUTE, // their names have hyphens in them
      index: "prayers/index.json",
      books: (idx) => idx.map((p) => ({ id: p.id, entry: p, chs: [0] })),
      bookMenu: S.prayerOptions,
      heading: S.prayerHeading, docTitle: S.title.prayer,
      file: (b) => "prayers/" + b + ".json",
      html: (book, c, data) => S.prayerHTML(norm, data),
      markId: "l", highlight: true, returnsToMark: true,
      backTo: (book, c, mark) => book.entry.la + (mark ? ", line " + mark : ""),
    },
    {
      view: "summa", text: "summa", route: "summa", p: "s", noun: "question", store: ["verba-summa", "p", "q"], first: ["ia", 1],
      selects: ["sPart", "sQ"], drawn: "q", menuOf: "p",
      index: "summa/index.json",
      books: (idx) => idx.parts.map((p) => ({ id: p.id, entry: p, chs: p.qs.map((q) => q[0]) })),
      bookMenu: S.summaPartOptions, chapterMenu: S.summaQOptions,
      headingWith: (part, q, data) => S.summaHeading(part, q, data.title),
      docTitle: (part, q) => S.title.summa(part, q, part.qs.find((x) => x[0] === q)[1]),
      file: (p, q) => "summa/" + p + "/" + q + ".json",
      html: (book, q, data) => S.summaHTML(norm, book.id, q, data),
      jump: { id: "sArt", target: "a", options: S.summaArtOptions, hidden: (d) => !d.arts.length },
      markId: "a", validBook: /^[a-z]+$/,
      backTo: (book, q) => S.summaHeading(book.entry, q),
    },
    {
      view: "scg", text: "scg", route: "scg", p: "g", noun: "chapter", store: ["verba-scg", "b", "c"], first: [1, 1],
      selects: ["gBook", "gCh"], drawn: "g", menuOf: "b",
      index: "scg/index.json",
      books: (idx) => idx.books.map((b) => ({ id: b.n, entry: b, chs: b.chs.map((c) => c[0]) })),
      // the second of two chapters the Leonine prints as one (III 6 -> III 5-6)
      printedWith: (book, c) => (book.entry.chs.find((x) => x[3] === c) || [])[0],
      bookMenu: S.scgBookOptions, chapterMenu: S.scgChOptions,
      headingWith: (book, c, data) => S.scgHeading(book, book.chs.find((x) => x[0] === c), data.title),
      docTitle: (book, c) => { const e = book.chs.find((x) => x[0] === c); return S.title.scg(book, e, e[1]); },
      file: (b, c) => "scg/" + b + "/" + c + ".json",
      html: (book, c, data) => S.scgHTML(norm, book.id, c, data),
      markId: "p", validBook: /^[1-4]$/,
      backTo: (book, c) => `Contra Gentiles ${S.ROMAN4[book.id]}, cap. ${c}`,
    },
    {
      // Aquinas's talks on the prayers have no tab of their own: they are under the Prayers
      view: "talks", tab: "prayers", text: "talks", route: "talk", p: "t", noun: "part", store: ["verba-talks", "b", "c"], first: ["ave", 1],
      selects: ["tBook", "tCh"], drawn: "t", menuOf: "b",
      index: "talks/index.json",
      books: (idx) => idx.talks.map((t) => ({ id: t.id, entry: t, chs: t.chs.map((c) => c[0]) })),
      bookMenu: S.talkOptions, chapterMenu: S.talkPartOptions,
      heading: (talk, c) => S.talkHeading(talk, talk.chs.find((x) => x[0] === c)),
      docTitle: (talk, c) => S.title.talk(talk, talk.chs.find((x) => x[0] === c)),
      file: (b, c) => "talks/" + b + "/" + c + ".json",
      html: (book, c, data) => S.talkHTML(norm, book.id, c, data),
      markId: "p", highlight: true, returnsToMark: true, validBook: new RegExp(`^(${Object.keys(S.TALKS).join("|")})$`),
      backTo: (book, c, mark) => S.talkHeading(book.entry, book.entry.chs.find((x) => x[0] === c)) + (mark ? ", paragraph " + mark : ""),
    },
  ];

  // ---------- plain functions, also run under Node by tests/reader.test.js ----------
  // the route name of a place: bible-lc-1-28, conf-1-5, summa-ia-2-3 (site.js gives it its address)
  const nameOf = (t, b, c, mark) => [t.route, b, ...(t.flat ? [] : [c]), ...(mark ? [mark] : [])].join("-");
  // the place a route name means, or null if it isn't this text's: { b, c, mark }, each undefined if left out
  function placeOf(t, name) {
    if (t.place) {
      const m = t.place.exec(name);
      return m ? { b: m[1], c: undefined, mark: m[2] } : name === t.text ? { b: undefined, c: undefined, mark: undefined } : null;
    }
    const [route, ...rest] = name.split("-");
    if (route !== t.route && name !== t.text) return null;
    const [b, c, mark] = t.flat ? [rest[0], undefined, rest[1]] : rest;
    return {
      b: b && (!t.validBook || t.validBook.test(b)) ? b : undefined,
      c: c && /^\d+$/.test(c) ? +c : undefined,
      mark: mark || undefined,
    };
  }
  const findBook = (books, b) => books.find((x) => String(x.id) === String(b));
  // the chapter `delta` places from (b, c), running on from book to book; null past either end
  function step(books, b, c, delta) {
    const all = books.flatMap((x) => x.chs.map((n) => ({ b: x.id, c: n })));
    return all[all.findIndex((x) => String(x.b) === String(b) && x.c === c) + delta] || null;
  }
  // the chapter shown for (b, c), which may come from an old or mistyped address
  function settle(t, books, b, c) {
    const book = findBook(books, b) || books[0];
    const joined = t.printedWith && t.printedWith(book, c);
    if (joined) return { book, c: joined, moved: true };
    return { book, c: t.fit ? t.fit(book, c) : book.chs.includes(c) ? c : book.chs[0], moved: false };
  }

  // ---------- one text's reader ----------
  // host, what the app gives it: getJSON(url), isOpen(view), setHash(name, push), closePop(),
  //   closeBreakdown(), prepare(text): a promise of what html() needs besides the file,
  //   drawn(reader): called whenever the chapter is in place
  function create(t, host) {
    const $ = (id) => document.getElementById(id);
    const box = $(t.p + "Text"), [bookSel, chSel] = t.selects.map($);
    const [storeKey, kB, kC, kSec] = t.store;
    const files = new Map();
    const r = { t, view: t.view, text: t.text, box, titleId: t.p + "Title", books: null, b: t.first[0], c: t.first[1], sec: "" };
    let index = null;
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
      if (saved && saved[kB]) { r.b = saved[kB]; if (kC) r.c = saved[kC] || 0; if (kSec) r.sec = saved[kSec] || ""; }
    } catch (e) {}
    const save = () => { try { localStorage.setItem(storeKey, JSON.stringify({ [kB]: r.b, ...(kC ? { [kC]: r.c } : {}), ...(kSec ? { [kSec]: r.sec } : {}) })); } catch (e) {} };

    async function load() {
      if (r.books) return;
      index = await host.getJSON(t.index);
      r.books = t.books(index);
      if (!bookSel.options.length) bookSel.innerHTML = t.bookMenu(index);
    }
    function file(url) {
      if (!files.has(url)) files.set(url, host.getJSON(url).catch((e) => { files.delete(url); throw e; }));
      return files.get(url);
    }
    // Previous and next: the button at the top, and the link at the foot (a real link, so it can be followed and shared)
    function setNav(which, to) {
      const btn = $(t.p + which), link = $(t.p + which + "2");
      btn.disabled = !to;
      if (to) { link.href = S.routeURL(nameOf(t, to.b, to.c)); link.removeAttribute("aria-disabled"); }
      else { link.removeAttribute("href"); link.setAttribute("aria-disabled", "true"); }
    }

    r.name = (mark) => nameOf(t, r.b, r.c, mark);
    // the chapter's key in the text's other files (tags, scan maps), and on a generated page
    r.key = () => (t.flat ? String(r.b) : r.b + "-" + r.c);
    r.keepPlace = (mark) => { if (t.keepsPlace && mark) { r.sec = String(mark); save(); } };

    // (an app opened from the Home Screen has no reload button)
    function failed(e, mark) {
      box.innerHTML = `<p class="note">This ${t.noun} could not load (${esc(e.message)}).</p><p><button type="button" class="more" lang="en">Try again</button></p>`;
      box.querySelector("button").addEventListener("click", () => r.draw(mark));
    }

    r.draw = async (mark) => {
      try { await load(); } catch (e) { if (!box.dataset[t.drawn]) failed(e, mark); return; }
      const at = settle(t, r.books, r.b, r.c), { book, c } = at;
      r.b = book.id; r.c = c;
      if (at.moved && host.isOpen(t.view)) host.setHash(r.name(mark));
      const key = r.key();
      bookSel.value = String(book.id);
      if (chSel) {
        if (chSel.dataset[t.menuOf] !== String(book.id)) { chSel.innerHTML = t.chapterMenu(book.entry); chSel.dataset[t.menuOf] = String(book.id); }
        chSel.value = String(c);
      }
      if (t.heading) $(r.titleId).textContent = t.heading(book.entry, c);
      if (host.isOpen(t.view)) document.title = t.docTitle(book.entry, c);
      setNav("Prev", step(r.books, r.b, c, -1));
      setNav("Next", step(r.books, r.b, c, 1));
      if (t.keepsPlace && mark) r.sec = String(mark);
      save();
      // a generated page has its text before this runs, and a word may have been tapped in it already
      if (box.dataset[t.drawn] !== key || mark) host.closePop();
      if (box.dataset[t.drawn] !== key) {
        host.closeBreakdown();
        box.dataset[t.drawn] = "";
        box.innerHTML = `<p class="note">Loading…</p>`;
        let data, extra;
        try { [data, extra] = await Promise.all([file(t.file(book.id, c)), host.prepare(t.text)]); }
        catch (e) { if (r.b === book.id && r.c === c) failed(e, mark); return; }
        if (r.b !== book.id || r.c !== c) return; // moved on meanwhile
        if (t.headingWith) $(r.titleId).textContent = t.headingWith(book.entry, c, data);
        if (t.jump) {
          $(t.jump.id).innerHTML = t.jump.options(data);
          if (t.jump.hidden) $(t.jump.id).hidden = t.jump.hidden(data);
        }
        box.innerHTML = t.html(book, c, data, extra);
        box.dataset[t.drawn] = key;
      }
      host.drawn(r);
      box.querySelectorAll(".v.hl").forEach((el) => el.classList.remove("hl"));
      const el = mark && document.getElementById(t.markId + mark);
      if (!el) return;
      if (t.highlight) el.classList.add("hl");
      const go = () => el.scrollIntoView({ block: t.highlight ? "center" : "start" });
      go();
      onceFontsArrive(() => { if (el.isConnected && host.isOpen(t.view)) go(); });
      if (t.jump) showInJump(el);
    };
    // the jump menu follows the place opened: the heading it is, or the last one before it
    function showInJump(el) {
      const { id, target } = t.jump;
      while (el && !(el.id && el.id.startsWith(target))) el = el.previousElementSibling;
      if (el) $(id).value = el.id.slice(target.length);
    }

    function open(b, c, sec) {
      r.b = b; r.c = c; r.sec = sec || "";
      host.setHash(r.name(), true);
      r.draw();
      window.scrollTo({ top: 0 });
    }
    r.go = (delta) => { const to = r.books && step(r.books, r.b, r.c, delta); if (to) open(to.b, to.c); };
    // an address of this text: take its place and return the mark, for the app to show the view
    r.openRoute = (name) => {
      const at = placeOf(t, name);
      if (at.b !== undefined) { if (String(at.b) !== String(r.b)) r.sec = ""; r.b = at.b; }
      if (at.c !== undefined) r.c = at.c;
      // the chapter's own address replaces an old one-page link (#bible-lc-1-28)
      if (at.c !== undefined || t.flat || (t.text === "bible" && (r.books || at.b))) host.setHash(r.name(at.mark));
      return at.mark === undefined ? undefined : +at.mark;
    };
    // where a lookup was opened from, for its "Back to" link
    r.here = (v) => ({ r, b: r.b, c: r.c, mark: t.returnsToMark && v ? v.id.slice(1) : "", y: window.scrollY });
    r.backHTML = (h) => {
      const book = r.books && findBook(r.books, h.b);
      return book ? `<div class="backbar"><a class="backlink" data-back href="${esc(S.routeURL(nameOf(t, h.b, h.c, h.mark)))}">‹ Back to ${esc(t.backTo(book, h.c, h.mark))}</a></div>` : "";
    };
    r.back = (h) => { r.b = h.b; r.c = h.c; host.setHash(r.name(), true); };

    bookSel.addEventListener("change", async () => { const v = bookSel.value; await load(); const book = findBook(r.books, v); open(book.id, book.chs[0]); });
    if (chSel) chSel.addEventListener("change", () => open(r.b, +chSel.value));
    // the foot's Previous and Next are links: an ordinary click stays in the page, a modified one opens a tab
    for (const [which, delta] of [["Prev", -1], ["Next", 1]]) for (const id of [which, which + "2"])
      $(t.p + id).addEventListener("click", (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button > 0) return; ev.preventDefault(); r.go(delta); });
    if (t.jump) $(t.jump.id).addEventListener("change", () => {
      const el = document.getElementById(t.jump.target + $(t.jump.id).value);
      if (!el) return;
      el.scrollIntoView({ block: "start" });
      let v = el.nextElementSibling;
      while (v && !(v.classList.contains("v") && v.id)) v = v.nextElementSibling;
      if (v) r.keepPlace(v.id.slice(1));
    });
    return r;
  }

  // The fonts may still be on their way when a place is opened. When they arrive, lines above it wrap
  // differently and push it down the page. So go to it again then, unless the reader has moved meanwhile.
  function onceFontsArrive(go) {
    const fonts = document.fonts;
    if (!fonts || fonts.status !== "loading") return;
    const moves = ["wheel", "touchstart", "pointerdown", "keydown"];
    let moved = false;
    const note = () => (moved = true);
    moves.forEach((m) => window.addEventListener(m, note, true));
    fonts.ready.then(() => {
      moves.forEach((m) => window.removeEventListener(m, note, true));
      if (!moved) go();
    });
  }

  root.VerbaReader = { TEXTS, create, nameOf, placeOf, step, settle };
  if (typeof module !== "undefined") module.exports = root.VerbaReader;
})(typeof window !== "undefined" ? window : globalThis);
