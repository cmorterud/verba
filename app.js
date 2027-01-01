// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The page's interface: views, routing, the readers and the word popup.
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const L = LatinEnglish;
const G = LatinGrammar;
const { routeURL, parseRoute, slugWord } = VerbaSite;
const { popHTML, saveLabel } = VerbaPopup;
const { entryById, wordHTML, englishHTML, tableHTML, tipHTML, wordHref } = VerbaLookup;
let view = "dict", declDone = false;
const splitHTML = (vs) => (vs && vs.length ? vs.map((v) => esc(v.s) + (v.e ? `<span class="end">${esc(v.e)}</span>` : "") + esc(v.t || "")).join(" / ") : "—");
let en = null, mode = "la", pending = null, timer = null;


// ---------- label explanations on hover ----------
let tipChip = null, tipTimer = null, tipPinned = false;
// On a phone, upright or turned sideways, popups are a sheet over the foot of the screen (the same query as .pop in app.css)
const SHEET = window.matchMedia("(max-width:600px),(max-height:500px)");
function placeFloat(el, anchor) {
  if (SHEET.matches) { el.style.left = ""; el.style.top = ""; return; }
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  const left = Math.max(8, Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - w - 8));
  let top = r.bottom + window.scrollY + 8;
  if (r.bottom + el.offsetHeight + 16 > window.innerHeight && r.top - el.offsetHeight - 16 > 0) top = r.top + window.scrollY - el.offsetHeight - 8;
  el.style.left = left + "px";
  el.style.top = top + "px";
}
function showTip(chip, pin) {
  clearTimeout(tipTimer);
  const c = VerbaLookup.chip(+chip.dataset.chip);
  if (!c) return;
  const tip = $("tip");
  if (tipChip !== chip || tip.hidden) {
    tip.innerHTML = tipHTML(c);
    tip.hidden = false;
    placeFloat(tip, chip);
    if (tipChip) tipChip.setAttribute("aria-expanded", "false");
    tipChip = chip;
    chip.setAttribute("aria-expanded", "true");
  }
  if (pin) tipPinned = true;
}
function hideTip(now) {
  clearTimeout(tipTimer);
  const go = () => { $("tip").hidden = true; if (tipChip) tipChip.setAttribute("aria-expanded", "false"); tipChip = null; tipPinned = false; };
  if (now) go(); else tipTimer = setTimeout(() => { if (!tipPinned) go(); }, 250);
}
document.addEventListener("mouseover", (ev) => {
  const chip = ev.target.closest(".chip[data-chip]");
  if (chip) { clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(chip), 120); return; }
  if (ev.target.closest("#tip")) clearTimeout(tipTimer);
});
document.addEventListener("mouseout", (ev) => {
  const from = ev.target.closest(".chip[data-chip], #tip");
  if (!from) return;
  const to = ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest(".chip[data-chip], #tip");
  if (to === from || (to && to.id === "tip") || (from.id === "tip" && to === tipChip)) return;
  hideTip(false);
});
document.addEventListener("focusin", (ev) => { const chip = ev.target.closest && ev.target.closest(".chip[data-chip]"); if (chip) showTip(chip); });

// On phones the tabs scroll sideways: keep the current one in sight
function showTab() {
  const nav = document.querySelector(".tabs"), cur = nav && nav.querySelector("[aria-current]");
  if (!cur || nav.scrollWidth <= nav.clientWidth) return tabFade();
  const l = cur.offsetLeft - nav.offsetLeft, r = l + cur.offsetWidth;
  if (l < nav.scrollLeft + 16) nav.scrollLeft = l - 16;
  else if (r > nav.scrollLeft + nav.clientWidth - 48) nav.scrollLeft = r - nav.clientWidth + 48;
  tabFade();
}
// fade the right edge while more tabs are out of sight
function tabFade() { const nav = document.querySelector(".tabs"); if (nav) nav.classList.toggle("tfade", nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4); }
document.querySelector(".tabs").addEventListener("scroll", tabFade, { passive: true });
window.addEventListener("resize", tabFade);
showTab();
function showView(v, sub) {
  view = v;
  $("vDict").hidden = v !== "dict";
  $("vDecl").hidden = v !== "decl";
  $("vEnd").hidden = v !== "end";
  $("vBible").hidden = v !== "bible";
  readers.forEach((r) => { $("v" + r.view[0].toUpperCase() + r.view.slice(1)).hidden = v !== r.view; });
  $("vCards").hidden = v !== "cards";
  $("vStart").hidden = v !== "start";
  if ($("vPage")) $("vPage").hidden = v !== "page";
  const reader = readerOf(v);
  if (!reader) closePop();
  if (v === "page") document.title = firstTitle;
  else if (v !== "read" && v !== "conf" && v !== "dict") document.title = VerbaSite.title.home;
  $("dictCtl").hidden = v !== "dict";
  $("status").hidden = v !== "dict";
  const tab = (reader && reader.t.tab) || v;
  document.querySelectorAll(".tabs button").forEach((b) => (b.dataset.view === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  showTab();
  VerbaApp.update();
  // the readers need no dictionary until a word is tapped
  if (reader) return reader.draw(sub);
  if (v === "cards") return VerbaCardsView();
  if (v === "start") { document.title = "Start here: the Latin Bible from easiest to hardest | Verba"; return VerbaStartView(); }
  if (!en) return;
  if (v === "decl") {
    renderDecl();
    const t = sub && document.getElementById("d-" + sub);
    if (t) t.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  }
  if (v === "bible") return renderBible();
  if (v === "end") {
    if (sub !== undefined) $("eq").value = sub ? "-" + sub : $("eq").value;
    renderEnd();
  }
}
// Address-bar handling. push = a new history entry (so Back returns here); otherwise the current entry is updated.
// Before leaving a page, its scroll position is saved in its history entry, so Back can restore it.
// Each view has a route name, and an address (site.js): chapters have real ones (bible/lc/1/), the
// rest stay after # on the main page (#gratia). Every page names the site's root in <base href>,
// so relative addresses mean the same thing on all of them, also after the address bar changes.
const ROOT = new URL(document.baseURI);
const routeOf = (u) => (u.origin === ROOT.origin && u.pathname.startsWith(ROOT.pathname) ? parseRoute(u.pathname.slice(ROOT.pathname.length), u.hash) : null);
const currentRoute = () => routeOf(location);
const firstTitle = document.title;
let lastRoute = currentRoute();
const firstRoute = lastRoute;
// Count a view opened inside the app (if GoatCounter loaded; blockers are fine). visits.js says what is
// sent: never a word someone looked up.
const visitPath = () => VerbaVisits.path(location.pathname.slice(ROOT.pathname.length), location.hash);
let lastCounted = visitPath(), countTimer = null, fromTyping = false;
function countView(delay) {
  clearTimeout(countTimer);
  countTimer = setTimeout(() => {
    const path = visitPath();
    if (path === lastCounted) return;
    lastCounted = path;
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(); } catch (e) {}
  }, delay || 0);
}
function saveScroll() {
  try { history.replaceState(Object.assign({}, history.state, { y: window.scrollY }), "", location.href); } catch (e) {}
}
function setHash(name, push) {
  const url = new URL(routeURL(name), ROOT).href;
  lastRoute = name;
  if (location.href === url) return;
  try {
    if (push) { saveScroll(); history.pushState({}, "", url); }
    else history.replaceState(history.state, "", url);
    VerbaApp.update();
    countView(push && !fromTyping ? 0 : 1500);
  } catch (e) { try { location.href = url; } catch (_) {} }
}

const CHIPS = ["ae", "a", "am", "arum", "as", "i", "is", "o", "um", "us", "orum", "os", "e", "em", "es", "ibus", "ium", "ia", "ui", "uum", "ei", "erum", "ebus"];
$("echips").innerHTML = CHIPS.map((c) => `<button type="button" data-end="${c}">-${c}</button>`).join("");

function renderEnd() {
  const q = $("eq").value.trim();
  const out = $("eout");
  if (!q) { out.innerHTML = `<p class="note">Pick an ending above or type one.</p>`; return; }
  const r = G.findEnding(en, q, $("erare").checked);
  setHash("endings-" + r.end);
  if (!r.rows.length) {
    out.innerHTML = `<div class="dym"><p>No ${$("erare").checked ? "" : "common "}noun or adjective ending is <b>-${esc(r.end)}</b>.${$("erare").checked ? "" : " Try ticking \"Include rare and early forms\"."} If it is a whole word: <button type="button" class="link" data-w="${esc(r.end)}">Look up "${esc(r.end)}" in the dictionary</button></p></div>`;
    return;
  }
  const labels = [...new Set(r.rows.flatMap((x) => x.hits.map((h) => h.label)))];
  const decls = [...new Set(r.rows.filter((x) => x.kind === "N").map((x) => x.decl.replace(/ \(.*\)/, "")))];
  out.innerHTML = `<p class="esum"><b>-${esc(r.end)}</b> can be: ${esc(labels.join(", "))}.${decls.length ? ` <span class="note">On nouns it appears in the ${esc(decls.join(", "))}.</span>` : ""}</p>` +
    r.rows.map((x) => `<div class="erow"><div class="who"><a class="wbtn" href="${wordHref(x.word)}" data-w="${esc(x.word)}">${esc(x.word)}</a> <span class="g">${esc(x.gloss)}</span><small>${esc(x.decl)}${x.link ? ` · <a href="${routeURL(x.link)}">chart</a>` : ""}</small></div><ul>${x.hits.map((h) => `<li>${esc(h.s)}<span class="end">${esc(h.e)}</span> = ${esc(h.label)}${h.genders.size && h.genders.size < 3 ? ` <span class="g">(${esc([...h.genders].map((g) => ({ M: "masculine", F: "feminine", N: "neuter" }[g])).join(", "))})</span>` : ""}${h.common ? "" : ` <span class="g">(rare or early)</span>`}</li>`).join("")}</ul></div>`).join("") +
    `<p class="note">These are sample words. Other words in the same declension use the same endings.</p>`;
}

function chartHTML(sec, caseCol) {
  return `<h4>${esc(sec.title)}</h4><div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table><thead><tr><th>Case</th>${sec.cols.map((c) => `<th class="colh"><a class="wbtn" href="${wordHref(c.word)}" data-w="${esc(c.word)}">${esc(c.word)}</a><small>${esc(c.gloss)} · ${esc({ M: "masc.", F: "fem.", N: "neut.", C: "masc./fem." }[c.gender] || "")}</small></th>`).join("")}</tr></thead><tbody>${sec.rows.map((row) => `<tr><th>${esc(row.name)} <small class="g">${esc(row.short)}</small></th>${row.cells.map((c) => `<td>${splitHTML(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function renderDecl() {
  if (declDone) return;
  declDone = true;
  const sum = G.summary(en);
  const D = [
    [1, "rosa, rosae", "Mostly feminine nouns that end in -a."],
    [2, "dominus, dominī", "Masculine -us and -er nouns, and neuter -um nouns."],
    [3, "rēx, rēgis", "The biggest group. The first form can look like anything, so learn the second form too."],
    [4, "manus, manūs", "Mostly masculine -us nouns, plus a few neuters in -ū."],
    [5, "rēs, reī", "A small group of mostly feminine nouns ending in -ēs."],
  ];
  const sumTable = sum.map((t) => `<h4>${t.title}</h4><div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table><thead><tr><th>Case</th>${t.heads.map((h) => `<th>${G.ORD[h.d]}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr><th>${esc(r.name)}</th>${r.ends.map((x) => `<td>${x === "(varies)" ? `<span class="g">varies</span>` : `<span class="end">${esc(x)}</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`).join("");
  const extra = {
    1: "",
    2: `<ul class="rules"><li><b>Speaking to someone:</b> <b>-us</b> becomes <b>-e</b> (<i>domine!</i>). Words like <i>fīlius</i> end in <b>-ī</b> (<i>fīlī!</i>).</li><li><b>Words in -er:</b> some keep the e (<i>puer, puerī</i>). Others drop it (<i>ager, agrī</i>).</li></ul>`,
    3: `<p><b>i-stems</b> are 3rd declension nouns with an extra i in a few endings. The main one is <b>-ium</b> in the genitive plural, instead of -um. Neuter i-stems also have <b>-ī</b> (ablative singular) and <b>-ia</b> (plural).</p><p>A noun is usually an i-stem if:</p><ul class="rules"><li>its first two dictionary forms have the same number of syllables (<i>cīvis, cīvis</i>; <i>hostis, hostis</i>), or</li><li>its second form has two consonants before <i>-is</i> (<i>urbs, urbis</i> → <i>urbium</i>; <i>mōns, montis</i> → <i>montium</i>), or</li><li>it is neuter and ends in -e, -al or -ar (<i>mare, animal, exemplar</i>).</li></ul>`,
    4: `<p><i>domus</i> (house) is a mix of 2nd and 4th declension. It also has a special form, <i>domī</i>, “at home”.</p>`,
    5: `<p>Apart from <i>rēs</i> (thing) and <i>diēs</i> (day), most 5th declension nouns have no plural.</p>`,
  };
  const secs = D.map(([n, df, blurb]) => {
    const charts = G.nounChart(en, n).map((c) => chartHTML(c)).join("");
    const istem = n === 3 ? `<h4 style="margin-top:20px">i-stems</h4>` + G.nounChart(en, "3i").map((c) => chartHTML(c)).join("") : "";
    return `<section class="dsec" id="d-${n}"><h3>${G.ORD[n]} declension</h3>
      <p><b>How to spot it: the second dictionary form ends in <span class="end">${G.GEN_SHOW[n]}</span></b>, as in <i>${df}</i>. ${esc(blurb)} ${esc(G.GENDER_NOTE[n])}</p>
      ${n === 3 ? extra[3].split("<p><b>i-stems")[0] : extra[n]}
      ${charts}
      ${n === 3 ? `<div style="margin-top:18px">${extra[3]}</div>` + istem : ""}
    </section>`;
  }).join("");
  const adjs = G.adjEntries(en).map((x) => {
    const t = en.table(x.e).filter((s) => s.title !== "Comparison");
    const di = G.declInfo(en, x.e);
    return `<h4 style="margin-top:22px"><a class="wbtn" href="${wordHref(x.word)}" data-w="${esc(x.word)}">${esc(en.dictionaryForm(x.e).text)}</a> <span class="g">${esc(x.gloss)} · ${esc(di.name)}</span></h4>` +
      t.map((s) => `<div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table><thead><tr><th>${esc(s.title)}</th>${s.cols.slice(1).map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((row) => `<tr><th>${esc(G.CASE_NAME[row[0]] || row[0])}</th>${row.slice(1).map((c) => `<td>${splitHTML(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`).join("");
  }).join("");
  // ---- how to read the labels ----
  const amo = en.analyze("amo").find((r) => r.e && r.e.pos === "V" && r.e.a.which === "1");
  const puella = en.analyze("puella").find((r) => r.e && r.e.pos === "N");
  let verbGuide = "", nounGuide = "";
  // the four verb groups (conjugations): the popup's "3rd conjugation" links here
  const CONJ = [["1st", "-āre", "amō, amāre", "love", "amat", "amant", "amet"], ["2nd", "-ēre", "videō, vidēre", "see", "videt", "vident", "videat"],
    ["3rd", "-ere", "dīcō, dīcere", "say", "dīcit", "dīcunt", "dīcat"], ["3rd (-iō type)", "-ere", "capiō, capere", "take", "capit", "capiunt", "capiat"],
    ["4th", "-īre", "audiō, audīre", "hear", "audit", "audiunt", "audiat"]];
  const conjGuide = `<section class="dsec" id="d-conj"><h3>Conjugations: the four verb groups</h3>
      <p><b>In short:</b> a conjugation is a group of verbs that share the same endings. There are four.</p>
      <p><b>How to tell them apart:</b> look at the second word in the dictionary form, the “to ___” form: <i>dīcō, <b>dīcere</b>, dīxī, dictus</i>.</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="guide stack"><thead><tr><th>Group</th><th>“to ___” form ends in</th><th>Model</th><th>he/she does</th><th>they do</th><th>he/she may do</th></tr></thead><tbody>${CONJ.map(([g, inf, m, gl, a, b, c]) => `<tr><th>${g}</th><td><span class="end">${inf}</span></td><td><i>${m}</i> (${gl})</td><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("")}</tbody></table></div>
      <p><b>Easy to mix up:</b> the 2nd and 3rd both end in -ere. Look at “he does”: the 2nd keeps its e (<i>videt</i>), and the 3rd has an i (<i>dīcit</i>).</p>
      <p><b>“May do”</b> (the subjunctive) swaps one vowel. In the 1st group, a becomes e (<i>amat</i>, <i>amet</i>). The others use a (<i>videat</i>, <i>dīcat</i>).</p>
      <p class="note">A few very common verbs fit no group. They are called <b>irregular</b>: <i>sum, esse</i> (be), <i>possum, posse</i> (be able), <i>volō, velle</i> (want), <i>ferō, ferre</i> (carry), <i>eō, īre</i> (go).</p>
      <p><a href="${routeURL("declensions-charts")}">See every form in the verb charts</a>.</p>
    </section>`;
  if (amo) {
    const e = amo.e, gl = "love";
    const vf = (o) => { const f = en.formsSplit(e, (x) => x.pos === "V" && Object.keys(o).every((k) => x.a[k] === o[k]), 1)[0]; return f ? esc(f.s) + `<span class="end">${esc(f.e)}</span>` : "—"; };
    const vp = (o) => esc(L.verbPhrase(gl, Object.assign({ voice: "ACTIVE", mood: "IND", person: "3", num: "S", tense: "PRES" }, o), false).replace(/\s+/g, " ").trim());
    const row = (label, help, o) => `<tr><th>${esc(label)}</th><td>${vf(Object.assign({ voice: "ACTIVE", mood: "IND", person: "3", num: "S", tense: "PRES" }, o))}</td><td><q>${vp(o)}</q></td><td class="g">${esc(help)}</td></tr>`;
    const T = L.T;
    const tbl = (rows) => `<div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="guide stack"><thead><tr><th>Label</th><th>Latin</th><th>English</th><th>What it means</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
    verbGuide = `<section class="dsec" id="d-verbs" style="border-top:0;margin-top:0;padding-top:0"><h3>How to read a verb's labels</h3>
      <p><b>In short:</b> each label answers one question about the verb. Here are the four labels of <b>amāvit</b>:</p>
      <div class="qgrid">
        <div><span>When?</span><b>Perfect tense</b>a finished action</div>
        <div><span>Who acts?</span><b>Active voice</b>the subject does it</div>
        <div><span>What kind of statement?</span><b>Indicative mood</b>a plain fact</div>
        <div><span>Who is the subject?</span><b>3rd person singular</b>he, she or it</div>
      </div>
      <p><b>Put together:</b> <b>amāvit</b> = <q>he (or she) loved</q>.</p>
      <p>Change one answer, and the ending changes. The tables below change one at a time.</p>
      <h4>When? Tense</h4>${tbl(["PRES", "IMPF", "FUT", "PERF", "PLUP", "FUTP"].map((t) => row(T[t][0], T[t][1], { tense: t })))}
      <h4>Who acts? Voice</h4>${tbl([row("active voice", T.ACTIVE[1], {}), row("passive voice", T.PASSIVE[1], { voice: "PASSIVE" })])}
      <h4>What kind of statement? Mood</h4>${tbl([row("indicative mood", T.IND[1], {}), row("subjunctive mood", "not a plain fact: a wish, a purpose or a “might”", { mood: "SUB" }), `<tr><th>imperative mood</th><td>${vf({ voice: "ACTIVE", mood: "IMP", person: "2", num: "S", tense: "PRES" })}</td><td><q>love!</q></td><td class="g">a command</td></tr>`, `<tr><th>infinitive</th><td>${vf({ voice: "ACTIVE", mood: "INF", tense: "PRES" })}</td><td><q>to love</q></td><td class="g">the "to ___" form; no person</td></tr>`])}
      <h4>Who is the subject? Person and number</h4>${tbl([["1", "S"], ["2", "S"], ["3", "S"], ["1", "P"], ["2", "P"], ["3", "P"]].map(([pp, n]) => row(T[pp + n][0], T[pp + n][1], { person: pp, num: n })))}
      <p class="note">Latin often has no word for “he” or “she”. The ending already says it: <i>amat</i> alone means “he loves” or “she loves”.</p>
    </section>`;
  }
  if (puella) {
    const e = puella.e;
    const nf2 = (c, n) => { const f = en.formsSplit(e, (x) => x.pos === "N" && x.a.case === c && x.a.num === n, 1)[0]; return f ? esc(f.s) + `<span class="end">${esc(f.e)}</span>` : "—"; };
    const EX = { NOM: "The girl sings.", GEN: "the girl's book (the book of the girl)", DAT: "I give it to the girl.", ACC: "I see the girl.", ABL: "with the girl, by the girl, from the girl", VOC: "Girl, come here!" };
    nounGuide = `<section class="dsec" id="d-nouns"><h3>How to read a noun's labels</h3>
      <p><b>In short:</b> a noun’s ending tells you its job in the sentence. It has three labels:</p>
      <ul class="rules"><li><b>Case:</b> its job. Is it the subject? The object?</li><li><b>Number:</b> one (singular) or more than one (plural).</li><li><b>Gender:</b> masculine, feminine or neuter. This never changes for a noun.</li></ul>
      <p>Here is <i>puella</i> (girl) in every case:</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="guide stack"><thead><tr><th>Case</th><th>Singular</th><th>Plural</th><th>Its job</th><th>Example in English</th></tr></thead><tbody>${["NOM", "GEN", "DAT", "ACC", "ABL", "VOC"].map((c) => `<tr><th>${esc(L.T[c][0])}</th><td>${nf2(c, "S")}</td><td>${nf2(c, "P")}</td><td class="g">${esc(L.T[c][1])}</td><td>${esc(EX[c])}</td></tr>`).join("")}</tbody></table></div>
      <p class="note">So word order can change and the meaning stays: <i>puella rosam amat</i> and <i>rosam puella amat</i> both mean “the girl loves the rose”.</p>
    </section>`;
  }
  $("vDecl").innerHTML = `<h2 class="vh">Grammar guide</h2>
    <p class="lead"><b>The one big idea:</b> English shows a word’s job by where it stands. Latin shows it by the word’s ending.</p>
    <p class="lead">You don’t need to memorize this page. Come back when a label puzzles you. Jump to: <a href="${routeURL("declensions-verbs")}">verb labels</a> · <a href="${routeURL("declensions-conj")}">conjugations</a> · <a href="${routeURL("declensions-charts")}">verb charts</a> · <a href="${routeURL("declensions-nouns")}">noun labels</a> · <a href="${routeURL("declensions-summary")}">declension charts</a> · <a href="${routeURL("declensions-adj")}">adjectives</a>. Tools: <a href="${routeURL("endings")}" data-view="end">ending finder</a> · <a href="${routeURL("bible-check")}" data-view="bible">Bible check</a></p>
    <p class="lead">New to grammar? Take the <a href="lessons/">short lessons with practice questions</a>.</p>
    ${verbGuide}${conjGuide}${VerbaVerbCharts.section(en)}${nounGuide}
    <h2 class="vh" style="margin-top:34px">Declensions</h2>
    <p class="lead"><b>In short:</b> a declension is a group of nouns that share the same endings. There are five.</p>
    <p class="lead"><b>How to tell them apart:</b> look at the second word in the dictionary form (<i>rosa, <b>rosae</b></i>). It is the “of” form, called the genitive singular. Its ending tells you the group:</p>
    <div class="genrow">${D.map(([n, df]) => `<a href="${routeURL("declensions-" + n)}"><b>${G.ORD[n]} declension</b><span>${G.GEN_SHOW[n]}</span><i>${df}</i></a>`).join("")}</div>
    <section class="dsec" id="d-summary" style="border-top:0;margin-top:0;padding-top:0"><h3>All the endings at a glance</h3>
      <p>Each column is one group. The sample words are <i>rosa</i>, <i>dominus</i>, <i>rēx</i>, <i>manus</i> and <i>rēs</i>.</p>${sumTable}</section>
    <section class="dsec" id="d-rules"><h3>Shortcuts that save memorizing</h3><ul class="rules">
      <li><b>In the plural, “to/for” and “by/with/from” always look the same.</b> (Dative and ablative.)</li>
      <li><b>Neuter words look the same as subject and object.</b> In the plural they end in <span class="end">-a</span> (<i>bella, corpora, maria, cornua</i>).</li>
      <li><b>One thing as the object ends in <span class="end">-m</span></b>, if it is masculine or feminine (<i>rosam, dominum, rēgem, manum, rem</i>).</li>
      <li><b>“Of” several things ends in <span class="end">-um</span></b> (<i>rosārum, dominōrum, rēgum, manuum, rērum</i>).</li>
      <li><b>One ending can mean several things.</b> <i>rosae</i> can be “of the rose”, “to the rose” or “the roses”. The rest of the sentence decides. The <a href="${routeURL("endings")}">ending finder</a> lists every choice.</li>
      <li><b>A few words have a special “at” form</b>, the locative: names of towns, and <i>domī</i> (at home), <i>rūrī</i> (in the country) and <i>humī</i> (on the ground).</li>
    </ul></section>
    ${secs}
    <section class="dsec" id="d-adj"><h3>Adjectives</h3>
      <p><b>In short:</b> an adjective is a describing word, like “good”. It matches its noun in <b>case, number and gender</b>.</p>
      <p><b>Matching doesn’t always mean the same letters.</b> <i>vir bonus</i> is “a good man”, and <i>agricola bonus</i> is “a good farmer”.</p>
      <p>There are two main patterns:</p>
      <ul class="rules"><li><b>1st/2nd declension</b> (<i>bonus, bona, bonum</i>): masculine like <i>dominus</i>, feminine like <i>rosa</i>, neuter like <i>bellum</i>.</li>
      <li><b>3rd declension</b> (<i>fortis, forte</i>): like 3rd declension nouns, with an extra i in some endings: <span class="end">-ī</span> (ablative singular), <span class="end">-ium</span> (genitive plural), <span class="end">-ia</span> (neuter plural).</li></ul>
      <p>To say “more” or “most”:</p>
      <ul class="rules"><li><b>More</b> (<i>melior, melius</i>, “better”): 3rd declension endings, without the extra i.</li>
      <li><b>Most</b> (<i>optimus</i>, “best”): the same endings as <i>bonus</i>.</li></ul>
      ${adjs}
    </section>`;
}

const BOOKS = { Gn: "Genesis", Ex: "Exodus", Lv: "Leviticus", Nm: "Numbers", Dt: "Deuteronomy", Jos: "Joshua", Jdc: "Judges", Rt: "Ruth", "1Rg": "1 Samuel", "2Rg": "2 Samuel", "3Rg": "1 Kings", "4Rg": "2 Kings", "1Par": "1 Chronicles", "2Par": "2 Chronicles", Esr: "Ezra", Neh: "Nehemiah", Tob: "Tobit", Jdt: "Judith", Est: "Esther", Job: "Job", Ps: "Psalms", Pr: "Proverbs", Ecl: "Ecclesiastes", Ct: "Song of Songs", Sap: "Wisdom", Sir: "Sirach", Is: "Isaiah", Jr: "Jeremiah", Lam: "Lamentations", Bar: "Baruch", Ez: "Ezekiel", Dn: "Daniel", Os: "Hosea", Joel: "Joel", Am: "Amos", Abd: "Obadiah", Jon: "Jonah", Mch: "Micah", Nah: "Nahum", Hab: "Habakkuk", Soph: "Zephaniah", Agg: "Haggai", Zach: "Zechariah", Mal: "Malachi", "1Mcc": "1 Maccabees", "2Mcc": "2 Maccabees", Mt: "Matthew", Mc: "Mark", Lc: "Luke", Jo: "John", Act: "Acts", Rom: "Romans", "1Cor": "1 Corinthians", "2Cor": "2 Corinthians", Gal: "Galatians", Eph: "Ephesians", Phlp: "Philippians", Col: "Colossians", "1Thes": "1 Thessalonians", "2Thes": "2 Thessalonians", "1Tim": "1 Timothy", "2Tim": "2 Timothy", Tit: "Titus", Phlm: "Philemon", Hbr: "Hebrews", Jac: "James", "1Ptr": "1 Peter", "2Ptr": "2 Peter", "1Jo": "1 John", "2Jo": "2 John", "3Jo": "3 John", Jud: "Jude", Apc: "Revelation" };
const ref = (r) => { const [b, cv] = r.split(" "); return (BOOKS[b] || b) + " " + cv; };
const nf = (n) => n.toLocaleString("en-US");
const pct = (a, b) => (a > 0 && (100 * a) / b < 0.05 ? "<0.1%" : ((100 * a) / b).toFixed(1) + "%");
const RULES = {
  syncope: ["Shortened perfect forms", "audierunt = audiverunt, abiit = abivit, nosti = novisti"],
  spelling: ["Spelling variants", "haeredes = heredes, thuribulum = turibulum, reperit = repperit"],
  prefix: ["Assimilated prefixes", "assumpsit = adsumpsit"],
  prefixed: ["Prefix + known word", "reaedificabo = re- + aedificabo"],
  suffix: ["Built with a suffix", "ministratio = ministro + -io"],
  compound: ["Two words written as one", "teipsum = te + ipsum"],
  medieval: ["Later and Church spellings", "sexcenti = sescenti, vigesimus = vicesimus"],
};
let bible = null, bCat = "word", bShow = 100;
async function renderBible() {
  const box = $("vBible");
  if (!bible) {
    try {
      const r = await fetch("vulgate-check.json");
      if (!r.ok) throw new Error("HTTP " + r.status);
      bible = await r.json();
    } catch (err) {
      box.innerHTML = `<p class="note">The Bible check results could not load (${esc(err.message)}).</p>`;
      return;
    }
  }
  const S = bible.summary;
  const ruleTok = Object.values(S.tricks).reduce((a, t) => a + t.tokens, 0);
  const direct = S.tokens - S.tokensMissing - ruleTok;
  const known = S.tokens - S.tokensMissing;
  const rows = [
    ["In the dictionary as written", direct, ""],
    ["Found through a spelling or form rule", ruleTok, "g"],
    ["Proper names not in the dictionary", S.name.tokens, "m"],
    ["Other words not in the dictionary", S.word.tokens + S.spelling.tokens, ""],
  ];
  const kinds = Object.entries(S.tricks).sort((a, b) => b[1].tokens - a[1].tokens);
  box.innerHTML = `<h2 class="vh">Bible check</h2>
    <p class="lead"><b>Does Verba know every word in the Latin Bible?</b> We looked up all ${nf(S.tokens)} words to find out. Last checked ${esc(bible.checked)}.</p>
    <div class="stats">
      <div class="stat"><b data-k="pct">${pct(known, S.tokens)}</b><span>of the words are known</span></div>
      <div class="stat"><b>${nf(S.word.unique + S.spelling.unique)}</b><span>different ordinary words not found (used ${nf(S.word.tokens + S.spelling.tokens)} times)</span></div>
      <div class="stat"><b>${nf(S.name.unique)}</b><span>different names not found (used ${nf(S.name.tokens)} times)</span></div>
      <div class="stat"><b>${nf(S.unique)}</b><span>different word forms in the Bible</span></div>
    </div>
    <h3 style="font-size:20px;margin:0 0 8px">How each word was found</h3>
    <div class="bars">${rows.map(([l, n, c]) => `<div class="brow"><span>${esc(l)}</span><div class="btrack"><i class="${c}" style="width:${(100 * n) / S.tokens}%"></i></div><em>${pct(n, S.tokens)}</em></div>`).join("")}</div>
    <h3 style="font-size:20px;margin:18px 0 8px">Words found through a rule</h3>
    <p class="note" style="max-width:70ch">The dictionary spells these words another way, but the difference follows a pattern. Open a row to see them. A few may be wrong matches.</p>
    ${kinds.map(([k, t]) => `<details class="ex3"><summary>${esc((RULES[k] || [k])[0])}: ${nf(t.unique)} forms, ${nf(t.tokens)} occurrences <span class="g">&nbsp;(${esc((RULES[k] || ["", ""])[1])})</span></summary><ul>${t.top.map((x) => `<li><a class="wbtn" href="${wordHref(x[0])}" data-w="${esc(x[0])}">${esc(x[0])}</a> → ${esc(x[1])} <span class="g">×${x[2]}</span></li>`).join("")}</ul></details>`).join("")}
    <h3 style="font-size:20px;margin:22px 0 8px" id="bmissing">Words not found</h3>
    <div class="filters" role="group" aria-label="Which words">
      <button type="button" data-bcat="word" aria-pressed="${bCat === "word"}">Ordinary words (${nf(S.word.unique + S.spelling.unique)})</button>
      <button type="button" data-bcat="name" aria-pressed="${bCat === "name"}">Proper names (${nf(S.name.unique)})</button>
      <input id="bq" type="search" placeholder="Filter the list" aria-label="Filter the list" spellcheck="false" autocorrect="off" autocapitalize="off">
    </div>
    <div id="blist"></div>
    <p class="note" style="margin-top:18px">Text: the Clementine Vulgate, Hetzenauer's edition of 1914, as on this site.</p>`;
  renderBList();
}
function renderBList() {
  if (!bible) return;
  const q = ($("bq") ? $("bq").value : "").trim().toLowerCase();
  let m = bible.missing.filter((x) => (bCat === "name" ? x.cat === "name" : x.cat !== "name"));
  if (q) m = m.filter((x) => x.w.toLowerCase().includes(q));
  const shown = m.slice(0, bShow);
  $("blist").innerHTML = m.length
    ? `<div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="mtab stack"><thead><tr><th>Word</th><th>Times</th><th>Where (first 3)</th><th>Closest dictionary word</th></tr></thead><tbody>${shown.map((x) => `<tr><td><a class="wbtn" href="${wordHref(x.w)}" data-w="${esc(x.w)}">${esc(x.w)}</a></td><td>${nf(x.c)}</td><td>${esc(x.refs.map(ref).join("; "))}</td><td>${x.v ? `${esc(x.v.form)} <span class="g">${esc(L.firstGloss(x.v.mean))}</span>` : x.near ? `<span class="g">maybe ${esc(x.near.form)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` + (m.length > shown.length ? `<button type="button" class="more" data-bmore style="margin-top:10px">Show more (${nf(m.length - shown.length)} left)</button>` : "")
    : `<p class="note">Nothing matches.</p>`;
}

// ---------- the readers ----------
// One for each text, all the same (reader.js); a page tools/site/build.js generated arrives with its
// chapter drawn and is kept as it is.
let readReturn = null; // where a lookup was opened from, for "Back to ..."
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
getJSON("examples.json").then(VerbaPopup.setExamples).catch(() => {});
let verseMeanings = {}; // the places where a word needs another meaning than its usual one, or a note
getJSON("aquinas.json").then(VerbaAquinas.setData).catch(() => {}); // what words mean in Aquinas
getJSON("verse-meanings.json").then((x) => { verseMeanings = x.places; }).catch(() => {});
// Words the dictionary does not know (dotted in the text) and proper names, from the Bible check
let unknownSet = null;
async function loadUnknown() {
  if (unknownSet) return unknownSet;
  try {
    if (!bible) bible = await getJSON("vulgate-check.json");
    unknownSet = new Set(bible.missing.filter((x) => x.cat !== "name").map((x) => x.n));
    VerbaPopup.setNames(new Set(bible.missing.filter((x) => x.cat === "name").map((x) => x.n)));
  } catch (e) { unknownSet = new Set(); }
  return unknownSet;
}
const readers = VerbaReader.TEXTS.map((t) => VerbaReader.create(t, {
  getJSON, setHash, closePop, closeBreakdown,
  isOpen: (v) => view === v,
  prepare: (text) => (text === "bible" ? loadUnknown() : null),
  drawn: (r) => {
    VerbaApp.update();
    if (ENGLISH[r.text] && (r.text !== "summa" || VerbaSite.summaHasEnglish(r.b))) addEnglishButtons(r);
    if (r.text !== "bible" && r.text !== "confessions") loadTags(r.text, r.key()); // (the Bible and the Confessions have a parse instead: loadBreakdowns)
    const shown = r.key();
    for (const labels of [VerbaQuotes, VerbaVariants]) labels.show(r.box, r.text, shown, getJSON, () => r.key() === shown);
    if (r.text === "bible") { loadBreakdowns("bible", r.b, r.key()); VerbaStart.foot(r.key()); }
    if (r.text === "confessions" || r.text === "scg" || r.text === "prayers") loadBreakdowns(r.text, r.key());
  },
}));
const readerOf = (v) => readers.find((r) => r.view === v); // undefined for the other views
// "English" at the end of each verse of the Bible, each section of the Confessions, each line of a prayer and each
// paragraph of the Summa shows an old translation under it, the Douay-Rheims, Pusey's, the prayer book's own or the
// English Dominicans' (<text>/en/, tools/english/, tools/prayers/): hidden until asked for, so a reader can work the Latin out first, then check.
// A generated page has it already, hidden (englishHTML in site.js); elsewhere it is fetched when first asked for.
// Text -> what its paragraphs are called.
const ENGLISH = { bible: "verse", confessions: "section", prayers: "line", summa: "paragraph" };
const enBooks = new Map();
function englishBook(text, id) {
  const url = text + "/en/" + id + ".json";
  if (!enBooks.has(url)) enBooks.set(url, getJSON(url).catch((e) => { enBooks.delete(url); throw e; }));
  return enBooks.get(url);
}
function addEnglishButtons(r) {
  r.box.querySelectorAll(".v[data-k]").forEach((p) => {
    if (p.querySelector(".enb")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "enb"; b.lang = "en"; b.textContent = "English";
    const en = p.nextElementSibling; // open already, if a link from a search result led to its words
    b.setAttribute("aria-expanded", String(!!en && en.classList.contains("entr") && !en.hidden));
    b.setAttribute("aria-label", "English for " + (r.text === "summa" ? summaPlace(p) : ENGLISH[r.text] + " " + p.dataset.k.split(":").pop()));
    p.append(" ", b);
  });
}
// "article 2, Obj. 1" for a paragraph of the Summa
function summaPlace(p) {
  const m = /^a(\d+)\./.exec(p.dataset.k);
  return m ? `article ${m[1]}, ${p.querySelector(".vn").textContent}` : "the introduction";
}
// Where the Latin has a paragraph the English doesn't, the English next to it often covers both.
const noEnglish = (text) => (text === "summa" ? "The English has no separate paragraph here. Its neighbors above and below may cover this one too." : `The English copy used here doesn't have this ${ENGLISH[text]}.`);
async function toggleEnglish(btn) {
  const p = btn.closest(".v"), next = p.nextElementSibling, r = readers.find((x) => x.box.contains(btn));
  if (next && next.classList.contains("entr")) {
    const show = !!next.hidden; // ("until-found" is a string)
    if (show) next.hidden = false;
    else if (next.dataset.failed) next.remove(); // so that the next tap tries again
    else next.setAttribute("hidden", "until-found");
    btn.setAttribute("aria-expanded", String(show));
    return;
  }
  const box = document.createElement("p");
  box.className = "entr"; box.lang = "en"; box.textContent = "Loading…";
  p.after(box);
  btn.setAttribute("aria-expanded", "true");
  try {
    const t = (await englishBook(r.text, r.text === "summa" ? r.key() : r.b))[p.dataset.k];
    box.textContent = t || noEnglish(r.text);
  } catch (e) { box.dataset.failed = "1"; box.textContent = "The English could not load. Tap again to retry."; }
}
// The browser opens a hidden translation itself when it holds the words searched for; its button must say so.
document.addEventListener("beforematch", (ev) => {
  const btn = ev.target.classList.contains("entr") && ev.target.previousElementSibling.querySelector(".enb");
  if (btn) btn.setAttribute("aria-expanded", "true");
});
let selW = null;
// Closing the popup while focus is inside it (its Close button, a link, Escape) puts focus back on the text it came from, so a keyboard reader isn't sent to the top of the page.
function closePop() {
  showJob(null);
  VerbaMarks.showPartner(null);
  const box = selW && selW.closest(".rtext"), inside = $("pop").contains(document.activeElement);
  $("pop").hidden = true; if (selW) selW.classList.remove("sel"); selW = null;
  if (inside && box) box.focus({ preventScroll: true });
}
// What a screen reader says when a word is looked up: the word and its first meaning (the popup itself is far from the text in the page).
function announce(pop) {
  const h = pop.querySelector("h3"), m = pop.querySelector(".pbig"), k = pop.querySelector(".pkind");
  $("live").textContent = [h && h.textContent, m && m.textContent, k && k.textContent].filter(Boolean).join(". ");
}
// Context tags (tags.js): per chapter, the reading a word has in its sentence, where it isn't the
// one the dictionary alone ranks first. Loaded with the chapter; a popup opened before they
// arrive ranks from the dictionary alone.
const tagFiles = new Map();
function loadTags(text, book) {
  const k = text + "/" + book;
  if (!tagFiles.has(k)) {
    tagFiles.set(k, null);
    // the case marks drawn before the tags arrived are redrawn with them
    getJSON(text + "/tags/" + book + ".json").then((t) => { tagFiles.set(k, t); VerbaMarks.refresh(); }, () => {});
  }
}
// What each word of a paragraph is in its sentence (sentence.js), for the case marks and the popup alike:
// worked out once per paragraph, and again when its parse or tags arrive. { s, at, words: [elements] } or null
const sentences = new WeakMap();
function sentenceOf(el) {
  const at = en && wordPlace(el);
  if (!at) return null;
  const para = el.closest("[data-k]:not(.w)"), key = at.text + "/" + at.book;
  const pieces = (parseFiles.get(key) || {})[at.k], tags = (tagFiles.get(key) || {})[at.k];
  let c = sentences.get(para);
  if (!c || c.pieces !== pieces || c.tags !== tags) {
    const { words, punct, gap, after } = paraWords(para);
    c = { pieces, tags, s: VerbaSentence.read(en, { words, punct, gap, after, pieces, tags, markTags: ["summa", "scg", "prayers", "talks"].includes(at.text), own: ["summa", "scg", "talks"].includes(at.text) ? "aquinas" : undefined, talks: at.text === "talks" }) };
    sentences.set(para, c);
  }
  return { s: c.s, at, words: [...para.querySelectorAll(".w")] };
}
VerbaMarks.setContext((el) => { const x = sentenceOf(el); return x ? x.s.mark(x.at.i) : undefined; });
function tagAt(at) {
  const t = at && tagFiles.get(at.text + "/" + at.book);
  return (t && t[at.k] && t[at.k][at.i]) || null;
}
// Sentence breakdowns (breakdown.js). Where a text has written breakdowns (<text>/breakdown/,
// listed in its index.json), the popup's "Break down this sentence" opens that; anywhere else
// Verba works one out from the dictionary. The breakdown opens under its sentence.
// The Bible's two kinds of file hold a whole book in the repository. The published site has one per
// chapter (splitChapters in tools/site/build.js), so a chapter's page loads only its own; index.json
// says which there is. Either way what arrives joins the book's verses here.
const bdIndex = new Map(), bdFiles = new Map(), parseIndex = new Map(), parseFiles = new Map(), bdAsked = new Set();
function loadBreakdowns(text, book, chapter = book) {
  const k = text + "/" + book;
  const load = (kind, index, files, then) => {
    if (!index.has(text)) index.set(text, getJSON(`${text}/${kind}/index.json`).catch(() => []));
    index.get(text).then((list) => {
      const id = [chapter, book].find((x) => list.includes(x)), f = `${text}/${kind}/${id}.json`;
      if (!id || bdAsked.has(f)) return;
      bdAsked.add(f);
      getJSON(f).then((t) => { files.set(k, { ...files.get(k), ...t }); if (then) then(); }, () => {});
    });
  };
  if (text !== "confessions") load("breakdown", bdIndex, bdFiles); // (the Confessions have no written ones)
  // machine parses (<text>/parse/<book>.json, from tools/breakdown/export_parse.js), the fallback
  // between a written breakdown and the rules
  if (text !== "prayers") load("parse", parseIndex, parseFiles, () => VerbaMarks.refresh()); // (the prayers have no machine parses)
}
// a paragraph's words and what follows each: "." (a stop), "," or ""; after: the text itself
function paraWords(para) {
  // (a word's text may sit in its own inner span, as the case colors put it: marks.js)
  const ws = [...para.querySelectorAll(".w")];
  // gap: anything but a space before the next word (a comma, a bracket, a verse number): not neighbors
  const words = ws.map((w) => w.textContent), punct = ws.map(() => ""), gap = ws.map(() => false), after = ws.map(() => "");
  const walk = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
  let last = -1;
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (el.closest(".bd, .vn, .lbl, .enb, .qbox")) { if (last >= 0) gap[last] = true; continue; }
    const w = el.closest(".w");
    if (w) last = ws.indexOf(w);
    else if (last >= 0) {
      punct[last] += /[.;:?!]/.test(n.textContent) ? "." : /,/.test(n.textContent) ? "," : "";
      after[last] += n.textContent;
      if (n.textContent.trim()) gap[last] = true;
    }
  }
  if (punct.length) punct[punct.length - 1] = ".";
  return { words, punct, gap, after };
}
function breakdownAt(at, para) {
  if (!at) return null;
  const t = bdFiles.get(at.text + "/" + at.book);
  const s = t && VerbaBreakdown.sentenceAt(t[at.k], at.i);
  if (s || !en || !para) return s || null;
  const { words, punct } = paraWords(para);
  const pf = parseFiles.get(at.text + "/" + at.book), pieces = pf && pf[at.k];
  const piece = pieces && pieces.find((x) => at.i >= x.w[0] && at.i <= x.w[1]);
  const fp = piece && VerbaBreakdown.fromParse(piece, words);
  // each word's readings with its context tag (what the rules go by), between lo and hi
  const tagged = (lo, hi) => words.map((w, i) => {
    if (i < lo || i > hi) return null;
    let res = en.analyze(w);
    const tag = tagAt({ ...at, i });
    if (tag) res = VerbaTags.apply(en, res, tag);
    return VerbaBreakdown.readings(en, L, res);
  });
  if (fp) {
    // check the AI parse with no AI: the rules' own breakdown of the same sentences, and the grammar
    // checks (parsecheck.js), which ask what each word can be at all (every reading, no tag)
    const lo = piece.w[0], hi = piece.w[1], rs = tagged(lo, hi), autos = [];
    for (let i = lo; i <= hi;) { const [a, b] = VerbaBreakdown.sentenceSpan(punct, i); autos.push(VerbaBreakdown.auto(words, rs, punct, a, Math.min(b, hi))); i = b + 1; }
    let flags = [];
    if (window.VerbaParseCheck) {
      const ws = words.slice(lo, hi + 1);
      flags = VerbaParseCheck.check(piece.t, ws, ws.map((w) => VerbaBreakdown.readings(en, L, en.analyze(w))))
        .filter((f) => !f.soft).map((f) => ({ i: lo + f.i, msg: f.msg }));
    }
    return VerbaBreakdown.addNotes(VerbaBreakdown.verify(fp, autos, flags), versePlaces(at));
  }
  const [lo, hi] = VerbaBreakdown.sentenceSpan(punct, at.i);
  return VerbaBreakdown.auto(words, tagged(lo, hi), punct, lo, hi);
}
let bd = null; // the open breakdown: { el, para, s, step, opts } (opts: breakdown.js html())
function closeBreakdown() {
  if (!bd) return;
  const para = bd.para;
  bd.el.remove();
  para.normalize();
  bd.para.querySelectorAll(".w.bdsel").forEach((w) => w.classList.remove("bdsel"));
  bd = null;
}
function drawBreakdown() {
  const words = [...bd.para.querySelectorAll(".w")].map((w) => w.textContent);
  bd.el.innerHTML = VerbaBreakdown.html(bd.s, words, bd.step, bd.opts);
}
// Another part, or the list of them (0). The buttons are drawn anew, so focus goes to the one that was used.
function stepBreakdown(btn) {
  const kind = ["bdnext", "bdall"].find((c) => btn.classList.contains(c));
  bd.step = +btn.dataset.bdstep;
  drawBreakdown();
  const same = kind && bd.el.querySelector(`.bdnav .${kind}:not(:disabled)`);
  (same || bd.el.querySelector(".bdnav button:not(:disabled)")).focus({ preventScroll: true });
  const k = bd.el.querySelector(".bdc .bdk");
  $("live").textContent = k ? bd.el.querySelector(".bdcount").textContent + ". " + k.textContent : "All parts";
}
// what each word means here, as its popup says it; and the verse's translation
function breakdownOptions(span, at, para) {
  const memo = new Map(), x = sentenceOf(span);
  const meaning = (i) => {
    if (!memo.has(i)) memo.set(i, x && en ? VerbaPopup.meaning(x.s.words[i], { ...x.s.popup(i), place: versePlaces(at)[i] || null }) : null);
    return memo.get(i);
  };
  const form = (i, want, gender) => (x && en ? VerbaPopup.form(x.s.words[i], { ...x.s.popup(i), place: null }, want, gender) : null);
  return { meaning, form, askEnglish: at.text !== "bible" && !!para.querySelector(".enb") };
}
async function breakdownEnglish(open, at) {
  try {
    const text = (await englishBook("bible", at.book))[at.k];
    if (!text || bd !== open) return;
    open.opts.english = { text, from: "Douay-Rheims, an old translation" };
    const box = open.el.contains(document.activeElement); // the reader is already using it: leave the rest as it is
    if (!box) return drawBreakdown();
    const t = document.createElement("div");
    t.innerHTML = VerbaBreakdown.html(open.s, [...open.para.querySelectorAll(".w")].map((w) => w.textContent), open.step, open.opts);
    const en = t.querySelector(".bdsoft"), src = open.el.querySelector(".bdsrc");
    if (en && src && !open.el.querySelector(".bdsoft")) src.before(en);
  } catch (e) { /* no translation: the breakdown stands without one */ }
}
function openBreakdown(span) {
  const para = span.closest("[data-k]:not(.w)"), at = wordPlace(span), s = breakdownAt(at, para);
  if (!s) return;
  closeBreakdown();
  // opened right under its sentence, inside the paragraph, so it sits next to the words it explains
  const el = document.createElement("div");
  el.className = "bd";
  const last = para.querySelectorAll(".w")[s.w[1]];
  const tail = last && last.nextSibling;
  if (tail && tail.nodeType === 3 && /^[.;:?!]/.test(tail.textContent)) {
    const rest = tail.splitText(tail.textContent.match(/^[.;:?!"”’)\]]+/)[0].length);
    para.insertBefore(el, rest);
  } else if (last) last.after(el);
  else para.after(el);
  bd = { el, para, s, step: 1, opts: breakdownOptions(span, at, para) };
  [...para.querySelectorAll(".w")].forEach((w, i) => { if (i >= s.w[0] && i <= s.w[1]) w.classList.add("bdsel"); });
  drawBreakdown();
  if (at.text === "bible" && !s.en) breakdownEnglish(bd, at);
  closePop();
  el.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}
// a grammar term's explanation, opened under the line it is in (tap again to close)
function toggleTerm(btn) {
  const line = btn.closest("p, li, .pkind, .mkrow") || btn.parentElement;
  const next = line.nextElementSibling;
  if (next && next.classList.contains("termx")) { const same = next.dataset.term === btn.dataset.term; next.remove(); line.querySelectorAll("[data-term]").forEach((b) => b.setAttribute("aria-expanded", "false")); if (same) return; }
  const html = VerbaBreakdown.termHTML(btn.dataset.term);
  if (!html) return;
  const box = document.createElement("div");
  box.className = "termx";
  box.dataset.term = btn.dataset.term;
  box.innerHTML = html;
  line.after(box);
  btn.setAttribute("aria-expanded", "true");
}
// the words the popup's line names, marked in the text while it is open
let jobEls = [];
function showJob(els) {
  jobEls.forEach((el) => el.classList.remove("joblink"));
  jobEls = els || [];
  jobEls.forEach((el) => el.classList.add("joblink"));
}
// the text around a word, as it stands on the page: { c: "... Dominus regit me ...", a, b } (the word at c.slice(a, b))
function contextOf(span) {
  const para = span.closest("[data-k]:not(.w)"), walk = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
  let t = "", a = 0, b = 0;
  for (let n; (n = walk.nextNode());) {
    if (n.parentElement.closest(".bd, .vn, .lbl, .enb, .qbox")) continue;
    if (span.contains(n)) { if (!b) a = t.length; b = (t + n.textContent).length; }
    t += n.textContent;
  }
  // a long paragraph: some sixty letters on each side, cut between words
  const lo = a > 80 ? t.indexOf(" ", a - 70) + 1 : 0, cut = t.length - b > 80 ? t.lastIndexOf(" ", b + 70) : t.length, hi = Math.max(cut, b);
  const lead = t.slice(lo, a).replace(/\s+/g, " ").trimStart(), pre = (lo ? "… " : "") + lead;
  return { c: pre + t.slice(a, b) + t.slice(b, hi).replace(/\s+/g, " ").trimEnd() + (hi < t.length ? " …" : ""), a: pre.length, b: pre.length + b - a };
}
function toggleSave(btn) {
  const h = btn.dataset.save, on = !VerbaCards.isSaved(h);
  if (!on) VerbaCards.unsave(h);
  else {
    const para = selW.closest("[data-k]:not(.w)"), vn = para.querySelector(".vn"), at = wordPlace(selW);
    const n = vn ? vn.textContent.trim() : "";
    VerbaCards.save({ h, p: btn.dataset.pos, g: btn.dataset.gloss, ...contextOf(selW), r: $(readers.find((x) => x.text === at.text).titleId).textContent + (n ? (at.text === "bible" ? ":" : ", ") + n : ""), u: vn ? vn.getAttribute("href") : "" });
  }
  btn.setAttribute("aria-pressed", on);
  btn.textContent = saveLabel(on);
}
// ---------- Where a word was read: the printed page ----------
// confessions/scan/ and bible/scan/ (tools/ocr/scan_map.py), prayers/scan/ (tools/prayers/build.py), talks/scan/ (tools/talks/build.py), summa/scan/ and scg/scan/ (summa.py,
// scg.py, and tools/aquinas/copy_maps.py for the other copies) place every word of the text on each
// scan of the printed edition; the page images are web copies in the R2 bucket
// (tools/mirror/web_pages.py). The popup shows a crop of the primary scan around the word,
// then the same spot in the other scans of the edition.
const scanIdx = new Map(), scanBooks = new Map();
let scanOpen = false;
try { scanOpen = localStorage.getItem("verba-scan") === "1"; } catch (e) {}
async function scanIndex(text) {
  if (!scanIdx.has(text)) scanIdx.set(text, getJSON(text + "/scan/index.json").catch(() => null));
  return scanIdx.get(text);
}
async function scanBook(text, src, book) {
  const k = text + "/" + src + "/" + book;
  if (!scanBooks.has(k)) {
    // the published site keeps the maps packed (scanmap.js); its index says so
    const idx = await scanIndex(text), url = text + "/scan/" + src + "/" + book + ".json";
    if (!scanBooks.has(k)) scanBooks.set(k, (idx && idx.packed ? VerbaScanMap.load(url + ".gz") : getJSON(url)).catch(() => null));
  }
  return scanBooks.get(k);
}
function wordPlace(span) {
  // the paragraph key (a section, or "chapter:verse" in the Bible) and the word's index
  // among its words, as scan_map.py counts them
  const p = span.closest("[data-k]:not(.w)");
  if (!p) return null;
  const i = [...p.querySelectorAll(".w")].indexOf(span);
  const r = readers.find((x) => x.box.contains(p));
  return r ? { text: r.text, book: r.text === "bible" ? r.b : r.key(), k: p.dataset.k, i, word: span.textContent } : null;
}
function cropHTML(scan, base, e, near, big) {
  const pg = scan.pages[e[0]];
  if (!pg) return "";
  const [pw, ph, lo, hi] = pg;
  const lineH = Math.max(24, e[4] - e[2]);
  // about half the text column wide, centred on the word, so the print stays legible in
  // the popup; a few lines tall for the main scan, one line for the other copies
  const colL = Math.max(0, lo - 12), colR = Math.min(pw, hi + 12);
  const cw = Math.min(colR - colL, Math.max(760, e[3] - e[1] + 80));
  const cx = Math.round(Math.min(Math.max(colL, (e[1] + e[3]) / 2 - cw / 2), colR - cw));
  const mid = (e[2] + e[4]) / 2, half = lineH * (big ? 1.7 : 1.1);
  const cy = Math.round(Math.min(Math.max(0, mid - half), ph - 2 * half)), ch = Math.round(Math.min(ph, 2 * half));
  const pct = (v, of) => (100 * v / of).toFixed(3) + "%";
  const src = base + scan.image.replace("{leaf}", e[0]);
  const box = near ? "" : `<i class="sbox" style="left:${pct(e[1] - cx, cw)};top:${pct(e[2] - cy, ch)};width:${pct(e[3] - e[1], cw)};height:${pct(e[4] - e[2], ch)}"></i>`;
  return `<div class="scrop" style="aspect-ratio:${cw}/${ch}"><img alt="${near ? "The same place in another printed copy" : "A photo of the printed page at this word, the word boxed"}" src="${esc(src)}" style="left:${pct(-cx, cw)};top:${pct(-cy, ch)};width:${pct(pw, cw)}" onerror="this.parentNode.classList.add('sfail')">${box}</div>`;
}
// How a word's reading differs from what Tesseract read: [ocr, rule, reviewer?], from the
// word list (ocr/<source>/words.json), where every correction is logged
const FIX_RULES = {
  split: "split into two words",
  joined: "joined to the other half of the word",
  "second-opinion": "a second computer reading, by the Internet Archive",
  "letter-swap": "only one Latin word looks this similar",
  ligature: "the computer often mistakes œ for æ",
  "note-mark": "a footnote letter or a mark printed through from the other side of the page, removed",
  mark: "a note number or reference mark printed beside the word, removed",
  abbreviation: "a shortened book title that is often misread (Efhic. for Ethic.)",
  initial: "a large decorated first letter",
  reread: "a line that was skipped, then read again",
};
function fixNote(fix, scan, word) {
  const log = `<a href="https://github.com/cmorterud/verba/blob/main/sources/${esc(scan.id)}/corrections.json" target="_blank" rel="noopener">correction log</a>`;
  const read = fix[0] ? `The computer first read “${esc(fix[0])}”` : "The computer missed this word at first";
  const same = (a, b) => (a || "").toLowerCase().replace(/[^\p{L}]/gu, "") === (b || "").toLowerCase().replace(/[^\p{L}]/gu, "");
  const by = esc(fix[2] || "a reviewer, from the page image");
  if (fix[1] === "review" && same(fix[0], word)) return `Checked by ${by}. See the ${log}.`;
  if (fix[1] === "review") return `${read}. Corrected by ${by}. See the ${log}.`;
  return `${read}. Fixed by rule: ${esc(FIX_RULES[fix[1]] || fix[1])}.`;
}
function nearest(list, i) {
  for (let d = 1; d < list.length; d++) {
    if (list[i - d]) return list[i - d];
    if (list[i + d]) return list[i + d];
  }
  return null;
}
async function fillScan(box, at) {
  const idx = await scanIndex(at.text);
  if (!idx || !idx.scans.length) { box.innerHTML = `<p class="pn">No scan of the printed edition is linked to this text yet.</p>`; return; }
  const base = idx.image_base || "";
  // books: the ones a copy has, where it has only some (each prayer is in one of the second books)
  const maps = await Promise.all(idx.scans.map((s) => (s.books && !s.books.includes(at.book) ? null : scanBook(at.text, s.id, at.book))));
  if (!maps.some(Boolean)) { box.innerHTML = `<p class="pn">The word's place on the page couldn't be loaded.</p>`; return; }
  let h = "", others = false;
  idx.scans.forEach((scan, n) => {
    const words = maps[n] && maps[n].words[at.k];
    if (!words) return;
    let e = words[at.i], near = false;
    if (!e) { e = nearest(words, at.i); near = true; }
    const leaf = e && VerbaScanMap.page(scan, e[0]), vol = leaf && leaf.vol;
    const page = leaf ? `<a href="${esc(leaf.url)}" target="_blank" rel="noopener">${esc(leaf.label)}</a>` : "";
    const by = vol ? vol.digitized_by : scan.digitized_by;
    const cite = `${esc(scan.cite)}${by ? ", copy at " + esc(by) : ""}`;
    let note = "";
    if (!e) note = "Not found on this scan.";
    else if (near) note = "We couldn't find this exact word here. The picture shows the words around it.";
    else if (typeof e[5] === "string") note = `This scan reads <b>${esc(e[5])}</b> here.`;
    else note = n === 0 ? "" : "Agrees.";
    if (e && e[6]) note += " " + fixNote(e[6], scan, at.word);
    const img = e && base ? cropHTML(scan, base, e, near, n === 0) : "";
    if (n === 0) {
      h += `<div class="sprim">${img}<p class="pc">${cite}, ${page || "no page"}${scan.role === "primary" ? " (the book our text comes from)" : ""}.</p>${note ? `<p class="pn">${note}</p>` : ""}</div>`;
    } else {
      // a copy with no map for this chapter (a volume it doesn't have) is left out above
      if (!others) { others = true; h += `<p class="pc sother">Other copies</p>`; }
      h += `<div class="salt">${img}<p class="pn">${cite}, ${page || "no page"}. ${note}</p></div>`;
    }
  });
  if (!base) h += `<p class="pn">The page images aren't published yet; the links open the pages at the ${esc(idx.scans[0].library)}.</p>`;
  box.innerHTML = h || `<p class="pn">This word isn't on the scans. It may be a heading.</p>`;
}
function scanSection(span) {
  const at = wordPlace(span);
  if (!at) return "";
  return `<details class="pscan"${scanOpen ? " open" : ""}><summary>See it on the printed page</summary><div class="sbody"><p class="pn">Loading…</p></div></details>`;
}
// Gender switch: the noun an adjective or pronoun agrees with, marked in the text and named in the
// popup. Found from the machine parse where the verse has one; otherwise only the genders it needs.
function agreementShow(span, pop) {
  VerbaMarks.showPartner(null);
  if (!span.dataset.agr) return;
  const at = wordPlace(span);
  let partner = null;
  const pf = at && parseFiles.get(at.text + "/" + at.book), pieces = pf && pf[at.k];
  const piece = pieces && pieces.find((x) => at.i >= x.w[0] && at.i <= x.w[1]);
  // (a verse's own note says what the word stands for, against the parse)
  if (piece && !(placeMeaning(at) || {}).note) {
    const j = VerbaMarks.partnerIndex(piece.t, at.i - piece.w[0]);
    if (j >= 0) partner = [...span.closest("[data-k]:not(.w)").querySelectorAll(".w")][piece.w[0] + j] || null;
  }
  VerbaMarks.showPartner(partner);
  const note = VerbaMarks.agreeNote(span, partner);
  if (note) { const at2 = pop.querySelector(".pscan"); if (at2) at2.insertAdjacentHTML("beforebegin", note); else pop.insertAdjacentHTML("beforeend", note); }
}
// On a phone the popup is a sheet over the foot of the screen. The page stays where it is unless the
// sheet would cover the tapped word, and then it moves only far enough to show the word just above it.
function clearOfPop(span, pop) {
  const r = span.getBoundingClientRect();
  const by = Math.min(r.bottom + 12 - (window.innerHeight - pop.offsetHeight), r.top - 12 - VerbaApp.barHeight());
  if (by > 0) window.scrollBy({ top: by, behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}
// The sheet can grow after it opens (the scan's lines arrive, a part is unfolded): check the word again.
// Not with a ResizeObserver: Safari reports "ResizeObserver loop" as a script error when something
// changes the popup's size while it is being measured.
const keepClear = () => { if (!$("pop").hidden && selW && selW.isConnected) placePop(); };
// On a wide screen the popup is a panel beside the text (the same query as #pop's in app.css), so it covers no Latin.
const PANEL = window.matchMedia("(min-width:1000px) and (min-height:501px)");
// The top and bottom of the line a word is in: its neighbors count, since a hint under one of them makes the line taller.
function lineOf(span) {
  const r = span.getBoundingClientRect();
  let top = r.top, bottom = r.bottom;
  for (const w of (span.closest("[data-k]:not(.w)") || span.parentElement).querySelectorAll(".w")) {
    const q = w.getBoundingClientRect();
    if (Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > Math.min(q.height, r.height) / 2) { top = Math.min(top, q.top); bottom = Math.max(bottom, q.bottom); }
  }
  return { top, bottom };
}
// Where the open popup goes: a sheet on a phone, a panel on a wide screen, and between the two, above
// or below the word's line and never over it. popUp is the side it opened on, which it keeps while it
// is open: { above, room }
let popUp = null;
function placePop() {
  const pop = $("pop"), st = pop.style;
  if (SHEET.matches || PANEL.matches) {
    st.left = st.top = st.maxHeight = "";
    popUp = null;
    if (SHEET.matches) clearOfPop(selW, pop); else panelTop();
    return;
  }
  const line = lineOf(selW), host = pop.offsetParent ? pop.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
  if (!popUp) {
    st.maxHeight = "";
    const below = window.innerHeight - line.bottom - 16, over = line.top - 16 - VerbaApp.barHeight();
    const above = pop.offsetHeight > below && over > below;
    popUp = { above, room: Math.max(160, above ? over : below) };
    st.maxHeight = Math.min(520, popUp.room) + "px";
  }
  const maxLeft = (pop.offsetParent ? pop.offsetParent.clientWidth : document.documentElement.clientWidth) - pop.offsetWidth - 8;
  st.left = Math.max(0, Math.min(selW.getBoundingClientRect().left - host.left, maxLeft)) + "px";
  st.top = (popUp.above ? line.top - pop.offsetHeight - 8 : line.bottom + 8) - host.top + "px";
}
// The panel starts under the page's header, and moves up as the header scrolls away.
function panelTop() {
  const top = Math.max(16 + VerbaApp.barHeight(), Math.round(document.querySelector("header").getBoundingClientRect().bottom) + 12);
  $("pop").style.setProperty("--ptop", top + "px");
}
window.addEventListener("scroll", () => { if (PANEL.matches && !$("pop").hidden) panelTop(); }, { passive: true });
let popHeight = 0, popLooked = false;
function popChanged() {
  if (popLooked) return;
  popLooked = true;
  requestAnimationFrame(() => {
    popLooked = false;
    const h = $("pop").offsetHeight;
    if (h === popHeight) return;
    popHeight = h;
    keepClear();
  });
}
new MutationObserver(popChanged).observe($("pop"), { attributes: true, childList: true, subtree: true });
// (a picture that arrives, a part that unfolds, a turned phone)
$("pop").addEventListener("load", popChanged, true);
$("pop").addEventListener("toggle", popChanged, true);
window.addEventListener("resize", () => { popUp = null; keepClear(); });
const versePlaces = (at) => (verseMeanings[at.text + "/" + at.book] || {})[at.k] || {};
const placeMeaning = (at) => versePlaces(at)[at.i] || null;
function openPop(span) {
  if (selW) selW.classList.remove("sel");
  selW = span;
  span.classList.add("sel");
  const v = span.closest(".v");
  if (v && v.id && readerOf(view)) readerOf(view).keepPlace(v.id.slice(1));
  const pop = $("pop");
  const x = sentenceOf(span), here = x && { ...x.s.popup(x.at.i), place: placeMeaning(x.at) };
  pop.innerHTML = en ? popHTML(span.textContent, here, !!wordPlace(span)) + scanSection(span)
    : `<button type="button" class="px" data-popclose aria-label="Close">×</button><h3 lang="la">${esc(span.textContent)}</h3><p class="pg">Loading the dictionary…</p>`;
  pop.hidden = false;
  pop.setAttribute("aria-label", "Word lookup: " + span.textContent);
  announce(pop);
  showJob(here && here.job && pop.querySelector(".pjob") ? here.job.at.map((i) => x.words[i]) : null);
  agreementShow(span, pop);
  const det = pop.querySelector(".pscan");
  if (det) {
    const at = wordPlace(span);
    const load = () => { if (!det.dataset.done) { det.dataset.done = "1"; fillScan(det.querySelector(".sbody"), at); } };
    det.addEventListener("toggle", () => { scanOpen = det.open; try { localStorage.setItem("verba-scan", scanOpen ? "1" : "0"); } catch (e) {} if (det.open) load(); });
    if (det.open) load();
  }
  popUp = null;
  placePop();
}

function setMode(m) {
  mode = m;
  $("mLa").setAttribute("aria-pressed", m === "la");
  $("mEn").setAttribute("aria-pressed", m === "en");
  $("q").placeholder = m === "la" ? "Type a Latin word, e.g. estis" : "Type an English word, e.g. love";
}

let asBuilt = !!$("dTitle"); // the lookup in the page is still the one it came with
function run(q, push, noHash) {
  q = (q || "").trim();
  if (!en) { pending = q; return; }
  VerbaLookup.resetChips();
  hideTip(true);
  if (mode === "la" && /^-/.test(q)) { $("eq").value = q; showView("end"); return; }
  const out = $("out");
  // a word page's heading names its word: it goes once another word is looked up
  const dt = $("dTitle");
  const samePage = dt && slugWord(q) === dt.dataset.w; // the generated page keeps its own, fuller title
  if (dt && !samePage) dt.remove();
  document.title = samePage && mode === "la" ? firstTitle : q && mode === "la" ? VerbaSite.title.word(q) : VerbaSite.title.home;
  if (mode === "en" || !samePage) asBuilt = false;
  if (!q) { out.innerHTML = ""; $("status").textContent = "Type a word above to begin."; return; }
  $("status").textContent = "";
  if (mode === "en") out.innerHTML = englishHTML(q);
  else {
    const words = q.split(/[\s,.;:!?]+/).filter(Boolean).slice(0, 10);
    const html = words.map((w) => wordHTML(w, words.length > 1)).join("");
    // A word page has its word drawn already, with more than the app draws (its verses, links to other word pages): it
    // stays as it is. Drawing it again above only counted its labels, which their explanations need (lookup.js chips).
    if (samePage && asBuilt && !readReturn) return;
    out.innerHTML = html;
  }
  if (readReturn) out.insertAdjacentHTML("afterbegin", readReturn.r.backHTML(readReturn));
  if (!noHash) setHash((mode === "en" ? "en-" : "") + slugWord(q), push);
}

function lookup(w) {
  saveScroll();
  showView("dict");
  setMode("la");
  $("q").value = w;
  run(w, true);
  window.scrollTo({ top: 0 });
}

// On a touch screen the keyboard covers half the page, so the keyboard's Search key (and Look up) puts it away.
// A mouse-and-keyboard reader keeps their place in the box.
const dropKeyboard = (box) => { if (matchMedia("(pointer: coarse)").matches) box.blur(); };
$("ef").addEventListener("submit", (ev) => { ev.preventDefault(); renderEnd(); dropKeyboard($("eq")); });
// Keyboard: each text is one tab stop. Enter there looks up the first word in sight; while a word
// is looked up, the arrow keys move word by word and Escape returns to the text.
readers.forEach(({ box: t }) => { t.tabIndex = 0; t.setAttribute("aria-description", "Press Enter to look up words; then the left and right arrow keys move word by word."); });
function wordStep(ev) {
  const t = readers.some((r) => r.box === document.activeElement) ? document.activeElement : null;
  if (!t && !(selW && ($("pop").contains(document.activeElement) || document.activeElement === document.body))) return false;
  if (!selW && t && (ev.key === "Enter" || ev.key === " ")) {
    const first = [...t.querySelectorAll(".w")].find((w) => w.getBoundingClientRect().top >= 0);
    if (first) { ev.preventDefault(); openPop(first); }
    return true;
  }
  if (selW && (ev.key === "ArrowLeft" || ev.key === "ArrowRight") && !ev.altKey && !ev.metaKey && !ev.ctrlKey) {
    const box = selW.closest(".rtext"), ws = [...box.querySelectorAll(".w")], i = ws.indexOf(selW) + (ev.key === "ArrowRight" ? 1 : -1);
    ev.preventDefault();
    if (ws[i]) { ws[i].scrollIntoView({ block: "nearest" }); openPop(ws[i]); }
    return true;
  }
  return false;
}
// Tab from the text goes into the open popup (it sits far below in the page), and Shift+Tab from the popup's first control goes back to the text.
function popTab(ev) {
  if (ev.key !== "Tab" || !selW || $("pop").hidden || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const box = selW.closest(".rtext"), pop = $("pop");
  const items = [...pop.querySelectorAll("button, a[href], summary, input, [tabindex='0']")].filter((e) => !e.disabled && e.getClientRects().length);
  if (!items.length) return;
  if (!ev.shiftKey && document.activeElement === box) { ev.preventDefault(); (items.find((e) => !e.matches("[data-popclose]")) || items[0]).focus(); }
  else if (ev.shiftKey && document.activeElement === items[0]) { ev.preventDefault(); box.focus({ preventScroll: true }); }
}
document.addEventListener("keydown", (ev) => {
  popTab(ev);
  if (ev.key === "Escape") { const box = selW && selW.closest(".rtext"); closePop(); hideTip(true); if (box) box.focus({ preventScroll: true }); }
  if (wordStep(ev)) return;
  const reader = readerOf(view);
  if (reader && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    if (ev.key === "ArrowLeft") reader.go(-1);
    if (ev.key === "ArrowRight") reader.go(1);
  }
});
$("eq").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(renderEnd, 200); });
$("erare").addEventListener("change", renderEnd);
document.addEventListener("input", (ev) => { if (ev.target.id === "bq") { bShow = 100; renderBList(); } });
document.addEventListener("keydown", (ev) => { if (ev.target.id === "bq" && ev.key === "Enter") dropKeyboard(ev.target); });
// Typing updates the current history entry; the first keystroke after arriving starts a new one,
// so Back from a typed lookup returns to wherever you were before.
let typingEntry = false;
$("f").addEventListener("submit", (ev) => { ev.preventDefault(); clearTimeout(timer); run($("q").value, !typingEntry); typingEntry = false; dropKeyboard($("q")); });
$("q").addEventListener("input", () => { readReturn = null; clearTimeout(timer); timer = setTimeout(() => { fromTyping = true; run($("q").value, !typingEntry); fromTyping = false; typingEntry = true; }, 260); });
$("mLa").addEventListener("click", () => { setMode("la"); run($("q").value, true); typingEntry = false; });
$("mEn").addEventListener("click", () => { setMode("en"); run($("q").value, true); typingEntry = false; });
document.addEventListener("click", (ev) => {
  const tv = ev.target.closest("[data-view]");
  if (tv) {
    const v = tv.dataset.view;
    if (tv.tagName === "A") {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button > 0) return; // opens in a new tab or window
      ev.preventDefault();
    }
    typingEntry = false;
    saveScroll();
    const reader = readerOf(v);
    if (reader) setHash(reader.name(reader.sec), true); // the Confessions return to the section last read
    else if (v === "decl") setHash("declensions", true);
    else if (v === "bible") setHash("bible-check", true);
    else if (v === "cards") setHash("flashcards", true);
    else if (v === "start") setHash("start", true);
    else if (v === "end") setHash($("eq").value ? "endings-" + slugWord($("eq").value) : "endings", true);
    const back = (reader && reader.sec) || undefined;
    Promise.resolve(showView(v, back)).then(() => { if (back === undefined) window.scrollTo({ top: 0 }); });
    if (v === "dict") {
      if (!$("q").value.trim()) setHash("", true); // an empty box has an address too, so that Back returns here
      run($("q").value, true);
    }
    if (tv.hasAttribute("data-focus")) { $("q").focus(); $("q").select(); }
    return;
  }
  const chipB = ev.target.closest(".chip[data-chip]");
  if (chipB) { if (tipChip === chipB && tipPinned) return hideTip(true); return showTip(chipB, true); }
  if (ev.target.closest("[data-tipclose]")) return hideTip(true);
  if (!$("tip").hidden && !ev.target.closest("#tip")) hideTip(true);
  const wd = ev.target.closest(".rtext .w");
  if (wd) { ev.stopPropagation(); if (selW === wd) return closePop(); return openPop(wd); }
  // the label of a Bible quote or of another edition's words, and the Close in the box it opens
  const qref = ev.target.closest(".qref"), qclose = !qref && ev.target.closest(".qclose");
  if (qref) { closePop(); return (qref.classList.contains("vref") ? VerbaVariants : VerbaQuotes).toggle(VerbaSite, qref); }
  if (qclose) return VerbaQuotes.close(qclose.closest(".qbox")).focus();
  const enb = ev.target.closest(".enb");
  if (enb) return toggleEnglish(enb);
  const sv = ev.target.closest("[data-save]");
  if (sv && selW) return toggleSave(sv);
  if (ev.target.closest("[data-popclose]")) return closePop();
  const term = ev.target.closest("[data-term]");
  if (term) { ev.stopPropagation(); return toggleTerm(term); }
  if (ev.target.closest("[data-bdopen]") && selW) return openBreakdown(selW);
  if (ev.target.closest("[data-bdclose]")) return closeBreakdown();
  const step = ev.target.closest("[data-bdstep]");
  if (step && bd) return stepBreakdown(step);
  const modified = ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button > 0;
  const full = ev.target.closest("[data-full]");
  if (full) {
    if (modified) return; // opens in a new tab or window
    ev.preventDefault();
    const v = selW && selW.closest(".v");
    if (readerOf(view)) readReturn = readerOf(view).here(v);
    closePop();
    return lookup(full.dataset.full);
  }
  const back = ev.target.closest("[data-back]");
  if (back) {
    if (modified) return;
    ev.preventDefault();
    const r = readReturn;
    readReturn = null;
    if (!r) return;
    r.r.back(r);
    return Promise.resolve(showView(r.r.view)).then(() => window.scrollTo({ top: r.y || 0 }));
  }
  if (!$("pop").hidden && !ev.target.closest("#pop")) closePop();
  const bc = ev.target.closest("[data-bcat]");
  if (bc) { bCat = bc.dataset.bcat; bShow = 100; document.querySelectorAll("[data-bcat]").forEach((b) => b.setAttribute("aria-pressed", b === bc)); return renderBList(); }
  if (ev.target.closest("[data-bmore]")) { bShow += 200; return renderBList(); }
  const ec = ev.target.closest("[data-end]");
  if (ec) { $("eq").value = "-" + ec.dataset.end; return renderEnd(); }
  const b = ev.target.closest("[data-w]");
  if (b && b.tagName === "A") { if (modified) return; ev.preventDefault(); typingEntry = false; return lookup(b.dataset.w); }
  if (b && b.tagName === "BUTTON") { typingEntry = false; return lookup(b.dataset.w); }
  const a = ev.target.closest("a[href]");
  if (a && !modified && !ev.defaultPrevented && !a.target && !a.hasAttribute("download")) {
    const u = new URL(a.href);
    if (routeOf(u) !== null) {
      ev.preventDefault();
      typingEntry = false;
      if (u.href === location.href) return fromHash(true);
      saveScroll();
      history.pushState({}, "", u.href);
      VerbaApp.update();
      fromHash();
      if (!u.hash) window.scrollTo({ top: 0 }); // a new chapter opens at its top
      countView(0);
      return;
    }
    if (u.origin === ROOT.origin) saveScroll(); // a page of its own (a lesson, a list): Back returns to this place
  }
  const e2 = ev.target.closest("[data-en]");
  if (e2) { setMode("en"); $("q").value = e2.dataset.en; return run(e2.dataset.en, true); }
  const m = ev.target.closest("[data-more]");
  if (m) { const box = m.previousElementSibling; box.hidden = !box.hidden; m.textContent = box.hidden ? m.textContent.replace("Hide", "Show") : m.textContent.replace("Show", "Hide"); }
});
document.addEventListener("toggle", (ev) => {
  const d = ev.target;
  if (d.classList && d.classList.contains("forms") && d.open && d.dataset.e && !d.dataset.done) {
    d.dataset.done = "1";
    d.lastElementChild.innerHTML = tableHTML(entryById(+d.dataset.e), d.dataset.w);
  }
}, true);

function fromHash(force) {
  const h = currentRoute();
  if (h === null) {
    // a generated page the app does not draw itself (e.g. the list of books): show it, or load it again
    // after Back from a view drawn here
    if (!$("vPage")) location.reload();
    else { showView("page"); if (history.state && typeof history.state.y === "number") window.scrollTo({ top: history.state.y }); }
    return true;
  }
  if (force !== true && h === lastRoute) return true;
  lastRoute = h;
  typingEntry = false;
  const y = history.state && typeof history.state.y === "number" ? history.state.y : null;
  const restore = (p) => Promise.resolve(p).then(() => { if (y !== null) window.scrollTo({ top: y }); });
  if (!h) { showView("dict"); return false; }
  if (h === "declensions" || h.startsWith("declensions-")) { restore(showView("decl", y === null ? h.slice(12) : "")); return true; }
  if (h === "endings" || h.startsWith("endings-")) { restore(showView("end", h.slice(8))); return true; }
  if (h === "flashcards") { restore(showView("cards")); return true; }
  if (h === "start") { restore(showView("start")); return true; }
  if (h === "bible-check") { restore(showView("bible")); return true; }
  const reader = readers.find((r) => VerbaReader.placeOf(r.t, h));
  if (reader) {
    readReturn = null;
    const mark = reader.openRoute(h);
    restore(showView(reader.view, y === null ? mark : undefined));
    return true;
  }
  showView("dict");
  if (h.startsWith("en-")) { setMode("en"); $("q").value = h.slice(3).replace(/-/g, " "); }
  else { setMode("la"); $("q").value = h.replace(/-/g, " "); }
  run($("q").value, false, true);
  restore();
  return true;
}
window.addEventListener("popstate", () => fromHash());
window.addEventListener("hashchange", () => { fromHash(); countView(0); });
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

// views that need no dictionary to be drawn
const isReading = () => !!readerOf(view) || view === "page" || view === "start";
async function load() {
  try {
    const resp = await fetch("data.json");
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const total = +resp.headers.get("Content-Length") || 4300000;
    const reader = resp.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      $("prog").style.width = Math.min(100, (got / total) * 100) + "%";
    }
    const text = new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
    en = new LatinEngine(JSON.parse(text));
    VerbaLookup.setEngine(en);
    VerbaMarks.setEngine(en);
    VerbaPopup.setEngine(en);
    $("status").textContent = "Type a word above to begin.";
    if (isReading()) {
      // drawn already; a word tapped while the dictionary loaded gets its lookup now
      if (selW && !$("pop").hidden) openPop(selW);
      return;
    }
    const r = currentRoute();
    if (r === null || /^(bible|conf|prayer|summa|scg|talk)-/.test(r)) {
      // left a reading page for the Dictionary before the dictionary loaded: draw it now
      showView(view);
      if (view === "dict") run(pending || $("q").value, true);
    } else if (!fromHash(true)) {
      if (pending) run(pending, true);
      else if (firstRoute !== "") run($("q").value, true); // came to the empty box from another page
      else { $("q").value = "estis"; run("estis", false); document.title = firstTitle; }
    }
    $("q").focus({ preventScroll: true });
  } catch (err) {
    $("status").innerHTML = `The dictionary could not load (${esc(err.message)}). <button type="button" class="more">Try again</button>`;
    $("status").querySelector("button").addEventListener("click", () => location.reload());
  }
}
// The dictionary (4 MB) loads at once for the dictionary's views. A reading page, or a generated word
// page, shows its text first and loads the dictionary once the page has settled, or at the first tap or key.
let loading = null;
const ensureLoaded = () => loading || (loading = load());
const wordPage = /^word\//.test(location.pathname.slice(ROOT.pathname.length));
if (/^(bible|conf|prayer|summa|scg|talk)(-|$)|^(confessions|prayers|talks|start)$/.test(lastRoute) || lastRoute === null || wordPage) {
  fromHash(true);
  const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(ensureLoaded, { timeout: 3000 }) : setTimeout(ensureLoaded, 1500));
  if (document.readyState === "complete") soon(); else window.addEventListener("load", soon, { once: true });
  ["pointerdown", "keydown"].forEach((t) => window.addEventListener(t, ensureLoaded, { once: true, passive: true }));
} else ensureLoaded();
}
