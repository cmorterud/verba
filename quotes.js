// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
//
// The Bible quotations in the Confessions, Aquinas's talks on the prayers and the two Summas: a small label after the quoted words
// ("Romans 10:14"). Tapping it shows the verse beside them. The list of quotations is made when
// the site is built (tools/quotes/find.js), in <text>/quotes/.
//
// The label and the verse hold no tappable words and the label holds no text (CSS draws it), so
// the words of the paragraph are counted as before (scan maps, tags, sentence breakdowns).
(function (root) {
  const TEXTS = ["confessions", "talks", "summa", "scg"];
  const files = new Map(), data = new WeakMap();
  const file = (url, getJSON, none) => {
    if (!files.has(url)) files.set(url, getJSON(url).catch(() => { files.delete(url); return none; }));
    return files.get(url);
  };

  // the verse's Latin, its quoted words marked (matched: their places among the words)
  function marked(esc, latin, matched) {
    const on = new Set(matched);
    let out = "", at = 0, n = 0, open = false;
    for (const m of latin.matchAll(/(<[^>]+>)|\p{L}+/gu)) {
      const between = latin.slice(at, m.index).replace(/[\[\]\/\\]/g, " ");
      const hit = !m[1] && on.has(n);
      if (open && !hit) { out += "</mark>"; open = false; }
      out += esc(between);
      if (hit && !open) { out += "<mark>"; open = true; }
      if (!m[1]) { out += esc(m[0]); n++; }
      at = m.index + m[0].length;
    }
    return out + (open ? "</mark>" : "") + esc(latin.slice(at).replace(/[\[\]\/\\]/g, " "));
  }

  // verse: a record of the chapter's file (tools/quotes/find.js chapterFile)
  function panelHTML(S, verse) {
    const [book, c, v, place, latin, english, matched, verbatim] = verse;
    return `<b class="qhd">${S.esc(place)}</b>` +
      `<span class="qla" lang="la">${marked(S.esc, latin, matched)}</span>` +
      (english ? `<span class="qen">${S.esc(english)}</span>` : "") +
      `<span class="qnote">The highlighted words are the ones quoted.` +
      (verbatim ? "" : " They aren’t quite the same as in the text. Writers often quoted from memory, or from an older Latin Bible.") +
      " A computer matched this verse, so it can be wrong." +
      `</span>` +
      `<span class="qfoot"><a href="${S.routeURL(`bible-${book}-${c}-${v}`)}">Read it in the Bible</a>` +
      `<button type="button" class="qclose">Close</button></span>`;
  }

  // after word `to` of the paragraph, and after the stop or comma that follows it
  function place(word, button) {
    const tail = word.nextSibling, stop = tail && tail.nodeType === 3 && /^[.,;:?!»”"’)\]]+/.exec(tail.textContent);
    if (stop) { const rest = tail.splitText(stop[0].length); rest.parentNode.insertBefore(button, rest); }
    else word.after(button);
  }
  // a label: text is what is drawn, name is what a screen reader says
  function label(doc, text, name) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "qref";
    b.dataset.l = text;
    b.setAttribute("aria-label", name);
    b.setAttribute("aria-expanded", "false");
    return b;
  }
  // the labels may push the lines down: hold what is being read where it is
  function hold(box, add) {
    const at = [...box.children].find((el) => el.getBoundingClientRect().bottom > 0), top = at && at.getBoundingClientRect().top;
    add();
    if (at && box.offsetParent && top < 0) root.scrollBy(0, at.getBoundingClientRect().top - top);
  }
  function add(box, d) {
    data.set(box, d);
    for (const [key, list] of Object.entries(d.q)) {
      const para = box.querySelector(`p[data-k="${key}"]`);
      if (!para) continue;
      const words = para.querySelectorAll(".w");
      // from the end, so that a label doesn't move the words before it
      for (const [, to, n] of [...list].sort((a, b) => b[1] - a[1])) {
        if (!words[to]) continue;
        const b = label(box.ownerDocument, d.v[n][3], `Bible quote: ${d.v[n][3]}. Show the verse`);
        b.dataset.q = n;
        place(words[to], b);
      }
    }
  }
  // The chapter a reader has just drawn. key: its file's name; still(): whether it is still shown.
  async function show(box, text, key, getJSON, still) {
    if (!TEXTS.includes(text)) return;
    const list = await file(text + "/quotes/index.json", getJSON, []);
    if (!list.includes(key)) return;
    const d = await file(`${text}/quotes/${key}.json`, getJSON, null);
    if (!d || !still() || box.querySelector(".qref[data-q]")) return;
    hold(box, () => add(box, d));
  }

  // open the verse under its label, or close it
  function close(panel) {
    const button = panel.previousElementSibling, para = panel.parentNode;
    panel.remove();
    para.normalize();
    if (button && button.classList.contains("qref")) button.setAttribute("aria-expanded", "false");
    return button;
  }
  // html(): what the box under the label shows
  function open(button, name, html) {
    const box = button.closest(".rtext"), after = button.nextElementSibling;
    if (after && after.classList.contains("qbox")) return void close(after);
    box.querySelectorAll(".qbox").forEach(close);
    const panel = box.ownerDocument.createElement("span");
    panel.className = "qbox";
    panel.lang = "en";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", name);
    panel.innerHTML = html();
    button.after(panel);
    button.setAttribute("aria-expanded", "true");
    panel.scrollIntoView({ block: "nearest" });
  }
  function toggle(S, button) {
    const verse = data.get(button.closest(".rtext")).v[button.dataset.q];
    open(button, verse[3], () => panelHTML(S, verse));
  }

  root.VerbaQuotes = { show, toggle, close, panelHTML, marked, place, label, hold, open };
  if (typeof module !== "undefined") module.exports = root.VerbaQuotes;
})(typeof window !== "undefined" ? window : globalThis);
