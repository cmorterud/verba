// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Verba opened from a phone's Home Screen, as an app: there is no browser around it, so no Back button
// and no address. This adds a bar that stays at the top: Back, where you are, look up a word, Share.
// It also keeps the page and the place on it, so the app opens where the reader left off.
//
// A script in index.html's head marks the page (<html class="app">) before anything is drawn, and on the
// front page goes to the kept page when the app has just been opened. In a browser tab none of this runs.
//
// Back: a browser doesn't tell a page whether there is anything to go back to. So each history entry
// carries its number (history.state.i), and sessionStorage "verba-app" has the number of the last one
// shown. An entry without a number is new: it comes after that one.
(function (root) {
  // the number of the entry shown. state: history.state; last: what sessionStorage has
  // (null: the app has just been opened; "resume": it has just gone to the kept page)
  function depth(state, last, length) {
    if (state && typeof state.i === "number") return state.i;
    return last === null || last === "resume" || length < 2 ? 0 : (+last || 0) + 1;
  }
  root.VerbaApp = { depth, on: false, update() {}, barHeight: () => 0 };
  if (typeof module !== "undefined") { module.exports = root.VerbaApp; return; }
  if (!document.documentElement.classList.contains("app")) return;

  const ROOT = new URL(document.baseURI).href;
  const get = (box, k) => { try { return box.getItem(k); } catch (e) { return null; } };
  const put = (box, k, v) => { try { box.setItem(k, v); } catch (e) {} };

  const bar = document.createElement("nav");
  bar.className = "appbar";
  bar.setAttribute("aria-label", "App");
  bar.innerHTML = `<button type="button" class="abback" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 4.5 7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Back</button>
    <span class="abtitle" aria-hidden="true"></span>
    <a class="abfind" href="./" data-view="dict" data-focus aria-label="Look up a word"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></a>
    <button type="button" class="abshare" aria-label="Share this page"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M8 10.5H5.5V21h13V10.5H16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  document.body.prepend(bar);
  const back = bar.querySelector(".abback"), title = bar.querySelector(".abtitle"), share = bar.querySelector(".abshare");
  back.addEventListener("click", () => history.back());
  share.hidden = !navigator.share;
  // (closing the share sheet without choosing rejects)
  share.addEventListener("click", () => navigator.share({ title: document.title, url: location.href }).catch(() => {}));

  // what the page on the screen is called: its own heading
  function heading() {
    if (!document.getElementById("vDict").hidden) return "Dictionary";
    const h = [...document.querySelectorAll("main .vh")].find((x) => x.offsetParent);
    return h ? h.textContent : "";
  }
  // app.js calls this whenever it has shown a view, drawn a chapter or changed the address
  function update() {
    const s = history.state, i = depth(s, get(sessionStorage, "verba-app"), history.length);
    if (!s || s.i !== i) history.replaceState(Object.assign({}, s, { i }), "", location.href);
    put(sessionStorage, "verba-app", String(i));
    back.hidden = i < 1;
    title.textContent = heading();
  }
  Object.assign(root.VerbaApp, { on: true, update, barHeight: () => bar.offsetHeight });

  // app.js scrolls to history.state.y when it first draws the page
  if (get(sessionStorage, "verba-app") === "resume") history.replaceState({ y: +get(localStorage, "verba-last-y") || 0, i: 0 }, "", location.href);
  update();
  window.addEventListener("popstate", update);
  window.addEventListener("pageshow", (ev) => { if (ev.persisted) update(); }); // Back to a page the browser had kept whole

  // the phone may close the app at any time after it is put away, without a word
  const keep = () => {
    put(localStorage, "verba-last", location.href.slice(ROOT.length));
    put(localStorage, "verba-last-y", String(Math.round(window.scrollY)));
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") keep(); });
  window.addEventListener("pagehide", keep);
})(typeof window !== "undefined" ? window : globalThis);
