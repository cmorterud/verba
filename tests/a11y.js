// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Accessibility checks on the built site, in Chromium through Playwright, with axe-core (the
// engine behind most accessibility checkers). Each reader, the dictionary and its tabs are opened
// in the states a reader meets (popup open, case colors on, sentence breakdown open, flashcard
// shown), in the light and the dark theme and at a phone's width, and axe reports what breaks
// WCAG 2.0 and 2.1 level A and AA. Any report fails the run, so a change that brings one back
// cannot be merged unseen. Nothing is fetched from the internet.
// axe reads the page's code and colors, which are the same in every browser, so it runs in Chromium
// only; the keyboard, zoom and touch checks depend on the browser and run in Firefox and WebKit too.
//
// usage: node tools/site/build.js _site && node tests/a11y.js [_site] [--browser=firefox|webkit]
//   needs: npm install --no-save playwright axe-core && npx playwright install chromium firefox webkit
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");

const { NAME, launch, siteDir } = require("./lib/browsers");
const DIR = path.resolve(siteDir(path.join(__dirname, "..", "_site")));
let axeSource;
try { axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (e) {
  if (NAME === "chromium") { console.error("axe-core is not installed: npm install --no-save axe-core"); process.exit(2); }
}
if (!fs.existsSync(path.join(DIR, "index.html"))) { console.error(`no built site in ${DIR} (node tools/site/build.js ${DIR})`); process.exit(2); }

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let f = path.join(DIR, decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (!f.startsWith(DIR)) { res.writeHead(403).end(); return; }
      try {
        if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
        res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
      } catch (e) { res.writeHead(404).end(); }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

// the rules to hold the site to: WCAG 2.0/2.1 A and AA, which is what accessibility law points to
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
// Rules axe can't settle for this site, each with the reason; keep this list short.
const SKIP = [];

// [name, address, what to do first]
const click = (sel) => (pg) => pg.click(sel);
const STATES = [
  ["dictionary: a word", "", async (pg) => { await pg.fill("#q", "amavit"); await pg.waitForSelector("#out .card"); }],
  ["dictionary: English to Latin", "", async (pg) => { await pg.click("#mEn"); await pg.fill("#q", "love"); await pg.waitForSelector("#out .enrow, #out .card"); }],
  ["Bible: popup open", "bible/jo/1/", async (pg) => { await pg.locator("#rText .w").nth(5).click(); await pg.waitForSelector("#pop .pbig"); }],
  ["Bible: case colors", "bible/jo/1/", async (pg) => { await pg.click("[data-mkmode=c]"); }],
  ["Bible: colors, hints and genders", "bible/jo/1/", async (pg) => { await pg.click("[data-mkmode=h]"); await pg.click("[data-mkgender='1']"); }],
  ["Bible: sentence breakdown", "bible/jo/1/", async (pg) => {
    await pg.locator("#rText .w").nth(5).click(); await pg.waitForSelector("#pop .pbd");
    await pg.click("#pop .pbd"); await pg.waitForSelector(".bd");
    for (const s of await pg.locator(".bd summary").all()) await s.click();
  }],
  ["Bible: sentence breakdown, all parts", "bible/jo/1/", async (pg) => {
    await pg.locator("#rText .w").nth(5).click(); await pg.waitForSelector("#pop .pbd");
    await pg.click("#pop .pbd"); await pg.click(".bd .bdall"); await pg.waitForSelector(".bd .bdt");
  }],
  ["Bible, opened from the Home Screen", "bible/jo/1/", async (pg) => {
    await pg.addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); navigator.share = () => Promise.resolve(); });
    await pg.reload(); await pg.waitForSelector(".appbar"); await pg.click("#rNext"); await pg.waitForSelector(".abback:not([hidden])");
  }],
  ["Confessions", "confessions/1/", null],
  ["Confessions: another edition's words", "confessions/8/", async (pg) => { await pg.locator("#cText .vref").first().click(); await pg.click("#cText .qbox summary"); }],
  ["Prayers: a hymn, with its English", "prayers/veni-creator/", async (pg) => { for (const s of await pg.locator("#vPrayers summary").all()) await s.click(); }],
  ["Prayers: the list", "prayers/", null],
  ["Summa", "summa/ia/2/", null],
  ["Aquinas on a prayer", "talks/pater/2/", async (pg) => { for (const s of await pg.locator("#vTalks summary").all()) await s.click(); }],
  ["Aquinas on the prayers: the list", "talks/", null],
  ["Contra Gentiles", "scg/1/1/", null],
  ["Word list: card shown", "#cards", async (pg) => { await pg.click("[data-view=cards]"); await pg.waitForSelector("#cardShow"); await pg.click("#cardShow"); }],
  ["Start here", "#start", async (pg) => { await pg.waitForSelector("#startSteps li"); await pg.click("#startAllBox summary"); await pg.waitForSelector("#startAll a"); }],
  ["Bible: a chapter on the path", "bible/jo/9/", async (pg) => { await pg.waitForSelector("#rPath a"); }],
  ["Grammar", "#declensions", async (pg) => { await pg.waitForSelector("#vDecl *"); }],
  ["Ending finder", "#endings", async (pg) => { await pg.fill("#eq", "-ibus"); await pg.waitForSelector("#eout .erow"); }],
  ["Bible check", "#bible-check", async (pg) => { await pg.waitForSelector("#vBible .filters", { timeout: 20000 }); }],
  ["a word's own page", "word/est/", null],
  ["Lessons", "lessons/", null],
  ["Lesson", "lessons/who-does-it/", async (pg) => { for (const s of await pg.locator("#vPage summary").all()) await s.click(); }],
  ["Privacy", "privacy/", null],
  ["Public domain", "public-domain/", async (pg) => { for (const s of await pg.locator("#vPage summary").all()) await s.click(); }],
];
const SCREENS = [["light", 1000, "light"], ["dark", 1000, "dark"], ["phone", 360, "light"]];

// Keyboard only, the way someone without a mouse reads: no pointer, only keys. Returns the number of failures.
async function keyboard(browser, BASE) {
  const fails = [];
  const check = async (name, fn) => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
    const pg = await ctx.newPage();
    await pg.route((u) => !u.href.startsWith(BASE), (r) => r.abort());
    try { await fn(pg); } catch (e) { fails.push(name); console.log(`FAIL keyboard: ${name}: ${e.message.split("\n")[0]}`); }
    await ctx.close();
  };
  const ok = (c, m) => { if (!c) throw new Error(m); };
  const open = async (pg) => {
    await pg.goto(BASE + "bible/jo/1/");
    await pg.waitForSelector("#rText .w");
    await pg.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
    await pg.waitForFunction(() => window.VerbaPopup && (() => { try { return /pbig/.test(VerbaPopup.popHTML("est", null, false)); } catch (e) { return false; } })(), null, { timeout: 60000 });
    await pg.keyboard.press("Shift");
    await pg.focus("#rText");
    await pg.keyboard.press("Enter");
    await pg.waitForSelector("#pop .pbig");
  };
  const active = (pg) => pg.evaluate(() => { const a = document.activeElement; return a ? (a.id ? "#" + a.id : a.tagName.toLowerCase() + (a.className ? "." + a.className : "")) : ""; });
  await check("the text can be focused and shows where focus is", async (pg) => {
    await pg.goto(BASE + "bible/jo/1/"); await pg.waitForSelector("#rText .w");
    await pg.keyboard.press("Shift"); await pg.focus("#rText");
    const o = await pg.evaluate(() => { const s = getComputedStyle(document.getElementById("rText")); return [s.outlineStyle, parseFloat(s.outlineWidth)]; });
    ok(o[0] !== "none" && o[1] >= 2, `no visible focus outline on the text: ${o}`);
  });
  await check("Enter looks a word up and a screen reader is told what it means", async (pg) => {
    await open(pg);
    const said = await pg.textContent("#live");
    ok(said && said.length > 8 && /[a-z]{3}/i.test(said), `nothing is announced: ${JSON.stringify(said)}`);
    ok(said.toLowerCase().includes((await pg.textContent("#pop h3")).toLowerCase()), `the announcement doesn't name the word: ${said}`);
  });
  await check("Tab from the text goes into the popup; Shift+Tab comes back", async (pg) => {
    await open(pg);
    await pg.keyboard.press("Tab");
    ok(await pg.evaluate(() => document.getElementById("pop").contains(document.activeElement)), `Tab went to ${await active(pg)}, not into the popup`);
    await pg.keyboard.press("Shift+Tab");
    await pg.keyboard.press("Shift+Tab");
    ok((await active(pg)) === "#rText", `Shift+Tab went to ${await active(pg)}, not back to the text`);
  });
  await check("Escape closes the popup and focus returns to the text", async (pg) => {
    await open(pg);
    await pg.keyboard.press("Tab");
    await pg.keyboard.press("Escape");
    ok(await pg.locator("#pop").isHidden(), "the popup is still open");
    ok((await active(pg)) === "#rText", `focus is on ${await active(pg)}`);
  });
  await check("the Close button works from the keyboard and returns focus to the text", async (pg) => {
    await open(pg);
    await pg.focus("#pop [data-popclose]");
    await pg.keyboard.press("Enter");
    ok(await pg.locator("#pop").isHidden(), "the popup is still open");
    ok((await active(pg)) === "#rText", `focus is on ${await active(pg)}`);
  });
  await check("the arrow keys move to the next word and announce it", async (pg) => {
    await open(pg);
    const a = await pg.textContent("#live");
    await pg.keyboard.press("ArrowRight");
    const b = await pg.textContent("#live");
    ok(a !== b, `the announcement didn't change: ${a}`);
  });
  await check("a grammar term opens from the keyboard and says it is open", async (pg) => {
    await open(pg);
    await pg.evaluate(() => { document.getElementById("pop").innerHTML = VerbaPopup.popHTML("facta", null, true); });
    const t = pg.locator("#pop .term").first();
    ok(await t.count(), "the popup has no grammar term to open");
    ok((await t.getAttribute("aria-expanded")) === "false", "a term doesn't say it is closed");
    await t.focus(); await pg.keyboard.press("Enter");
    ok((await t.getAttribute("aria-expanded")) === "true" && (await pg.locator("#pop .termx").count()) === 1, "the term didn't open");
  });
  return fails.length;
}

// Zoom and text size: at 320 px wide (what 400% zoom leaves) and with the larger text spacing WCAG 1.4.12 asks
// pages to survive, nothing scrolls sideways; touch controls are at least 24 px; Latin is marked as Latin.
async function reflow(browser, BASE) {
  const PAGES = ["", "bible/jo/1/", "confessions/1/", "prayers/", "prayers/pange-lingua/", "talks/pater/2/", "summa/ia/2/", "scg/1/1/", "#cards", "#start", "#declensions", "#endings", "#bible-check", "word/est/"];
  let bad = 0;
  const fail = (m) => { bad++; console.log("FAIL " + m); };
  for (const [label, w, h, spacing] of [["at 320 px wide", 320, 256, false], ["with larger text spacing", 1000, 800, true]]) {
    for (const u of PAGES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const pg = await ctx.newPage();
      await pg.route((x) => !x.href.startsWith(BASE), (r) => r.abort());
      await pg.goto(BASE + u);
      if (u === "#cards") await pg.click("[data-view=cards]");
      await pg.waitForTimeout(1200);
      if (spacing) await pg.addStyleTag({ content: "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}" });
      await pg.waitForTimeout(300);
      const r = await pg.evaluate(() => {
        const clipped = [];
        for (const e of document.querySelectorAll("body *")) {
          const c = getComputedStyle(e);
          if (e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(c.overflowX) && e.clientWidth > 0 && c.display !== "inline" && !/\bsr\b/.test(e.className) && !e.closest(".sr")) clipped.push(e.tagName + "." + e.className);
        }
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, clipped: clipped.slice(0, 4) };
      });
      if (r.sw > r.cw + 1) fail(`${u || "/"} ${label}: the page scrolls sideways (${r.sw}px on ${r.cw}px)`);
      if (r.clipped.length) fail(`${u || "/"} ${label}: text is cut off in ${r.clipped.join(", ")}`);
      await ctx.close();
    }
  }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true });
  const pg = await ctx.newPage();
  await pg.route((x) => !x.href.startsWith(BASE), (r) => r.abort());
  for (const u of ["", "bible/jo/1/", "#cards", "#start", "#endings", "#declensions", "#bible-check"]) {
    await pg.goto(BASE + u);
    await pg.waitForTimeout(1000);
    const small = await pg.evaluate(() => [...document.querySelectorAll("button,a[href],summary,input,select")].filter((e) => {
      const r = e.getBoundingClientRect(), c = getComputedStyle(e);
      return r.width && r.height && c.visibility !== "hidden" && (r.width < 24 || r.height < 24) && !e.closest(".sr") && c.display !== "inline";
    }).map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 5));
    if (small.length) fail(`${u || "/"}: touch targets under 24 px: ${small.join("; ")}`);
  }
  // Latin is marked as Latin: the readers' texts, and the word in a popup
  await pg.goto(BASE + "bible/jo/1/");
  await pg.waitForSelector("#rText .w");
  await pg.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
  await pg.waitForFunction(() => { try { return /pbig/.test(VerbaPopup.popHTML("est", null, false)); } catch (e) { return false; } }, null, { timeout: 60000 });
  await pg.locator("#rText .w").nth(5).click();
  await pg.waitForSelector("#pop .pbig");
  if ((await pg.getAttribute("#rText", "lang")) !== "la") fail("the Bible text isn't marked lang=la");
  if ((await pg.getAttribute("#pop h3", "lang")) !== "la") fail("the popup's word isn't marked lang=la");
  if ((await pg.getAttribute("html", "lang")) !== "en") fail("the page isn't marked lang=en");
  await ctx.close();
  return bad;
}

async function main() {
  const server = await serve();
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const browser = await launch();
  let bad = 0, runs = 0;
  for (const [screen, width, scheme] of NAME === "chromium" ? SCREENS : []) {
    for (const [name, url, setup] of STATES) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
      const pg = await ctx.newPage();
      await pg.route((u) => !u.href.startsWith(BASE), (r) => r.abort());
      try {
        await pg.goto(BASE + url);
        await pg.waitForFunction(() => document.readyState === "complete");
        if (/^(|#)/.test(url) && !/^(word)/.test(url)) {
          await pg.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
          await pg.waitForFunction(() => window.VerbaPopup && (() => { try { return /pbig/.test(VerbaPopup.popHTML("est", null, false)); } catch (e) { return false; } })(), null, { timeout: 60000 });
        }
        if (setup) await setup(pg);
        await pg.waitForTimeout(300);
        await pg.evaluate(axeSource);
        const res = await pg.evaluate((o) => axe.run(document, o), { runOnly: { type: "tag", values: TAGS }, rules: Object.fromEntries(SKIP.map((r) => [r, { enabled: false }])) });
        runs++;
        for (const v of res.violations) {
          bad++;
          console.log(`FAIL ${name} [${screen}]: ${v.id} (${v.impact}), ${v.nodes.length} place(s): ${v.help}`);
          for (const n of v.nodes.slice(0, 3)) console.log(`    ${n.target.join(" ")}\n      ${((n.any[0] || n.all[0] || n.none[0] || {}).message || "").slice(0, 160)}`);
        }
      } catch (e) {
        bad++;
        console.log(`FAIL ${name} [${screen}]: ${e.message.split("\n")[0]}`);
      }
      await ctx.close();
    }
  }
  bad += await keyboard(browser, BASE);
  bad += await reflow(browser, BASE);
  await browser.close();
  server.close();
  console.log(`${NAME}: ${runs ? `${runs} page states checked with axe-core, ` : ""}keyboard, zoom and touch checked, ${bad ? bad + " problem(s)" : "no problems"}`);
  process.exit(bad ? 1 : 0);
}
main();
