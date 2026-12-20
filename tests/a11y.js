// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Accessibility checks on the built site, in Chromium through Playwright, with axe-core (the
// engine behind most accessibility checkers). Each reader, the dictionary and its tabs are opened
// in the states a reader meets (popup open, case colors on, sentence breakdown open, flashcard
// shown), in the light and the dark theme and at a phone's width, and axe reports what breaks
// WCAG 2.0 and 2.1 level A and AA. Any report fails the run, so a change that brings one back
// cannot be merged unseen. Nothing is fetched from the internet.
//
// usage: node tools/site/build.js _site && node tests/a11y.js [_site]
//   needs: npm install --no-save playwright axe-core && npx playwright install chromium
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");

const DIR = path.resolve(process.argv[2] || path.join(__dirname, "..", "_site"));
let chromium, axeSource;
try {
  ({ chromium } = require("playwright"));
  axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
} catch (e) {
  console.error("Playwright or axe-core is not installed: npm install --no-save playwright axe-core && npx playwright install chromium");
  process.exit(2);
}
if (!fs.existsSync(path.join(DIR, "index.html"))) { console.error(`no built site in ${DIR} (node tools/site/build.js ${DIR})`); process.exit(2); }

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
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
  }],
  ["Confessions", "confessions/1/", null],
  ["Summa", "summa/ia/2/", null],
  ["Contra Gentiles", "scg/1/1/", null],
  ["Word list: card shown", "#cards", async (pg) => { await pg.click("[data-view=cards]"); await pg.waitForSelector("#cardShow"); await pg.click("#cardShow"); }],
  ["Grammar", "#declensions", async (pg) => { await pg.waitForSelector("#vDecl *"); }],
  ["Ending finder", "#endings", async (pg) => { await pg.fill("#eq", "-ibus"); await pg.waitForSelector("#eout .erow"); }],
  ["Bible check", "#bible-check", async (pg) => { await pg.waitForSelector("#vBible .filters", { timeout: 20000 }); }],
  ["a word's own page", "word/est/", null],
];
const SCREENS = [["light", 1000, "light"], ["dark", 1000, "dark"], ["phone", 360, "light"]];

async function main() {
  const server = await serve();
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let bad = 0, runs = 0;
  for (const [screen, width, scheme] of SCREENS) {
    for (const [name, url, setup] of STATES) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
      const pg = await ctx.newPage();
      await pg.route((u) => !u.href.startsWith(BASE), (r) => r.abort());
      try {
        await pg.goto(BASE + url);
        await pg.waitForFunction(() => document.readyState === "complete");
        if (/^(|#)/.test(url) && !/^(word)/.test(url)) {
          await pg.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
          await pg.waitForFunction(() => typeof popHTML === "function" && (() => { try { return /pbig/.test(popHTML("est", null, null, false)); } catch (e) { return false; } })(), null, { timeout: 60000 });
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
  await browser.close();
  server.close();
  console.log(`${runs} page states checked with axe-core, ${bad ? bad + " problem(s)" : "no problems"}`);
  process.exit(bad ? 1 : 0);
}
main();
