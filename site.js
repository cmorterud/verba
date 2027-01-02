// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Shared by the page (app.js) and the page generator (tools/site/build.js), so the two agree on
// every address and on how a chapter is drawn: the generator writes the same HTML the page
// would, and the page can keep it instead of drawing it again.
//
// Addresses. Every view has a "route name" (the part after # in the old one-page links):
//   bible-lc-1, bible-lc-1-28   -> bible/lc/1/, bible/lc/1/#v28
//   conf-1, conf-1-5            -> confessions/1/, confessions/1/#s5
//   summa-ia-2, summa-ia-2-3    -> summa/ia/2/, summa/ia/2/#a3 (question 0 is a part's prologue)
//   prayer-ave-maria-3          -> prayers/ave-maria/#l3 (its third line)
//   scg-1-13, scg-1-13-4        -> scg/1/13/, scg/1/13/#p4 (Contra Gentiles book, chapter, paragraph)
//   talk-pater-2-3              -> talks/pater/2/#p3 (Aquinas's talk on a prayer, its part, paragraph)
//   word/<slug>/                -> the dictionary lookup of <slug> (a generated word page)
//   anything else (gratia, declensions-3, endings-ibus, bible-check) -> ./#name
// Addresses are relative to the site's root, which every page names in <base href>.
(function (root) {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slugWord = (q) => String(q).replace(/[æÆ]/g, "ae").replace(/[œŒ]/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // The prayers by name: a lookup ("prayer book") must not be taken for one. tests/reader.test.js keeps this the list in prayers/index.json.
  const PRAYERS = ["sign-of-the-cross", "gloria-patri", "pater-noster", "ave-maria", "angelus", "salve-regina", "apostles-creed", "confiteor", "nicene-creed", "te-deum", "veni-creator", "pange-lingua", "adoro-te"];
  const PRAYER_ROUTE = new RegExp(`^prayer-(${PRAYERS.join("|")})(?:-(\\d+))?$`);
  // Aquinas's talks: each talk, and the prayer it is about (null: it isn't about a prayer)
  const TALKS = { ave: "ave-maria", pater: "pater-noster", creed: "apostles-creed", precepts: null };
  const TALK_ROUTE = new RegExp(`^talk-(${Object.keys(TALKS).join("|")})-(\\d+)(?:-(\\d+))?$`);

  function routeURL(name) {
    let m;
    if ((m = /^bible-([0-9a-z]+)-(\d+)(?:-(\d+))?$/.exec(name))) return `bible/${m[1]}/${m[2]}/` + (m[3] ? "#v" + m[3] : "");
    if ((m = /^conf-(\d+)(?:-(\d+))?$/.exec(name))) return `confessions/${m[1]}/` + (m[2] ? "#s" + m[2] : "");
    if ((m = /^summa-([a-z]+)-(\d+)(?:-(\d+))?$/.exec(name))) return `summa/${m[1]}/${m[2]}/` + (m[3] ? "#a" + m[3] : "");
    if ((m = PRAYER_ROUTE.exec(name))) return `prayers/${m[1]}/` + (m[2] ? "#l" + m[2] : "");
    if ((m = /^scg-([1-4])-(\d+)(?:-(\d+))?$/.exec(name))) return `scg/${m[1]}/${m[2]}/` + (m[3] ? "#p" + m[3] : "");
    if ((m = TALK_ROUTE.exec(name))) return `talks/${m[1]}/${m[2]}/` + (m[3] ? "#p" + m[3] : "");
    return name ? "./#" + name : "./";
  }
  // rel: the path below the site root ("", "index.html", "bible/lc/1/"); hash: location.hash.
  // Returns the route name, or null for a page the app does not draw itself (e.g. the list of books).
  function parseRoute(rel, hash) {
    rel = rel.replace(/^\/+/, "");
    // a mistyped or cut-off link can hold a "%" that decodes to nothing: read it as it stands
    let h = (hash || "").replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) {}
    let m;
    if (rel === "" || rel === "index.html") return h;
    if ((m = /^bible\/([0-9a-z]+)\/(\d+)\/(?:index\.html)?$/.exec(rel))) {
      const v = /^v(\d+)$/.exec(h);
      return `bible-${m[1]}-${m[2]}` + (v ? "-" + v[1] : "");
    }
    if ((m = /^confessions\/(\d+)\/(?:index\.html)?$/.exec(rel))) {
      const s = /^s(\d+)$/.exec(h);
      return `conf-${m[1]}` + (s ? "-" + s[1] : "");
    }
    if ((m = /^summa\/([a-z]+)\/(\d+)\/(?:index\.html)?$/.exec(rel))) {
      const a = /^a(\d+)$/.exec(h);
      return `summa-${m[1]}-${m[2]}` + (a ? "-" + a[1] : "");
    }
    if ((m = /^scg\/([1-4])\/(\d+)\/(?:index\.html)?$/.exec(rel))) {
      const p = /^p(\d+)$/.exec(h);
      return `scg-${m[1]}-${m[2]}` + (p ? "-" + p[1] : "");
    }
    if ((m = /^prayers\/([a-z-]+)\/(?:index\.html)?$/.exec(rel)) && PRAYERS.includes(m[1])) {
      const l = /^l(\d+)$/.exec(h);
      return `prayer-${m[1]}` + (l ? "-" + l[1] : "");
    }
    if ((m = /^talks\/([a-z]+)\/(\d+)\/(?:index\.html)?$/.exec(rel)) && Object.keys(TALKS).includes(m[1])) {
      const p = /^p(\d+)$/.exec(h);
      return `talk-${m[1]}-${m[2]}` + (p ? "-" + p[1] : "");
    }
    if ((m = /^word\/([a-z0-9-]+)\/(?:index\.html)?$/.exec(rel))) return m[1];
    return null;
  }

  // Vulgate (Greek) psalm numbers -> Hebrew numbering used by most English Bibles
  function psalmHebrew(n) {
    if (n <= 8 || n >= 148) return String(n);
    if (n === 9) return "9–10";
    if (n <= 112) return String(n + 1);
    if (n === 113) return "114–115";
    if (n <= 115) return "116";
    if (n <= 145) return String(n + 1);
    return "147";
  }
  function chapterTitle(b, c) {
    if (b.id !== "ps") return b.en + " " + c;
    const h = psalmHebrew(c);
    return "Psalm " + c + (h !== String(c) ? " (" + h + ")" : "");
  }

  // One verse or section of text as tappable words. Markup in the text: <label>, / line break
  // in poetry, \ paragraph break, [ ... ] poetry.
  function verseHTML(norm, text, inPoem, unknown) {
    let out = "", poem = inPoem;
    const re = /(<[^>]+>)|([\p{L}]+)|(\/)|(\\)|(\[)|(\])|([^\p{L}<\/\\\[\]]+)/gu;
    let m;
    while ((m = re.exec(text))) {
      if (m[1]) out += `<span class="lbl">${esc(m[1].slice(1, -1))}</span>`;
      else if (m[2]) out += `<span class="w${unknown && unknown.has(norm(m[2])) ? " unk" : ""}">${esc(m[2])}</span>`;
      else if (m[3]) out += poem ? "<br>" : " ";
      else if (m[4]) out += `<span class="pb"></span>`;
      else if (m[5]) poem = true;
      else if (m[6]) poem = false;
      else out += esc(m[7]);
    }
    return [out, poem];
  }
  // The English of a verse, section or paragraph, under its Latin and out of sight until its "English" button is
  // pressed (app.js). The generator puts it in the page, for search engines to read; the app fetches it when asked.
  // "until-found": the browser's own page search, or a link from a search result to these words, opens it.
  const englishHTML = (t) => (t ? `<p class="entr" lang="en" hidden="until-found">${esc(t)}</p>` : "");

  // en, here and below: the chapter's English by data-k (bible/en/ and so on), or nothing
  function chapterHTML(norm, bookId, c, verses, unknown, en = {}) {
    let poem = false;
    return (verses || []).map(([v, t]) => {
      const [h, p] = verseHTML(norm, t, poem, unknown);
      const cls = poem || /\[/.test(t) ? " poem" : "";
      poem = p;
      const lead = h.match(/^(<span class="lbl">[^<]*<\/span>)+/);
      const lbl = lead ? lead[0] : "";
      return `<p class="v${cls}" id="v${v}" data-k="${c}:${v}">${lbl}<a class="vn" href="${routeURL(`bible-${bookId}-${c}-${v}`)}" title="Link to this verse">${v}</a>${h.slice(lbl.length)}</p>` + englishHTML(en[`${c}:${v}`]);
    }).join("");
  }
  function confHTML(norm, data, en = {}) {
    const sum = data.summary ? `<p class="rsum" data-k="sum">${verseHTML(norm, data.summary, false)[0]}</p>` : "";
    return sum + data.caps.map((cap) => {
      const hd = `<h2 class="chhd" id="ccap-${cap.n}">Caput ${esc(cap.rom)}</h2>` + (cap.title ? `<p class="chsub" data-k="t${cap.n}">${verseHTML(norm, cap.title, false)[0]}</p>` : "");
      const body = cap.secs.map(([s, t]) => `<p class="v" id="s${s}" data-k="${s}"><a class="vn" href="${routeURL(`conf-${data.id}-${s}`)}" title="Link to this section">${s}</a>${verseHTML(norm, t, false)[0]}</p>` + englishHTML(en[s])).join("");
      return hd + body;
    }).join("");
  }
  // ---------- the prayers ----------
  // prayers/index.json lists them; prayers/<id>.json holds one: a line about it, a note on its English if
  // it needs one, and its lines ([n, text]). tools/prayers/build.py makes these files.
  const PRAYER_KINDS = [["everyday", "Short, everyday prayers"], ["longer", "Longer prayers"], ["hymn", "Hymns"]];
  const prayerHeading = (p) => `${p.la} (${p.en})`;
  const prayerOptions = (list) => PRAYER_KINDS.map(([kind, label]) =>
    `<optgroup label="${label}">${list.filter((p) => p.kind === kind).map((p) => `<option value="${p.id}">${esc(prayerHeading(p))}</option>`).join("")}</optgroup>`).join("");
  function prayerHTML(norm, d, en = {}) {
    const talk = Object.keys(TALKS).find((t) => TALKS[t] === d.id);
    return `<p class="pabout" lang="en">${esc(d.about)}</p>` + d.lines.map(([n, t]) =>
      `<p class="v${/\[/.test(t) ? " poem" : ""}" id="l${n}" data-k="${n}"><a class="vn" href="${routeURL(`prayer-${d.id}-${n}`)}" title="Link to this line">${n}</a>${verseHTML(norm, t, false)[0]}</p>` + englishHTML(en[n])).join("") +
      (d.english ? `<p class="pabout" lang="en"><b>About the English.</b> ${esc(d.english)}</p>` : "") +
      (talk ? `<p class="pabout" lang="en"><a href="${routeURL(`talk-${talk}-1`)}">Read what Thomas Aquinas said about this prayer</a>. He explains it phrase by phrase, in Latin.</p>` : "");
  }

  // ---------- Summa Theologiae ----------
  // summa/index.json lists the parts and their questions ([n, title, articles]); summa/<part>/<q>.json
  // holds a question: title, intro (prologue) and articles, each a list of [section, text], the
  // section being o1, o2 ... (objections), sc (sed contra), r (respondeo), ad1, ad2 ... (replies).
  const SUMMA_AB = { ia: "Ia", iaiiae: "Ia-IIae", iiaiiae: "IIa-IIae", iiia: "IIIa", suppl: "Suppl." };
  function summaLabel(key) {
    const m = /^([a-z]+)(\d*)/.exec(key);
    if (m[1] === "o") return "Obj. " + m[2];
    if (m[1] === "sc") return m[2] ? "Sed contra " + m[2] : "Sed contra";
    if (m[1] === "r") return "Resp.";
    if (m[1] === "ad") return "Ad " + m[2];
    return key;
  }
  const summaHasEnglish = (partId) => partId !== "suppl"; // (the Supplement has no English yet)
  const short = (t, n) => (t.length > n ? t.slice(0, n) + "…" : t);
  const summaHeading = (part, q, title) => (SUMMA_AB[part.id] || part.id) + (q ? `, q. ${q}${title ? ": " + title : ""}` : ", Prologus");
  const summaPartOptions = (idx) => idx.parts.map((p) => `<option value="${p.id}">${esc(p.la)} (${esc(SUMMA_AB[p.id] || p.id)})</option>`).join("");
  const summaQOptions = (part) => part.qs.map(([n, t]) => `<option value="${n}">${n ? "Q. " + n + " — " + esc(short(t, 48)) : "Prologus"}</option>`).join("");
  const summaArtOptions = (d) => d.arts.map((a) => `<option value="${a.n}">Art. ${a.n}${a.title ? " — " + esc(short(a.title, 48)) : ""}</option>`).join("");
  function summaHTML(norm, partId, q, d, en = {}) {
    const intro = d.intro ? `<p class="v" data-k="i">${verseHTML(norm, d.intro, false)[0]}</p>` + englishHTML(en.i) : "";
    return intro + d.arts.map((a) => {
      const hd = `<h2 class="chhd" id="a${a.n}">Articulus ${a.n}</h2>` + (a.title ? `<p class="chsub">${esc(a.title)}</p>` : "");
      const body = a.secs.map(([key, t]) => `<p class="v" data-k="a${a.n}.${esc(key)}"><a class="vn slbl" href="${routeURL(`summa-${partId}-${q}-${a.n}`)}" title="Link to this article">${summaLabel(key)}</a>${verseHTML(norm, t, false)[0]}</p>` + englishHTML(en[`a${a.n}.${key}`])).join("");
      return hd + body;
    }).join("");
  }

  // ---------- Summa contra Gentiles ----------
  // scg/index.json lists the books and their chapters ([n, title, paragraphs, n2?], n2 where the
  // Leonine prints two chapters as one); scg/<book>/<ch>.json holds a chapter: title, motto (the
  // verse under a book's first chapter) and paragraphs. tools/aquinas/scg.py makes these files.
  const ROMAN4 = ["", "I", "II", "III", "IV"];
  const scgChLabel = (c) => (c[3] ? c[0] + "–" + c[3] : String(c[0]));
  const scgHeading = (book, entry, title) => `Liber ${ROMAN4[book.n]}, cap. ${scgChLabel(entry)}${title ? ": " + title : ""}`;
  const scgBookOptions = (idx) => idx.books.map((b) => `<option value="${b.n}">${esc(b.la)} (${ROMAN4[b.n]})</option>`).join("");
  const scgChOptions = (book) => book.chs.map((c) => `<option value="${c[0]}">Cap. ${scgChLabel(c)}${c[1] ? " — " + esc(short(c[1], 48)) : ""}</option>`).join("");
  function scgHTML(norm, bookN, ch, d) {
    const motto = d.motto ? `<p class="chsub"><i>${esc(d.motto)}</i></p>` : "";
    return motto + d.paras.map((t, k) => `<p class="v" data-k="p${k + 1}" id="p${k + 1}"><a class="vn" href="${routeURL(`scg-${bookN}-${ch}-${k + 1}`)}" title="Link to this paragraph">${k + 1}</a>${verseHTML(norm, t, false)[0]}</p>`).join("");
  }

  // ---------- Aquinas's talks on the prayers and the Ten Commandments ----------
  // talks/index.json lists the talks (en: "the Hail Mary"; prayer: its page under prayers/, if it is about one) and their
  // parts ([n, label, title, paragraphs]); talks/<talk>/<n>.json holds a part: label (the heading the
  // book prints), title (the words it explains) and paragraphs. An opening can have neither. tools/talks/build.py makes them.
  const talkHeading = (talk, [n, label]) => `Aquinas on ${talk.en}` + (talk.chs.length > 1 ? ": " + (label ? label.replace(/\.$/, "") : "the opening") : "");
  const talkOptions = (idx) => idx.talks.map((t) => `<option value="${t.id}">${esc(t.en[0].toUpperCase() + t.en.slice(1))} (${esc(t.la)})</option>`).join("");
  const talkPartOptions = (talk) => talk.chs.map(([n, label, title]) => `<option value="${n}">${esc(label && title ? label.replace(/\.$/, "") + " — " + short(title, 48) : label.replace(/\.$/, "") || short(title, 60) || "The opening")}</option>`).join("");
  function talkHTML(norm, talkId, n, d) {
    return (d.title ? `<p class="chsub" data-k="t">${verseHTML(norm, d.title, false)[0]}</p>` : "") +
      d.paras.map((t, k) => `<p class="v" data-k="p${k + 1}" id="p${k + 1}"><a class="vn" href="${routeURL(`talk-${talkId}-${n}-${k + 1}`)}" title="Link to this paragraph">${k + 1}</a>${verseHTML(norm, t, false)[0]}</p>`).join("") +
      (TALKS[talkId] ? `<p class="pabout" lang="en"><a href="${routeURL("prayer-" + TALKS[talkId])}">Read the prayer itself</a>, in Latin and English.</p>` : "");
  }

  const confTitle = (b) => "Confessions, " + b.en + " (" + b.la + ")";
  // the browser tab title of each kind of page (the generator writes the same ones)
  const title = {
    home: "Verba: Latin dictionary",
    bible: (b, c) => chapterTitle(b, c) + " in Latin and English (Vulgate, Douay-Rheims) | Verba",
    conf: (b) => "Augustine's Confessions, " + b.en + " in Latin and English | Verba",
    prayer: (p) => prayerHeading(p) + " in Latin and English | Verba",
    word: (q) => q + ": Latin meaning and grammar | Verba",
    summa: (part, q, title) => "Summa Theologiae " + summaHeading(part, q) + (summaHasEnglish(part.id) ? " in Latin and English" : " in Latin") + (q && title ? ": " + title : "") + " | Verba",
    scg: (book, entry, title) => "Summa contra Gentiles " + scgHeading(book, entry, title) + " | Verba",
    talk: (talk, part) => talkHeading(talk, part) + ", in Latin | Verba",
  };
  // the readers' menus
  const bookOptions = (books) => [["OT", "Old Testament"], ["NT", "New Testament"]].map(([t, label]) =>
    `<optgroup label="${label}">${books.filter((b) => b.testament === t).map((b) => `<option value="${b.id}">${esc(b.en)} (${esc(b.la)})</option>`).join("")}</optgroup>`).join("");
  const chapterOptions = (b) => Array.from({ length: b.chapters }, (_, i) => `<option value="${i + 1}">${b.id === "ps" ? "Psalm" : "Chapter"} ${i + 1}</option>`).join("");
  const confBookOptions = (books) => books.map((b) => `<option value="${b.id}">${esc(b.en)} (${esc(b.la)})</option>`).join("");
  function confCapOptions(data) {
    return data.caps.map((cap) => {
      const label = "Caput " + cap.rom + (cap.title ? " — " + (cap.title.length > 52 ? cap.title.slice(0, 52) + "…" : cap.title) : "");
      return `<option value="${cap.n}">${esc(label)}</option>`;
    }).join("");
  }

  root.VerbaSite = { esc, slugWord, routeURL, parseRoute, psalmHebrew, chapterTitle, verseHTML, englishHTML, chapterHTML, confHTML, bookOptions, chapterOptions, confBookOptions, confCapOptions, confTitle, title,
    PRAYERS, PRAYER_ROUTE, PRAYER_KINDS, prayerHeading, prayerOptions, prayerHTML,
    SUMMA_AB, summaLabel, summaHasEnglish, summaHeading, summaPartOptions, summaQOptions, summaArtOptions, summaHTML,
    ROMAN4, scgChLabel, scgHeading, scgBookOptions, scgChOptions, scgHTML,
    TALKS, talkHeading, talkOptions, talkPartOptions, talkHTML };
  if (typeof module !== "undefined") module.exports = root.VerbaSite;
})(typeof window !== "undefined" ? window : globalThis);
