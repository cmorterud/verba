// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes the two link preview pictures from the built site, so they show the app as it is now:
//   assets/og.png               1200x630, shown when a page of the site is shared
//   .github/social-preview.png  1280x640, for the GitHub repo (uploaded by hand in its settings)
// It opens John 1, turns the case colors on, taps "verbum", and sets that verse and its popup on a card.
//
// usage: node tools/site/build.js /tmp/site && node tools/preview/make.js /tmp/site
//   needs Playwright with Chromium, and the internet for the site's fonts
"use strict";
const fs = require("fs"), http = require("http"), path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..");
const DIR = path.resolve(process.argv[2] || path.join(ROOT, "_site"));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json" };
const PICTURES = [
  { file: "assets/og.png", width: 1200, height: 630, foot: "verbalatin.org" },
  { file: ".github/social-preview.png", width: 1280, height: 640, foot: "verbalatin.org · free and open source" },
];

const STYLE = `
  body{margin:0;background:#9b1c1a;overflow:hidden}
  .shot{width:100vw;height:100vh;box-sizing:border-box;padding:0 64px;display:grid;grid-template-columns:1fr 560px;gap:56px;align-items:center}
  .shot h1{color:#fff;font-size:104px;font-weight:700;letter-spacing:.03em;margin:0 0 26px -4px}
  .shot .say{color:#fff;font-size:38px;line-height:1.28;margin:0 0 22px}
  .shot .what{color:#f6dcd8;font-size:25px;line-height:1.4;margin:0 0 34px;text-wrap:balance}
  .shot .foot{color:#fff;font-size:25px;font-weight:600;margin:0;white-space:nowrap}
  .shot .sheet{background:#fff;border-radius:22px;box-shadow:0 18px 50px #0006;padding:30px 32px 32px}
  .shot .rtext{max-width:none;margin:0;padding:0}
  .shot .rtext p.v{font-size:31px;line-height:1.6;margin:0;padding:0;text-indent:0}
  .shot .pop{position:static;width:auto;max-height:none;margin:20px 0 0;padding:20px 24px;border-radius:16px;box-shadow:0 8px 24px #0002}
  .shot .pop h3{font-size:31px}
  .shot .pop .pbig{font-size:34px;margin:4px 0 8px}
  .shot .pop .pkind{font-size:23px;margin:0 0 4px}
`;

function serve() {
  const server = http.createServer((req, res) => {
    let f = path.join(DIR, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!f.startsWith(DIR)) return void res.writeHead(403).end();
    try {
      if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
      res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
    } catch (e) { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// Runs in the page: keep only the verse and the parts of the popup that read at a small size.
function compose({ style, foot }) {
  const verse = document.getElementById("v1"), pop = document.getElementById("pop");
  verse.querySelectorAll(".vn, .enb").forEach((e) => e.remove());
  [...pop.children].forEach((e) => { if (!e.matches("h3, .pbig, .pkind")) e.remove(); });
  pop.removeAttribute("style");
  const text = document.getElementById("rText");
  text.replaceChildren(verse);
  const shot = document.createElement("div");
  shot.className = "shot";
  shot.innerHTML = `<div><h1>Verba</h1><p class="say">Read real Latin.<br>Tap any word<br>to see what it means.</p>
    <p class="what">The Bible, Augustine and Aquinas, with a full dictionary</p><p class="foot"></p></div><div class="sheet"></div>`;
  shot.querySelector(".foot").textContent = foot;
  shot.querySelector(".sheet").append(text, pop);
  document.body.replaceChildren(shot);
  document.head.insertAdjacentHTML("beforeend", `<style>${style}</style>`);
}

async function main() {
  const server = await serve(), base = `http://127.0.0.1:${server.address().port}/`;
  const proxy = process.env.HTTPS_PROXY;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: "127.0.0.1" } } : {});
  try {
    await Promise.all(PICTURES.map(async ({ file, width, height, foot }) => {
      const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: "light" });
      await ctx.addInitScript(() => localStorage.setItem("verba-marks", "c"));
      const page = await ctx.newPage();
      // only the site and its fonts: no visit is counted
      await page.route((u) => !u.href.startsWith(base) && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), (r) => r.abort());
      await page.goto(base + "bible/jo/1/");
      await page.waitForSelector("#v1 .w[data-k=NOM]");
      await page.locator("#v1 .w", { hasText: /^verbum$/ }).first().click();
      await page.waitForSelector("#pop:not([hidden]) .pjob");
      await page.evaluate(compose, { style: STYLE, foot });
      await page.evaluate(() => document.fonts.ready);
      const missing = await page.evaluate(() => ["Cinzel", "Source Sans 3", "Source Serif 4"].filter((n) => ![...document.fonts].some((f) => f.family.replace(/"/g, "") === n && f.status === "loaded")));
      if (missing.length) throw new Error(`fonts did not load: ${missing.join(", ")}`);
      await page.screenshot({ path: path.join(ROOT, file) });
      console.log(`${file} ${width}x${height}`);
    }));
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
