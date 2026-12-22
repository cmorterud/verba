// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The page's interface: views, routing, the readers and the word popup.
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = LatinEngine.norm;
const L = LatinEnglish;
const G = LatinGrammar;
const { routeURL, parseRoute, slugWord, chapterTitle } = VerbaSite;
const { displayForm, headword, cleanMean, groupResults, shownGroups, entryById, wordHTML, englishHTML, tableHTML, tipHTML, wordHref } = VerbaLookup;
let view = "dict", declDone = false;
const splitHTML = (vs) => (vs && vs.length ? vs.map((v) => esc(v.s) + (v.e ? `<span class="end">${esc(v.e)}</span>` : "") + esc(v.t || "")).join(" / ") : "—");
let en = null, mode = "la", pending = null, timer = null;


// ---------- label explanations on hover ----------
let tipChip = null, tipTimer = null, tipPinned = false;
function placeFloat(el, anchor) {
  if (window.matchMedia("(max-width:600px)").matches) { el.style.left = ""; el.style.top = ""; return; }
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
  $("vRead").hidden = v !== "read";
  $("vConf").hidden = v !== "conf";
  $("vSumma").hidden = v !== "summa";
  $("vScg").hidden = v !== "scg";
  $("vCards").hidden = v !== "cards";
  if ($("vPage")) $("vPage").hidden = v !== "page";
  if (v !== "read" && v !== "conf" && v !== "summa" && v !== "scg") closePop();
  if (v === "page") document.title = firstTitle;
  else if (v !== "read" && v !== "conf" && v !== "dict") document.title = VerbaSite.title.home;
  $("dictCtl").hidden = v !== "dict";
  $("status").hidden = v !== "dict";
  document.querySelectorAll(".tabs button").forEach((b) => (b.dataset.view === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  showTab();
  // the readers need no dictionary until a word is tapped
  if (v === "read") return renderRead(sub);
  if (v === "conf") return renderConf(sub);
  if (v === "summa") return renderSumma(sub);
  if (v === "scg") return renderScg(sub);
  if (v === "cards") return VerbaCardsView();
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
// Analytics: report in-page navigation to GoatCounter (if it loaded; blockers are fine)
let lastCounted = location.pathname + location.hash, countTimer = null, fromTyping = false;
function countView(delay) {
  clearTimeout(countTimer);
  countTimer = setTimeout(() => {
    const path = location.pathname + location.hash;
    if (path === lastCounted) return;
    lastCounted = path;
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: document.title }); } catch (e) {}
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
    out.innerHTML = `<div class="dym"><p>No ${$("erare").checked ? "" : "common "}noun or adjective ending is <b>-${esc(r.end)}</b>.${$("erare").checked ? "" : " Try ticking \"Include rare and early forms\"."} Is it a whole word? <button type="button" class="link" data-w="${esc(r.end)}">Look up "${esc(r.end)}" in the dictionary</button></p></div>`;
    return;
  }
  const labels = [...new Set(r.rows.flatMap((x) => x.hits.map((h) => h.label)))];
  const decls = [...new Set(r.rows.filter((x) => x.kind === "N").map((x) => x.decl.replace(/ \(.*\)/, "")))];
  out.innerHTML = `<p class="esum"><b>-${esc(r.end)}</b> can be: ${esc(labels.join(", "))}.${decls.length ? ` <span class="note">On nouns it appears in the ${esc(decls.join(", "))}.</span>` : ""}</p>` +
    r.rows.map((x) => `<div class="erow"><div class="who"><a class="wbtn" href="${wordHref(x.word)}" data-w="${esc(x.word)}">${esc(x.word)}</a> <span class="g">${esc(x.gloss)}</span><small>${esc(x.decl)}${x.link ? ` · <a href="${routeURL(x.link)}">chart</a>` : ""}</small></div><ul>${x.hits.map((h) => `<li>${esc(h.s)}<span class="end">${esc(h.e)}</span> = ${esc(h.label)}${h.genders.size && h.genders.size < 3 ? ` <span class="g">(${esc([...h.genders].map((g) => ({ M: "masculine", F: "feminine", N: "neuter" }[g])).join(", "))})</span>` : ""}${h.common ? "" : ` <span class="g">(rare or early)</span>`}</li>`).join("")}</ul></div>`).join("") +
    `<p class="note">These are model words for each pattern. Any noun or adjective in the same declension uses the same endings.</p>`;
}

function chartHTML(sec, caseCol) {
  return `<h4>${esc(sec.title)}</h4><div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table><thead><tr><th>Case</th>${sec.cols.map((c) => `<th class="colh"><a class="wbtn" href="${wordHref(c.word)}" data-w="${esc(c.word)}">${esc(c.word)}</a><small>${esc(c.gloss)} · ${esc({ M: "masc.", F: "fem.", N: "neut.", C: "masc./fem." }[c.gender] || "")}</small></th>`).join("")}</tr></thead><tbody>${sec.rows.map((row) => `<tr><th>${esc(row.name)} <small class="g">${esc(row.short)}</small></th>${row.cells.map((c) => `<td>${splitHTML(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function renderDecl() {
  if (declDone) return;
  declDone = true;
  const sum = G.summary(en);
  const D = [
    [1, "rosa, rosae", "Mostly feminine nouns ending in -a."],
    [2, "dominus, dominī", "Masculine -us and -er nouns, and neuter -um nouns."],
    [3, "rēx, rēgis", "The biggest group. The nominative singular varies, so learn each word's genitive."],
    [4, "manus, manūs", "Mostly masculine -us nouns, plus a few neuters in -ū."],
    [5, "rēs, reī", "A small group of mostly feminine nouns ending in -ēs."],
  ];
  const sumTable = sum.map((t) => `<h4>${t.title}</h4><div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table><thead><tr><th>Case</th>${t.heads.map((h) => `<th>${G.ORD[h.d]}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr><th>${esc(r.name)}</th>${r.ends.map((x) => `<td>${x === "(varies)" ? `<span class="g">varies</span>` : `<span class="end">${esc(x)}</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`).join("");
  const extra = {
    1: "",
    2: `<p>Nouns ending in <b>-us</b> have a vocative in <b>-e</b> (<i>domine!</i>), and <i>fīlius</i>-type nouns have one in <b>-ī</b> (<i>fīlī!</i>). Some <b>-er</b> nouns keep the e (<i>puer, puerī</i>); others drop it (<i>ager, agrī</i>).</p>`,
    3: `<p><b>i-stems</b> are a common 3rd-declension variety. They end in <b>-ium</b> in the genitive plural, and neuter i-stems also have <b>-ī</b> in the ablative singular and <b>-ia</b> in the plural. A noun is usually an i-stem if:</p><ul class="rules"><li>its nominative and genitive have the same number of syllables (<i>cīvis, cīvis</i>; <i>hostis, hostis</i>), or</li><li>its stem ends in two consonants (<i>urbs, urbis</i> → <i>urbium</i>; <i>mōns, montis</i> → <i>montium</i>), or</li><li>it is neuter and ends in -e, -al or -ar (<i>mare, animal, exemplar</i>).</li></ul>`,
    4: `<p><i>domus</i> (house) mixes 2nd and 4th declension forms, and has a locative <i>domī</i> (at home).</p>`,
    5: `<p>Apart from <i>rēs</i> (thing) and <i>diēs</i> (day), most 5th declension nouns have no plural.</p>`,
  };
  const secs = D.map(([n, df, blurb]) => {
    const charts = G.nounChart(en, n).map((c) => chartHTML(c)).join("");
    const istem = n === 3 ? `<h4 style="margin-top:20px">i-stems</h4>` + G.nounChart(en, "3i").map((c) => chartHTML(c)).join("") : "";
    return `<section class="dsec" id="d-${n}"><h3>${G.ORD[n]} declension</h3>
      <p><b>Genitive singular: <span class="end">${G.GEN_SHOW[n]}</span></b> (as in <i>${df}</i>). ${esc(blurb)} ${esc(G.GENDER_NOTE[n])}</p>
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
      <p>A <b>conjugation</b> is to verbs what a declension is to nouns: a group of verbs that share one set of endings. There are four. To tell which group a verb is in, look at its <b>infinitive</b>, the second word of its dictionary form (<i>dīcō, <b>dīcere</b>, dīxī, dictus</i>).</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="guide stack"><thead><tr><th>Group</th><th>Infinitive ends in</th><th>Model</th><th>he/she does</th><th>they do</th><th>he/she may do</th></tr></thead><tbody>${CONJ.map(([g, inf, m, gl, a, b, c]) => `<tr><th>${g}</th><td><span class="end">${inf}</span></td><td><i>${m}</i> (${gl})</td><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("")}</tbody></table></div>
      <p>The 2nd and 3rd look alike in the infinitive (<i>vidēre</i>, <i>dīcere</i>), but the 2nd has a long ē and keeps its e in the present (<i>videt</i>), while the 3rd changes it to i or u (<i>dīcit</i>, <i>dīcunt</i>). The 1st swaps its a for e in the subjunctive (<i>amet</i>); the others use a (<i>videat</i>, <i>dīcat</i>).</p>
      <p class="note">A few common verbs fit no group and are called <b>irregular</b>: <i>sum, esse</i> (be), <i>possum, posse</i> (be able), <i>volō, velle</i> (want), <i>ferō, ferre</i> (carry), <i>eō, īre</i> (go).</p>
    </section>`;
  if (amo) {
    const e = amo.e, gl = "love";
    const vf = (o) => { const f = en.formsSplit(e, (x) => x.pos === "V" && Object.keys(o).every((k) => x.a[k] === o[k]), 1)[0]; return f ? esc(f.s) + `<span class="end">${esc(f.e)}</span>` : "—"; };
    const vp = (o) => esc(L.verbPhrase(gl, Object.assign({ voice: "ACTIVE", mood: "IND", person: "3", num: "S", tense: "PRES" }, o), false).replace(/\s+/g, " ").trim());
    const row = (label, help, o) => `<tr><th>${esc(label)}</th><td>${vf(Object.assign({ voice: "ACTIVE", mood: "IND", person: "3", num: "S", tense: "PRES" }, o))}</td><td><q>${vp(o)}</q></td><td class="g">${esc(help)}</td></tr>`;
    const T = L.T;
    const tbl = (rows) => `<div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="guide stack"><thead><tr><th>Label</th><th>Latin</th><th>English</th><th>What it means</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
    verbGuide = `<section class="dsec" id="d-verbs" style="border-top:0;margin-top:0;padding-top:0"><h3>How to read a verb's labels</h3>
      <p>Every verb form answers four questions, and each label is the answer to one of them. Take <b>amāvit</b>, labeled <i>perfect tense, active voice, indicative mood, 3rd person singular</i>:</p>
      <div class="qgrid">
        <div><span>When?</span><b>Perfect tense</b>a finished action</div>
        <div><span>Who acts?</span><b>Active voice</b>the subject does it</div>
        <div><span>What kind of statement?</span><b>Indicative mood</b>a plain fact</div>
        <div><span>Who is the subject?</span><b>3rd person singular</b>he, she or it</div>
      </div>
      <p>Put together: <b>amāvit</b> = <q>he (or she) loved</q>. Changing any one answer changes the ending. Here is <i>amō</i> (love) with one answer changed at a time:</p>
      <h4>When? Tense</h4>${tbl(["PRES", "IMPF", "FUT", "PERF", "PLUP", "FUTP"].map((t) => row(T[t][0], T[t][1], { tense: t })))}
      <h4>Who acts? Voice</h4>${tbl([row("active voice", T.ACTIVE[1], {}), row("passive voice", T.PASSIVE[1], { voice: "PASSIVE" })])}
      <h4>What kind of statement? Mood</h4>${tbl([row("indicative mood", T.IND[1], {}), row("subjunctive mood", "a possibility, wish or purpose; the English depends on the sentence", { mood: "SUB" }), `<tr><th>imperative mood</th><td>${vf({ voice: "ACTIVE", mood: "IMP", person: "2", num: "S", tense: "PRES" })}</td><td><q>love!</q></td><td class="g">a command</td></tr>`, `<tr><th>infinitive</th><td>${vf({ voice: "ACTIVE", mood: "INF", tense: "PRES" })}</td><td><q>to love</q></td><td class="g">the "to ___" form; no person</td></tr>`])}
      <h4>Who is the subject? Person and number</h4>${tbl([["1", "S"], ["2", "S"], ["3", "S"], ["1", "P"], ["2", "P"], ["3", "P"]].map(([pp, n]) => row(T[pp + n][0], T[pp + n][1], { person: pp, num: n })))}
      <p class="note">Latin often leaves out the subject pronoun because the ending already says who it is: <i>amat</i> alone means "he loves" or "she loves".</p>
    </section>`;
  }
  if (puella) {
    const e = puella.e;
    const nf2 = (c, n) => { const f = en.formsSplit(e, (x) => x.pos === "N" && x.a.case === c && x.a.num === n, 1)[0]; return f ? esc(f.s) + `<span class="end">${esc(f.e)}</span>` : "—"; };
    const EX = { NOM: "The girl sings.", GEN: "the girl's book (the book of the girl)", DAT: "I give it to the girl.", ACC: "I see the girl.", ABL: "with the girl, by the girl, from the girl", VOC: "Girl, come here!" };
    nounGuide = `<section class="dsec" id="d-nouns"><h3>How to read a noun's labels</h3>
      <p>A noun's labels answer three questions: <b>what job it does in the sentence</b> (its <b>case</b>), <b>how many</b> (singular or plural) and its <b>gender</b>. Gender is grammatical and fixed for each noun; the case and number show in the ending. Here is <i>puella</i> (girl) in each case:</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)"><table class="guide stack"><thead><tr><th>Case</th><th>Singular</th><th>Plural</th><th>Its job</th><th>Example in English</th></tr></thead><tbody>${["NOM", "GEN", "DAT", "ACC", "ABL", "VOC"].map((c) => `<tr><th>${esc(L.T[c][0])}</th><td>${nf2(c, "S")}</td><td>${nf2(c, "P")}</td><td class="g">${esc(L.T[c][1])}</td><td>${esc(EX[c])}</td></tr>`).join("")}</tbody></table></div>
      <p class="note">Because the ending shows the job, Latin word order is free: <i>puella rosam amat</i> and <i>rosam puella amat</i> both mean "the girl loves the rose."</p>
    </section>`;
  }
  $("vDecl").innerHTML = `<h2 class="vh">Grammar guide</h2>
    <p class="lead">What Verba's labels mean, and how Latin endings work. Jump to: <a href="${routeURL("declensions-verbs")}">verb labels</a> · <a href="${routeURL("declensions-conj")}">conjugations</a> · <a href="${routeURL("declensions-nouns")}">noun labels</a> · <a href="${routeURL("declensions-summary")}">declension charts</a> · <a href="${routeURL("declensions-adj")}">adjectives</a>. Tools: <a href="${routeURL("endings")}" data-view="end">ending finder</a> · <a href="${routeURL("bible-check")}" data-view="bible">Bible check</a></p>
    ${verbGuide}${conjGuide}${nounGuide}
    <h2 class="vh" style="margin-top:34px">Declensions</h2>
    <p class="lead">Latin nouns change their endings to show their job in the sentence: subject, object, "of", "to/for", and so on. These jobs are called <b>cases</b>. Every noun belongs to one of five groups, called <b>declensions</b>, and each group has its own set of endings. To tell which group a noun is in, look at the <b>genitive singular</b>: the second word of its dictionary entry.</p>
    <div class="genrow">${D.map(([n, df]) => `<a href="${routeURL("declensions-" + n)}"><b>${G.ORD[n]} declension</b><span>${G.GEN_SHOW[n]}</span><i>${df}</i></a>`).join("")}</div>
    <section class="dsec" id="d-summary" style="border-top:0;margin-top:0;padding-top:0"><h3>All the endings at a glance</h3>
      <p>The model words are <i>rosa</i>, <i>dominus</i>, <i>rēx</i>, <i>manus</i> and <i>rēs</i>. The vocative is the same as the nominative except in the 2nd declension (<i>domine!</i>).</p>${sumTable}</section>
    <section class="dsec" id="d-rules"><h3>Patterns that save memorizing</h3><ul class="rules">
      <li><b>The dative plural and ablative plural are always the same.</b> Every declension, every word.</li>
      <li><b>Neuters:</b> the nominative and accusative are always the same, and in the plural they always end in <span class="end">-a</span> (<i>bella, corpora, maria, cornua</i>).</li>
      <li><b>The accusative singular</b> of masculine and feminine nouns always ends in <span class="end">-m</span> (<i>rosam, dominum, rēgem, manum, rem</i>).</li>
      <li><b>The genitive plural</b> always ends in <span class="end">-um</span> (<i>rosārum, dominōrum, rēgum, manuum, rērum</i>).</li>
      <li><b>One ending, several meanings:</b> <i>rosae</i> can be genitive singular, dative singular or nominative plural. Use the rest of the sentence (the verb's person and number, prepositions) to decide. The <a href="${routeURL("endings")}">ending finder</a> lists every possibility.</li>
      <li><b>The locative</b> (place where) is used only with names of towns and small islands, plus <i>domī</i> (at home), <i>rūrī</i> (in the country) and <i>humī</i> (on the ground).</li>
    </ul></section>
    ${secs}
    <section class="dsec" id="d-adj"><h3>Adjectives</h3>
      <p>Adjectives change their endings to match the noun they describe in <b>case, number and gender</b>. They do not have to rhyme with the noun: <i>vir bonus</i> (a good man) but <i>agricola bonus</i> (a good farmer). There are two main patterns:</p>
      <ul class="rules"><li><b>1st/2nd declension</b> (<i>bonus, bona, bonum</i>): masculine like <i>dominus</i>, feminine like <i>rosa</i>, neuter like <i>bellum</i>.</li>
      <li><b>3rd declension</b> (<i>fortis, forte</i>; <i>ingēns, ingentis</i>; <i>ācer, ācris, ācre</i>): mostly i-stem endings: ablative singular <span class="end">-ī</span>, genitive plural <span class="end">-ium</span>, neuter plural <span class="end">-ia</span>.</li>
      <li><b>Comparatives</b> (<i>melior, melius</i>: better) use 3rd declension consonant endings (ablative <span class="end">-e</span>, genitive plural <span class="end">-um</span>). <b>Superlatives</b> (<i>optimus</i>: best) are 1st/2nd declension, like <i>bonus</i>.</li></ul>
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
    <p class="lead">Every word of the Latin Bible (the <b>Clementine Vulgate</b> as printed in Hetzenauer's 1914 edition, ${nf(S.tokens)} words) run through this dictionary, checked ${esc(bible.checked)}. A word counts as found if the dictionary can identify it, including through the spelling and word-building rules that Whitaker's WORDS uses.</p>
    <div class="stats">
      <div class="stat"><b data-k="pct">${pct(known, S.tokens)}</b><span>of all words in the text are recognized</span></div>
      <div class="stat"><b>${nf(S.word.unique + S.spelling.unique)}</b><span>distinct ordinary words not found (${nf(S.word.tokens + S.spelling.tokens)} occurrences)</span></div>
      <div class="stat"><b>${nf(S.name.unique)}</b><span>proper names not found (${nf(S.name.tokens)} occurrences)</span></div>
      <div class="stat"><b>${nf(S.unique)}</b><span>distinct word forms in the text</span></div>
    </div>
    <h3 style="font-size:20px;margin:0 0 8px">Where every word landed</h3>
    <div class="bars">${rows.map(([l, n, c]) => `<div class="brow"><span>${esc(l)}</span><div class="btrack"><i class="${c}" style="width:${(100 * n) / S.tokens}%"></i></div><em>${pct(n, S.tokens)}</em></div>`).join("")}</div>
    <h3 style="font-size:20px;margin:18px 0 8px">Words found through a rule</h3>
    <p class="note" style="max-width:70ch">These forms are not spelled the way the dictionary lists them, but follow a regular pattern. Open a row to review the matches; a few may be look-alikes rather than true matches.</p>
    ${kinds.map(([k, t]) => `<details class="ex3"><summary>${esc((RULES[k] || [k])[0])}: ${nf(t.unique)} forms, ${nf(t.tokens)} occurrences <span class="g">&nbsp;(${esc((RULES[k] || ["", ""])[1])})</span></summary><ul>${t.top.map((x) => `<li><a class="wbtn" href="${wordHref(x[0])}" data-w="${esc(x[0])}">${esc(x[0])}</a> → ${esc(x[1])} <span class="g">×${x[2]}</span></li>`).join("")}</ul></details>`).join("")}
    <h3 style="font-size:20px;margin:22px 0 8px" id="bmissing">Words not found</h3>
    <div class="filters" role="group" aria-label="Which words">
      <button type="button" data-bcat="word" aria-pressed="${bCat === "word"}">Ordinary words (${nf(S.word.unique + S.spelling.unique)})</button>
      <button type="button" data-bcat="name" aria-pressed="${bCat === "name"}">Proper names (${nf(S.name.unique)})</button>
      <input id="bq" type="search" placeholder="Filter the list" aria-label="Filter the list">
    </div>
    <div id="blist"></div>
    <p class="note" style="margin-top:18px">Text: the site's Bible text (Hetzenauer's 1914 edition, read from its scan). To rerun after the dictionary or the text changes: <code>node tools/check_vulgate.js</code>, which writes this page's <code>vulgate-check.json</code>.</p>`;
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

// ---------- Bible reader ----------
// A generated chapter page (tools/site/build.js) arrives with its text already drawn, marked
// data-ch="<book>-<chapter>" (data-book in the Confessions): the reader keeps it rather than
// loading the book and drawing it again.
let books = null, rBook = "gn", rCh = 1, readReturn = null;
const bookCache = new Map();
let unknownSet = null, nameSet = null;
try { const saved = JSON.parse(localStorage.getItem("verba-read") || "null"); if (saved && saved.b) { rBook = saved.b; rCh = saved.c; } } catch (e) {}
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
async function loadBooks() {
  if (books) return books;
  books = await getJSON("bible/books.json");
  if (!$("rBook").options.length) $("rBook").innerHTML = VerbaSite.bookOptions(books);
  return books;
}
// Words the dictionary does not know (dotted in the text) and proper names, from the Bible check
async function loadUnknown() {
  if (unknownSet) return;
  try {
    if (!bible) bible = await getJSON("vulgate-check.json");
    unknownSet = new Set(bible.missing.filter((x) => x.cat !== "name").map((x) => x.n));
    nameSet = new Set(bible.missing.filter((x) => x.cat === "name").map((x) => x.n));
  } catch (e) { unknownSet = new Set(); nameSet = new Set(); }
}
async function getBook(id) {
  if (!bookCache.has(id)) bookCache.set(id, await getJSON("bible/" + id + ".json"));
  return bookCache.get(id);
}
// Previous and next: the buttons at the top, and links at the foot (real links, so they can be followed and shared)
function setNav(ids, name) {
  const [btn, link] = ids.map($);
  btn.disabled = !name;
  if (name) { link.href = routeURL(name); link.removeAttribute("aria-disabled"); }
  else { link.removeAttribute("href"); link.setAttribute("aria-disabled", "true"); }
}
function chapterAt(delta) {
  const i = books.findIndex((x) => x.id === rBook);
  let c = rCh + delta;
  if (c < 1) return i === 0 ? null : { b: books[i - 1].id, c: books[i - 1].chapters };
  if (c > books[i].chapters) return i === books.length - 1 ? null : { b: books[i + 1].id, c: 1 };
  return { b: rBook, c };
}
async function renderRead(verse) {
  const bs = await loadBooks();
  let b = bs.find((x) => x.id === rBook) || bs[0];
  rBook = b.id;
  rCh = Math.min(Math.max(1, rCh), b.chapters);
  const c = rCh, key = b.id + "-" + c;
  $("rBook").value = b.id;
  if ($("rCh").options.length !== b.chapters || $("rCh").dataset.b !== b.id) { $("rCh").innerHTML = VerbaSite.chapterOptions(b); $("rCh").dataset.b = b.id; }
  $("rCh").value = String(c);
  $("rTitle").textContent = chapterTitle(b, c);
  if (view === "read") document.title = VerbaSite.title.bible(b, c);
  const p = chapterAt(-1), n = chapterAt(1);
  setNav(["rPrev", "rPrev2"], p && "bible-" + p.b + "-" + p.c);
  setNav(["rNext", "rNext2"], n && "bible-" + n.b + "-" + n.c);
  try { localStorage.setItem("verba-read", JSON.stringify({ b: rBook, c: rCh })); } catch (e) {}
  closePop();
  if ($("rText").dataset.ch !== key) {
    $("rText").dataset.ch = "";
    $("rText").innerHTML = `<p class="note">Loading…</p>`;
    let data;
    try { [data] = await Promise.all([getBook(b.id), loadUnknown()]); } catch (e) { $("rText").innerHTML = `<p class="note">This book could not load (${esc(e.message)}).</p>`; return; }
    if (rBook !== b.id || rCh !== c) return; // moved on meanwhile
    $("rText").innerHTML = VerbaSite.chapterHTML(norm, b.id, c, data.ch[c - 1], unknownSet);
    $("rText").dataset.ch = key;
  }
  addEnglishButtons();
  loadBreakdowns("bible", b.id);
  document.querySelectorAll("#rText .v.hl").forEach((el) => el.classList.remove("hl"));
  if (verse) {
    const el = document.getElementById("v" + verse);
    if (el) { el.classList.add("hl"); el.scrollIntoView({ block: "center" }); }
  }
}
// "English" at the end of each verse shows the Douay-Rheims translation under it (bible/en/<book>.json,
// tools/english/): hidden until asked for, so a reader can work the Latin out first, then check.
const enBooks = new Map();
function englishBook(id) {
  if (!enBooks.has(id)) enBooks.set(id, getJSON("bible/en/" + id + ".json").catch((e) => { enBooks.delete(id); throw e; }));
  return enBooks.get(id);
}
function addEnglishButtons() {
  document.querySelectorAll("#rText .v[data-k]").forEach((p) => {
    if (p.querySelector(".enb")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "enb"; b.lang = "en"; b.textContent = "English";
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-label", "English for verse " + p.dataset.k.split(":")[1]);
    p.append(" ", b);
  });
}
async function toggleEnglish(btn) {
  const p = btn.closest(".v"), next = p.nextElementSibling;
  if (next && next.classList.contains("entr")) { next.remove(); btn.setAttribute("aria-expanded", "false"); return; }
  const box = document.createElement("p");
  box.className = "entr"; box.lang = "en"; box.textContent = "Loading…";
  p.after(box);
  btn.setAttribute("aria-expanded", "true");
  try {
    const t = (await englishBook(rBook))[p.dataset.k];
    box.textContent = t || "The English copy used here doesn't have this verse.";
  } catch (e) { box.textContent = "The English could not load. Tap again to retry."; }
}
function goChapter(delta) {
  if (!books) return;
  const t = chapterAt(delta);
  if (!t) return;
  rBook = t.b; rCh = t.c;
  setHash("bible-" + rBook + "-" + rCh, true);
  renderRead();
  window.scrollTo({ top: 0 });
}

// ---------- Confessions reader ----------
let confBooks = null, cBook = "1", cSec = ""; // cSec: the section last read in cBook, so the tab returns there
const confCache = new Map();
try { const saved = JSON.parse(localStorage.getItem("verba-conf") || "null"); if (saved && saved.b) { cBook = saved.b; cSec = saved.s || ""; } } catch (e) {}
function saveConf() { try { localStorage.setItem("verba-conf", JSON.stringify({ b: cBook, s: cSec })); } catch (e) {} }
async function loadConfBooks() {
  if (confBooks) return confBooks;
  confBooks = await getJSON("confessions/books.json");
  if (!$("cBook").options.length) $("cBook").innerHTML = VerbaSite.confBookOptions(confBooks);
  return confBooks;
}
async function getConfBook(id) {
  if (!confCache.has(id)) confCache.set(id, await getJSON("confessions/" + id + ".json"));
  return confCache.get(id);
}
async function renderConf(section) {
  const bs = await loadConfBooks();
  const idx = Math.max(0, bs.findIndex((x) => x.id === cBook));
  const b = bs[idx];
  cBook = b.id;
  $("cBook").value = b.id;
  $("cTitle").textContent = VerbaSite.confTitle(b);
  if (view === "conf") document.title = VerbaSite.title.conf(b);
  setNav(["cPrev", "cPrev2"], idx > 0 && "conf-" + bs[idx - 1].id);
  setNav(["cNext", "cNext2"], idx < bs.length - 1 && "conf-" + bs[idx + 1].id);
  if (section) cSec = String(section);
  saveConf();
  closePop();
  if ($("cText").dataset.book !== b.id) {
    $("cText").dataset.book = "";
    $("cText").innerHTML = `<p class="note">Loading…</p>`;
    let data;
    try { data = await getConfBook(b.id); } catch (e) { $("cText").innerHTML = `<p class="note">This book could not load (${esc(e.message)}).</p>`; return; }
    if (cBook !== b.id) return;
    $("cCap").innerHTML = VerbaSite.confCapOptions(data);
    $("cText").innerHTML = VerbaSite.confHTML(norm, data);
    $("cText").dataset.book = b.id;
  }
  document.querySelectorAll("#cText .v.hl").forEach((el) => el.classList.remove("hl"));
  if (section) {
    const el = document.getElementById("s" + section);
    if (el) {
      el.classList.add("hl");
      el.scrollIntoView({ block: "center" });
      let cap = el;
      while (cap && !(cap.classList && cap.classList.contains("chhd"))) cap = cap.previousElementSibling;
      if (cap) $("cCap").value = cap.id.slice(5);
    }
  }
}
function goConfBook(delta) {
  if (!confBooks) return;
  const i = confBooks.findIndex((x) => x.id === cBook);
  const next = confBooks[i + delta];
  if (!next) return;
  cBook = next.id;
  cSec = "";
  setHash("conf-" + cBook, true);
  renderConf();
  window.scrollTo({ top: 0 });
}
// ---------- Summa Theologiae reader ----------
// One question at a time (summa/<part>/<q>.json; see site.js). A generated question page arrives
// drawn, marked data-q="<part>-<q>", and is kept as it is.
let summaIdx = null, sPart = "ia", sQ = 1;
const summaCache = new Map();
const SUMMA_AB = VerbaSite.SUMMA_AB;
try { const saved = JSON.parse(localStorage.getItem("verba-summa") || "null"); if (saved && saved.p) { sPart = saved.p; sQ = saved.q || 0; } } catch (e) {}
async function loadSumma() {
  if (summaIdx) return summaIdx;
  summaIdx = await getJSON("summa/index.json");
  if (!$("sPart").options.length) $("sPart").innerHTML = VerbaSite.summaPartOptions(summaIdx);
  return summaIdx;
}
async function getSummaQ(p, q) {
  const k = p + "/" + q;
  if (!summaCache.has(k)) summaCache.set(k, getJSON("summa/" + k + ".json").catch((e) => { summaCache.delete(k); throw e; }));
  return summaCache.get(k);
}
async function renderSumma(art) {
  const idx = await loadSumma();
  const part = idx.parts.find((p) => p.id === sPart) || idx.parts[0];
  sPart = part.id;
  if (!part.qs.some((q) => q[0] === sQ)) sQ = part.qs[0][0];
  const q = sQ, key = part.id + "-" + q;
  $("sPart").value = part.id;
  if ($("sQ").dataset.p !== part.id) { $("sQ").innerHTML = VerbaSite.summaQOptions(part); $("sQ").dataset.p = part.id; }
  $("sQ").value = String(q);
  const entry = part.qs.find((x) => x[0] === q);
  if (view === "summa") document.title = VerbaSite.title.summa(part, q, entry[1]);
  const qi = part.qs.indexOf(entry), pi = idx.parts.indexOf(part);
  const at = (pj, qj) => `summa-${idx.parts[pj].id}-${idx.parts[pj].qs[qj][0]}`;
  setNav(["sPrev", "sPrev2"], qi > 0 ? at(pi, qi - 1) : pi > 0 ? at(pi - 1, idx.parts[pi - 1].qs.length - 1) : null);
  setNav(["sNext", "sNext2"], qi < part.qs.length - 1 ? at(pi, qi + 1) : pi < idx.parts.length - 1 ? at(pi + 1, 0) : null);
  try { localStorage.setItem("verba-summa", JSON.stringify({ p: sPart, q: sQ })); } catch (e) {}
  closePop();
  if ($("sText").dataset.q !== key) {
    $("sText").dataset.q = "";
    $("sText").innerHTML = `<p class="note">Loading…</p>`;
    let d;
    try { d = await getSummaQ(part.id, q); } catch (e) { $("sText").innerHTML = `<p class="note">This question could not load (${esc(e.message)}).</p>`; return; }
    if (sPart !== part.id || sQ !== q) return; // moved on meanwhile
    $("sTitle").textContent = VerbaSite.summaHeading(part, q, d.title);
    $("sArt").innerHTML = VerbaSite.summaArtOptions(d);
    $("sArt").hidden = !d.arts.length;
    $("sText").innerHTML = VerbaSite.summaHTML(norm, part.id, q, d);
    $("sText").dataset.q = key;
  }
  loadTags("summa", key);
  if (art) {
    const el = document.getElementById("a" + art);
    if (el) { el.scrollIntoView({ block: "start" }); $("sArt").value = String(art); }
  }
}
function goSumma(delta) {
  if (!summaIdx) return;
  let pi = summaIdx.parts.findIndex((p) => p.id === sPart);
  let qi = summaIdx.parts[pi].qs.findIndex((q) => q[0] === sQ) + delta;
  if (qi < 0) { if (pi === 0) return; pi--; qi = summaIdx.parts[pi].qs.length - 1; }
  else if (qi >= summaIdx.parts[pi].qs.length) { if (pi === summaIdx.parts.length - 1) return; pi++; qi = 0; }
  sPart = summaIdx.parts[pi].id;
  sQ = summaIdx.parts[pi].qs[qi][0];
  setHash("summa-" + sPart + "-" + sQ, true);
  renderSumma();
  window.scrollTo({ top: 0 });
}
// ---------- Summa contra Gentiles reader ----------
// One chapter at a time (scg/<book>/<ch>.json; see site.js). A generated chapter page arrives
// drawn, marked data-g="<book>-<ch>", and is kept as it is.
let scgIdx = null, gBook = 1, gCh = 1;
const scgCache = new Map();
const ROMAN4 = VerbaSite.ROMAN4;
try { const saved = JSON.parse(localStorage.getItem("verba-scg") || "null"); if (saved && saved.b) { gBook = saved.b; gCh = saved.c || 1; } } catch (e) {}
async function loadScg() {
  if (scgIdx) return scgIdx;
  scgIdx = await getJSON("scg/index.json");
  if (!$("gBook").options.length) $("gBook").innerHTML = VerbaSite.scgBookOptions(scgIdx);
  return scgIdx;
}
async function getScgCh(b, c) {
  const k = b + "/" + c;
  if (!scgCache.has(k)) scgCache.set(k, getJSON("scg/" + k + ".json").catch((e) => { scgCache.delete(k); throw e; }));
  return scgCache.get(k);
}
async function renderScg(para) {
  const idx = await loadScg();
  const book = idx.books.find((b) => b.n === gBook) || idx.books[0];
  gBook = book.n;
  // the second of two chapters the Leonine prints as one (III 6 -> III 5-6)
  const merged = book.chs.find((c) => c[3] === gCh);
  if (merged) { gCh = merged[0]; if (view === "scg") setHash("scg-" + book.n + "-" + gCh + (para ? "-" + para : "")); }
  if (!book.chs.some((c) => c[0] === gCh)) gCh = book.chs[0][0];
  const ch = gCh, key = book.n + "-" + ch;
  $("gBook").value = String(book.n);
  if ($("gCh").dataset.b !== String(book.n)) { $("gCh").innerHTML = VerbaSite.scgChOptions(book); $("gCh").dataset.b = String(book.n); }
  $("gCh").value = String(ch);
  const entry = book.chs.find((c) => c[0] === ch);
  if (view === "scg") document.title = VerbaSite.title.scg(book, entry, entry[1]);
  const bi = idx.books.indexOf(book), ci = book.chs.indexOf(entry);
  const at = (bj, cj) => `scg-${idx.books[bj].n}-${idx.books[bj].chs[cj][0]}`;
  setNav(["gPrev", "gPrev2"], ci > 0 ? at(bi, ci - 1) : bi > 0 ? at(bi - 1, idx.books[bi - 1].chs.length - 1) : null);
  setNav(["gNext", "gNext2"], ci < book.chs.length - 1 ? at(bi, ci + 1) : bi < idx.books.length - 1 ? at(bi + 1, 0) : null);
  try { localStorage.setItem("verba-scg", JSON.stringify({ b: gBook, c: gCh })); } catch (e) {}
  closePop();
  closeBreakdown();
  if ($("gText").dataset.g !== key) {
    $("gText").dataset.g = "";
    $("gText").innerHTML = `<p class="note">Loading…</p>`;
    let d;
    try { d = await getScgCh(book.n, ch); } catch (e) { $("gText").innerHTML = `<p class="note">This chapter could not load (${esc(e.message)}).</p>`; return; }
    if (gBook !== book.n || gCh !== ch) return; // moved on meanwhile
    $("gTitle").textContent = VerbaSite.scgHeading(book, entry, d.title);
    $("gText").innerHTML = VerbaSite.scgHTML(norm, book.n, ch, d);
    $("gText").dataset.g = key;
  }
  loadTags("scg", key);
  loadBreakdowns("scg", key);
  if (para) {
    const el = document.getElementById("p" + para);
    if (el) el.scrollIntoView({ block: "start" });
  }
}
function goScg(delta) {
  if (!scgIdx) return;
  let bi = scgIdx.books.findIndex((b) => b.n === gBook);
  let ci = scgIdx.books[bi].chs.findIndex((c) => c[0] === gCh) + delta;
  if (ci < 0) { if (bi === 0) return; bi--; ci = scgIdx.books[bi].chs.length - 1; }
  else if (ci >= scgIdx.books[bi].chs.length) { if (bi === scgIdx.books.length - 1) return; bi++; ci = 0; }
  gBook = scgIdx.books[bi].n;
  gCh = scgIdx.books[bi].chs[ci][0];
  setHash("scg-" + gBook + "-" + gCh, true);
  renderScg();
  window.scrollTo({ top: 0 });
}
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
const TAGS_SOURCE = { url: "https://github.com/cmorterud/verba/blob/main/PROVENANCE.md#which-reading-a-word-has-in-its-sentence-context-tags" };
function loadTags(text, book) {
  const k = text + "/" + book;
  if (!tagFiles.has(k)) {
    tagFiles.set(k, null);
    // the case marks drawn before the tags arrived are redrawn with them
    getJSON(text + "/tags/" + book + ".json").then((t) => { tagFiles.set(k, t); VerbaMarks.refresh(); }, () => {});
  }
}
// The words just after and before a word in its sentence (no punctuation between): "facta"
// followed by "sunt" is one verb, "they were made".
function neighbors(span) {
  const step = (el, dir) => {
    let n = el && el[dir];
    while (n && n.nodeType === 3 && !n.textContent.trim()) n = n[dir];
    return n && n.nodeType === 1 && n.classList.contains("w") ? n : null;
  };
  const next = step(span, "nextSibling"), prev = step(span, "previousSibling");
  const out = [next ? next.textContent : "", prev ? prev.textContent : ""];
  // the word before the previous one: in "facta sunt intellecta", sunt goes with facta
  const before = prev && step(prev, "previousSibling");
  out.before = before ? before.textContent : "";
  return out;
}
// what the case marks need to know about a word's place (marks.js)
VerbaMarks.setContext((el) => ({ nb: neighbors(el), tag: el.closest("#gText, #sText") ? tagAt(wordPlace(el)) : null, want: sentenceWant(el) }));
// What the sentence says each word's case is (casectx.js): from the model's parse where the verse has one,
// else from the rules' subjects and objects. Worked out once per paragraph, with the marks.
const wantCache = new WeakMap();
function sentenceWant(el) {
  const at = wordPlace(el), c = at && sentenceCtx(el, at);
  return (c && c.w[at.i]) || null;
}
// What the parse says the word is here, for the popup's choice of reading (casectx.js rescore): { pos, want }
function sentencePick(el) {
  const at = wordPlace(el), c = at && sentenceCtx(el, at);
  return (c && c.t[at.i]) || null;
}
function sentenceCtx(el, at) {
  if (!window.VerbaCaseCtx || !en) return null;
  const para = el.closest("[data-k]:not(.w)");
  if (!para) return null;
  const pf = parseFiles.get(at.text + "/" + at.book), pieces = pf && pf[at.k];
  let c = wantCache.get(para);
  if (!c || c.parsed !== !!pieces) {
    c = { parsed: !!pieces, w: [], t: [] };
    try {
      const { words, punct } = paraWords(para);
      const rs = words.map((w) => VerbaBreakdown.readings(en, L, en.analyze(w)));
      const covered = new Array(words.length).fill(false);
      for (const p of pieces || []) {
        if (p.t.length !== p.w[1] - p.w[0] + 1 || p.w[1] >= words.length) continue;
        const ws = words.slice(p.w[0], p.w[1] + 1), rds = rs.slice(p.w[0], p.w[1] + 1);
        const wants = VerbaCaseCtx.resolveParse(p.t, ws, rds);
        wants.forEach((x, k) => {
          c.w[p.w[0] + k] = x;
          c.t[p.w[0] + k] = { pos: p.t[k][2], want: VerbaCaseCtx.prepWant(p.t, ws, rds, wants, k) || x };
          covered[p.w[0] + k] = true;
        });
      }
      // sentences the parse leaves out: the rules (not on the verses of a parse, where they would second-guess it)
      for (let i = 0; i < words.length;) {
        const [lo, hi] = VerbaBreakdown.sentenceSpan(punct, i);
        if (!covered.slice(lo, hi + 1).some(Boolean)) VerbaCaseCtx.resolveAuto(VerbaBreakdown.auto(words, rs, punct, lo, hi), words, rs, c.w);
        i = hi + 1;
      }
    } catch (e) { c.w = []; c.t = []; }
    wantCache.set(para, c);
  }
  return c;
}
function tagAt(at) {
  const t = at && tagFiles.get(at.text + "/" + at.book);
  return (t && t[at.k] && t[at.k][at.i]) || null;
}
// Sentence breakdowns (breakdown.js). Where a text has written breakdowns (<text>/breakdown/,
// listed in its index.json), the popup's "Break down this sentence" opens that; anywhere else
// Verba works one out from the dictionary. The breakdown opens under its sentence.
const bdIndex = new Map(), bdFiles = new Map();
function loadBreakdowns(text, book) {
  const k = text + "/" + book;
  if (bdFiles.has(k)) return;
  bdFiles.set(k, null);
  if (!bdIndex.has(text)) bdIndex.set(text, getJSON(text + "/breakdown/index.json").catch(() => []));
  bdIndex.get(text).then((list) => { if (list.includes(book)) getJSON(text + "/breakdown/" + book + ".json").then((t) => bdFiles.set(k, t), () => {}); });
  // machine parses (<text>/parse/<book>.json, from tools/breakdown/export_parse.js), the fallback
  // between a written breakdown and the rules
  if (!parseIndex.has(text)) parseIndex.set(text, getJSON(text + "/parse/index.json").catch(() => []));
  parseIndex.get(text).then((list) => { if (list.includes(book)) getJSON(text + "/parse/" + book + ".json").then((t) => { parseFiles.set(k, t); VerbaMarks.refresh(); }, () => {}); });
}
const parseIndex = new Map(), parseFiles = new Map();
// a paragraph's words and what follows each: "." (a stop), "," or ""
function paraWords(para) {
  // (a word's text may sit in its own inner span, as the case colors put it: marks.js)
  const ws = [...para.querySelectorAll(".w")];
  const words = ws.map((w) => w.textContent), punct = ws.map(() => "");
  const walk = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
  let last = -1;
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (el.closest(".bd, .vn, .lbl, .enb")) continue;
    const w = el.closest(".w");
    if (w) last = ws.indexOf(w);
    else if (last >= 0) punct[last] += /[.;:?!]/.test(n.textContent) ? "." : /,/.test(n.textContent) ? "," : "";
  }
  if (punct.length) punct[punct.length - 1] = ".";
  return { words, punct };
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
    return VerbaBreakdown.verify(fp, autos, flags);
  }
  const [lo, hi] = VerbaBreakdown.sentenceSpan(punct, at.i);
  return VerbaBreakdown.auto(words, tagged(lo, hi), punct, lo, hi);
}
let bd = null; // the open breakdown: { el, para, s, step }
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
  bd.el.innerHTML = VerbaBreakdown.html(bd.s, words, bd.step);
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
  bd = { el, para, s, step: 1 };
  [...para.querySelectorAll(".w")].forEach((w, i) => { if (i >= s.w[0] && i <= s.w[1]) w.classList.add("bdsel"); });
  drawBreakdown();
  closePop();
  el.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}
// a grammar term's explanation, opened under the line it is in (tap again to close)
function toggleTerm(btn) {
  const line = btn.closest("p, li, .pkind") || btn.parentElement;
  const next = line.nextElementSibling;
  if (next && next.classList.contains("termx")) { const same = next.dataset.term === btn.dataset.term; next.remove(); line.querySelectorAll("[data-term]").forEach((b) => b.setAttribute("aria-expanded", "false")); if (same) return; }
  const t = VerbaBreakdown.TERMS[btn.dataset.term];
  if (!t) return;
  const box = document.createElement("div");
  box.className = "termx";
  box.dataset.term = btn.dataset.term;
  box.innerHTML = `<b>${esc(t.name[0].toUpperCase() + t.name.slice(1))}.</b> ${t.text}`;
  line.after(box);
  btn.setAttribute("aria-expanded", "true");
}
// grammar words in the popup's top lines that open an explanation
const TERM_WORDS = { gerundive: "gerundive", gerund: "gerund", participle: "participle", supine: "supine", infinitive: "infinitive", subjunctive: "subjunctive", imperative: "imperative", passive: "passive", deponent: "deponent" };
const termLinks = (h) => h.replace(/\b(gerundive|gerund|participle|supine|infinitive|subjunctive|imperative|passive|deponent)\b/g, (m) => VerbaBreakdown.termButton(TERM_WORDS[m], m));
// The popup's first lines: what the word means here and what it is doing, in one glance.
// Everything else (other readings, all meanings, notes) sits behind "More".
const shortGram = (d) => d.tags.map((t) => t.label.replace(/ (tense|voice|mood|case)$/, "")).filter((l) => !["positive degree", "participle", "gerund", "gerundive", "supine"].includes(l)).join(" ").replace(/ (\d\w\w person|singular|plural|masculine|feminine|neuter)/g, ", $1").replace(/^(\w+), /, "$1 ").replace("person, ", "person ");
// "3rd conjugation" and "2nd declension" link to the Grammar page's charts
const kindLinks = (h) => h.replace(/(\d)(st|nd|rd|th) (conjugation|declension)/, (m, n, x, k) => `<a href="${routeURL(k === "declension" ? "declensions-" + n : "declensions-conj")}">${m}</a>`);
// "facta sunt": the participle and the form of esse are one verb
function compoundTopHTML(word, c) {
  const hw = en.dictionaryForm(c.r.e);
  const mean = c.r.e.mean.split(/;/).map((x) => x.trim()).filter(Boolean).slice(0, 3).join("; ");
  return `<p class="pbig">“${esc(c.english)}”</p>` +
    `<p class="pkind"><b>verb</b>${kindLinks(esc((hw.note || "").split(",").slice(1).map((x) => "," + x).join("")))}</p>` +
    `<p class="pkind">${esc(c.label)} <span class="pg">(${esc(word)} + ${esc(c.aux)}: ${c.deponent ? "a deponent verb's perfect is made this way" : "Latin makes the perfect passive this way"})</span></p>` +
    `<p class="pg">from <b>${esc(hw.text)}</b>: ${esc(mean)}</p>`;
}
// what the word is doing in its sentence (job.js), from the parse: { j, words, sure, line }
function sentenceJob(span) {
  const at = wordPlace(span);
  if (!window.VerbaJob || !en || !at) return null;
  const pf = parseFiles.get(at.text + "/" + at.book), pieces = pf && pf[at.k];
  const p = pieces && pieces.find((x) => at.i >= x.w[0] && at.i <= x.w[1]);
  if (!p || p.t.length !== p.w[1] - p.w[0] + 1) return null;
  const para = [...span.closest("[data-k]:not(.w)").querySelectorAll(".w")];
  const els = para.slice(p.w[0], p.w[1] + 1), words = els.map((w) => w.textContent);
  if (words.length !== p.t.length) return null;
  const j = VerbaJob.job(p.t, words, words.map((w) => VerbaBreakdown.readings(en, L, en.analyze(w))), at.i - p.w[0]);
  return j && { j, els: j.parts.filter((x) => typeof x !== "string").map((x) => els[x.w]),
    line: `<p class="pkind pjob">${VerbaBreakdown.termButton("job", "In this sentence")}${p.s === 0 ? ", probably" : ""}: ${VerbaJob.html(j, words)}</p>` };
}
// the words the popup's line names, marked in the text while it is open
let jobEls = [];
function showJob(els) {
  jobEls.forEach((el) => el.classList.remove("joblink"));
  jobEls = els || [];
  jobEls.forEach((el) => el.classList.add("joblink"));
}
function popTopHTML(word, g, job) {
  const it = g.items.slice().sort((a, b) => b.score - a.score)[0];
  const d = L.describe(it, en);
  const hw = g.fam ? en.dictionaryForm(g.fam) : headword(it);
  const labels = d.tags.map((t) => t.label);
  // what kind of word: "noun, masculine, 3rd declension", "verb, 3rd conjugation"; a participle
  // etc. names itself first: "participle · verb, 3rd conjugation"
  const special = it.x && { VPAR: labels.includes("gerund") ? "gerund" : labels.includes("gerundive") ? "gerundive" : "participle", SUPINE: "supine" }[it.x.pos];
  // a verb form with a case: say what it is doing as a noun or adjective
  const SPECIAL_W = { participle: "a verb used as an adjective", gerundive: "a verb used as an adjective", gerund: "a verb used as a noun", supine: "a verb used as a noun" };
  // a noun's gender is in its kind line already
  const nounGender = it.x && it.x.pos === "N";
  let gram = shortGram({ tags: d.tags.filter((t) => !(nounGender && /^(masculine|feminine|neuter)$/.test(t.label))) });
  // the case's job, in plain words: "genitive singular (“of”)"
  const kase = it.x && it.x.a && it.x.a.case;
  let cas = kase && G.CASE_SHORT[kase], english = d.english;
  if (job && !VerbaJob.fits(job.j, kase)) job = null;
  if (job && kase) {
    // the line below says what the word is doing here, so the guess from its form alone goes: "the joy (as the
    // subject)", and after a preposition "by/with/from the place"
    if (job.j.kind === "speak" && kase === "NOM") { gram = gram.replace("nominative", "vocative"); cas = ""; }
    if (cas === "subject" || cas === "object" || job.j.kind === "prep") cas = "";
    english = english.replace(/ \(as the (subject|object)\)$/, "");
    if (job.j.kind === "prep") english = english.replace(/^(by\/with\/from|to\/for) /, "");
  }
  const caseNote = cas ? ` <span class="pg">(${esc({ subject: "the subject", object: "the object" }[cas] || "“" + cas + "”")})</span>` : "";
  const mean = (g.fam ? g.fam.senses.map((x) => x.mean) : [it.u ? it.u.mean : it.e.mean]).join(";").split(/;/).map((x) => x.trim()).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 3).join("; ");
  const from = norm(hw.text.split(/[ ,/]/)[0]) !== norm(word);
  return `<p class="pbig">“${esc(english)}”</p>` +
    (job ? job.line : "") +
    `<p class="pkind"><b>${termLinks(esc(special ? special : (hw.note || "").split(",")[0]))}</b>${special ? ` <span class="pg">(${SPECIAL_W[special]})</span>` : ""}${termLinks(kindLinks(esc(special ? " · from a " + (hw.note || "") : (hw.note || "").split(",").slice(1).map((x) => "," + x).join(""))))}</p>` +
    (gram ? `<p class="pkind">${termLinks(esc(gram))}${caseNote}</p>` : "") +
    `<p class="pg">${from ? "from " : ""}<b>${esc(hw.text)}</b>: ${esc(mean)}</p>`;
}
// One short Vulgate verse per frequent headword (examples.json, tools/examples.js), shown under the
// meanings so the first sense is seen in use
let EXAMPLES = {};
getJSON("examples.json").then((d) => { EXAMPLES = d; }).catch(() => {});
function exampleHTML(head) {
  const x = EXAMPLES[head];
  if (!x) return "";
  const t = esc(x.t), w = esc(x.w);
  const i = t.indexOf(w);
  return `<div class="pg pex"><b>Example:</b> <span lang="la">${i < 0 ? t : t.slice(0, i) + "<b>" + w + "</b>" + t.slice(i + w.length)}</span> <span class="pn">(${esc(x.r)})</span></div>`;
}
const CASE_W = { NOM: "nominative", GEN: "genitive", DAT: "dative", ACC: "accusative", ABL: "ablative", VOC: "vocative", LOC: "locative" };
const GEND_W = { M: "masculine", F: "feminine", N: "neuter", C: "masculine or feminine" };
// the forms a dictionary word's readings give this spelling: "neuter nominative/accusative singular; masculine accusative singular"
function formsOf(items) {
  const by = new Map();
  for (const it of items) {
    const a = it.x ? it.x.a : it.direct;
    if (!a || !a.case || a.case === "X") continue;
    const k = (GEND_W[a.gender] || "") + "|" + (a.num === "S" ? "singular" : a.num === "P" ? "plural" : "");
    if (!by.has(k)) by.set(k, []);
    if (!by.get(k).includes(a.case)) by.get(k).push(a.case);
  }
  return [...by].map(([k, cs]) => { const [g, n] = k.split("|"); return [g, cs.map((c) => CASE_W[c] || c).join("/"), n].filter(Boolean).join(" "); }).slice(0, 3).join("; ");
}
// Where two different dictionary words tie or nearly tie (vestrum: "your", "of you"), no one reading is
// picked as the right one: one line lists the meanings, each with the forms it would be.
function couldBe(groups) {
  const close = groups.filter((g) => g.best >= groups[0].best - 22);
  if (close.length < 2) return null;
  const seen = new Set(), out = [];
  for (const g of close) {
    const it = g.items.slice().sort((a, b) => b.score - a.score)[0];
    const d = L.describe(it, en), e = d.english;
    if (!e || seen.has(e)) continue;
    seen.add(e);
    const ptc = it.x && it.x.pos === "VPAR" ? "a participle (a verb used as an adjective): " : "";
    out.push({ e, f: ptc + (formsOf(g.items) || shortGram(d)) });
  }
  return out.length < 2 ? null : out.slice(0, 4);
}
// no reading is picked as the right one: the meanings are the heading, each with the forms it would be
function couldBeHTML(opts) {
  return `<p class="pbig">${opts.map((o) => `“${esc(o.e)}”`).join(' <span class="pg">or</span> ')}</p>` +
    opts.map((o) => `<p class="pkind">“${esc(o.e)}”${o.f ? ` <span class="pg">is ${termLinks(esc(o.f))}</span>` : ""}</p>`).join("");
}
// "Save" keeps the dictionary word for the flashcards (cards.js), with the verse it was met in
const POS_W = { N: "noun", V: "verb", ADJ: "adjective", ADV: "adverb", PREP: "preposition", CONJ: "conjunction", PRON: "pronoun", INTERJ: "interjection", NUM: "number", PACK: "pronoun" };
const saveLabel = (on) => (on ? "★ Saved" : "☆ Save");
function saveButton(it, fam) {
  const hw = fam ? en.dictionaryForm(fam) : headword(it), e = fam || it.u || it.e;
  if (!hw || !hw.text) return "";
  const mean = fam ? fam.senses.map((x) => x.mean).join("; ") : cleanMean((it.u || it.e).mean);
  const on = VerbaCards.isSaved(hw.text);
  return `<button type="button" class="psave" data-save="${esc(hw.text)}" data-pos="${esc(POS_W[e.pos] || "")}" data-gloss="${esc(VerbaCards.shorten(mean))}" aria-pressed="${on}" aria-label="Save ${esc(hw.text.split(",")[0])} to your flashcards">${saveLabel(on)}</button>`;
}
// the text around a word, as it stands on the page: { c: "... Dominus regit me ...", a, b } (the word at c.slice(a, b))
function contextOf(span) {
  const para = span.closest("[data-k]:not(.w)"), walk = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
  let t = "", a = 0, b = 0;
  for (let n; (n = walk.nextNode());) {
    if (n.parentElement.closest(".bd, .vn, .lbl, .enb")) continue;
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
    const title = { bible: "rTitle", confessions: "cTitle", summa: "sTitle", scg: "gTitle" }[at.text];
    const n = vn ? vn.textContent.trim() : "";
    VerbaCards.save({ h, p: btn.dataset.pos, g: btn.dataset.gloss, ...contextOf(selW), r: $(title).textContent + (n ? (at.text === "bible" ? ":" : ", ") + n : ""), u: vn ? vn.getAttribute("href") : "" });
  }
  btn.setAttribute("aria-pressed", on);
  btn.textContent = saveLabel(on);
}
// tag: the word's context tag (tags.js); pick: what the sentence's parse says it is (sentencePick), where there is no tag
// job: what it is doing in the sentence (sentenceJob)
function popHTML(word, tag, nb, canBreak, pick, job) {
  let res = en.analyze(word);
  const top0 = res[0];
  let tagged = tag ? VerbaTags.apply(en, res, tag) : res;
  if (!tag && pick) { const r = VerbaCaseCtx.rescore(res, pick.pos, pick.want); if (r !== res) tagged = r; }
  const moved = tagged !== res && !(pick && !tag && VerbaTags.sig(en, tagged[0]) === VerbaTags.sig(en, top0));
  res = tagged;
  const n = norm(word);
  const close = `<button type="button" class="px" data-popclose aria-label="Close">×</button>`;
  let h = close + `<h3 lang="la">${esc(word)}</h3>`;
  if (!res.length) {
    h += nameSet && nameSet.has(n) || /^[A-Z]/.test(word) ? `<p class="pg">Probably a proper name. It is not in the dictionary.</p>` : `<p class="pg">Not in the dictionary.</p>`;
    const s = en.suggest(word, { max: 3, budgetMs: 150 });
    if (s.length) h += `<p class="pn">Similar: ${s.map((x) => esc(displayForm(x.best) || x.form)).join(", ")}</p>`;
  } else {
    const groups = groupResults(res);
    const top = groups[0].best;
    const show = shownGroups(groups).slice(0, 3);
    const cmp = nb && VerbaLookup.compound(res, nb);
    if (canBreak) h = close + saveButton(cmp ? { e: cmp.r.e, u: cmp.r.u } : groups[0].items.slice().sort((a, b) => b.score - a.score)[0], !cmp && groups[0].fam) + `<h3 lang="la">${esc(word)}</h3>`;
    const opts = cmp ? null : couldBe(groups);
    h += (cmp ? compoundTopHTML(word, cmp) + (job && job.j.kind === "verb" ? job.line : "") : opts ? couldBeHTML(opts) + (job ? job.line : "") : popTopHTML(word, groups[0], job)) + `<details class="pmore"><summary>More</summary>`;
    h += show.map((g) => {
      const r = g.items[0];
      const hw = g.fam ? en.dictionaryForm(g.fam) : headword(r);
      const mean = g.fam ? g.fam.senses.map((x) => x.mean.split(";")[0]).filter((v, i, a) => a.indexOf(v) === i).join("; ") : cleanMean(r.u ? r.u.mean : r.e.mean);
      const many = show.length > 1;
      const items = g.items.slice().sort((a, b) => b.score - a.score).slice(0, many ? 1 : 3);
      // "from dico, dicere..." when the word clicked is another form of the headword, so the
      // headword's meanings and the clicked form's translation below aren't read as one thing
      const from = norm(hw.text.split(/[ ,/]/)[0]) !== n ? `<span class="pg">from</span> ` : "";
      if (g === groups[0] && !opts) {
        // the top lines already show this word's best reading: add only what they leave out
        const all = g.items.slice().sort((a, b) => b.score - a.score);
        const fullMean = g.fam ? g.fam.senses.map((x) => x.mean).join("; ") : mean;
        const sm = L.summary(all[0]);
        const others = all.slice(1, 3);
        return `<div class="pe">${sm && !opts ? `<div class="pc ps">${esc(sm)}</div>` : ""}<div class="pg"><b>All meanings:</b> ${esc(fullMean.length > 300 ? fullMean.slice(0, 300) + "…" : fullMean)}</div>` + exampleHTML(hw.text) +
          (opts ? [] : others).map((it) => { const d = L.describe(it, en); return `<div class="pt">or <b>${esc(word)}</b> = “${esc(d.english)}”</div><div class="pc">${esc(d.tags.map((t) => t.label).join(", "))}</div>`; }).join("") +
          (all[0].trick || all[0].enclitic ? `<p class="pn">${esc(L.describe(all[0], en).notes[0] || "")}</p>` : "") +
          (all.length > others.length + 1 ? `<p class="pn">+ ${all.length - others.length - 1} more possible ${all.length - others.length - 1 === 1 ? "form" : "forms"} (see full entry)</p>` : "") +
          (moved ? `<p class="pn">First reading chosen for this sentence (<a href="${esc(TAGS_SOURCE.url)}" target="_blank" rel="noopener">how</a>).</p>` : "") + `</div>`;
      }
      return `<div class="pe"><div>${from}<b>${esc(hw.text)}</b>${hw.note ? ` <span class="pg">· ${esc(hw.note)}</span>` : ""}</div><div class="pg">${esc(mean.length > 140 ? mean.slice(0, 140) + "…" : mean)}</div>` +
        items.map((it) => { const d = L.describe(it, en); const sm = many ? "" : L.summary(it); return `<div class="pt"><b>${esc(word)}</b> = “${esc(d.english)}”</div><div class="pc">${esc(d.tags.map((t) => t.label).join(", "))}</div>${sm ? `<div class="pc ps">${esc(sm)}</div>` : ""}`; }).join("") +
        (g.items[0].trick || g.items[0].enclitic ? `<p class="pn">${esc(L.describe(g.items[0], en).notes[0] || "")}</p>` : "") +
        (g.items.length > items.length ? `<p class="pn">+ ${g.items.length - items.length} more possible ${g.items.length - items.length === 1 ? "form" : "forms"} (see full entry)</p>` : "") +
        (moved && g === groups[0] ? `<p class="pn">First reading chosen for this sentence (<a href="${esc(TAGS_SOURCE.url)}" target="_blank" rel="noopener">how</a>).</p>` : "") + `</div>`;
    }).join("");
    if (groups.length > show.length) h += `<p class="pn">${groups.length - show.length} other possible ${groups.length - show.length === 1 ? "word" : "words"}</p>`;
    h += `</details>`;
  }
  h += `<div class="pa">${canBreak ? `<button type="button" class="pbd" data-bdopen>Break down this sentence</button>` : ""}<a class="btnlink" href="${wordHref(word)}" data-full="${esc(word)}">Full entry and tables</a></div>`;
  return h;
}

// ---------- Where a word was read: the printed page ----------
// confessions/scan/ and bible/scan/ (tools/ocr/scan_map.py), summa/scan/ and scg/scan/ (summa.py,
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
  if (!scanBooks.has(k)) scanBooks.set(k, getJSON(text + "/scan/" + src + "/" + book + ".json").catch(() => null));
  return scanBooks.get(k);
}
function wordPlace(span) {
  // the paragraph key (a section, or "chapter:verse" in the Bible) and the word's index
  // among its words, as scan_map.py counts them
  const p = span.closest("[data-k]:not(.w)");
  if (!p) return null;
  const i = [...p.querySelectorAll(".w")].indexOf(span);
  if ($("cText").contains(p)) return { text: "confessions", book: cBook, k: p.dataset.k, i, word: span.textContent };
  if ($("rText").contains(p)) return { text: "bible", book: rBook, k: p.dataset.k, i, word: span.textContent };
  if ($("sText").contains(p)) return { text: "summa", book: sPart + "-" + sQ, k: p.dataset.k, i, word: span.textContent };
  if ($("gText").contains(p)) return { text: "scg", book: gBook + "-" + gCh, k: p.dataset.k, i, word: span.textContent };
  return null;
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
  joined: "joined with the word the OCR broke off",
  "second-opinion": "the Internet Archive's own OCR of the same spot (a second opinion)",
  "letter-swap": "the only Latin word one common OCR confusion away",
  ligature: "œ, which the OCR reads as æ",
  "note-mark": "a footnote letter or a mark printed through from the other side of the page, removed",
  mark: "a note number or reference mark printed beside the word, removed",
  abbreviation: "the abbreviation of a cited work that the OCR misreads the same way throughout (Efhic. for Ethic.)",
  initial: "the large ornamented initial, which the OCR doesn't read as a letter",
  reread: "a line the first OCR pass skipped, read again from a crop of the page",
};
function fixNote(fix, scan, word) {
  const log = `<a href="https://github.com/cmorterud/verba/blob/main/sources/${esc(scan.id)}/corrections.json" target="_blank" rel="noopener">correction log</a>`;
  const read = fix[0] ? `The OCR read “${esc(fix[0])}”` : "The OCR read nothing here";
  const same = (a, b) => (a || "").toLowerCase().replace(/[^\p{L}]/gu, "") === (b || "").toLowerCase().replace(/[^\p{L}]/gu, "");
  const by = esc(fix[2] || "a reviewer, from the page image");
  if (fix[1] === "review" && same(fix[0], word)) return `Checked by ${by}. See the ${log}.`;
  if (fix[1] === "review") return `${read}; corrected by ${by}. See the ${log}.`;
  return `${read}; corrected automatically: ${esc(FIX_RULES[fix[1]] || fix[1])}.`;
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
  const maps = await Promise.all(idx.scans.map((s) => scanBook(at.text, s.id, at.book)));
  let h = "", others = false;
  idx.scans.forEach((scan, n) => {
    const words = maps[n] && maps[n].words[at.k];
    if (!words) return;
    let e = words[at.i], near = false;
    if (!e) { e = nearest(words, at.i); near = true; }
    const vol = e && scan.volumes ? scan.volumes[Math.floor(e[0] / scan.leaf_base)] : null;
    const n0 = vol ? e[0] % scan.leaf_base : e && e[0];
    const pageURL = e ? scan.page_url.replace("{leaf}", n0).replace("{n}", n0).replace("{item}", vol ? vol.item : "") : "";
    const page = e ? `<a href="${esc(pageURL)}" target="_blank" rel="noopener">${vol ? "tome " + vol.tomus + ", " : ""}page image ${n0}</a>` : "";
    const by = vol ? vol.digitized_by : scan.digitized_by;
    const cite = `${esc(scan.cite)}${by ? ", copy at " + esc(by) : ""}`;
    let note = "";
    if (!e) note = "Not found on this scan.";
    else if (near) note = "This word isn't matched word for word on this scan. The crop shows where its neighbors are.";
    else if (typeof e[5] === "string") note = `This scan reads <b>${esc(e[5])}</b> here.`;
    else note = n === 0 ? "" : "Agrees.";
    if (e && e[6]) note += " " + fixNote(e[6], scan, at.word);
    const img = e && base ? cropHTML(scan, base, e, near, n === 0) : "";
    if (n === 0) {
      h += `<div class="sprim">${img}<p class="pc">${cite}, ${page || "no page"}${scan.role === "primary" ? " (the printing this text is checked against)" : ""}.</p>${note ? `<p class="pn">${note}</p>` : ""}</div>`;
    } else {
      // a copy with no map for this chapter (a volume it doesn't have) is left out above
      if (!others) { others = true; h += `<p class="pc sother">Other copies</p>`; }
      h += `<div class="salt">${img}<p class="pn">${cite}, ${page || "no page"}. ${note}</p></div>`;
    }
  });
  if (!base) h += `<p class="pn">The page images aren't published yet; the links open the pages at the ${esc(idx.scans[0].library)}.</p>`;
  box.innerHTML = h || `<p class="pn">This word isn't on the scans (it may be a heading the printing doesn't have).</p>`;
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
  if (piece) {
    const j = VerbaMarks.partnerIndex(piece.t, at.i - piece.w[0]);
    if (j >= 0) partner = [...span.closest("[data-k]:not(.w)").querySelectorAll(".w")][piece.w[0] + j] || null;
  }
  VerbaMarks.showPartner(partner);
  const note = VerbaMarks.agreeNote(span, partner);
  if (note) { const at2 = pop.querySelector(".pscan"); if (at2) at2.insertAdjacentHTML("beforebegin", note); else pop.insertAdjacentHTML("beforeend", note); }
}
// On a phone the popup is a sheet over the foot of the screen: move the page up when it covers the verse
// (as much of the verse as fits, and always the word itself).
function clearOfPop(span, pop) {
  const line = span.getBoundingClientRect(), para = span.closest("[data-k]:not(.w)");
  const edge = window.innerHeight - pop.offsetHeight - 12;
  const by = Math.min((para || span).getBoundingClientRect().bottom - edge, line.top - 12);
  if (by > 0) window.scrollBy({ top: by, behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}
function openPop(span) {
  if (selW) selW.classList.remove("sel");
  selW = span;
  span.classList.add("sel");
  if (view === "conf") { const v = span.closest(".v"); if (v && v.id) { cSec = v.id.slice(1); saveConf(); } }
  const pop = $("pop");
  const job = sentenceJob(span);
  pop.innerHTML = en ? popHTML(span.textContent, tagAt(wordPlace(span)), neighbors(span), !!wordPlace(span), sentencePick(span), job) + scanSection(span)
    : `<button type="button" class="px" data-popclose aria-label="Close">×</button><h3 lang="la">${esc(span.textContent)}</h3><p class="pg">Loading the dictionary…</p>`;
  pop.hidden = false;
  pop.setAttribute("aria-label", "Word lookup: " + span.textContent);
  announce(pop);
  showJob(job && pop.querySelector(".pjob") ? job.els : null);
  agreementShow(span, pop);
  const det = pop.querySelector(".pscan");
  if (det) {
    const at = wordPlace(span);
    const load = () => { if (!det.dataset.done) { det.dataset.done = "1"; fillScan(det.querySelector(".sbody"), at); } };
    det.addEventListener("toggle", () => { scanOpen = det.open; try { localStorage.setItem("verba-scan", scanOpen ? "1" : "0"); } catch (e) {} if (det.open) load(); });
    if (det.open) load();
  }
  if (window.matchMedia("(max-width:600px)").matches) return clearOfPop(span, pop);
  const r = span.getBoundingClientRect();
  const host = pop.offsetParent ? pop.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
  const w = pop.offsetWidth;
  let left = r.left - host.left;
  const maxLeft = (pop.offsetParent ? pop.offsetParent.clientWidth : window.innerWidth) - w - 8;
  left = Math.max(0, Math.min(left, maxLeft));
  let top = r.bottom - host.top + 8;
  if (r.bottom + pop.offsetHeight + 16 > window.innerHeight && r.top - pop.offsetHeight - 16 > 0) top = r.top - host.top - pop.offsetHeight - 8;
  pop.style.left = left + "px";
  pop.style.top = top + "px";
}

function setMode(m) {
  mode = m;
  $("mLa").setAttribute("aria-pressed", m === "la");
  $("mEn").setAttribute("aria-pressed", m === "en");
  $("q").placeholder = m === "la" ? "Type a Latin word, e.g. estis" : "Type an English word, e.g. love";
}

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
  if (!q) { out.innerHTML = ""; $("status").textContent = "Type a word above to begin."; return; }
  $("status").textContent = "";
  if (mode === "en") out.innerHTML = englishHTML(q);
  else {
    const words = q.split(/[\s,.;:!?]+/).filter(Boolean).slice(0, 10);
    out.innerHTML = words.map((w) => wordHTML(w, words.length > 1)).join("");
  }
  if (readReturn) {
    if (readReturn.view === "scg") {
      out.insertAdjacentHTML("afterbegin", `<div class="backbar"><a class="backlink" data-back href="${esc(routeURL("scg-" + readReturn.b + "-" + readReturn.c))}">‹ Back to Contra Gentiles ${ROMAN4[readReturn.b]}, cap. ${readReturn.c}</a></div>`);
    } else if (readReturn.view === "summa") {
      out.insertAdjacentHTML("afterbegin", `<div class="backbar"><a class="backlink" data-back href="${esc(routeURL("summa-" + readReturn.p + "-" + readReturn.q))}">‹ Back to ${esc(SUMMA_AB[readReturn.p] || readReturn.p)}, q. ${readReturn.q}</a></div>`);
    } else if (readReturn.view === "conf") {
      out.insertAdjacentHTML("afterbegin", `<div class="backbar"><a class="backlink" data-back href="${esc(routeURL("conf-" + readReturn.b + (readReturn.s ? "-" + readReturn.s : "")))}">‹ Back to Confessions ${esc(readReturn.b)}${readReturn.s ? "." + readReturn.s : ""}</a></div>`);
    } else if (books) {
      const b = books.find((x) => x.id === readReturn.b);
      out.insertAdjacentHTML("afterbegin", `<div class="backbar"><a class="backlink" data-back href="${esc(routeURL("bible-" + readReturn.b + "-" + readReturn.c + (readReturn.v ? "-" + readReturn.v : "")))}">‹ Back to ${esc(b ? (b.id === "ps" ? "Psalm " : b.en + " ") : "")}${readReturn.c}${readReturn.v ? ":" + readReturn.v : ""}</a></div>`);
    }
  }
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

$("ef").addEventListener("submit", (ev) => { ev.preventDefault(); renderEnd(); });
$("rBook").addEventListener("change", () => { rBook = $("rBook").value; rCh = 1; setHash("bible-" + rBook + "-1", true); renderRead(); window.scrollTo({ top: 0 }); });
$("rCh").addEventListener("change", () => { rCh = +$("rCh").value; setHash("bible-" + rBook + "-" + rCh, true); renderRead(); window.scrollTo({ top: 0 }); });
// the foot's Previous and Next are links: an ordinary click stays in the page, a modified one opens a tab
const navClick = (go) => (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button > 0) return; ev.preventDefault(); go(); };
["rPrev", "rPrev2"].forEach((id) => $(id).addEventListener("click", navClick(() => goChapter(-1))));
["rNext", "rNext2"].forEach((id) => $(id).addEventListener("click", navClick(() => goChapter(1))));
$("cBook").addEventListener("change", () => { cBook = $("cBook").value; setHash("conf-" + cBook, true); renderConf(); window.scrollTo({ top: 0 }); });
$("sPart").addEventListener("change", () => { sPart = $("sPart").value; sQ = -1; renderSumma().then(() => setHash("summa-" + sPart + "-" + sQ, true)); window.scrollTo({ top: 0 }); });
$("sQ").addEventListener("change", () => { sQ = +$("sQ").value; setHash("summa-" + sPart + "-" + sQ, true); renderSumma(); window.scrollTo({ top: 0 }); });
$("sArt").addEventListener("change", () => { const el = document.getElementById("a" + $("sArt").value); if (el) el.scrollIntoView({ block: "start" }); });
["sPrev", "sPrev2"].forEach((id) => $(id).addEventListener("click", navClick(() => goSumma(-1))));
["sNext", "sNext2"].forEach((id) => $(id).addEventListener("click", navClick(() => goSumma(1))));
$("gBook").addEventListener("change", () => { gBook = +$("gBook").value; gCh = -1; renderScg().then(() => setHash("scg-" + gBook + "-" + gCh, true)); window.scrollTo({ top: 0 }); });
$("gCh").addEventListener("change", () => { gCh = +$("gCh").value; setHash("scg-" + gBook + "-" + gCh, true); renderScg(); window.scrollTo({ top: 0 }); });
["gPrev", "gPrev2"].forEach((id) => $(id).addEventListener("click", navClick(() => goScg(-1))));
["gNext", "gNext2"].forEach((id) => $(id).addEventListener("click", navClick(() => goScg(1))));
$("cCap").addEventListener("change", () => {
  const el = document.getElementById("ccap-" + $("cCap").value);
  if (!el) return;
  el.scrollIntoView({ block: "start" });
  let v = el.nextElementSibling;
  while (v && !(v.classList.contains("v") && v.id)) v = v.nextElementSibling;
  if (v) { cSec = v.id.slice(1); saveConf(); }
});
["cPrev", "cPrev2"].forEach((id) => $(id).addEventListener("click", navClick(() => goConfBook(-1))));
["cNext", "cNext2"].forEach((id) => $(id).addEventListener("click", navClick(() => goConfBook(1))));
// Keyboard: each text is one tab stop. Enter there looks up the first word in sight; while a word
// is looked up, the arrow keys move word by word and Escape returns to the text.
const TEXTS = ["rText", "cText", "sText", "gText"];
TEXTS.forEach((id) => { const t = $(id); t.tabIndex = 0; t.setAttribute("aria-description", "Press Enter to look up words; then the left and right arrow keys move word by word."); });
function wordStep(ev) {
  const t = document.activeElement && TEXTS.includes(document.activeElement.id) ? document.activeElement : null;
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
  if (view === "read" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    if (ev.key === "ArrowLeft") goChapter(-1);
    if (ev.key === "ArrowRight") goChapter(1);
  }
  if (view === "conf" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    if (ev.key === "ArrowLeft") goConfBook(-1);
    if (ev.key === "ArrowRight") goConfBook(1);
  }
  if (view === "summa" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    if (ev.key === "ArrowLeft") goSumma(-1);
    if (ev.key === "ArrowRight") goSumma(1);
  }
  if (view === "scg" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    if (ev.key === "ArrowLeft") goScg(-1);
    if (ev.key === "ArrowRight") goScg(1);
  }
});
$("eq").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(renderEnd, 200); });
$("erare").addEventListener("change", renderEnd);
document.addEventListener("input", (ev) => { if (ev.target.id === "bq") { bShow = 100; renderBList(); } });
// Typing updates the current history entry; the first keystroke after arriving starts a new one,
// so Back from a typed lookup returns to wherever you were before.
let typingEntry = false;
$("f").addEventListener("submit", (ev) => { ev.preventDefault(); clearTimeout(timer); run($("q").value, !typingEntry); typingEntry = false; });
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
    if (v === "decl") setHash("declensions", true);
    else if (v === "bible") setHash("bible-check", true);
    else if (v === "read") setHash("bible-" + rBook + "-" + rCh, true);
    else if (v === "conf") setHash("conf-" + cBook + (cSec ? "-" + cSec : ""), true);
    else if (v === "summa") setHash("summa-" + sPart + "-" + sQ, true);
    else if (v === "scg") setHash("scg-" + gBook + "-" + gCh, true);
    else if (v === "cards") setHash("flashcards", true);
    else if (v === "end") setHash($("eq").value ? "endings-" + slugWord($("eq").value) : "endings", true);
    const back = v === "conf" && cSec ? cSec : undefined;
    Promise.resolve(showView(v, back)).then(() => { if (back === undefined) window.scrollTo({ top: 0 }); });
    if (v === "dict") run($("q").value, true);
    if (tv.hasAttribute("data-focus")) { $("q").focus(); $("q").select(); }
    return;
  }
  const chipB = ev.target.closest(".chip[data-chip]");
  if (chipB) { if (tipChip === chipB && tipPinned) return hideTip(true); return showTip(chipB, true); }
  if (ev.target.closest("[data-tipclose]")) return hideTip(true);
  if (!$("tip").hidden && !ev.target.closest("#tip")) hideTip(true);
  const wd = ev.target.closest("#rText .w, #cText .w, #sText .w, #gText .w");
  if (wd) { ev.stopPropagation(); if (selW === wd) return closePop(); return openPop(wd); }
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
  if (step && bd) { bd.step = +step.dataset.bdstep; drawBreakdown(); return; }
  const modified = ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button > 0;
  const full = ev.target.closest("[data-full]");
  if (full) {
    if (modified) return; // opens in a new tab or window
    ev.preventDefault();
    const v = selW && selW.closest(".v");
    if (view === "conf") readReturn = { view: "conf", b: cBook, s: v ? v.id.slice(1) : "", y: window.scrollY };
    else if (view === "summa") readReturn = { view: "summa", p: sPart, q: sQ, y: window.scrollY };
    else if (view === "scg") readReturn = { view: "scg", b: gBook, c: gCh, y: window.scrollY };
    else readReturn = { view: "read", b: rBook, c: rCh, v: v ? v.id.slice(1) : "", y: window.scrollY };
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
    if (r.view === "scg") {
      gBook = r.b; gCh = r.c;
      setHash("scg-" + r.b + "-" + r.c, true);
      return Promise.resolve(showView("scg")).then(() => window.scrollTo({ top: r.y || 0 }));
    }
    if (r.view === "summa") {
      sPart = r.p; sQ = r.q;
      setHash("summa-" + r.p + "-" + r.q, true);
      return Promise.resolve(showView("summa")).then(() => window.scrollTo({ top: r.y || 0 }));
    }
    if (r.view === "conf") {
      cBook = r.b;
      setHash("conf-" + r.b, true);
      return Promise.resolve(showView("conf")).then(() => window.scrollTo({ top: r.y || 0 }));
    }
    rBook = r.b; rCh = r.c;
    setHash("bible-" + r.b + "-" + r.c, true);
    return Promise.resolve(showView("read")).then(() => window.scrollTo({ top: r.y || 0 }));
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
      fromHash();
      countView(0);
      return;
    }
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
    if ($("vPage")) showView("page");
    else location.reload();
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
  if (h === "bible-check") { restore(showView("bible")); return true; }
  if (h === "bible" || h.startsWith("bible-")) {
    readReturn = null;
    const [, b, c, v] = h.split("-");
    if (b) rBook = b;
    if (c) rCh = +c || 1;
    // old one-page links (#bible-lc-1-28) move to the chapter's own address
    if (books || b) setHash("bible-" + rBook + "-" + rCh + (v ? "-" + v : ""));
    restore(showView("read", v && y === null ? +v : undefined));
    return true;
  }
  if (h === "confessions" || h === "conf" || h.startsWith("conf-")) {
    readReturn = null;
    const [, b, s] = h.split("-");
    if (b && /^(?:[1-9]|1[0-3])$/.test(b) && b !== cBook) { cBook = b; cSec = ""; }
    setHash("conf-" + cBook + (s ? "-" + s : ""));
    restore(showView("conf", s && y === null ? +s : undefined));
    return true;
  }
  if (h === "scg" || h.startsWith("scg-")) {
    readReturn = null;
    const [, b, c, k] = h.split("-");
    if (b && /^[1-4]$/.test(b)) gBook = +b;
    if (c && /^\d+$/.test(c)) gCh = +c;
    // the chapter's own address (old links: #scg-1-2-3)
    if (c) setHash("scg-" + gBook + "-" + gCh + (k ? "-" + k : ""));
    restore(showView("scg", k && y === null ? +k : undefined));
    return true;
  }
  if (h === "summa" || h.startsWith("summa-")) {
    readReturn = null;
    const [, p, q, a] = h.split("-");
    if (p && /^[a-z]+$/.test(p)) sPart = p;
    if (q && /^\d+$/.test(q)) sQ = +q;
    // the question's own address (old links: #summa-ia-2-3)
    if (q) setHash("summa-" + sPart + "-" + sQ + (a ? "-" + a : ""));
    restore(showView("summa", a && y === null ? +a : undefined));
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

const isReading = () => view === "read" || view === "conf" || view === "summa" || view === "scg" || view === "page";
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
    $("status").textContent = "Type a word above to begin.";
    if (isReading()) {
      // drawn already; a word tapped while the dictionary loaded gets its lookup now
      if (selW && !$("pop").hidden) openPop(selW);
      return;
    }
    const r = currentRoute();
    if (r === null || /^(bible|conf|summa|scg)-/.test(r)) {
      // left a reading page for the Dictionary before the dictionary loaded: draw it now
      showView(view);
      if (view === "dict") run(pending || $("q").value, true);
    } else if (!fromHash(true)) {
      if (pending) run(pending, true);
      else { $("q").value = "estis"; run("estis", false); document.title = firstTitle; }
    }
    $("q").focus({ preventScroll: true });
  } catch (err) {
    $("status").textContent = "The dictionary could not load (" + err.message + "). Try reloading the page.";
  }
}
// The dictionary (4 MB) loads at once for the dictionary's views. A reading page, or a generated word
// page, shows its text first and loads the dictionary once the page has settled, or at the first tap or key.
let loading = null;
const ensureLoaded = () => loading || (loading = load());
const wordPage = /^word\//.test(location.pathname.slice(ROOT.pathname.length));
if (/^(bible|conf|summa|scg)(-|$)|^confessions$/.test(lastRoute) || lastRoute === null || wordPage) {
  fromHash(true);
  const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(ensureLoaded, { timeout: 3000 }) : setTimeout(ensureLoaded, 1500));
  if (document.readyState === "complete") soon(); else window.addEventListener("load", soon, { once: true });
  ["pointerdown", "keydown"].forEach((t) => window.addEventListener(t, ensureLoaded, { once: true, passive: true }));
} else ensureLoaded();
}
