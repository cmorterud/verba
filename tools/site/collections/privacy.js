// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The privacy page, at privacy/. Keep it true: what the visit counter is told is decided in
// visits.js, and what stays in the browser is whatever the scripts put in localStorage.
"use strict";

const BODY = `<div class="prose">
<p class="lead"><b>The words you type stay in your browser.</b> There are no accounts, no ads and no cookies.</p>
<h2 class="lh">What stays on your device</h2>
<ul>
<li>The words you type in the dictionary.</li>
<li>The words you save, and your flashcard progress.</li>
<li>Your place in each text, the chapters you have read, and settings like colors.</li>
</ul>
<p>To erase all of it, clear this site's data in your browser's settings.</p>
<h2 class="lh">What is counted</h2>
<p>Verba counts visits, to see which pages people use. For example: “John 1 was opened 12 times today.”</p>
<p>A service called GoatCounter does the counting. It is told:</p>
<ul>
<li>which page you opened (a word's own page, like <a href="word/amo/">amo</a>, counts as a page)</li>
<li>which other website sent you here, if one did</li>
<li>your browser, your type of device, its screen width and its language</li>
<li>roughly where you are, such as your country.</li>
</ul>
<p>It is <b>not</b> told what you type. It sets no cookies. If you block it, Verba still works.</p>
<h2 class="lh">Who else sees your visit</h2>
<p>Your internet connection has a number, called an IP address. Every website needs it to send you a page. These companies see it when you use Verba:</p>
<ul>
<li><b>GitHub</b> sends you the pages. It <a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">keeps IP addresses for security</a>.</li>
<li><b>Cloudflare</b> sends you the photos of printed pages, when you open one.</li>
<li><b>GoatCounter</b> counts your visit. It <a href="https://www.goatcounter.com/help/privacy">says it doesn't store your IP address</a>. It remembers it for up to 8 hours, so one visit isn't counted twice.</li>
</ul>
<h2 class="lh">Questions</h2>
<p>Email <a href="mailto:contact@verbalatin.org">contact@verbalatin.org</a>.</p>
<p class="note">Last changed: December 23, 2026.</p>
</div>`;

module.exports = {
  name: "privacy",
  order: 90,
  *pages(ctx) {
    yield {
      path: "privacy/",
      priority: 0.2,
      html: ctx.page.list({
        path: "privacy/",
        title: "Privacy | Verba",
        description: "What Verba keeps, what it counts and who sees your visit. The words you type stay in your browser: no accounts, no ads, no cookies.",
        h1: "Privacy at Verba",
        body: BODY,
        jsonld: [ctx.breadcrumb([["Verba", "./"], ["Privacy", "privacy/"]])],
      }),
    };
  },
};
