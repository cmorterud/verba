// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Grammar marks in the readers: a switch above each text (off by default) colors every noun,
// adjective, pronoun and participle by its case, and can write a short hint under the word
// ("abl sg f · 1st": case, number, gender, declension). Where a verse has a model's parse, or the rules
// find the verb and its subject and object (casectx.js), the sentence settles the case; a form that
// could still be several cases (rosae: gen/dat sg, nom pl) gets a striped underline of each case's
// color and a hint naming them all. The marks come from the same lookup as the word popup.
// The page loads this file after lookup.js; describe() also runs under Node for tests.
(function (root) {
  const V = root.VerbaLookup || require("./lookup.js");
  const TG = root.VerbaTags || require("./tags.js");
  const norm = (root.LatinEngine || require("./engine.js")).norm;
  const ORDER = ["NOM", "GEN", "DAT", "ACC", "ABL", "VOC", "LOC"];
  const NOMINAL = new Set(["N", "ADJ", "PRON", "VPAR", "NUM"]);
  const DECL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };
  let en = null;

  // Prepositions that take one case. in/sub/super/subter take two (place or motion): left to the
  // verb. "cum" is also a conjunction, so it narrows only where a word of its case follows.
  const PREP = {};
  for (const w of "a ab abs de e ex cum sine pro prae coram tenus palam".split(" ")) PREP[w] = "ABL";
  for (const w of ("ad ante apud adversus circa circum contra erga extra infra inter intra iuxta ob penes per post praeter prope propter secundum supra trans ultra circiter cis citra versus").split(" ")) PREP[w] = "ACC";
  const prepOf = (w) => (w ? PREP[norm(w)] || "" : "");
  // in/sub/super/subter take the accusative or the ablative. Which one depends on the meaning, so
  // nothing is guessed: after one of them a word keeps only its accusative and ablative readings
  // (a nominative or genitive reading is out), and stays striped if it can be both.
  const TWO = new Set(["in", "sub", "super", "subter"]);
  const twoOf = (w) => !!w && TWO.has(norm(w));
  function twoCase(ctx, E) {
    const nb = ctx && ctx.nb;
    if (!nb) return false;
    if (twoOf(nb[1])) return true;
    if (!nb[1] || !twoOf(nb.before)) return false;
    return (E || en).analyze(nb[1]).map(reading).filter(Boolean).some((r) => r.c === "ACC" || r.c === "ABL");
  }
  // The case the preposition just before a word fixes: "post me" (acc), "a me" (abl), and the word
  // after an adjective or noun that follows the preposition ("cum amico meo": meo is ablative too).
  // ctx.nb = [the word after, the word before], .before = the one before that.
  function prepCase(word, ctx, E) {
    const nb = ctx && ctx.nb;
    if (!nb) return "";
    if (prepOf(nb[1])) return prepOf(nb[1]);
    const c = prepOf(nb.before);
    if (!c || !nb[1]) return "";
    // only when the word between can itself stand in that case (it is the preposition's noun or adjective)
    const E2 = E || en;
    const mid = E2.analyze(nb[1]).map(reading).filter(Boolean);
    return mid.some((r) => r.c === c) ? c : "";
  }

  // one reading -> { c: case, n: "sg"|"pl"|"", g: ["m","f","n"] or null for any, d: declension label }
  function reading(it) {
    const x = it.x, e = it.e;
    if (!x || !e || !NOMINAL.has(x.pos)) return null;
    const a = x.a || {};
    if (!a.case) return null;
    const pos = x.pos === "VPAR" ? "VPAR" : e.pos;
    let g = a.gender;
    if (pos === "N" && (g === "C" || g === "X" || !g)) g = e.a.gender;
    const genders = g === "M" ? ["m"] : g === "F" ? ["f"] : g === "N" ? ["n"] : g === "C" ? ["m", "f"] : null;
    let d = "";
    if (pos === "N") d = DECL[e.a.which] || (e.a.which === "9" ? "indecl" : "");
    else if (pos === "ADJ") d = e.a.which === "1" || e.a.which === "2" ? "1st/2nd" : e.a.which === "3" ? "3rd" : "";
    else if (pos === "PRON") d = "pron";
    else if (pos === "VPAR") d = "ptc";
    else if (pos === "NUM") d = "num";
    return { c: a.case, n: a.num === "S" ? "sg" : a.num === "P" ? "pl" : "", g: genders, d };
  }

  // The sentence's answer (casectx.js) for this word, { c: ["DAT"], n: ["S"] }: drop the readings it rules out,
  // number first, then (if nothing fits) case alone; if no reading fits at all, keep them all.
  // (null if no reading fits the case: the caller may look at other words' readings)
  function narrow(rs, want, soft) {
    if (!want || !want.c) return rs;
    // a vocative has the nominative's form (Magister, Pater): say vocative where the sentence says so
    if (want.c.length === 1 && want.c[0] === "VOC" && !rs.some((r) => r.c === "VOC")) rs = rs.filter((r) => r.c === "NOM").map((r) => ({ ...r, c: "VOC" }));
    const inC = rs.filter((r) => want.c.includes(r.c));
    if (!inC.length) return soft ? rs : null;
    if (want.n) {
      const nn = want.n.map((x) => (x === "S" ? "sg" : "pl"));
      const both = inC.filter((r) => !r.n || nn.includes(r.n));
      if (both.length) return both;
    }
    return inC;
  }

  // A verb (finite or infinitive) is marked by weight and a highlight, not by a case color.
  const TENSE_S = { PRES: "pres", IMPF: "impf", FUT: "fut", PERF: "perf", PLUP: "plup", FUTP: "fut perf" };
  const MOOD_S = { SUB: "subj", IMP: "imper", INF: "inf" };
  function verbHint(its) {
    const hs = [...new Set(its.map((it) => {
      const a = it.x.a || {};
      const who = a.mood === "INF" ? "" : (a.person || "") + (a.num === "S" ? "sg" : a.num === "P" ? "pl" : "");
      return [who, TENSE_S[a.tense], MOOD_S[a.mood], a.voice === "PASSIVE" ? "pass" : ""].filter(Boolean).join(" ");
    }))];
    return "verb" + (hs.length === 1 && hs[0] ? "\u00a0\u00b7 " + hs[0] : "");
  }
  const isVerb = (it) => !!(it.x && it.x.pos === "V" && it.e && it.e.pos === "V");

  // What to show for one word: { cases: ["GEN", "DAT", "NOM"], hint: "gen/dat sg, nom pl · f · 1st" },
  // { cases: [], hint: "indecl" } for an indeclinable noun, { cases: [], verb: true, hint: "verb · 3sg perf" }
  // for a verb, or null for an adverb, unknown word...
  // ctx (optional): { nb: the words just after and before it, tag: its context tag (tags.js),
  // want: what the sentence says it is, { c: [cases], n: ["S"|"P"] } (casectx.js) }
  function describe(word, engine, ctx) {
    const E = engine || en;
    const res = E.analyze(word);
    if (!res.length) return null;
    // "facta sunt", "locutus est": a participle with a form of esse is a verb, with no case
    const cmp = ctx && ctx.nb && V.compound(res, ctx.nb);
    if (cmp) return { cases: [], verb: true, hint: "verb\u00a0· " + cmp.label.replace("indicative", "").replace("perfect", "perf").replace("passive", "pass").replace("subjunctive", "subj").replace("infinitive", "inf").replace(/ ,/, ",").replace(/(\d)\w\w person (s|p)\w+/, "$1$2").trim() };
    // the reading the sentence calls for, where a tag names it: just its case
    if (ctx && ctx.tag) {
      const hit = res.filter((r) => TG.sig(E, r) === ctx.tag);
      if (hit.length) {
        if (hit.every(isVerb)) return { cases: [], verb: true, hint: verbHint(hit) };
        const rs = hit.map(reading);
        if (rs.some((r) => !r)) return null;
        return hintFor(narrow(rs, ctx.want, true));
      }
    }
    // the word the popup puts first (Maria is not also "seas", from mare), and any that score the same;
    // if one of those is a verb or an interjection (ave), it may not be a noun at all: no mark
    const groups = V.groupResults(res);
    const tops = groups.filter((g) => g.best === groups[0].best);
    let rs = [];
    // all verbs: mark it as a verb
    let topItems = tops.flatMap((g) => g.items);
    // -ate/-ete/-ite: "existimate" is the command (imperative), not the vocative of a perfect participle
    // ("O dilecte"): where a finite verb reading shares the word, the participle's vocative-only reading is dropped
    // (unless the sentence itself calls the word a vocative)
    const wantsVoc = ctx && ctx.want && ctx.want.c && ctx.want.c.includes("VOC");
    if (!wantsVoc && topItems.some(isVerb)) {
      const rest = topItems.filter((it) => !(it.x && it.x.pos === "VPAR" && it.x.a && it.x.a.case === "VOC"));
      if (rest.length && rest.every(isVerb)) topItems = rest;
    }
    if (topItems.length && topItems.every(isVerb)) return { cases: [], verb: true, hint: verbHint(topItems) };
    for (const g of tops) {
      const mine = g.items.map((it) => [it, reading(it)]).filter(([, r]) => r);
      if (!mine.length) return null;
      rs.push(...mine);
    }
    // rare endings (Deum as "of the gods", caelum as a genitive plural) only when nothing common fits
    const common = rs.filter(([it]) => !it.x.freq || it.x.freq <= "B");
    rs = (common.length ? common : rs).map(([, r]) => r);
    // the sentence settles it, where a parse or the subject/object rules say what the word is here
    if (ctx && ctx.want) {
      let n = narrow(rs, ctx.want);
      if (!n) {
        // not the word the popup puts first (pedes "feet", not "foot soldier"): any word that fits what the sentence says
        const every = groups.flatMap((g) => g.items.map((it) => [it, reading(it)]).filter(([, r]) => r));
        const okc = every.filter(([it]) => !it.x.freq || it.x.freq <= "B").map(([, r]) => r);
        n = narrow(okc, ctx.want);
      }
      rs = n || rs;
    }
    // the preposition before it settles the case, if the word can be in that case at all
    const pc = prepCase(word, ctx, E);
    if (pc) {
      const fit = rs.filter((r) => r.c === pc);
      if (fit.length) rs = fit;
    } else if (twoCase(ctx, E)) {
      const fit = rs.filter((r) => r.c === "ACC" || r.c === "ABL");
      if (fit.length) rs = fit;
    }
    return hintFor(rs);
  }
  function hintFor(rs) {
    // the vocative and locative look like the nominative and genitive/ablative almost everywhere:
    // name them only when nothing else fits
    if (rs.some((r) => r.c !== "VOC" && r.c !== "LOC" && r.c !== "X")) rs = rs.filter((r) => r.c !== "VOC" && r.c !== "LOC");
    if (rs.every((r) => r.c === "X")) return { cases: [], hint: rs[0].d === "indecl" ? "indecl" : "" };
    rs = rs.filter((r) => r.c !== "X");
    const cases = ORDER.filter((c) => rs.some((r) => r.c === c));
    // group by number: "gen/dat sg, nom pl", with the genders each number allows
    const byNum = new Map();
    for (const r of rs) {
      if (!byNum.has(r.n)) byNum.set(r.n, { cases: new Set(), g: new Set(), any: false, d: new Set() });
      const b = byNum.get(r.n);
      b.cases.add(r.c);
      if (r.g) r.g.forEach((x) => b.g.add(x)); else b.any = true;
      if (r.d) b.d.add(r.d);
    }
    const gLabel = (b) => (b.any || b.g.size === 3 ? "" : ["m", "f", "n"].filter((x) => b.g.has(x)).join("/"));
    const parts = [...byNum.entries()].sort((a, b) => (a[0] === "pl") - (b[0] === "pl"));
    const gs = parts.map(([, b]) => gLabel(b));
    const sameG = gs.every((x) => x === gs[0]);
    const decls = [...new Set(parts.flatMap(([, b]) => [...b.d]))];
    let hint = parts.map(([n, b], i) => {
      const cs = ORDER.filter((c) => b.cases.has(c)).map((c) => c.toLowerCase()).join("/");
      return [cs, n, sameG ? "" : gs[i]].filter(Boolean).join(" ");
    }).join(", ");
    // "\u00a0· ": a line of the hint may break after the dot, never before it
    if (sameG && gs[0]) hint += "\u00a0· " + gs[0];
    if (decls.length) hint += "\u00a0· " + decls.join(", ");
    return { cases, hint };
  }

  let context = null;
  const api = {
    describe, prepCase, twoCase, setEngine(e) { en = e; if (typeof document !== "undefined") apply(); },
    // fn(el) -> { nb, tag }: the page tells the marks where a word stands (app.js)
    setContext(fn) { context = fn; },
    // redraw the marks (a tags file arrived)
    refresh() { if (typeof document === "undefined") return; document.querySelectorAll(".rtext .w[data-mk]").forEach(unmark); apply(); },
  };
  root.VerbaMarks = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  // ---------- in the page ----------
  // mode: "" (off), "c" (colors), "h" (colors and hints); kept between visits
  let mode = "";
  try { mode = localStorage.getItem("verba-marks") || ""; } catch (e) {}
  if (!/^[ch]?$/.test(mode)) mode = "";
  const html = document.documentElement;
  const cache = new Map();
  const LABEL = { NOM: "nom", GEN: "gen", DAT: "dat", ACC: "acc", ABL: "abl", VOC: "voc", LOC: "loc" };
  const NAME = { NOM: "nominative", GEN: "genitive", DAT: "dative", ACC: "accusative", ABL: "ablative", VOC: "vocative", LOC: "locative" };

  function stripes(cases) {
    if (cases.length === 1) return `linear-gradient(var(--k-${cases[0]}),var(--k-${cases[0]}))`;
    const w = 100 / cases.length;
    return "linear-gradient(90deg," + cases.map((c, i) => `var(--k-${c}) ${(i * w).toFixed(1)}% ${((i + 1) * w).toFixed(1)}%`).join(",") + ")";
  }
  function unmark(el) {
    delete el.dataset.mk; delete el.dataset.h; delete el.dataset.k;
    el.style.removeProperty("--kg");
  }
  function markOne(el) {
    el.dataset.mk = "1";
    const w = el.textContent;
    const ctx = context ? context(el) : null;
    // the context changes the marks only for a tagged word or one next to a form of esse
    const k = norm(w) + (ctx ? "|" + (ctx.tag || "") + "|" + ctx.nb.map((x, i) => (V.isEsse(x) ? i + norm(x) : "")).join(",") + (ctx.nb[1] ? "|" + (prepOf(ctx.nb[1]) || (twoOf(ctx.nb[1]) ? "T" : "") || (twoOf(ctx.nb.before) ? "T" + norm(ctx.nb[1]) : "") || (prepOf(ctx.nb.before) ? "2" + norm(ctx.nb[1]) + prepOf(ctx.nb.before) : "")) : "") + (ctx.nb.before && V.isEsse(ctx.nb[1]) ? "|" + norm(ctx.nb.before) : "") + (ctx.want ? "|" + ctx.want.c.join("") + (ctx.want.n || "") : "") : "");
    let d = cache.get(k);
    if (d === undefined) {
      try { d = describe(w, null, ctx); } catch (e) { d = null; }
      cache.set(k, d);
    }
    if (!d) return;
    if (d.verb) el.dataset.k = "VERB";
    if (d.hint) el.dataset.h = d.hint;
    if (d.cases.length) {
      // the underline goes on the word itself, so it stays under the word when a hint widens the box
      if (el.childNodes.length === 1 && el.firstChild.nodeType === 3) { const t = document.createElement("span"); t.className = "wt"; t.textContent = w; el.replaceChildren(t); }
      el.dataset.k = d.cases.length === 1 ? d.cases[0] : "many";
      el.style.setProperty("--kg", stripes(d.cases));
    }
  }
  // words not yet marked, a slice at a time so a long question of the Summa doesn't freeze the page
  let busy = false;
  function apply() {
    if (!mode || !en || busy) return;
    busy = true;
    const todo = Array.from(document.querySelectorAll(".rtext .w:not([data-mk])"));
    let i = 0;
    const step = () => {
      // hints make lines taller: keep the paragraph at the top of the screen where it was
      const anchor = Array.from(document.querySelectorAll(".rtext .v")).find((p) => p.offsetParent && p.getBoundingClientRect().bottom > 0);
      const before = anchor && anchor.getBoundingClientRect().top;
      const end = Math.min(todo.length, i + 400);
      for (; i < end; i++) markOne(todo[i]);
      if (anchor && window.scrollY > 0) window.scrollBy(0, anchor.getBoundingClientRect().top - before);
      if (i < todo.length) setTimeout(step, 0);
      else { busy = false; if (document.querySelector(".rtext .w:not([data-mk])")) apply(); }
    };
    step();
  }

  // the switch, under each reader's menus, and the key to the colors
  function controls() {
    const legend = ORDER.slice(0, 6).map((c) => `<span class="mkkey" data-k="${c}" title="${NAME[c]}">${LABEL[c]}</span>`).join("");
    return `<span class="mkbar" role="group" aria-label="Grammar marks"><span class="mklbl">Cases:</span>` +
      [["", "Off"], ["c", "Colors"], ["h", "Colors + hints"]].map(([m, t]) => `<button type="button" data-mkmode="${m}" aria-pressed="${m === mode}">${t}</button>`).join("") +
      `</span><span class="mklegend">${legend}<span class="mkkey mkverb">verb</span><span class="mkkey mkmany">striped: could be any of these</span></span>`;
  }
  function setMode(m) {
    mode = m;
    try { localStorage.setItem("verba-marks", m); } catch (e) {}
    html.classList.toggle("mk-c", !!m);
    html.classList.toggle("mk-h", m === "h");
    document.querySelectorAll("[data-mkmode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mkmode === m)));
    apply();
  }
  function init() {
    document.querySelectorAll(".rhint").forEach((p) => {
      if (p.nextElementSibling && p.nextElementSibling.classList.contains("mkrow")) return;
      const row = document.createElement("div");
      row.className = "mkrow";
      row.innerHTML = controls();
      p.after(row);
    });
    document.addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest("[data-mkmode]");
      if (b) setMode(b.dataset.mkmode);
    });
    // a reader draws a new chapter: mark it
    const obs = new MutationObserver(() => { if (mode) apply(); });
    document.querySelectorAll(".rtext").forEach((t) => obs.observe(t, { childList: true }));
    setMode(mode);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(typeof window !== "undefined" ? window : globalThis);
