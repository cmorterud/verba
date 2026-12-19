// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Dictionary pages at word/<slug>/: the same lookup the Dictionary view shows, written out in HTML
// (lookup.js), with every table of forms filled in. One page per dictionary headword that is at
// least somewhat common, plus the inflected forms that occur most in the Bible and the Confessions
// (estis, amavit), which people look up as they read. Lists A to Z at words/ and words/<letter>/.
"use strict";

// Whitaker's frequency codes: A very common, B common, C average, D lesser; E-F uncommon/rare,
// I-N inscriptions and names. Each page is about 25 KB, and GitHub Pages allows 1 GB for the whole site.
const HEADWORD_FREQ = "ABC";
const FORM_PAGES = 3000; // the most frequent inflected forms in the texts (their tables stay on the headword's page)
const EXTRA = ["estis", "amavit", "puellarum", "senatusque", "hortatur", "optimus"]; // the main page's examples

module.exports = {
  name: "words",
  order: 30,
  *pages(ctx) {
    const { S, esc, norm, readJSON, abs, clip, page, breadcrumb } = ctx;
    const en = ctx.engine(), Lk = ctx.lookup();
    const L = require("../../../english.js");
    const words = new Map(); // slug -> { w, kind, freq }
    const add = (w, kind, freq) => { const s = S.slugWord(w); if (s && !words.has(s)) words.set(s, { w, kind, freq }); };

    for (const e of en.entries) {
      if (!e || !HEADWORD_FREQ.includes(e.f.freq) || e.derived) continue;
      const lemma = en.dictionaryForm(e).text.split(",")[0].trim();
      if (/^[A-Za-z]+$/.test(lemma)) add(lemma, "head", e.f.freq);
    }
    // forms as they occur in the texts, most frequent first
    const count = new Map();
    const tally = (t) => { for (const w of t.match(/\p{L}+/gu) || []) { if (/^\p{Lu}/u.test(w)) continue; const n = norm(w); count.set(n, (count.get(n) || 0) + 1); } };
    for (const b of readJSON("bible/books.json")) for (const ch of readJSON(`bible/${b.id}.json`).ch) for (const [, t] of ch) tally(t.replace(/<[^>]*>/g, " "));
    for (const b of readJSON("confessions/books.json")) for (const cap of readJSON(`confessions/${b.id}.json`).caps) for (const [, t] of cap.secs) tally(t);
    for (const w of EXTRA) add(w, "form");
    let forms = 0;
    for (const [w] of [...count].sort((a, b) => b[1] - a[1])) {
      if (forms >= FORM_PAGES) break;
      if (words.has(S.slugWord(w))) continue;
      add(w, "form");
      forms++;
    }

    const listed = [];
    // a page exists for a word only where its lookup is confident (the same test as in the loop below)
    const hasPage = (slug) => { const x = words.get(slug); if (!x) return false; const r = en.analyze(x.w); return r.length && Math.max(...r.map((q) => q.score)) >= 62 && !r.every((q) => q.enclitic); };
    for (const [slug, x] of words) {
      const res = en.analyze(x.w);
      // only confident lookups: a weak one would also offer "did you mean" suggestions, which the
      // dictionary looks for against a time limit, so the page and the app could differ
      if (!res.length || Math.max(...res.map((r) => r.score)) < 62 || res.every((r) => r.enclitic)) continue;
      Lk.resetChips();
      // the lookup as the Dictionary view draws it, with the tables of forms filled in (closed), so
      // a search engine sees every form; the page draws the same once its script runs
      let out = Lk.wordHTML(x.w, false);
      if (x.kind === "head") out = out.replace(/<details class="forms" data-e="(\d+)" data-w="([^"]*)"><summary>([^<]*)<\/summary><div><\/div><\/details>/g,
        (m, id, hw, sum) => `<details class="forms" data-e="${id}" data-w="${hw}" data-done="1"><summary>${sum}</summary><div>${Lk.tableHTML(Lk.entryById(+id), hw)}</div></details>`);
      const g = Lk.groupResults(res)[0], r = g.items[0];
      const hw = g.fam ? en.dictionaryForm(g.fam) : Lk.headword(r);
      const mean = Lk.cleanMean(g.fam ? g.fam.senses.map((s) => s.mean.split(";")[0]).join("; ") : r.u ? r.u.mean : r.e.mean).replace(/;\s*$/, "");
      const isHead = S.slugWord(hw.text.split(",")[0]) === slug;
      const english = isHead ? "" : L.describe(r, en).english;
      const what = hw.note ? `${hw.text} (${hw.note})` : hw.text;
      const lemma = hw.text.split(",")[0].trim();
      const d = isHead ? null : L.describe(r, en);
      const parse = d ? d.tags.map((t) => t.label).join(", ") : "";
      // what a searcher for "<word> latin" wants first: the word, that it is Latin, what it means and which form it is
      const gloss = clip(mean.split(";")[0], 40);
      const title = isHead
        ? `${x.w}: Latin for “${gloss}” | Verba`
        : `${x.w}: Latin for “${english ? clip(english, 34) : gloss}” (form of ${lemma}) | Verba`;
      const description = clip(isHead
        ? `${x.w} is a Latin word meaning “${gloss}”. ${what}: ${mean}. See every form, with the endings marked and each one's grammar explained in plain English.`
        : `${x.w} is a Latin word${english ? ` meaning “${english}”` : ""}${parse ? `: ${parse} of ${hw.text}` : `, a form of ${hw.text}`}, which means ${clip(mean, 110)}. Grammar explained in plain English, with every form of the word.`, 300);
      const lead = isHead
        ? `<p class="lead">${esc(x.w)} is a Latin word meaning “${esc(gloss)}”.</p>`
        : `<p class="lead">${esc(x.w)} is a Latin word${english ? ` meaning “${esc(english)}”` : ""}. It is ${parse ? `the ${esc(parse)}` : "a form"} of ${hasPage(S.slugWord(lemma)) ? `<a href="word/${S.slugWord(lemma)}/">${esc(lemma)}</a>` : esc(lemma)} (${esc(clip(mean.split(";")[0], 60))}).</p>`;
      const p = `word/${slug}/`;
      const letter = slug[0];
      listed.push({ slug, w: x.w, gloss: clip(mean.split(";")[0], 40), letter, head: isHead });
      yield {
        path: p,
        priority: isHead ? ("AB".includes(x.freq) ? 0.6 : 0.5) : 0.5,
        html: page.word({
          path: p,
          title,
          description,
          word: x.w,
          slug,
          h1: `“${x.w}” in Latin`,
          out: out.replace('<article class="card">', () => '<article class="card">' + lead),
          jsonld: [
            {
              "@context": "https://schema.org", "@type": "DefinedTerm",
              name: x.w, description: (isHead ? "" : `A form of ${hw.text}: `) + mean, inLanguage: "la", url: abs(p),
              inDefinedTermSet: { "@type": "DefinedTermSet", name: "Verba Latin dictionary", url: abs("words/") },
            },
            breadcrumb([["Verba", "./"], ["Dictionary", "words/"], [letter.toUpperCase(), `words/${letter}/`], [x.w, p]]),
          ],
        }),
      };
    }

    // lists A to Z
    const letters = [...new Set(listed.map((x) => x.letter))].sort();
    const az = `<p class="lch">${letters.map((l) => `<a href="words/${l}/">${l.toUpperCase()}</a>`).join(" ")}</p>`;
    yield {
      path: "words/",
      priority: 0.7,
      html: page.list({
        path: "words/", tab: "dict",
        title: "Latin dictionary A to Z | Verba",
        description: "Browse the Verba Latin dictionary from A to Z: common Latin words and the forms that occur most in the Vulgate, each with its meaning, grammar and every form.",
        h1: "Latin dictionary, A to Z",
        body: `<p class="lead">Every reasonably common word in the dictionary, and the forms that occur most often in the Vulgate and the Confessions. Any other form can be looked up in the <a href="./">dictionary</a>.</p>${az}`,
        jsonld: [breadcrumb([["Verba", "./"], ["Dictionary", "words/"]])],
      }),
    };
    for (const l of letters) {
      const items = listed.filter((x) => x.letter === l).sort((a, b) => a.slug.localeCompare(b.slug));
      yield {
        path: `words/${l}/`,
        priority: 0.6,
        html: page.list({
          path: `words/${l}/`, tab: "dict",
          title: `Latin words beginning with ${l.toUpperCase()} | Verba`,
          description: `Latin words beginning with ${l.toUpperCase()}, from ${items[0].w} to ${items[items.length - 1].w}: meanings, grammar and every form, in the Verba Latin dictionary.`,
          h1: `Latin words: ${l.toUpperCase()}`,
          body: az + `<ul class="lwords">${items.map((x) => `<li><a href="${p(x.slug)}">${esc(x.w)}</a> <i>${esc(x.head ? x.gloss : "form")}</i></li>`).join("")}</ul>`,
          jsonld: [breadcrumb([["Verba", "./"], ["Dictionary", "words/"], [l.toUpperCase(), `words/${l}/`]])],
        }),
      };
    }
    function p(slug) { return `word/${slug}/`; }
  },
};
