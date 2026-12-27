// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The verb charts on the Grammar page: every form of a few model verbs, one verb at a time. The forms
// come from the dictionary engine; the few it gets wrong or leaves out are set right below (FIX), and
// tests/verbcharts.test.js checks every form on the charts against paradigms typed out in full.
// The explanations were written by Claude (an AI), and the page says so.
(function (root) {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PERSONS = [["1", "S", "I"], ["2", "S", "you"], ["3", "S", "he, she, it"], ["1", "P", "we"], ["2", "P", "you all"], ["3", "P", "they"]];

  // word: as the dictionary looks it up. group: what the button and the line under it say.
  // eg: the English for "I ___", "I was ___", "I have ___" (present, -ing, past participle).
  const VERBS = [
    { word: "amo", gloss: "love", group: "1st group (-are)", eg: ["love", "loving", "loved"] },
    { word: "video", gloss: "see", group: "2nd group (-ere)", eg: ["see", "seeing", "seen"] },
    { word: "dico", gloss: "say", group: "3rd group (-ere)", eg: ["say", "saying", "said"] },
    { word: "capio", gloss: "take", group: "3rd group, -io type", eg: ["take", "taking", "taken"] },
    { word: "audio", gloss: "hear", group: "4th group (-ire)", eg: ["hear", "hearing", "heard"] },
    { word: "sequor", gloss: "follow", group: "looks passive, isn’t (deponent)", eg: ["follow", "following", "followed"] },
    { word: "sum", gloss: "be", group: "irregular", eg: ["am", "being", "been"] },
    { word: "possum", gloss: "be able, can", group: "irregular", eg: ["can", "being able", "been able"] },
    { word: "volo", gloss: "want", group: "irregular", eg: ["want", "wanting", "wanted"] },
    { word: "fero", gloss: "carry", group: "irregular", eg: ["carry", "carrying", "carried"] },
    { word: "eo", gloss: "go", group: "irregular", eg: ["go", "going", "gone"] },
  ];

  // Where the chart differs from the dictionary's own tables. A cell is named mood.voice.tense.
  // A list of six is one form for each person; "stem|ending" marks the part drawn in red.
  const FIX = {
    // the everyday command is the short one
    dico: { imperative: ["dic", "dic|ite"] },
    // vis, vult, vultis are whole words in the dictionary, not stem and ending; "I want" has no command
    volo: { "IND.ACTIVE.PRES": ["vol|o", "vis", "vult", "vol|umus", "vultis", "vol|unt"], imperative: [] },
    // textbooks and the Vulgate (abiit) go without the v in the finished tenses; only "itur" is used in the passive
    eo: {
      "IND.ACTIVE.PERF": ["i|i", "i|sti", "i|it", "i|imus", "i|stis", "i|erunt"],
      "IND.ACTIVE.PLUP": ["i|eram", "i|eras", "i|erat", "i|eramus", "i|eratis", "i|erant"],
      "IND.ACTIVE.FUTP": ["i|ero", "i|eris", "i|erit", "i|erimus", "i|eritis", "i|erint"],
      "SUB.ACTIVE.PERF": ["i|erim", "i|eris", "i|erit", "i|erimus", "i|eritis", "i|erint"],
      "SUB.ACTIVE.PLUP": ["i|ssem", "i|sses", "i|sset", "i|ssemus", "i|ssetis", "i|ssent"],
      infPerfect: ["i|sse"], passive: false,
    },
    sum: { participles: ["futurus"], infFuture: ["fore"] },
    possum: { infFuture: [] },
  };

  const split = (s) => { const i = s.indexOf("|"); return i < 0 ? { s, e: "" } : { s: s.slice(0, i), e: s.slice(i + 1) }; };
  const text = (f) => f.s + f.e;

  // Every form of one verb, as data: what the page draws and the test reads.
  function paradigm(en, word) {
    const v = VERBS.find((x) => x.word === word);
    const r = v && en.analyze(word).find((x) => x.e && x.e.pos === "V");
    if (!r) return null;
    const e = r.e, fix = FIX[word] || {};
    const dep = e.a.kind === "DEP";
    const own = dep ? "PASSIVE" : "ACTIVE"; // the voice its plain forms have
    const one = (o) => {
      const f = en.formsSplit(e, (x) => x.pos === o.pos && Object.keys(o).every((k) => k === "pos" || x.a[k] === o[k]), 1)[0];
      return f ? { s: f.s, e: f.e } : null;
    };
    const six = (mood, voice, tense) => {
      const given = fix[mood + "." + voice + "." + tense];
      return given ? given.map(split) : PERSONS.map(([person, num]) => one({ pos: "V", mood, voice, tense, person, num }));
    };
    const part = (tense, voice) => one({ pos: "VPAR", tense, voice, case: "NOM", num: "S", gender: "M" }) || one({ pos: "VPAR", tense, voice, case: "NOM", num: "S", gender: "X" });
    const passive = dep || (fix.passive !== false && !["TO_BE", "TO_BEING"].includes(e.a.kind) && word !== "volo");
    const ppp = passive ? part("PERF", "PASSIVE") : null;

    const moods = {};
    for (const mood of ["IND", "SUB"]) {
      const simple = mood === "IND" ? ["PRES", "IMPF", "FUT"] : ["PRES", "IMPF"];
      const done = mood === "IND" ? ["PERF", "PLUP", "FUTP"] : ["PERF", "PLUP"];
      const set = (voice) => simple.map((t) => six(mood, voice, t));
      // the finished passive tenses are two words: the "done" participle and a form of "to be"
      const two = () => done.map((t) => {
        const sum = paradigm(en, "sum").moods[mood].own;
        const helper = sum.simple.concat(sum.done)[mood === "IND" ? { PERF: 0, PLUP: 1, FUTP: 2 }[t] : { PERF: 0, PLUP: 1 }[t]];
        return PERSONS.map(([, num], i) => ({ s: ppp.s, e: (num === "S" ? "us " : "i ") + text(helper[i]) }));
      });
      moods[mood] = { own: { simple: set(own), done: dep ? two() : done.map((t) => six(mood, "ACTIVE", t)) } };
      if (!dep && passive) moods[mood].passive = { simple: set("PASSIVE"), done: two() };
    }

    const list = (given, found) => (given ? given.map(split) : found.filter(Boolean));
    const imp = list(fix.imperative, ["S", "P"].map((num) => one({ pos: "V", mood: "IMP", voice: own, tense: "PRES", person: "2", num })));
    const inf = (tense, voice) => one({ pos: "V", mood: "INF", tense, voice });
    const infinitives = [
      ["present", list(null, [inf("PRES", own)])],
      ["present passive", list(null, [!dep && passive ? inf("PRES", "PASSIVE") : null])],
      ["perfect", dep ? [{ s: ppp.s, e: "us esse" }] : list(fix.infPerfect, [inf("PERF", "ACTIVE")])],
      ["future", list(fix.infFuture, [part("FUT", "ACTIVE") && { s: part("FUT", "ACTIVE").s, e: "urus esse" }])],
    ].filter(([, f]) => f.length);
    const gerundive = e.a.kind === "TO_BE" || e.a.kind === "TO_BEING" || word === "volo" ? null : part("FUT", "PASSIVE");
    const participles = fix.participles
      ? [["future: about to …", fix.participles.map(split)]]
      : [
        ["present: …ing", list(null, [e.a.kind === "TO_BEING" ? null : part("PRES", "ACTIVE")])],
        [dep ? "perfect: having …ed" : "perfect: having been …ed", list(null, [ppp])],
        ["future: about to …", list(null, [e.a.kind === "TO_BEING" || word === "volo" ? null : part("FUT", "ACTIVE")])],
        ["gerundive: to be …ed", list(null, [gerundive])],
      ].filter(([, f]) => f.length);
    // the gerund, the verb as a noun ("of loving"), is the gerundive's stem with four noun endings
    const gStem = gerundive && gerundive.s + gerundive.e.replace(/us$/, "");
    const gerund = gStem ? [["of …ing", "i"], ["for …ing", "o"], ["(to) …ing, after ad", "um"], ["by …ing", "o"]].map(([label, end]) => [label, [{ s: gStem, e: end }]]) : [];
    return { verb: v, forms: en.dictionaryForm(e).text, dep, moods, imperative: imp, infinitives, participles, gerund };
  }

  // ---------- the page ----------
  const TENSE = {
    IND: { simple: [["Present", "now"], ["Imperfect", "was …ing"], ["Future", "will"]], done: [["Perfect", "did, has done"], ["Pluperfect", "had done"], ["Future perfect", "will have done"]] },
    SUB: { simple: [["Present", ""], ["Imperfect", ""]], done: [["Perfect", ""], ["Pluperfect", ""]] },
  };
  const cell = (f) => (f ? esc(f.s) + (f.e ? `<span class="end">${esc(f.e)}</span>` : "") : "—");
  const scroll = (table) => `<div class="scroll" tabindex="0" role="region" aria-label="Table (scrolls sideways if narrow)">${table}</div>`;
  const grid = (caption, heads, cols) => `<h5>${esc(caption)}</h5>` + scroll(`<table class="vch"><thead><tr><th>Who</th>${heads.map(([h, say]) => `<th>${esc(h)}${say ? `<small>${esc(say)}</small>` : ""}</th>`).join("")}</tr></thead><tbody>${PERSONS.map(([, , who], i) => `<tr><th>${who}</th>${cols.map((c) => `<td>${cell(c[i])}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
  const pairs = (caption, rows) => (rows.length ? `<h5>${esc(caption)}</h5>` + scroll(`<table class="vch"><tbody>${rows.map(([label, forms]) => `<tr><th>${esc(label)}</th><td>${forms.map(cell).join(", ")}</td></tr>`).join("")}</tbody></table>`) : "");
  const fold = (title, body, open) => `<details class="forms"${open ? " open" : ""}><summary>${esc(title)}</summary>${body}</details>`;

  function chart(en, word) {
    const p = paradigm(en, word);
    if (!p) return "";
    const tables = (mood, voice) => {
      const m = p.moods[mood][voice];
      return grid("Not finished", TENSE[mood].simple, m.simple) + grid("Finished", TENSE[mood].done, m.done);
    };
    const example = (voice) => {
      const [now, was, done] = p.verb.eg, m = p.moods.IND[voice];
      if (voice === "passive") return `<p><b>For example:</b> <i>${cell(m.simple[0][0])}</i> = “I am ${esc(done)}”.</p>`;
      if (word === "sum") return `<p><b>For example:</b> <i>sum</i> = “I am”, <i>eram</i> = “I was”, <i>fui</i> = “I have been”.</p>`;
      if (word === "possum") return `<p><b>For example:</b> <i>possum</i> = “I can”, <i>poteram</i> = “I was able”.</p>`;
      return `<p><b>For example:</b> <i>${cell(m.simple[0][0])}</i> = “I ${esc(now)}”, <i>${cell(m.simple[1][0])}</i> = “I was ${esc(was)}”, <i>${cell(m.done[0][0])}</i> = “I have ${esc(done)}”.</p>`;
    };
    const sub = `<p><b>In short:</b> not a plain fact. A wish, a purpose or a “might”. There is no one English word for it, so the sentence decides.</p><p>After <i>ut</i> (so that): <i>ut videam</i> = “so that I may see”.</p>`;
    const imp = p.imperative.map((f, i) => [i ? "to several people" : "to one person", [f]]);
    return `<h4>${esc(p.forms)} <span class="g">${esc(p.verb.gloss)} · ${esc(p.verb.group)}</span></h4>` +
      (p.dep ? `<p>Its endings look passive (“is followed”). But it means “follows”.</p>` : "") +
      fold("Plain facts (indicative)", example("own") + tables("IND", "own"), true) +
      (p.moods.IND.passive ? fold("Done to the subject (passive)", example("passive") + tables("IND", "passive")) : "") +
      fold("Wishes and “might” (subjunctive)", sub + tables("SUB", "own")) +
      (p.moods.SUB.passive ? fold("Subjunctive, passive", tables("SUB", "passive")) : "") +
      fold("Commands and “to …” forms", pairs("Commands", imp) + pairs("“To …” forms (infinitives)", p.infinitives)) +
      fold("Describing words and “…ing” (participles, gerund)", pairs("Participles: the verb used to describe someone", p.participles) + pairs("Gerund: the verb used as a thing", p.gerund));
  }

  const WHO = [["I", "-o, -m", "-r", "-i"], ["you", "-s", "-ris", "-isti"], ["he, she, it", "-t", "-tur", "-it"], ["we", "-mus", "-mur", "-imus"], ["you all", "-tis", "-mini", "-istis"], ["they", "-nt", "-ntur", "-erunt"]];

  let engine = null;
  function section(en) {
    engine = en;
    return `<section class="dsec" id="d-charts"><h3>Verb charts</h3>
      <p><b>In short:</b> the end of a Latin verb says <b>who</b> does it. The middle often says <b>when</b>.</p>
      <p>Learn the “who” endings first. Almost every verb uses them:</p>
      ${scroll(`<table class="vch"><thead><tr><th>Who</th><th>Usual</th><th>Passive<small>done to them</small></th><th>Perfect<small>did</small></th></tr></thead><tbody>${WHO.map(([w, ...e]) => `<tr><th>${w}</th>${e.map((x) => `<td><span class="end">${x}</span></td>`).join("")}</tr>`).join("")}</tbody></table>`)}
      <p><b>Pick a verb</b> to see all its forms:</p>
      <div class="filters" role="group" aria-label="Which verb">${VERBS.map((v, i) => `<button type="button" data-vchart="${v.word}" aria-pressed="${i === 0}">${v.word}</button>`).join("")}</div>
      <div id="vchart">${chart(en, VERBS[0].word)}</div>
      <details class="ex2"><summary>About these charts</summary><p class="note">The forms come from Whitaker’s WORDS, the dictionary this site uses, with a few irregular ones set right by hand. Claude (an AI) wrote the explanations. Long vowels are not marked. Some verbs also have other spellings, which the charts leave out.</p></details>
    </section>`;
  }

  if (root.document) {
    root.document.addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest("[data-vchart]");
      if (!b || !engine) return;
      b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      root.document.getElementById("vchart").innerHTML = chart(engine, b.dataset.vchart);
    });
  }

  root.VerbaVerbCharts = { VERBS, paradigm, chart, section };
  if (typeof module !== "undefined") module.exports = root.VerbaVerbCharts;
})(typeof window !== "undefined" ? window : globalThis);
