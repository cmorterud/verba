// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Shared by the page (app.js) and the page generator (tools/site/build.js), so the two agree on
// every address and on how a chapter is drawn: the generator writes the same HTML the page
// would, and the page can keep it instead of drawing it again.
//
// Addresses. Every view has a "route name" (the part after # in the old one-page links):
//   bible-lc-1, bible-lc-1-28   -> bible/lc/1/, bible/lc/1/#v28
//   conf-1, conf-1-5            -> confessions/1/, confessions/1/#s5
//   word/<slug>/                -> the dictionary lookup of <slug> (a generated word page)
//   anything else (gratia, declensions-3, endings-ibus, bible-check) -> ./#name
// Addresses are relative to the site's root, which every page names in <base href>.
(function (root) {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slugWord = (q) => String(q).replace(/[æÆ]/g, "ae").replace(/[œŒ]/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  function routeURL(name) {
    let m;
    if ((m = /^bible-([0-9a-z]+)-(\d+)(?:-(\d+))?$/.exec(name))) return `bible/${m[1]}/${m[2]}/` + (m[3] ? "#v" + m[3] : "");
    if ((m = /^conf-(\d+)(?:-(\d+))?$/.exec(name))) return `confessions/${m[1]}/` + (m[2] ? "#s" + m[2] : "");
    return name ? "./#" + name : "./";
  }
  // rel: the path below the site root ("", "index.html", "bible/lc/1/"); hash: location.hash.
  // Returns the route name, or null for a page the app does not draw itself (e.g. the list of books).
  function parseRoute(rel, hash) {
    rel = rel.replace(/^\/+/, "");
    const h = decodeURIComponent((hash || "").replace(/^#/, ""));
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
  function chapterHTML(norm, bookId, c, verses, unknown) {
    let poem = false;
    return (verses || []).map(([v, t]) => {
      const [h, p] = verseHTML(norm, t, poem, unknown);
      const cls = poem || /\[/.test(t) ? " poem" : "";
      poem = p;
      const lead = h.match(/^(<span class="lbl">[^<]*<\/span>)+/);
      const lbl = lead ? lead[0] : "";
      return `<p class="v${cls}" id="v${v}" data-k="${c}:${v}">${lbl}<a class="vn" href="${routeURL(`bible-${bookId}-${c}-${v}`)}" title="Link to this verse">${v}</a>${h.slice(lbl.length)}</p>`;
    }).join("");
  }
  function confHTML(norm, data) {
    const sum = data.summary ? `<p class="rsum" data-k="sum">${verseHTML(norm, data.summary, false)[0]}</p>` : "";
    return sum + data.caps.map((cap) => {
      const hd = `<h2 class="chhd" id="ccap-${cap.n}">Caput ${esc(cap.rom)}</h2>` + (cap.title ? `<p class="chsub" data-k="t${cap.n}">${verseHTML(norm, cap.title, false)[0]}</p>` : "");
      const body = cap.secs.map(([s, t]) => `<p class="v" id="s${s}" data-k="${s}"><a class="vn" href="${routeURL(`conf-${data.id}-${s}`)}" title="Link to this section">${s}</a>${verseHTML(norm, t, false)[0]}</p>`).join("");
      return hd + body;
    }).join("");
  }
  const confTitle = (b) => "Confessions, " + b.en + " (" + b.la + ")";
  // the browser tab title of each kind of page (the generator writes the same ones)
  const title = {
    home: "Verba: Latin dictionary",
    bible: (b, c) => chapterTitle(b, c) + " in Latin (Vulgate) | Verba",
    conf: (b) => "Augustine's Confessions, " + b.en + " in Latin | Verba",
    word: (q) => q + ": Latin meaning and grammar | Verba",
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

  root.VerbaSite = { esc, slugWord, routeURL, parseRoute, psalmHebrew, chapterTitle, verseHTML, chapterHTML, confHTML, bookOptions, chapterOptions, confBookOptions, confCapOptions, confTitle, title };
  if (typeof module !== "undefined") module.exports = root.VerbaSite;
})(typeof window !== "undefined" ? window : globalThis);
