// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The built site in a real browser (Chromium, Firefox or WebKit, Safari's engine, through Playwright): what a reader does, done the
// way a reader does it. Each reader opens and draws its text; tapping a word opens a popup that
// reads as English and fits on the screen; the case colors, the hints and the sentence breakdown
// switch on and mark the words; the dictionary, the word list and the grammar tab work; a phone
// screen doesn't scroll sideways; and no page throws an error or asks for a file that isn't there.
// It also runs the popup's own code (popup.js popHTML) over every word of a few chapters of each text.
//
// The site is served from the build folder on this machine; nothing is fetched from the internet
// (the visit counter and the scan images are blocked), so the run is the same each time.
// .github/workflows/pages.yml runs it on pull requests after tests/check-site.js. About a minute.
//
// usage: node tools/site/build.js _site && node tests/browser.js [_site] [--browser=firefox|webkit]
//   needs Playwright and the browser: npm install --no-save playwright && npx playwright install chromium firefox webkit
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");

const { NAME, launch, PHONE, siteDir } = require("./lib/browsers");
const DIR = path.resolve(siteDir(path.join(__dirname, "..", "_site")));
if (!fs.existsSync(path.join(DIR, "index.html"))) { console.error(`no built site in ${DIR} (node tools/site/build.js ${DIR})`); process.exit(2); }

// ---------- a static server for the build folder, as GitHub Pages serves it ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".xml": "application/xml",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let f = path.join(DIR, decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (!f.startsWith(DIR)) { res.writeHead(403).end(); return; }
      try {
        if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
        const body = fs.readFileSync(f);
        res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(body);
      } catch (e) {
        res.writeHead(404, { "content-type": "text/html" }).end(fs.existsSync(path.join(DIR, "404.html")) ? fs.readFileSync(path.join(DIR, "404.html")) : "");
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

// ---------- the checks ----------
const results = [];
let browser, BASE;
// what a popup or panel must never show
const BROKEN = /\bundefined\b|\bNaN\b|\[object|“”|\bnull(?!\p{L})/u;

// a browser's complaint about something this run itself blocked (an address on the internet)
const blocked = (m) => { const u = m.location().url || ""; return /net::ERR_FAILED/.test(m.text()) || (/^https?:/.test(u) && !u.startsWith(BASE)); };

async function page(phone) {
  const ctx = await browser.newContext(phone ? PHONE : { viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  pg.phone = !!phone;
  pg.problems = [];
  pg.on("pageerror", (e) => pg.problems.push(`script error: ${e.message}`));
  pg.on("console", (m) => { if (m.type() === "error" && !blocked(m)) pg.problems.push(`console error: ${m.text()}`); });
  pg.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) pg.problems.push(`${r.status()} for ${r.url().slice(BASE.length)}`); });
  // nothing from the internet: the visit counter, scan images
  await pg.route((u) => !u.href.startsWith(BASE), (r) => r.abort());
  return pg;
}
// the dictionary is loaded (the status line says so)
async function ready(pg) {
  await pg.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
  await pg.waitForFunction(() => /Type a word|Found|result/i.test((document.getElementById("status") || {}).textContent || "") || !document.getElementById("pop").hidden || document.querySelector("#out .card"), null, { timeout: 60000 });
  await pg.waitForFunction(() => window.VerbaPopup && (() => { try { return /pbig/.test(VerbaPopup.popHTML("est", null, false)); } catch (e) { return false; } })(), null, { timeout: 60000 });
}
async function check(name, fn, opts = {}) {
  const pg = await page(opts.phone);
  const t = Date.now();
  try {
    await fn(pg);
    if (pg.problems.length) throw new Error(pg.problems.slice(0, 8).join("\n    "));
    results.push([true, name, Date.now() - t]);
  } catch (e) {
    results.push([false, name, Date.now() - t, e.message.split("\n").slice(0, 12).join("\n    ")]);
  } finally {
    await pg.context().close();
  }
}
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
const word = (pg, sel, text) => pg.locator(`${sel} .w`, { hasText: new RegExp(`^${text}$`) }).first();

async function popupOf(pg, el) {
  await (pg.phone ? el.tap() : el.click());
  await pg.waitForSelector("#pop:not([hidden]) .pbig, #pop:not([hidden]) .pg", { timeout: 15000 });
  return pg.innerText("#pop");
}
// the popup lies wholly on the screen
async function popupOnScreen(pg) {
  const box = await pg.locator("#pop").boundingBox();
  const vw = await pg.evaluate(() => document.documentElement.clientWidth);
  assert(box && box.x >= -1 && box.x + box.width <= vw + 1, `the popup runs off the screen: ${JSON.stringify(box)} on a ${vw}px screen`);
}
async function noSideScroll(pg, where) {
  const [sw, vw] = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert(sw <= vw + 1, `${where}: the page scrolls sideways (${sw}px wide on a ${vw}px screen)`);
}

// Every word of a chapter through the popup's own code and the case marks, in the page.
async function sweep(pg, sel) {
  return pg.evaluate((sel) => {
    const bad = [];
    const spans = [...document.querySelectorAll(`${sel} .w`)];
    const seen = new Set();
    for (const s of spans) {
      const w = s.textContent;
      if (seen.has(w)) continue;
      seen.add(w);
      let h;
      try { h = VerbaPopup.popHTML(w, null, true); } catch (e) { bad.push(`${w}: popup throws ${e.message}`); continue; }
      const text = h.replace(/<[^>]*>/g, " ");
      const m = /\bundefined\b|\bNaN\b|\[object|“”|\bnull\b/.exec(text);
      if (m) bad.push(`${w}: popup shows "${text.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, " ")}"`);
      if (!/class="pbig"/.test(h) && !/Not in the dictionary|Probably a name/.test(h)) bad.push(`${w}: popup has no meaning line`);
    }
    return { n: spans.length, bad };
  }, sel);
}

const READERS = [
  // [address, the text's container, a word to tap, what its popup must say, its title]
  ["bible/jo/1/", "#rText", "erat", /he\/she\/it was/, /John 1/],
  ["bible/gn/1/", "#rText", "creavit", /created/, /Genesis 1/],
  ["confessions/1/", "#cText", "magnus", /great/, /Book 1|Liber/i],
  ["prayers/te-deum/", "#pText", "laudamus", /we praise/, /Te Deum/],
  ["summa/ia/2/", "#sText", "Deum", /God/, /Question 2|Quaestio 2|q\. 2/i],
  ["talks/ave/1/", "#tText", "gratia", /grace/, /Hail Mary/],
  ["scg/1/1/", "#gText", "sapientis", /wise/, /cap\. 1\b/],
];

async function main() {
  const server = await serve();
  BASE = `http://127.0.0.1:${server.address().port}/`;
  browser = await launch();
  const t0 = Date.now();

  for (const [addr, sel, w, means, title] of READERS) {
    await check(`reader ${addr}: draws its text, and a tapped word's popup reads as English`, async (pg) => {
      await pg.goto(BASE + addr);
      await pg.waitForSelector(`${sel} .w`);
      const head = await pg.innerText(sel.replace("Text", "Title")).catch(() => "");
      assert(title.test(head) || title.test(await pg.title()), `title ${JSON.stringify(head)} / ${JSON.stringify(await pg.title())}`);
      const n = await pg.locator(`${sel} .w`).count();
      assert(n > 50, `only ${n} words drawn`);
      await ready(pg);
      const text = await popupOf(pg, word(pg, sel, w));
      assert(means.test(text), `${w}: the popup says ${JSON.stringify(text.slice(0, 300))}`);
      assert(!BROKEN.test(text), `${w}: the popup shows ${JSON.stringify(text.slice(0, 300))}`);
      assert(/Full entry/.test(text), "no link to the full entry");
      await popupOnScreen(pg);
      // closed by its button and by Escape
      await pg.click("#pop [data-popclose]");
      assert(await pg.locator("#pop").isHidden(), "the close button doesn't close the popup");
      await word(pg, sel, w).click();
      await pg.waitForSelector("#pop:not([hidden])");
      await pg.keyboard.press("Escape");
      assert(await pg.locator("#pop").isHidden(), "Escape doesn't close the popup");
      // every word of the chapter through the popup's code
      const s = await sweep(pg, sel);
      assert(!s.bad.length, `${s.bad.length} of ${s.n} words have a broken popup:\n    ${s.bad.slice(0, 10).join("\n    ")}`);
    });
  }

  await check("reader: Next and Previous go to the neighboring chapter", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    await pg.click("#rNext");
    await pg.waitForFunction(() => /\/bible\/jo\/2\/$/.test(location.pathname));
    await pg.waitForFunction(() => /John 2/.test(document.getElementById("rTitle").textContent));
    await pg.waitForSelector('#rText [data-k="2:1"]', { timeout: 10000 });
    assert(!(await pg.locator('#rText [data-k="1:1"]').count()), "John 1 is still drawn after Next");
    await pg.click("#rPrev");
    await pg.waitForFunction(() => /\/bible\/jo\/1\/$/.test(location.pathname));
    await pg.goBack();
    await pg.waitForFunction(() => /\/bible\/jo\/2\/$/.test(location.pathname));
    await pg.waitForFunction(() => document.querySelector('#rText [data-k="2:1"]'));
  });

  // The fonts are held back, so the page is first laid out without them, as it can be on any visit.
  // (When they arrive the verses above rewrap, which used to leave the verse below the middle.)
  await check("reader: a verse link (#v16) opens its chapter at that verse, also when the fonts come late", async (pg) => {
    await pg.route((u) => u.href.startsWith(BASE) && u.pathname.endsWith(".woff2"), async (r) => {
      await new Promise((done) => setTimeout(done, 1500));
      await r.continue();
    });
    await pg.goto(BASE + "bible/jo/3/#v16");
    await pg.waitForSelector("#rText #v16.hl"); // the app has gone to the verse
    await pg.evaluate(() => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))));
    // where it is, and where going to it now, with everything loaded, would put it
    const [top, right] = await pg.locator("#v16").evaluate((el) => {
      const was = el.getBoundingClientRect().top;
      el.scrollIntoView({ block: "center" });
      return [was, el.getBoundingClientRect().top];
    });
    assert(Math.abs(top - right) < 5, `John 3:16 is ${top}px from the top of the screen, not ${right}px`);
  });

  await check("case colors: the switch colors nouns by case and marks verbs; hints follow; Off clears them", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await pg.click('#vRead [data-mkmode="c"]');
    await pg.waitForSelector("#rText .w[data-k]");
    const k = async (v, i) => pg.locator(`#rText [data-k="${v}"] .w`).nth(i).getAttribute("data-k");
    // John 1:1 In principio erat verbum, et verbum erat apud Deum, et Deus erat Verbum.
    assert(await k("1:1", 1) === "ABL", `principio (after in): ${await k("1:1", 1)}`);
    assert(await k("1:1", 2) === "VERB", `erat: ${await k("1:1", 2)}`);
    assert(await k("1:1", 8) === "ACC", `Deum (after apud): ${await k("1:1", 8)}`);
    assert(await k("1:1", 10) === "NOM", `Deus: ${await k("1:1", 10)}`);
    const colored = await pg.locator("#rText .w[data-k]").count();
    const all = await pg.locator("#rText .w").count();
    assert(colored > all * 0.4, `only ${colored} of ${all} words marked`);
    // the underline color is set
    const kg = await pg.locator('#rText [data-k="1:1"] .w').nth(10).evaluate((el) => el.style.getPropertyValue("--kg"));
    assert(/var\(--k-NOM\)/.test(kg), `Deus has no nominative underline: ${kg}`);
    // John 1:9 hominem venientem: the participle has an outline and its case color; a noun has no outline
    const edge = (w) => pg.locator('#rText [data-k="1:9"] .w', { hasText: w }).first().evaluate((el) => [el.dataset.k, getComputedStyle(el.querySelector(".wt")).boxShadow]);
    const [pk, pe] = await edge("venientem"), [, ne] = await edge("hominem");
    assert(pk && pk !== "VERB" && pe !== "none" && ne === "none", `venientem: ${pk}, ${pe}; hominem: ${ne}`);
    await pg.click('#vRead [data-mkmode="h"]');
    assert(await pg.evaluate(() => document.documentElement.classList.contains("mk-h")), "hints don't switch on");
    const hints = await pg.$$eval("#rText .w[data-h]", (els) => els.map((e) => e.dataset.h));
    assert(hints.length > 100 && hints.every((h) => h && !/undefined|NaN|null/.test(h)), `hints: ${hints.filter((h) => !h || /undefined|NaN|null/.test(h)).slice(0, 5)}`);
    // the hint shows under the word without covering the next line's words
    await pg.reload();
    await pg.waitForSelector("#rText .w[data-h]");
    assert(await pg.evaluate(() => document.documentElement.classList.contains("mk-h")), "the choice isn't kept after a reload");
    await pg.click('#vRead [data-mkmode=""]');
    assert(!(await pg.evaluate(() => document.documentElement.classList.contains("mk-c"))), "Off doesn't switch the colors off");
  });

  await check("gender: the switch badges nouns with their gender", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await pg.click('#vRead [data-mkmode="c"]');
    await pg.click('#vRead [data-mkgender="1"]');
    assert(await pg.evaluate(() => document.documentElement.classList.contains("mk-g")), "the gender switch doesn't turn on");
    await pg.waitForSelector("#rText .w[data-g]");
    const g = async (i) => pg.locator('#rText [data-k="1:1"] .w').nth(i).getAttribute("data-g");
    assert(await g(3) === "n", `verbum: ${await g(3)}`);
    assert(await g(10) === "m", `Deus: ${await g(10)}`);
    await pg.click('#vRead [data-mkgender=""]');
    assert(!(await pg.evaluate(() => document.documentElement.classList.contains("mk-g"))), "the gender switch doesn't turn off");
    await pg.click('#vRead [data-mkmode=""]');
  });

  await check("case colors: on a phone, hints don't make the page scroll sideways", async (pg) => {
    await pg.goto(BASE + "bible/ps/22/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await pg.click('#vRead [data-mkmode="h"]');
    await pg.waitForSelector("#rText .w[data-h]");
    await pg.waitForTimeout(300);
    await noSideScroll(pg, "Psalm 22 with hints");
    await pg.click('#vRead [data-mkmode=""]');
  }, { phone: true });

  await check("reader: the popup picks a word's meaning from its sentence (Deo vivo et vero: \"true\", not \"but\")", async (pg) => {
    const parse = pg.waitForResponse((r) => r.url().endsWith("/bible/parse/1thes-1.json"));
    await pg.goto(BASE + "bible/1thes/1/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await (await parse).finished();
    await pg.waitForFunction(() => { const p = document.querySelector("#rText .w"); const x = p && sentenceOf(p); return x && x.s.popup(x.at.i).pick.pos; });
    const text = await popupOf(pg, word(pg, "#rText", "vero"));
    assert(/“true”/.test(text) && !/“but/.test(text.split("More")[0]), `vero: the popup says ${JSON.stringify(text.slice(0, 300))}`);
  });

  await check("reader: a book of the prophets picks a meaning from its sentence (homo mundo obrizo: \"clean\", not \"the world\")", async (pg) => {
    const parse = pg.waitForResponse((r) => r.url().endsWith("/bible/parse/is-13.json"));
    await pg.goto(BASE + "bible/is/13/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await (await parse).finished();
    await pg.waitForFunction(() => { const p = [...document.querySelectorAll("#rText .w")].find((x) => x.textContent === "mundo"); const x = p && sentenceOf(p); return x && x.s.popup(x.at.i).pick.pos; });
    const text = await popupOf(pg, word(pg, "#rText", "mundo"));
    assert(/clean/.test(text.split("More")[0]), `mundo: the popup says ${JSON.stringify(text.slice(0, 300))}`);
  });

  await check("reader: the Confessions pick a meaning by their parse (aliud genus: \"the kind\", not \"of the knee\")", async (pg) => {
    for (const [url, file, box, form, want] of [["confessions/5/", "confessions/parse/5.json", "#cText", "genus", "the kind"]]) {
      const parse = pg.waitForResponse((r) => r.url().endsWith("/" + file));
      await pg.goto(BASE + url);
      await pg.waitForSelector(box + " .w");
      await ready(pg);
      await (await parse).finished();
      await pg.waitForFunction(([b, f]) => { const w = [...document.querySelectorAll(b + " .w")].find((x) => x.textContent === f); const x = w && sentenceOf(w); return x && x.s.popup(x.at.i).pick.pos; }, [box, form]);
      const text = await popupOf(pg, word(pg, box, form));
      assert(text.split("“")[1].startsWith(want), `${form}: the popup says ${JSON.stringify(text.slice(0, 300))}`);
    }
  });

  await check("reader: each text's words are found on the printed page, on every copy", async (pg) => {
    for (const [url, box, copies] of [["bible/jo/1/", "#rText", 2], ["confessions/1/", "#cText", 2], ["prayers/te-deum/", "#pText", 2], ["talks/pater/2/", "#tText", 2], ["summa/ia/102/", "#sText", 3], ["scg/1/13/", "#gText", 2]]) {
      await pg.goto(BASE + url);
      await pg.waitForSelector(box + " .w");
      await ready(pg);
      await popupOf(pg, pg.locator(box + " [data-k] .w").nth(12));
      if (!(await pg.locator("#pop .pscan[open]").count())) await pg.click("#pop .pscan summary");
      await pg.waitForSelector("#pop .sprim .scrop img", { state: "attached", timeout: 15000 });
      const n = await pg.locator("#pop .sprim, #pop .salt").count(), text = await pg.innerText("#pop .pscan");
      assert(n === copies && (text.match(/page \d+/g) || []).length === copies, `${url}: ${n} of ${copies} copies: ${JSON.stringify(text.slice(0, 300))}`);
    }
  });

  await check("reader: a word tapped before the page has finished loading keeps its popup", async (pg) => {
    const slow = {};
    for (const f of ["confessions/books.json", "data.json"]) {
      const go = new Promise((r) => { slow[f] = r; });
      await pg.route((u) => u.href.startsWith(BASE + f), async (r) => { await go; await r.continue(); });
    }
    await pg.goto(BASE + "confessions/1/");
    await pg.locator("#cText [data-k] .w").nth(3).click();
    assert(/Loading the dictionary/.test(await pg.innerText("#pop")), "no popup while the dictionary loads");
    slow["confessions/books.json"]();
    await pg.waitForFunction(() => document.querySelector("#cBook option"));
    await pg.waitForTimeout(300);
    slow["data.json"]();
    await pg.waitForSelector("#pop:not([hidden]) .pbig", { timeout: 15000 });
  });

  await check("pages: a generated page has the other tabs too, though it carries only its own", async (pg) => {
    for (const url of ["word/amo/", "bible/jo/1/", "words/"]) {
      await pg.goto(BASE + url);
      await ready(pg);
      assert(!(await pg.locator("[data-fill]").count()), `${url}: a tab was left empty`);
      for (const [tab, sel] of [["cards", "#cardBox *"], ["read", "#rText .w"], ["conf", "#cText .w"], ["prayers", "#pText .w"], ["summa", "#sText .w"], ["scg", "#gText .w"]]) {
        await pg.click(`nav.tabs [data-view="${tab}"]`);
        await pg.waitForSelector(sel, { timeout: 15000 });
      }
    }
  });

  await check("reader: the popup says what a word is doing in its sentence, and marks the words it names", async (pg) => {
    const parse = pg.waitForResponse((r) => r.url().endsWith("/bible/parse/jac-1.json"));
    await pg.goto(BASE + "bible/jac/1/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await (await parse).finished();
    await pg.waitForFunction(() => { const p = document.querySelector("#rText .w"); const x = p && sentenceOf(p); return x && x.s.popup(x.at.i).pick.pos; });
    // James 1:2 Omne gaudium existimate fratres mei
    const v2 = pg.locator('#rText [data-k="1:2"] .w');
    let text = await popupOf(pg, v2.nth(1));
    assert(/In this sentence.*: the object of existimate/.test(text), `gaudium: ${JSON.stringify(text.slice(0, 300))}`);
    assert(!/as the (subject|object)/.test(text.split("More")[0]), `gaudium still guesses from its form: ${JSON.stringify(text.slice(0, 300))}`);
    assert((await pg.$$eval("#rText .joblink", (e) => e.map((x) => x.textContent))).join() === "existimate", "existimate isn't marked");
    await pg.click("#pop [data-term=job]");
    assert(/AI model/.test(await pg.innerText("#pop .termx")), "the line doesn't say where it comes from");
    text = await popupOf(pg, v2.nth(0));
    assert(/goes with gaudium/.test(text) && /accusative/.test(text), `Omne: ${JSON.stringify(text.slice(0, 300))}`);
    // every word of the chapter
    const bad = await pg.evaluate(() => [...document.querySelectorAll("#rText .w")].map((s) => {
      openPop(s);
      const t = document.querySelector("#pop").innerText;
      return /\bundefined\b|\bNaN\b|\[object|“”|\bnull(?!\p{L})/u.test(t) ? s.textContent + ": " + t.slice(0, 200) : "";
    }).filter(Boolean));
    assert(!bad.length, bad.slice(0, 5).join("\n    "));
    await pg.keyboard.press("Escape");
    assert(!(await pg.locator("#rText .joblink").count()), "words stay marked after the popup closes");
  });

  await check("reader: a verse's own note shows in the popup and in the breakdown", async (pg) => {
    const parse = pg.waitForResponse((r) => r.url().endsWith("/bible/parse/mt-28.json"));
    await pg.goto(BASE + "bible/mt/28/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await (await parse).finished();
    await pg.waitForFunction(() => { const p = document.querySelector("#rText .w"); const x = p && sentenceOf(p); return x && x.s.popup(x.at.i).pick.pos; });
    const text = await popupOf(pg, pg.locator('#rText [data-k="28:1"] .w').nth(3));
    assert(/stands for “day”/.test(text) && !/stands for Vespere/.test(text), `quæ: ${JSON.stringify(text.slice(0, 300))}`);
    await pg.click("#pop .pwhy summary");
    await pg.click("#pop .pwhy [data-term]");
    assert(/one word with one meaning/.test(await pg.innerText("#pop .termx")), "“feminine” doesn't open its explanation");
    await noSideScroll(pg, "Matthew 28");
    await pg.click("#pop [data-bdopen]");
    while (!/quæ/.test((await pg.locator("#rText .bds mark").allInnerTexts()).join(" "))) await pg.click("#rText .bd .bdnext");
    const bd = await pg.innerText("#rText .bd");
    assert(/stands for “day”/.test(bd) && !/(about|goes with) Vespere/.test(bd), `breakdown: ${JSON.stringify(bd.slice(0, 600))}`);
  }, { phone: true });

  await check("popup: a shortened book title in Aquinas says which book it is, and its link opens there", async (pg) => {
    await pg.goto(BASE + "summa/ia/2/");
    await ready(pg);
    const cor = pg.locator("#sText .w").filter({ hasText: /^(Rom|Exod|Ioan)$/ }).first();
    await pg.waitForSelector("#sText .w");
    await cor.click();
    const t = await pg.locator("#pop").innerText();
    assert(/(Romans|Exodus|John), chapter \d+/.test(t) && /is short for/.test(t) && !/Probably a name/.test(t), `popup: ${t.slice(0, 200)}`);
    await pg.click('#pop a.btnlink[href*="bible/"]');
    await pg.waitForSelector("#rText .w");
  });
  await check("popup: a shortened book title in the talks says which book it is (Jac. is no verb)", async (pg) => {
    await pg.goto(BASE + "talks/pater/1/");
    await pg.waitForSelector("#tText .w");
    await ready(pg);
    const at = (t) => pg.locator('#tText [data-k="' + t[0] + '"] .w').filter({ hasText: t[1] }).first();
    await at(["p2", /^Jac$/]).click();
    const t = await pg.locator("#pop").innerText();
    assert(/James, chapter 1, verse 6/.test(t) && /is short for Jacobi/.test(t) && !/throw/.test(t), `popup: ${t.slice(0, 200)}`);
    // the book prints "Joan. 1" for words that are in 1 John 2:1
    await at(["p3", /^Joan$/]).click();
    const j = await pg.locator("#pop").innerText();
    assert(/1 John, chapter 2, verse 1/.test(j) && /printed page says Joan\. 1\./.test(j), `popup: ${j.slice(0, 300)}`);
    await pg.click('#pop a.btnlink[href*="bible/1jo/2"]');
    await pg.waitForSelector("#rText .w");
  });
  await check("reader: on a phone a tap leaves the page where it is, and moves it only to uncover the word", async (pg) => {
    await pg.goto(BASE + "bible/jac/1/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    const w = pg.locator('#rText [data-k="1:5"] .w').nth(3);
    const place = () => w.evaluate((el) => ({ y: window.scrollY, top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, sheet: document.getElementById("pop").getBoundingClientRect().top }));
    // a word the popup won't reach: the page doesn't move
    await w.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 80));
    const was = (await place()).y;
    await popupOf(pg, w);
    await pg.waitForTimeout(700);
    let p = await place();
    assert(p.y === was, `the page moved ${p.y - was}px for a word that was already in sight`);
    await pg.click("#pop [data-popclose]");
    // a word low on the screen: it ends up just above the popup, not at the top
    await w.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - window.innerHeight + 60));
    await popupOf(pg, w);
    await pg.waitForTimeout(700);
    p = await place();
    assert(p.bottom <= p.sheet, `the word ends at ${p.bottom}, the popup starts at ${p.sheet}`);
    assert(p.sheet - p.bottom < 40, `the word ends at ${p.bottom}, far above the popup at ${p.sheet}`);
    // the popup grows after it is open: the page moves again, so the word isn't covered
    const before = p.sheet;
    await pg.click("#pop .pscan summary");
    await pg.waitForTimeout(700);
    p = await place();
    assert(p.sheet < before, `unfolding the scan didn't make the popup taller (${before} then ${p.sheet})`);
    assert(p.bottom <= p.sheet, `the popup grew over the word: it ends at ${p.bottom}, the popup starts at ${p.sheet}`);
  }, { phone: true });

  for (const phone of [false, true]) {
    await check(`Bible quotes${phone ? " on a phone" : ""}: a label after a quote opens the verse, words are still tappable, Close closes it`, async (pg) => {
      await pg.goto(BASE + "confessions/1/");
      await pg.waitForSelector("#cText .qref");
      await ready(pg);
      const label = pg.locator("#cText .qref", { hasText: "" }).first();
      const words = await pg.locator("#cText .w").count();
      await (phone ? label.tap() : label.click());
      await pg.waitForSelector("#cText .qbox mark");
      const text = await pg.innerText("#cText .qbox");
      assert(/\w+ \d+.*:\d+/.test(text) && !BROKEN.test(text), `the verse reads ${JSON.stringify(text.slice(0, 300))}`);
      assert(await label.getAttribute("aria-expanded") === "true", "the label doesn't say it is open");
      assert(await pg.locator("#cText .w").count() === words, "the verse added tappable words to the text");
      await noSideScroll(pg, "confessions with a quote open");
      const popup = await popupOf(pg, pg.locator("#cText .w", { hasText: /^Magnus$/ }).first());
      assert(/great/.test(popup), "the word popup no longer works beside a quote");
      await pg.click("#pop [data-popclose]");
      await pg.locator("#cText .qbox .qclose").click();
      assert(!(await pg.locator("#cText .qbox").count()), "Close doesn't close the verse");
      // and it leads to the chapter
      await label.click();
      await pg.locator("#cText .qbox a").click();
      await pg.waitForFunction(() => /\/bible\/[0-9a-z]+\/\d+\/$/.test(location.pathname));
      await pg.waitForSelector("#rText .v.hl");
    }, { phone });
  }

  for (const phone of [false, true]) {
    await check(`another edition${phone ? " on a phone" : ""}: a label shows both wordings, beside the Bible quotes' labels, and Close closes it`, async (pg) => {
      await pg.goto(BASE + "confessions/8/");
      await pg.waitForSelector("#cText .qref[data-q]");
      await pg.waitForSelector("#cText .vref");
      await ready(pg);
      const label = pg.locator('#cText p[data-k="29"] .vref');
      assert(await label.count() === 1, "8.12.29 doesn't have one label");
      const words = await pg.locator("#cText .w").count();
      await (phone ? label.tap() : label.click());
      const text = await pg.innerText("#cText .qbox");
      assert(/vicina[^]*house next door[^]*divina[^]*house of God/.test(text) && !BROKEN.test(text), `the box reads ${JSON.stringify(text.slice(0, 300))}`);
      assert(await label.getAttribute("aria-expanded") === "true", "the label doesn't say it is open");
      assert(await pg.locator("#cText .w").count() === words, "the box added tappable words to the text");
      await pg.click("#cText .qbox summary");
      assert(/copied it by hand/.test(await pg.innerText("#cText .qbox")), "the explanation doesn't unfold");
      await noSideScroll(pg, "confessions with another edition's words open");
      // a Bible quote's label still opens its verse, and only one box is open
      const quote = pg.locator("#cText .qref[data-q]").first();
      await quote.click();
      await pg.waitForSelector("#cText .qbox mark");
      assert(await pg.locator("#cText .qbox").count() === 1 && await label.getAttribute("aria-expanded") === "false", "two boxes are open");
      await label.click();
      await pg.locator("#cText .qbox .qclose").click();
      assert(!(await pg.locator("#cText .qbox").count()), "Close doesn't close the box");
      // the next book has its own
      await pg.click("#cNext");
      await pg.waitForSelector('#cText p[data-k="12"] .vref');
    }, { phone });
  }

  await check("reader: English shows a verse's translation under it, and hides it again", async (pg) => {
    await pg.goto(BASE + "bible/ps/22/");
    await pg.waitForSelector("#rText .enb");
    assert(!(await pg.locator("#rText .entr:not([hidden])").count()), "English shows before it is asked for");
    const btn = pg.locator("#rText #v1 .enb");
    await btn.click();
    await pg.waitForFunction(() => /The Lord ruleth me/.test((document.querySelector("#rText #v1 + .entr:not([hidden])") || {}).textContent || ""));
    assert(await btn.getAttribute("aria-expanded") === "true", "the button doesn't say it is open");
    assert(await pg.locator("#rText .entr:not([hidden])").count() === 1, "more than one verse opened");
    await btn.click();
    assert(!(await pg.locator("#rText .entr:not([hidden])").count()), "the English doesn't hide");
    // found by the browser's own search (or a link from a search result), it opens and its button says so
    await pg.evaluate(() => { const e = document.querySelector("#rText #v2 + .entr"); e.dispatchEvent(new Event("beforematch", { bubbles: true })); e.removeAttribute("hidden"); });
    assert(await pg.locator("#rText #v2 .enb").getAttribute("aria-expanded") === "true", "the button of a verse the browser opened says it is closed");
    await pg.locator("#rText #v2 .enb").click();
    assert(!(await pg.locator("#rText .entr:not([hidden])").count()), "the English the browser opened doesn't hide");
    // hidden, it takes no room
    assert(await pg.evaluate(() => [...document.querySelectorAll("#rText .entr")].every((e) => e.getBoundingClientRect().height === 0)), "hidden English takes up room");
    // the next chapter has its buttons too, and its English comes when asked for
    await pg.click("#rNext");
    await pg.waitForSelector('#rText [data-k="23:1"] .enb');
    await pg.click('#rText [data-k="23:1"] .enb');
    await pg.waitForFunction(() => /The earth is the Lord/.test((document.querySelector('#rText [data-k="23:1"] + .entr:not([hidden])') || {}).textContent || ""));
    await noSideScroll(pg, "Psalm 23");
  }, { phone: true });

  await check("reader: the Summa shows a paragraph's English, and the Supplement offers none", async (pg) => {
    await pg.goto(BASE + "summa/ia/2/");
    await pg.waitForSelector("#sText .enb");
    const btn = pg.locator('#sText [data-k="a3.r"] .enb');
    assert(/^English for article 3, Resp\./.test(await btn.getAttribute("aria-label")), "the button doesn't name its paragraph");
    await btn.click();
    await pg.waitForFunction(() => /can be proved in five ways/.test((document.querySelector('#sText [data-k="a3.r"] + .entr:not([hidden])') || {}).textContent || ""));
    await btn.click();
    assert(!(await pg.locator("#sText .entr:not([hidden])").count()), "the English doesn't hide");
    await pg.goto(BASE + "summa/suppl/1/");
    await pg.waitForSelector("#sText .w");
    assert(!(await pg.locator("#sText .enb").count()), "the Supplement has buttons but no English");
  });

  await check("reader: the Confessions show a section's English the same way", async (pg) => {
    await pg.goto(BASE + "confessions/10/");
    await pg.waitForSelector("#cText .enb");
    assert(!(await pg.locator("#cText .entr:not([hidden])").count()), "English shows before it is asked for");
    const btn = pg.locator("#cText #s38 .enb");
    assert(await btn.getAttribute("aria-label") === "English for section 38", "the button doesn't name its section");
    await btn.click();
    await pg.waitForFunction(() => /^Too late loved I Thee/.test((document.querySelector("#cText #s38 + .entr:not([hidden])") || {}).textContent || ""));
    assert(await pg.locator("#cText .entr:not([hidden])").count() === 1, "more than one section opened");
    await btn.click();
    assert(!(await pg.locator("#cText .entr:not([hidden])").count()), "the English doesn't hide");
    await pg.click("#cNext");
    await pg.waitForFunction(() => document.getElementById("cText").dataset.book === "11" && document.querySelector("#cText #s1 .enb"));
    await pg.click("#cText #s1 .enb");
    await pg.waitForFunction(() => /^Lord, since eternity is Thine/.test((document.querySelector("#cText #s1 + .entr:not([hidden])") || {}).textContent || ""));
    await noSideScroll(pg, "Confessions, book 11");
  }, { phone: true });

  await check("flashcards: a word saved from the popup comes up in the deck with its verse, and can be removed", async (pg) => {
    await pg.goto(BASE + "bible/ps/22/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await popupOf(pg, word(pg, "#rText", "refectionis"));
    await pg.click("#pop .psave");
    assert(/Saved/.test(await pg.innerText("#pop .psave")), "the button doesn't say Saved");
    await pg.reload();   // kept in the browser
    await ready(pg);
    await popupOf(pg, word(pg, "#rText", "refectionis"));
    assert(await pg.getAttribute("#pop .psave", "aria-pressed") === "true", "the saved word isn't remembered");
    await pg.keyboard.press("Escape");
    await pg.click('.tabs [data-view="cards"]');
    await pg.waitForSelector("#cardShow");
    assert(/refectio/.test(await pg.innerText("#cardBox")), `the first card is ${JSON.stringify(await pg.innerText("#cardBox"))}`);
    await pg.click("#cardShow");
    const t = await pg.innerText("#cardBox");
    assert(/refectionis/.test(t) && /Psalm 22.*:2/.test(t) && !/English/.test(t) && !BROKEN.test(t), `the card: ${JSON.stringify(t)}`);
    await pg.click("#cardYes");
    assert(!/refectio/.test(await pg.innerText("#cardBox")), "the same card again after Got it");
    await pg.click("#cardSavedBox summary");
    await pg.click("#cardSaved [data-unsave]");
    assert(/None yet/.test(await pg.innerText("#cardSaved")), "the word isn't removed");
  });

  for (const phone of [false, true]) await check(`start here: the path opens a chapter, and its foot leads on to the next${phone ? " (phone)" : ""}`, async (pg) => {
    await pg.goto(BASE + "#start");
    await pg.waitForSelector("#startSteps li");
    assert(await pg.locator("#startSteps li").count() === 40, "the path isn't forty chapters");
    assert(/^0 of 40/.test(await pg.innerText("#startNext .note")), await pg.innerText("#startNext"));
    await noSideScroll(pg, "Start here");
    const first = (await pg.innerText("#startNext a")).replace("Start with ", "");
    await pg.click("#startNext a");
    await pg.waitForSelector("#rText .w");
    assert((await pg.innerText("#rTitle")) === first, "the button opens another chapter");
    await pg.waitForSelector("#rPath [data-done]");
    await noSideScroll(pg, "a chapter on the path");
    await pg.click("#rPath [data-done]");
    await pg.waitForFunction((t) => document.getElementById("rTitle").textContent !== t, first);
    await pg.waitForSelector("#rText .w");
    assert(await pg.evaluate(() => window.scrollY) === 0, "the next chapter doesn't open at its top");
    await pg.goto(BASE + "bible/gn/5/"); // not on the path
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    assert(await pg.isHidden("#rPath"), "the path's line shows under a chapter that isn't on it");
    await pg.goto(BASE + "#start"); // remembered
    await pg.waitForSelector("#startSteps li");
    assert(/^1 of 40/.test(await pg.innerText("#startNext .note")), "the chapter read isn't counted");
    await pg.locator("#startSteps [data-read]").first().uncheck();
    assert(/^0 of 40/.test(await pg.innerText("#startNext .note")), "unticking doesn't count");
  }, { phone });

  await check("breakdown: a chapter loads its own walk-throughs, not the whole book's, and the next chapter's when it opens", async (pg) => {
    const got = [];
    pg.on("response", (r) => { const m = /\/bible\/(breakdown|parse)\/(?!index)(.+)\.json$/.exec(r.url()); if (m) got.push(m[1] + " " + m[2]); });
    await pg.goto(BASE + "bible/mt/5/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    const until = async (n) => { for (let i = 0; i < 100 && got.length < n; i++) await pg.waitForTimeout(50); };
    await until(2);
    await pg.click("#rNext");
    await pg.waitForSelector('#rText [data-k="6:9"] .w');
    await until(4);
    await pg.waitForLoadState("networkidle");
    assert(got.sort().join() === "breakdown mt-5,breakdown mt-6,parse mt-5,parse mt-6", `loaded ${got}`);
    await popupOf(pg, pg.locator('#rText [data-k="6:9"] .w').nth(2));
    await pg.click("#pop [data-bdopen]");
    assert(/Written by AI/.test(await pg.locator("#rText .bd").textContent()), "the written walk-through isn't the one shown");
  });

  await check("breakdown: a sentence breaks down from the popup, with no gaps, and grammar terms open", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    await ready(pg);
    await popupOf(pg, pg.locator('#rText [data-k="1:1"] .w').nth(2));
    await pg.click("#pop [data-bdopen]");
    await pg.waitForSelector("#rText .bd");
    const text = await pg.innerText("#rText .bd");
    assert(text.length > 40 && !BROKEN.test(text), `the breakdown shows ${JSON.stringify(text.slice(0, 300))}`);
    assert(await pg.locator("#rText .w.bdsel").count() >= 5, "the sentence's words aren't highlighted");
    assert(/the word/.test(await pg.innerText("#rText .bd .bdr")), "the words have no meanings under them");
    // step through the panel to its end, checking each step
    for (let i = 0; i < 6; i++) {
      const next = pg.locator("#rText .bd button", { hasText: /Next|next step|Show/i }).first();
      if (!(await next.count()) || !(await next.isEnabled())) break;
      await next.click();
      const t = await pg.innerText("#rText .bd");
      assert(!BROKEN.test(t), `step ${i + 2}: ${JSON.stringify(t.slice(0, 300))}`);
      assert(await pg.evaluate(() => !!document.activeElement.closest(".bdnav")), "the keyboard loses its place after a step");
    }
    await noSideScroll(pg, "the breakdown");
    await pg.locator("#rText .bd .bdmore summary").click();
    const term = pg.locator("#rText .bd [data-term]").first();
    if (await term.count()) {
      await term.click();
      await pg.waitForSelector("#rText .termx");
      const tx = await pg.innerText("#rText .termx");
      assert(tx.length > 20 && !BROKEN.test(tx), `term: ${tx}`);
    }
  });

  await check("dictionary: a form, an English word and a misspelling all get answers", async (pg) => {
    await pg.goto(BASE);
    await ready(pg);
    await pg.fill("#q", "estis");
    await pg.press("#q", "Enter");
    await pg.waitForFunction(() => /you all are/.test(document.getElementById("out").innerText));
    let out = await pg.innerText("#out");
    assert(!BROKEN.test(out), `estis: ${out.slice(0, 300)}`);
    await pg.click("#mEn");
    await pg.fill("#q", "love");
    await pg.press("#q", "Enter");
    await pg.waitForFunction(() => /\bamo\b/.test(document.getElementById("out").innerText));
    await pg.click("#mLa");
    await pg.fill("#q", "amavitt");
    await pg.press("#q", "Enter");
    await pg.waitForFunction(() => /amavit|Did you mean|Similar/i.test(document.getElementById("out").innerText));
    out = await pg.innerText("#out");
    assert(!BROKEN.test(out), `amavitt: ${out.slice(0, 300)}`);
  });

  await check("word page: word/gratia/ shows the entry with its tables, and the app takes over", async (pg) => {
    await pg.goto(BASE + "word/gratia/");
    await pg.waitForSelector("#out .card");
    const out = await pg.innerText("#out");
    assert(/grace|favor|thanks/i.test(out) && !BROKEN.test(out), out.slice(0, 300));
    assert(await pg.locator("#out table").count() >= 1, "no table of forms");
  });

  await check("word page: word/auditis/ keeps its verses and links once the app has loaded, until another word is looked up", async (pg) => {
    await pg.goto(BASE + "word/auditis/");
    await pg.waitForFunction(() => document.getElementById("status").textContent.trim() === "");
    await pg.click("#out .chip");
    await pg.waitForSelector(".topts"); // the labels' explanations work, so the dictionary is in
    await pg.keyboard.press("Escape");
    assert(await pg.locator("#out .wverses .wven").count() > 0, "no verses");
    assert(await pg.locator('#out .lead a[href="word/audio/"]').count() === 1, "no link to audio");
    await pg.click('#out .wverses [lang="la"] a >> nth=0');
    await pg.waitForFunction(() => !document.querySelector("#out .wverses") && document.querySelector("#out .card"));
  });

  await check("word list: a card shows, flips to its meaning and moves on", async (pg) => {
    await pg.goto(BASE);
    await pg.click('.tabs [data-view="cards"]');
    await pg.waitForSelector("#cardBox .cardq");
    const q = await pg.innerText("#cardBox .cardq");
    assert(q.trim().length > 1, "the card has no word");
    await pg.click("#cardShow");
    const a = await pg.innerText("#cardBox .carda");
    assert(a.trim() && !BROKEN.test(a), `meaning: ${a}`);
    await pg.click("#cardYes");
    await pg.waitForFunction((q) => document.querySelector("#cardBox .cardq") && document.querySelector("#cardBox .cardq").textContent !== q, q);
    assert(/1 of 500|learned/.test(await pg.innerText("#cardStats")), await pg.innerText("#cardStats"));
    assert(await pg.locator("#cardList tbody tr").count() === 500, "the whole list doesn't have 500 rows");
  });

  await check("grammar tab: the declension charts are drawn", async (pg) => {
    await pg.goto(BASE);
    await pg.click('.tabs [data-view="decl"]');
    await pg.waitForSelector("#vDecl table");
    const t = await pg.innerText("#vDecl");
    assert(/nominative/i.test(t) && /rosa|ros/i.test(t) && !BROKEN.test(t), t.slice(0, 300));
  });

  for (const addr of ["", "bible/jo/1/", "confessions/1/", "prayers/", "prayers/ave-maria/", "talks/pater/2/", "summa/ia/2/", "scg/1/1/", "word/gratia/"]) {
    await check(`phone: ${addr || "front page"} fits a 390px screen, and the popup does too`, async (pg) => {
      await pg.goto(BASE + addr);
      await pg.waitForLoadState("load");
      await noSideScroll(pg, addr || "front page");
      const sel = await pg.evaluate(() => (document.querySelector(".rtext .w") ? "#" + document.querySelector(".rtext .w").closest(".rtext").id : ""));
      if (sel) {
        await ready(pg);
        // a word at the right edge of a line: the popup must still fit
        const spans = pg.locator(`${sel} .w`);
        const n = Math.min(await spans.count(), 60);
        let right = 0, best = 0;
        for (let i = 0; i < n; i++) { const b = await spans.nth(i).boundingBox(); if (b && b.x > right) { right = b.x; best = i; } }
        await popupOf(pg, spans.nth(best));
        await popupOnScreen(pg);
        await noSideScroll(pg, `${addr} with the popup open`);
      }
    }, { phone: true });
  }

  for (const addr of ["bible/jo/1/", "confessions/1/", "prayers/pange-lingua/", "talks/pater/2/", "summa/ia/2/", "scg/1/1/"]) {
    await check(`phone: ${addr} keeps its controls short, so the text starts on the first screen`, async (pg) => {
      await pg.goto(BASE + addr);
      await pg.waitForSelector(".rtext .w");
      const m = await pg.evaluate(() => {
        const bar = [...document.querySelectorAll(".rbar")].find((b) => b.offsetWidth), mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
        return { last: mid([...bar.querySelectorAll("select")].pop()), nav: mid(bar.querySelector(".rnav")), word: document.querySelector(".rtext .w").getBoundingClientRect().bottom, screen: window.innerHeight };
      });
      assert(Math.abs(m.last - m.nav) < 4, "Prev and Next aren't on the last menu's row");
      assert(m.word < m.screen * 0.7, `the text starts ${Math.round(m.word)}px down a ${m.screen}px screen`);
    }, { phone: true });
  }

  await check("phone turned sideways: the popup is on the screen, under the word", async (pg) => {
    await pg.setViewportSize({ width: 844, height: 390 });
    await pg.goto(BASE + "bible/jo/1/");
    await ready(pg);
    const w = word(pg, "#rText", "comprehenderunt");
    await popupOf(pg, w);
    await pg.waitForTimeout(700);
    const p = await pg.locator("#pop").boundingBox(), b = await w.boundingBox();
    assert(p.y >= 0 && p.y + p.height <= 391, `the popup spans ${Math.round(p.y)} to ${Math.round(p.y + p.height)} on a 390px screen`);
    assert(b.y >= 0 && b.y + b.height <= p.y, "the popup covers the word");
    await noSideScroll(pg, "turned sideways with the popup open");
  }, { phone: true });

  await check("phone: a finger can hit the popup's buttons and the verse's English button", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await ready(pg);
    await popupOf(pg, word(pg, "#rText", "erat"));
    for (const sel of [".px", ".psave", ".pa button"]) {
      const b = await pg.locator(`#pop ${sel}`).first().boundingBox();
      assert(b && b.height >= 44 && b.width >= 44, `${sel} is ${b && `${Math.round(b.width)}x${Math.round(b.height)}`}, under 44x44`);
    }
    await pg.locator("#pop .px").tap();
    // just above the button's edge still counts as the button
    const hit = await pg.evaluate(() => { const e = document.querySelector("#rText .enb"); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top - 4) === e; });
    // (Playwright's Firefox has touch but no coarse pointer, so it keeps the mouse's target)
    assert(hit || !(await pg.evaluate(() => matchMedia("(pointer:coarse)").matches)), "a tap just above the English button misses it");
  }, { phone: true });

  // opened from an iPhone's Home Screen: no browser around the page, so Verba has a Back of its own (homescreen.js)
  const asApp = (pg) => pg.addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); navigator.share = (x) => { window.shared = x; return Promise.resolve(); }; });
  const barSays = (pg, t) => pg.waitForFunction((x) => document.querySelector(".abtitle").textContent.includes(x), t);
  await check("in a browser there is no app bar", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    assert(!(await pg.locator(".appbar").count()), "the app bar is there");
  }, { phone: true });
  await check("home screen app: Back appears once there is somewhere to go, and goes there", async (pg) => {
    await asApp(pg);
    await pg.goto(BASE);
    await ready(pg);
    const back = pg.locator(".abback");
    await barSays(pg, "Dictionary");
    assert(await back.isHidden(), "Back shows on the first page");
    await pg.click(".tabs [data-view=read]");
    await pg.waitForSelector("#rText .w");
    await barSays(pg, "Genesis 1");
    await pg.click("#rNext");
    await barSays(pg, "Genesis 2");
    await pg.evaluate(() => window.scrollTo(0, 900));
    // a page of its own, loaded afresh, then back to the place left
    await pg.evaluate(() => document.querySelector("footer a[href='privacy/']").click());
    await pg.waitForURL(BASE + "privacy/");
    await barSays(pg, "Privacy");
    const left = 900;
    await back.tap();
    await pg.waitForURL(BASE + "bible/gn/2/");
    await barSays(pg, "Genesis 2");
    await pg.waitForFunction((y) => Math.abs(scrollY - y) < 40, left);
    // the bar stays at the top, however far down
    assert((await pg.locator(".appbar").boundingBox()).y === 0, "the bar scrolled away");
    await pg.click(".abshare");
    assert((await pg.evaluate(() => window.shared.url)) === BASE + "bible/gn/2/", "Share gives another address");
    await back.tap();
    await barSays(pg, "Genesis 1");
    await back.tap();
    await barSays(pg, "Dictionary");
    assert(await back.isHidden(), "Back still shows on the first page");
    await noSideScroll(pg, "with the app bar");
  }, { phone: true });
  await check("home screen app: it opens on the page and the place it was closed on", async (pg) => {
    await asApp(pg);
    for (const [addr, says] of [["bible/jo/3/", "John 3"], ["lessons/who-does-it/", ""]]) {
      await pg.goto(BASE + addr);
      await pg.waitForSelector(".appbar");
      await pg.waitForTimeout(300);
      await pg.evaluate(() => { window.scrollTo(0, 700); window.dispatchEvent(new Event("pagehide")); });
      const again = await pg.context().newPage(); // a new window: nothing in sessionStorage, as when the app is opened
      await asApp(again);
      await again.route((u) => !u.href.startsWith(BASE), (r) => r.abort());
      await again.goto(BASE).catch(() => {}); // (the visit moves on at once)
      await again.waitForURL(BASE + addr);
      await barSays(again, says);
      await again.waitForFunction(() => Math.abs(scrollY - 700) < 40);
      assert(await again.locator(".abback").isHidden(), "Back shows, but there is nothing to go back to");
      await again.click(".abfind");
      await barSays(again, "Dictionary");
      assert(await again.locator(".abback").isVisible(), "no Back after a lookup");
      await again.close();
    }
  }, { phone: true });
  await check("home screen app: the popup leaves the tapped word in sight, under the bar", async (pg) => {
    await asApp(pg);
    await pg.goto(BASE + "bible/jo/1/");
    await ready(pg);
    const w = pg.locator("#rText .w").nth(120);
    await w.scrollIntoViewIfNeeded();
    await popupOf(pg, w);
    await pg.waitForTimeout(700);
    const b = await w.boundingBox(), p = await pg.locator("#pop").boundingBox(), bar = await pg.locator(".appbar").boundingBox();
    assert(b.y >= bar.height && b.y + b.height <= p.y, `the word is at ${Math.round(b.y)}, the bar ends at ${bar.height}, the popup starts at ${Math.round(p.y)}`);
  }, { phone: true });
  await check("a chapter that can't load offers to try again", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    await pg.route("**/bible/jo.json", (r) => r.abort());
    await pg.click("#rNext");
    await pg.waitForSelector("#rText button.more");
    await pg.unroute("**/bible/jo.json");
    await pg.click("#rText button.more");
    await pg.waitForSelector("#rText .w");
    pg.problems = pg.problems.filter((x) => !/Failed to load resource|jo\.json|access control/i.test(x)); // the load this check broke
  });

  await check("dictionary: an entry reads from the left (the flashcards' centered style stays on the flashcards)", async (pg) => {
    await pg.goto(BASE + "word/amo/");
    const al = await pg.evaluate(() => { const c = getComputedStyle(document.querySelector("#out .card")); return [c.textAlign, c.display]; });
    assert(/^(start|left)$/.test(al[0]) && al[1] === "block", `the entry is ${al.join(", ")}`);
  });

  await check("visits: the counter hears which page is open, never a word looked up", async (pg) => {
    // stands in for GoatCounter's script: it asks the page for the same three things
    await pg.route(/gc\.zgo\.at/, (r) => r.fulfill({ contentType: "text/javascript", body: "window.sent = []; goatcounter.count = () => sent.push([goatcounter.path(), goatcounter.title(), goatcounter.referrer()].join(' ')); goatcounter.count();" }));
    await pg.goto(BASE + "#gratia");
    await pg.waitForSelector("#out .card");
    await pg.fill("#q", "misericordia");
    await pg.waitForFunction(() => location.hash === "#misericordia");
    await pg.click("#mEn");
    await pg.fill("#q", "sorrow");
    await pg.waitForFunction(() => location.hash === "#en-sorrow");
    await pg.waitForTimeout(1800); // typing is counted after a pause of 1.5 s
    await pg.click(".tabs [data-view=read]");
    await pg.waitForSelector("#rText .w");
    await pg.waitForFunction(() => sent.length > 1);
    const sent = await pg.evaluate(() => window.sent);
    assert(sent.length === 2 && /^\/ Verba/.test(sent[0]) && /^\/bible\//.test(sent[1]), `sent: ${JSON.stringify(sent)}`);
    assert(!/gratia|misericordia|sorrow/i.test(sent.join()), `a lookup was sent: ${JSON.stringify(sent)}`);
  });

  await check("privacy: the page opens from the footer, and the site's own fonts load", async (pg) => {
    await pg.goto(BASE);
    await pg.click("footer a[href='privacy/']");
    await pg.waitForURL(BASE + "privacy/");
    assert(/stay in your browser/.test(await pg.innerText("#vPage")), "no privacy text");
    const bad = await pg.evaluate(async () => { await document.fonts.ready; return ["Cinzel", "Source Sans 3"].filter((n) => ![...document.fonts].some((f) => f.family.replace(/"/g, "") === n && f.status === "loaded")); });
    assert(!bad.length, `not loaded: ${bad}`);
  });

  await check("public domain: the page opens from the footer and lists every text's year", async (pg) => {
    await pg.goto(BASE);
    await pg.click("footer a[href='public-domain/']");
    await pg.waitForURL(BASE + "public-domain/");
    assert((await pg.locator("#vPage .pdtab tbody tr").count()) === 10, "not ten texts");
    await pg.click("#vPage summary");
    assert(await pg.locator("#vPage details li a").first().isVisible(), "the list of books doesn't open");
  });

  await check("404: an unknown address gets the site's not-found page", async (pg) => {
    const r = await pg.goto(BASE + "no/such/page/");
    assert(r.status() === 404, `status ${r.status()}`);
    assert(/not|404/i.test(await pg.innerText("body")), "no not-found message");
    // the not-found page itself is the one 404 here
    pg.problems = pg.problems.filter((p) => !/^404 for no\/such\/page|status of 404/.test(p));
  });

  // the word's own line stays readable: a panel beside the text on a wide screen, above or below the line on a narrower one
  for (const [w, h, panel] of [[1280, 720, true], [1069, 649, true], [1920, 1000, true], [820, 700, false]]) {
    await check(`reader: the popup leaves the tapped word's line readable at ${w}x${h}`, async (pg) => {
      await pg.setViewportSize({ width: w, height: h });
      await pg.goto(BASE + "bible/2thes/1/");
      await pg.waitForSelector("#rText .w");
      await ready(pg);
      await noSideScroll(pg, `${w}px`);
      // the words under the popup: in the whole text (all) and in the tapped word's own line
      const covered = () => pg.evaluate(() => {
        const s = document.querySelector("#rText .w.sel").getBoundingClientRect(), p = document.getElementById("pop").getBoundingClientRect();
        const hit = [...document.querySelectorAll("#rText .w")].map((x) => [x.textContent, x.getBoundingClientRect()]).filter(([, r]) => r.right > p.left && r.left < p.right && r.bottom > p.top && r.top < p.bottom);
        return { all: hit.length, line: hit.filter(([, r]) => Math.abs(r.top - s.top) < 8).map(([t]) => t), x: s.left, y: s.top + scrollY };
      });
      for (const mode of ["", "h"]) {
        await pg.evaluate((m) => document.querySelector(`#vRead [data-mkmode="${m}"]`).click(), mode);
        for (const i of [2, 30, 45, 80, 120]) {
          const el = pg.locator("#rText .w").nth(i);
          await el.scrollIntoViewIfNeeded();
          const was = await el.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY }; });
          await popupOf(pg, el);
          for (const grown of [false, true]) {
            // (what the scan's pictures do when they arrive: the open popup gets taller)
            if (grown) await pg.evaluate(() => { document.getElementById("pop").insertAdjacentHTML("beforeend", '<div style="height:300px"></div>'); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
            const c = await covered();
            assert(!c.line.length, `word ${i}${grown ? ", after the popup grew" : ""}: its line is covered at ${c.line.join(", ")}`);
            if (panel) assert(!c.all && Math.abs(c.x - was.x) < 1 && Math.abs(c.y - was.y) < 1, `word ${i}: the panel covers ${c.all} words, or the text moved`);
          }
          await popupOnScreen(pg);
          await pg.click("#pop [data-popclose]");
        }
      }
    });
  }

  const version = browser.version();
  await browser.close();
  server.close();
  for (const [ok, name, ms, err] of results) console.log(`${ok ? "ok  " : "FAIL"} ${name} (${(ms / 1000).toFixed(1)} s)${err ? "\n    " + err : ""}`);
  const failed = results.filter((r) => !r[0]).length;
  console.log(`\n${results.length - failed} of ${results.length} checks passed in ${NAME} ${version} in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
