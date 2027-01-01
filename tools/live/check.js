// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Is the published site working, as a reader meets it? The tests check the site before it is
// published; this checks the site itself, and the photos of printed pages, which are kept apart
// from it (Cloudflare R2, scans.verbalatin.org) and which no test loads.
//
//   node tools/live/check.js             pages, files, scan images, the last deploy
//   node tools/live/check.js --browser   and a word tapped in Chromium, its scan shown (needs Playwright)
//
// Every scan is checked at a few places, chosen anew each day (or by --seed=N, to run one again):
// the page's own way, from the live index to the live map of a chapter to the photo of its page.
// It only reads, and asks for about a hundred files.
"use strict";
const { execFileSync } = require("child_process");
const path = require("path");
const zlib = require("zlib");
const { unpack } = require("../../scanmap.js");
const { TEXTS } = require("../../reader.js");

const SITE = "https://verbalatin.org/", REPO = process.env.GITHUB_REPOSITORY || "cmorterud/verba";
const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const seed = Number(arg("seed")) || Math.floor(Date.now() / 864e5);
const problems = [];
const fail = (what) => { problems.push(what); console.log("FAIL " + what); };

// the same numbers for the same seed
let state = seed;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const pick = (list, n) => {
  const from = [...list], out = [];
  while (from.length && out.length < n) out.push(from.splice(Math.floor(random() * from.length), 1)[0]);
  return out;
};

// A file, or the reason it can't be had. Three tries, so one lost connection isn't an alarm.
async function get(url) {
  let why;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 4000 * i));
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      const data = Buffer.from(await r.arrayBuffer());
      if (r.ok) return { data, type: r.headers.get("content-type") || "" };
      why = "HTTP " + r.status;
      if (r.status === 404) break;
    } catch (e) { why = (e.cause && e.cause.code) || e.name; }
  }
  fail(`${url}: ${why}`);
  return null;
}
const text = async (url) => { const f = await get(url); return f && f.data.toString("utf8"); };
const json = async (url) => {
  const t = await text(url);
  if (t === null) return null;
  try { return JSON.parse(t); } catch (e) { fail(`${url}: not JSON`); return null; }
};

async function checkFiles() {
  const page = await text(SITE);
  if (page === null) return;
  const files = [...page.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="?([^"\s>:]+\.(?:js|css))\b/g)].map((m) => m[1]).filter((f) => !f.startsWith("//"));
  if (files.length < 10) fail(`the front page loads only ${files.length} scripts and styles`);
  await Promise.all(files.map(async (f) => { const t = await text(SITE + f); if (t !== null && !t.trim()) fail(`${f} is empty`); }));
  const dict = await get(SITE + "data.json");
  if (dict && dict.data.length < 1e6) fail(`data.json, the dictionary, is only ${dict.data.length} bytes`);
  console.log(`${files.length} scripts and styles, the dictionary`);
}

async function checkPages() {
  const index = await text(SITE + "sitemap.xml");
  if (index === null) return;
  const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  let total = 0, read = 0;
  for (const map of locs(index)) {
    const xml = await text(map);
    if (xml === null) continue;
    const pages = locs(xml);
    if (!pages.length) fail(`${map} lists no pages`);
    total += pages.length;
    await Promise.all(pick(pages, 4).map(async (url) => {
      const html = await text(url);
      if (html === null) return;
      read++;
      if (!html.includes(`<link rel="canonical" href="${url}"`) || !html.includes("</html>")) fail(`${url}: not the page for that address, or not whole`);
    }));
  }
  if (total < 10000) fail(`the sitemap lists only ${total} pages`);
  console.log(`${read} pages of the ${total} in the sitemap`);
}

async function checkScans() {
  // the names of the maps, from git's list: their contents needn't be checked out
  const names = execFileSync("git", ["ls-tree", "-r", "--name-only", "HEAD", ...TEXTS.map((t) => `${t.text}/scan`)],
    { cwd: path.join(__dirname, "../.."), encoding: "utf8", maxBuffer: 1 << 26 }).split("\n");
  for (const { text: t } of TEXTS) {
    const idx = await json(`${SITE}${t}/scan/index.json`);
    if (!idx) continue;
    if (!idx.scans.length) fail(`${t}: its index names no scan`);
    for (const scan of idx.scans) {
      const dir = `${t}/scan/${scan.id}/`, maps = names.filter((n) => n.startsWith(dir));
      if (!maps.length) { fail(`${dir}: no maps`); continue; }
      const images = await Promise.all(pick(maps, 5).map(async (map) => {
        const f = await get(SITE + map + (idx.packed ? ".gz" : ""));
        if (!f) return;
        let words;
        try {
          const raw = f.data[0] === 0x1f && f.data[1] === 0x8b ? zlib.gunzipSync(f.data) : f.data;
          words = (idx.packed ? unpack : (m) => m)(JSON.parse(raw)).words;
        } catch (e) { fail(`${map}: can't be read (${e.message})`); return; }
        const leaves = [...new Set(Object.values(words).flat().filter(Boolean).map((w) => w[0]))];
        if (!leaves.length) return; // a chapter this copy doesn't have
        const url = idx.image_base + scan.image.replace("{leaf}", pick(leaves, 1)[0]);
        const img = await get(url);
        if (!img) return;
        const kind = img.data.toString("latin1", 4, 12), whole = img.data.length > 5000;
        if (!img.type.startsWith("image/") || (url.endsWith(".avif") && kind !== "ftypavif") || !whole) fail(`${url}: not a photo (${img.type}, ${img.data.length} bytes)`);
        else return url;
      }));
      const good = images.filter(Boolean).length;
      if (!good) fail(`${dir}: no page photo could be checked`);
      console.log(`${t}, ${scan.id}: ${good} page photos`);
    }
  }
}

// A deploy that fails leaves the old site up, so nothing looks wrong.
async function checkDeploy() {
  if (!process.env.GITHUB_TOKEN) { console.log("the last deploy: not checked (no GITHUB_TOKEN)"); return; }
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/pages.yml/runs?branch=main&status=completed&per_page=20`,
    { headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) { fail(`the list of deploys: HTTP ${r.status}`); return; }
  // a run cancelled by a newer one says nothing
  const last = (await r.json()).workflow_runs.find((x) => x.event !== "pull_request" && x.conclusion !== "cancelled");
  if (!last) fail("no deploy found");
  else if (last.conclusion !== "success") fail(`the last deploy failed, so the site is behind main: ${last.html_url}`);
  else console.log(`the last deploy: ${last.head_sha.slice(0, 8)}, ${last.updated_at}`);
}

// One word as a reader opens it, in each text: the popup's words and the photo of its line.
async function checkBrowser() {
  const { launch } = require("../../tests/lib/browsers.js");
  const browser = await launch();
  try {
    await Promise.all(["bible/jo/1/", "confessions/1/", "prayers/ave-maria/", "talks/ave/1/", "summa/ia/2/", "scg/1/1/"].map(async (at) => {
      const page = await browser.newPage();
      try {
        // not counted as a visit
        await page.route(/goatcounter|gc\.zgo\.at/, (r) => r.abort());
        await page.goto(SITE + at, { waitUntil: "load", timeout: 30000 });
        await page.locator("[data-k] .w").nth(3).click({ timeout: 15000 });
        await page.waitForSelector("#pop .pbig", { timeout: 30000 });
        if (!(await page.locator("#pop .pscan[open]").count())) await page.click("#pop .pscan summary", { timeout: 5000 });
        await page.waitForFunction(() => { const i = document.querySelector("#pop .sprim img"); return i && i.complete && i.naturalWidth > 500; }, null, { timeout: 30000 });
        console.log(`${at} in a browser: “${(await page.locator(".w.sel").innerText()).trim()}”, its popup and its photo`);
      } catch (e) { fail(`${at} in a browser: ${e.message.split("\n")[0]}`); }
    }));
  } finally { await browser.close(); }
}

(async () => {
  await Promise.all([checkFiles(), checkPages(), checkScans(), checkDeploy()]);
  if (process.argv.includes("--browser")) await checkBrowser();
  if (problems.length) { console.log(`\n${problems.length} problem${problems.length > 1 ? "s" : ""} (seed ${seed})`); process.exit(1); }
  console.log("\nThe site is up and whole.");
})();
