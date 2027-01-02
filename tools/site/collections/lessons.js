// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The grammar lessons: their list at lessons/ and one page each at lessons/<id>/, from tools/lessons/data.js.
// The practice questions need no script: each answer is a <details> that opens to say if it was right.
"use strict";
const LESSONS = require("../../lessons/data.js");
const Forms = require("../../lessons/forms.js"), { formsHTML } = require("../../../breakdown.js");

// a verse without the reader's markup, as a lesson quotes it
const verseText = (t) => t.replace(/<[^>]*>/g, " ").replace(/[\/\[\]]/g, "").replace(/\s+/g, " ").trim();
const letters = (t) => t.replace(/[\/\[\]]/g, "");
// the answers in an order that is the same on every build, so the right one isn't always first
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const mixed = (q) => q.options.map((text, i) => ({ text, right: i === 0 })).sort((a, b) => hash(q.ref + q.q + a.text) - hash(q.ref + q.q + b.text));
// the word asked about, marked where it stands in the Latin
function mark(esc, la, word) {
  const re = new RegExp(`(^|[^\\p{L}])(${word})(?![\\p{L}])`, "u"), shown = letters(la), m = re.exec(shown);
  if (!m) throw new Error(`lessons: no word “${word}” in “${la}”`);
  const at = m.index + m[1].length;
  return esc(shown.slice(0, at)) + `<mark>${esc(word)}</mark>` + esc(shown.slice(at + word.length));
}

// the list in its groups: a lesson with a part opens a new one
function groups() {
  const out = [];
  LESSONS.forEach((l, i) => {
    if (l.part) out.push({ part: l.part, first: i + 1, lessons: [] });
    out[out.length - 1].lessons.push(l);
  });
  return out;
}

// the words' endings and what each tells: open in an answer, one tap away under an example
// the first "3rd declension" or "3rd conjugation" links to the lesson on that word, except there
const endings = (rows, l) => (rows.length ? `<div class="lends">${formsHTML(rows, (t, key) => (l.id === key + "s" ? t : `<a href="lessons/${key}s/">${t}</a>`))}</div>` : "");
const shown = (rows, l) => (rows.length ? `<details class="lmore"><summary>Show the endings</summary>${endings(rows, l)}</details>` : "");

function body(ctx, l, n, books) {
  const { esc, S } = ctx;
  // "jo-3-16" -> a link to that verse, "John 3:16"
  const cite = (ref) => {
    const [b, c, v] = ref.split("-");
    return `<a href="bible/${b}/${c}/#v${v}">${esc(S.chapterTitle(books.get(b), +c))}:${v}</a>`;
  };
  const prev = LESSONS[n - 1], next = LESSONS[n + 1];
  const table = l.table ? `<table class="ltab"><thead><tr>${l.table.head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${l.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
  const questions = l.ask.map((q, i) => `<li class="lq">
<p class="lla" lang="la">${mark(esc, q.la, q.word)}</p>
<p class="note lwords">${q.words.map(([la, en]) => `<span><i lang="la">${esc(la)}</i>: ${esc(en)}</span>`).join(" · ")}</p>
<p class="lask"><b>${q.q}</b></p>
${mixed(q).map((o) => `<details class="lans"><summary><span>${o.text}</span></summary>${o.right ? `<p class="lyes"><b>✓ Yes.</b> ${q.why}<br><span class="note">In English: “${esc(q.en)}”</span></p>${endings(Forms.answer(l, q), l)}` : `<p class="lno"><b>✗ Not this one.</b> Try another answer.</p>`}</details>`).join("\n")}
<p class="note">From ${cite(q.ref)}.</p>
</li>`).join("\n");
  const html = `<div class="prose lesson">
<p class="note"><a href="lessons/">All lessons</a> · Lesson ${n + 1} of ${LESSONS.length}</p>
<p class="lead"><b>${l.point}</b></p>
${l.say.map((p) => `<p>${p}</p>`).join("\n")}
${table}
<h2 class="lh">See it in real verses</h2>
<ul>${l.eg.map(([ref, la, en, is]) => `<li><i lang="la">${esc(letters(la))}</i><br>“${esc(en)}” <span class="note">${cite(ref)}</span>${shown(Forms.example([ref, la, en, is]), l)}</li>`).join("")}</ul>
${l.more ? `<details class="lmore"><summary>More, if you want it</summary><p>${l.more}</p></details>` : ""}
<h2 class="lh">Try it</h2>
<p>Look at the marked word. The small line under the Latin tells you what the other words mean. Tap an answer to check it. A wrong answer costs nothing.</p>
<ol class="lqs">${questions}</ol>
<p class="lnav">${prev ? `<a href="lessons/${prev.id}/">‹ ${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a href="lessons/${next.id}/">Next: ${esc(next.title)} ›</a>` : `<a href="lessons/">Back to all lessons</a>`}</p>
<p class="note">An AI model (Claude) wrote this lesson. No Latin teacher has checked it, so it can be wrong. The Latin is from the Bible on this site, and the English here is the lesson’s own.</p>
</div>`;
  // an ending, -um, never breaks after its hyphen
  return html.replace(/<(b|i)>(-\p{L}+)<\/\1>/gu, '<$1 class="nb">$2</$1>');
}

module.exports = {
  name: "lessons",
  order: 30,
  verseText,
  *pages(ctx) {
    const { esc, readJSON, page, breadcrumb } = ctx;
    const books = new Map(readJSON("bible/books.json").map((b) => [b.id, b]));
    const crumbs = [["Verba", "./"], ["Grammar lessons", "lessons/"]];
    yield {
      path: "lessons/",
      priority: 0.8,
      html: page.list({
        path: "lessons/",
        tab: "decl",
        title: "Latin grammar lessons with practice questions | Verba",
        description: `${LESSONS.length} short Latin grammar lessons for beginners, each with practice questions from real verses of the Latin Bible.`,
        h1: "Grammar lessons",
        body: `<div class="prose lesson">
<p class="lead"><b>${LESSONS.length} short lessons. Each one teaches one thing.</b></p>
<p>You need no Latin to start. Begin with lesson 1 and go in order. You don’t have to learn the words by heart. Read the point, look at the examples, then answer a few questions about real verses.</p>
${groups().map((g) => `<h2 class="lh">${esc(g.part)}</h2>\n<ol class="llist" start="${g.first}">${g.lessons.map((l) => `<li><a href="lessons/${l.id}/">${esc(l.title)}</a><br><span class="note">${esc(l.gives)}</span></li>`).join("")}</ol>`).join("\n")}
<p class="note">An AI model (Claude) wrote these lessons. No Latin teacher has checked them.</p>
</div>`,
        jsonld: [breadcrumb(crumbs)],
      }),
    };
    for (let n = 0; n < LESSONS.length; n++) {
      const l = LESSONS[n], p = `lessons/${l.id}/`;
      yield {
        path: p,
        priority: 0.7,
        html: page.list({
          path: p,
          tab: "decl",
          title: `${l.title}: a Latin lesson with practice | Verba`,
          description: `${l.gives} A short Latin grammar lesson with practice questions from the Latin Bible.`,
          h1: l.title,
          body: body(ctx, l, n, books),
          jsonld: [breadcrumb([...crumbs, [l.title, p]])],
        }),
      };
    }
  },
};
