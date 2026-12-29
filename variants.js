// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
//
// "another edition" in the Confessions: a small label where a later, scholarly edition (Knöll, 1896)
// has other words that change the meaning. Tapping it shows both wordings. The text itself stays as
// our book prints it. The list is written by hand, from both printed pages (variants.json).
//
// The label and its box are the Bible quotes' (quotes.js), so they hold no tappable words either.
(function (root) {
  const Q = typeof module !== "undefined" ? require("./quotes.js") : root.VerbaQuotes;
  const wordsOf = (s) => s.match(/\p{L}+/gu) || [];
  // his page in the 1962 photographic reprint, whose scan is the clearer one
  const pageURL = (page) => `https://iiif.archive.org/iiif/corpusscriptorum0033unse$${page + 40}/full/1200,/0/default.jpg`;

  // where the words stand among a section's words: every place they are found
  function find(words, sought) {
    return words.map((_, i) => i).filter((i) => sought.every((w, j) => words[i + j] === w));
  }
  // a wording, with the words the other one doesn't have marked
  function marked(esc, latin, other) {
    const has = new Set(wordsOf(other.toLowerCase()));
    return latin.split(/(\p{L}+)/u).map((x, i) => (i % 2 && !has.has(x.toLowerCase()) ? `<mark>${esc(x)}</mark>` : esc(x))).join("");
  }
  function panelHTML(S, v) {
    const wording = (name, [latin, english], other) =>
      `<span class="vside"><b>${name}</b> <span class="qla" lang="la">${marked(S.esc, latin, other[0])}</span> <span class="qen">“${S.esc(english)}”</span></span>`;
    return `<b class="qhd">Another edition has different words here</b>` +
      wording("Our book (1837)", v.ours, v.his) + wording("Knöll’s edition (1896)", v.his, v.ours) +
      `<span class="qnote">${S.esc(v.who)}` + (v.english ? " The English for this section matches his wording, not ours." : "") + `</span>` +
      `<details><summary>Why are they different?</summary>` +
      `<span>Augustine wrote this book around the year 400. For a thousand years, people copied it by hand. Small changes crept in, so the old copies don’t all agree.</span>` +
      `<span>Pius Knöll compared many old copies and chose the words he thought were Augustine’s. He trusted the oldest copy most. Later editors didn’t always agree with him.</span>` +
      `<span>So his wording isn’t always the right one. The English here is a rough guide, written for this site.</span></details>` +
      `<span class="qfoot"><a href="${pageURL(v.page)}">See Knöll’s page ${v.page}</a>` +
      `<button type="button" class="qclose">Close</button></span>`;
  }

  const places = new WeakMap(); // label -> its place
  let list = null;
  // The chapter a reader has just drawn. key: its book; still(): whether it is still shown.
  async function show(box, text, key, getJSON, still) {
    if (text !== "confessions") return;
    if (!list) list = getJSON("variants.json").then((d) => d.places).catch(() => { list = null; return []; });
    const here = (await list).filter((v) => v.at.split(".")[0] === key);
    if (!here.length || !still() || box.querySelector(".vref")) return;
    Q.hold(box, () => {
      for (const v of here) {
        const para = box.querySelector(`p[data-k="${v.at.split(".")[2]}"]`);
        if (!para) continue;
        const words = [...para.querySelectorAll(".w")], sought = wordsOf(v.words);
        const at = find(words.map((w) => w.textContent), sought);
        if (at.length !== 1) continue;
        const b = Q.label(box.ownerDocument, "another edition", "Another edition has different words here. Show them");
        b.classList.add("vref");
        places.set(b, v);
        Q.place(words[at[0] + sought.length - 1], b);
      }
    });
  }
  const toggle = (S, button) => Q.open(button, "Another edition’s words", () => panelHTML(S, places.get(button)));

  root.VerbaVariants = { show, toggle, panelHTML, find, wordsOf };
  if (typeof module !== "undefined") module.exports = root.VerbaVariants;
})(typeof window !== "undefined" ? window : globalThis);
