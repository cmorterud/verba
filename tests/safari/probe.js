// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Temporary: is what real Safari shows on Psalm 1 what a click reaches, after the page is left open?
// usage (macOS): node tests/safari/probe.js <scenario> <site> [<older site>]
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), { spawn, execFileSync } = require("child_process");
const { PNG } = require("pngjs");
const [scenario, SITE, OLD] = process.argv.slice(2);
let DIR = scenario === "update" ? OLD : SITE;
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const sh = (c, ...a) => { try { return execFileSync(c, a, { encoding: "utf8", timeout: 20000 }); } catch (e) { console.log("  (" + c + " failed: " + e.message.split("\n")[0] + ")"); return ""; } };
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((q, r) => {
  let f = path.join(DIR, decodeURIComponent(new URL(q.url, "http://x").pathname));
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream", "cache-control": "max-age=600" }).end(fs.readFileSync(f)); }
  catch (e) { r.writeHead(404).end(); }
});
let S = "";
async function wd(method, p, body) {
  const r = await fetch("http://127.0.0.1:4455" + S + p, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { "content-type": "application/json" } });
  const v = (await r.json()).value;
  if (v && v.error) throw new Error(p + ": " + v.error + " " + v.message);
  return v;
}
const js = (script, ...args) => wd("POST", "/execute/sync", { script, args });
let shots = 0;
// the real screen, as a person sees it (not Safari's own rendering for WebDriver)
function shot(name) { const f = `shots/${scenario}-${String(++shots).padStart(2, "0")}-${name}.png`; sh("screencapture", "-x", f); return f; }
function differ(a, b, box) {
  if (!fs.existsSync(a) || !fs.existsSync(b)) return "no picture";
  const A = PNG.sync.read(fs.readFileSync(a)), B = PNG.sync.read(fs.readFileSync(b));
  if (A.width !== B.width || A.height !== B.height) return "sizes differ";
  const k = A.width / box.sw; let n = 0, all = 0;
  for (let y = Math.round(box.y * k); y < Math.min(A.height, (box.y + box.h) * k); y++) for (let x = Math.round(box.x * k); x < Math.min(A.width, (box.x + box.w) * k); x++) {
    const i = (y * A.width + x) * 4; all++;
    if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 60) n++;
  }
  return `${n} of ${all} points`;
}
const WORDS = `return [...document.querySelectorAll('.rtext .w')].map((w,i)=>{const r=w.getClientRects()[0];if(!r)return null;const x=r.x+r.width/2,y=r.y+r.height/2;if(y<5||y>innerHeight-5)return null;const e=document.elementFromPoint(x,y);return{i,t:w.textContent,x:Math.round(x),y:Math.round(y),ok:w.contains(e)}}).filter(Boolean)`;
// a small copy of a picture in the log, to be looked at (the uploaded pictures can't be fetched everywhere)
function toLog(f) { const j = f.replace(".png", ".jpg"); sh("sips", "-Z", "1100", "-s", "format", "jpeg", "-s", "formatOptions", "45", f, "--out", j); if (fs.existsSync(j)) console.log("PIC " + path.basename(j) + " " + fs.readFileSync(j).toString("base64")); }
async function look(label) {
  const first = shot(label + "-as-found");
  const at = await js("return [location.pathname, document.getElementById('rText').dataset.ch, document.visibilityState, document.querySelectorAll('.rtext .w').length]");
  let wrong = [], n = 0, open = "";
  const ws = await js(WORDS), covered = ws.filter((w) => !w.ok).map((w) => w.t);
  for (let i = 2; i < ws.length; i += Math.ceil(ws.length / 10)) {
    const w = (await js(WORDS)).find((x) => x.i === ws[i].i);
    if (!w || !w.ok) continue;
    await wd("POST", "/actions", { actions: [{ type: "pointer", id: "m", parameters: { pointerType: "mouse" }, actions: [{ type: "pointerMove", duration: 0, x: w.x, y: w.y }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
    await wait(0.3);
    const h = await js("const h=document.querySelector('#pop:not([hidden]) h3');return h&&h.textContent"); n++;
    if (h !== w.t) wrong.push(w.t + " -> " + h);
    if (i === 2) open = shot(label + "-popup");
    await js("const b=document.querySelector('#pop:not([hidden]) [data-popclose]');if(b)b.click()");
  }
  await wait(0.5);
  const before = shot(label + "-before-redraw");
  const y = await js("const y=scrollY;document.body.style.display='none';document.body.offsetTop;return y");
  await wait(0.5); await js("document.body.style.display='';scrollTo(0,arguments[0])", y); await wait(1);
  const after = shot(label + "-after-redraw");
  const box = await js("return {x:screenX+20,y:screenY+(outerHeight-innerHeight)+10,w:innerWidth-60,h:innerHeight-60,sw:screen.width}");
  console.log(`${label}: at ${at.join(" ")}; ${n} clicks, wrong: ${JSON.stringify(wrong)}; covered: ${JSON.stringify(covered)}; as found vs redrawn: ${differ(first, after, box)}; before vs after redraw: ${differ(before, after, box)}; control, popup open vs closed: ${open && differ(open, after, box)}`);
  toLog(first); if (open) toLog(open);
}
(async () => {
  fs.mkdirSync("shots", { recursive: true });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const driver = spawn("safaridriver", ["-p", "4455"], { stdio: "inherit" });
  await wait(3);
  const s = await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari" } } });
  S = "/session/" + s.sessionId;
  console.log("Safari " + s.capabilities.browserVersion, sh("sw_vers", "-productVersion").trim(), "scenario " + scenario);
  try {
    if (scenario === "blank") {
      await wd("POST", "/window/rect", { x: 0, y: 30, width: 1000, height: 700 });
      const page = fs.readFileSync(path.join(SITE, "bible/ps/1/index.html"), "utf8"), css = fs.readFileSync(path.join(SITE, "app.css"), "utf8").split("\n");
      let made = 0;
      const until = Date.now() + 11 * 60e3;
      // is anything drawn? (true: the page shows)
      async function drawn(name, html, keep, after) {
        const f0 = `t${++made}.html`; fs.writeFileSync(path.join(SITE, f0), html);
        await wd("POST", "/url", { url: `http://127.0.0.1:${server.address().port}/${f0}` }); await wait(2.5);
        if (after) { await js(after); await wait(1.5); }
        const f = shot(name.replace(/\W+/g, "_")), A = PNG.sync.read(fs.readFileSync(f)); let n = 0;
        for (let y = A.height * 0.2 | 0; y < A.height * 0.85; y += 2) for (let x = A.width * 0.1 | 0; x < A.width * 0.9; x += 2) { const i = (y * A.width + x) * 4; if (A.data[i] + A.data[i + 1] + A.data[i + 2] < 740) n++; }
        console.log(`round ${name}: ${n ? "drawn" : "BLANK"} (${n})`); if (keep) toLog(f);
        return n > 0;
      }
      const text = "<h1>Plain page</h1>" + "<p>Hello, some words here.</p>".repeat(60);
      const plain = (style, body = text) => `<!DOCTYPE html><meta charset=utf-8><title>t</title><style>${style}</style><body>${body}`;
      const noScripts = page.replace(/<script\b[\s\S]*?<\/script>/g, ""), link = /<link rel="stylesheet"[^>]*>/;
      const styled = (lines) => noScripts.replace(link, "").replace("</head>", () => `<style>${lines.join("\n")}</style></head>`);
      await drawn("plain short", plain("", "<h1>Plain</h1>"));
      await drawn("plain tall", plain(""), true);
      await drawn("plain light-dark", plain(":root{color-scheme:light dark}body{background:light-dark(#fff,#111);color:light-dark(#111,#fff)}"));
      await drawn("plain with a layer", plain("h1{will-change:transform}"));
      await drawn("plain with a sideways scroller", plain("div{overflow-x:auto;white-space:nowrap;width:300px}", "<div>" + "wide ".repeat(200) + "</div>" + text));
      await drawn("plain with viewport and theme color", plain("").replace("<title>", '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#9b1c1a"><title>'));
      await drawn("verba", page, true);
      await drawn("verba, scrolled", page, true, "scrollTo(0,300)");
      await drawn("verba, no scripts", noScripts);
      await drawn("verba, no scripts, no css", styled([]));
      if (!(await drawn("verba, no scripts, css inline", styled(css)))) {
        // drop lines of the css while the page stays blank (a line is a rule, or a whole small block)
        let keep = css.slice(), size = Math.ceil(keep.length / 2);
        while (size >= 1 && Date.now() < until) {
          let cut = false;
          for (let i = 0; i < keep.length && Date.now() < until;) {
            const less = keep.slice(0, i).concat(keep.slice(i + size));
            if (!(await drawn(`css ${less.length} lines`, styled(less)))) { keep = less; cut = true; } else i += size;
          }
          if (size === 1 && !cut) break;
          size = size === 1 ? 1 : Math.ceil(size / 2);
        }
        console.log("round needed for a blank page: " + JSON.stringify(keep.map((l) => l.slice(0, 900))));
      }
      return;
    }
    await wd("POST", "/window/rect", { x: 0, y: 30, width: 1000, height: 700 });
    await wd("POST", "/url", { url: `http://127.0.0.1:${server.address().port}/bible/ps/1/` });
    await wait(4);
    await look("start");
    const app = (c) => sh("osascript", "-e", c), handle = await wd("GET", "/window");
    for (let round = 1; round <= (scenario === "long" ? 1 : 3); round++) {
      if (round === 2) await js("document.querySelector('#vRead [data-mkmode=h]').click()");
      const secs = 40 + 20 * round;
      if (scenario === "long") { app('tell application "Finder" to activate'); app('tell application "System Events" to set visible of process "Safari" to false'); sh("pmset", "displaysleepnow"); await wait(45 * 60); sh("caffeinate", "-u", "-t", "3"); app('tell application "Safari" to activate'); }
      if (scenario === "idle") await wait(secs);
      if (scenario === "hide") { app('tell application "Finder" to activate'); app('tell application "System Events" to set visible of process "Safari" to false'); await wait(secs); app('tell application "Safari" to activate'); }
      if (scenario === "minimize") { await wd("POST", "/window/minimize", {}); await wait(secs); await wd("POST", "/window/rect", { x: 0, y: 30, width: 1000, height: 700 }); }
      if (scenario === "tab") {
        const t = await wd("POST", "/window/new", { type: "tab" }); await wd("POST", "/window", { handle: t.handle });
        await wd("POST", "/url", { url: `http://127.0.0.1:${server.address().port}/bible/is/${round}/` }); await wait(secs);
        await wd("DELETE", "/window"); await wd("POST", "/window", { handle });
      }
      if (scenario === "sleep") { sh("pmset", "displaysleepnow"); await wait(secs); sh("caffeinate", "-u", "-t", "3"); }
      if (scenario === "resize") for (const [w, h] of [[700, 600], [1000, 700], [820, 500], [1000, 700]]) { await wd("POST", "/window/rect", { x: 0, y: 30, width: w, height: h }); await wait(1); }
      if (scenario === "update") { DIR = SITE; await wait(secs); }
      await wait(1);
      await look("round" + round);
    }
  } finally { await wd("DELETE", "").catch(() => {}); driver.kill(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
