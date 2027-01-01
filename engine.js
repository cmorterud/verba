// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Latin morphology engine built on William Whitaker's WORDS data.
// Works in the browser (window.LatinEngine) and in Node (module.exports).
(function (root) {
  "use strict";

  const norm = (s) =>
    (s || "")
      .replace(/[æÆ]/g, "ae")
      .replace(/[œŒ]/g, "oe")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      // the two Greek letters the Vulgate prints by themselves (Apc 1:8, Ego sum α et ω)
      .replace(/^[^\p{L}]*([αω])[^\p{L}]*$/u, (_, c) => (c === "α" ? "alpha" : "omega"))
      .replace(/j/g, "i")
      .replace(/v/g, "u")
      .replace(/[^a-z]/g, "");

  const FREQ_RANK = { A: 6, B: 5, C: 4, D: 3, E: 2, F: 1, I: 1, M: 1, N: 1, X: 4 };
  const SORT_KEY = { CARD: 1, ORD: 2, DIST: 3, ADVERB: 4 };

  const INFL_LAYOUT = {
    N: ["which", "var", "case", "num", "gender"],
    PRON: ["which", "var", "case", "num", "gender"],
    ADJ: ["which", "var", "case", "num", "gender", "comp"],
    NUM: ["which", "var", "case", "num", "gender", "sort"],
    V: ["which", "var", "tense", "voice", "mood", "person", "num"],
    VPAR: ["which", "var", "case", "num", "gender", "tense", "voice"],
    SUPINE: ["which", "var", "case", "num", "gender"],
  };
  const ENTRY_LAYOUT = {
    N: ["which", "var", "gender", "kind"],
    PRON: ["which", "var", "kind"],
    PACK: ["which", "var", "kind"],
    ADJ: ["which", "var", "comp"],
    NUM: ["which", "var", "sort", "value"],
    V: ["which", "var", "kind"],
    ADV: ["comp"],
    PREP: ["case"],
  };
  const UNIQ_LAYOUT = {
    N: ["which", "var", "case", "num", "gender", "kind"],
    PRON: ["which", "var", "case", "num", "gender", "kind"],
    ADJ: ["which", "var", "case", "num", "gender", "comp"],
    V: ["which", "var", "tense", "voice", "mood", "person", "num", "kind"],
  };
  const obj = (layout, arr) => {
    const o = {};
    (layout || []).forEach((k, i) => (o[k] = arr[i]));
    return o;
  };
  const flagsObj = (f) => ({ age: f[0], area: f[1], geo: f[2], freq: f[3], src: f[4] });

  function Engine(data) {
    this.rank = data.r || {};
    this.yields = data.y || {};
    this.preferred = new Set(Object.values(this.yields).flatMap((ys) => ys.flatMap((y) => y[0]))); // what the others yield to
    this.names = new Set(data.n || []);
    this.bibleNames = new Set((data.n || []).filter((id) => /\(a name in the Bible\)/.test(data.e[id][4]))); // not those Whitaker has
    this.entries = data.e.map((e, id) => ({
      id,
      stems: e[0],
      ns: e[0].map(norm),
      pos: e[1],
      a: obj(ENTRY_LAYOUT[e[1]], e[2]),
      f: flagsObj(e[3]),
      mean: e[4],
      also: e[5] || "",
    }));
    this.infl = data.i.map((x, id) => ({
      id,
      pos: x[0],
      a: obj(INFL_LAYOUT[x[0]], x[1]),
      key: x[2],
      end: norm(x[3]),
      age: x[4][0],
      freq: x[4][1],
    })).filter((x) => INFL_LAYOUT[x.pos]);
    this.uniq = data.u.map((u, id) => ({
      id,
      form: norm(u[0]),
      orig: u[0],
      pos: u[1],
      a: obj(UNIQ_LAYOUT[u[1]], u[2]),
      f: flagsObj(u[3]),
      mean: u[4],
    }));

    // stem index: normalized stem -> [[entryId, key]]
    const si = (this.stemIndex = new Map());
    const add = (stem, eid, key) => {
      if (stem === "zzz") return;
      let l = si.get(stem);
      if (!l) si.set(stem, (l = []));
      l.push([eid, key]);
    };
    this.direct = new Map(); // indeclinables: ADV, PREP, CONJ, INTERJ
    const addDirect = (form, eid, info) => {
      if (!form || form === "zzz") return;
      let l = this.direct.get(form);
      if (!l) this.direct.set(form, (l = []));
      l.push([eid, info]);
    };
    this.packs = [];
    for (const e of this.entries) {
      if (e.pos !== "PACK") {
        const m = e.mean.match(/^\(w\/-(\w+)\s+ONLY\b/i);
        if (m) e.needs = norm(m[1]);
      }
      const s = e.ns;
      switch (e.pos) {
        case "ADV":
          if (e.a.comp === "X") {
            addDirect(s[0], e.id, { comp: "POS" });
            addDirect(s[1], e.id, { comp: "COMP" });
            addDirect(s[2], e.id, { comp: "SUPER" });
          } else addDirect(s[0], e.id, { comp: e.a.comp });
          break;
        case "PREP":
        case "CONJ":
        case "INTERJ":
          addDirect(s[0], e.id, {});
          break;
        case "PACK": {
          const m = e.mean.match(/^\(w\/-(\w+)\)/);
          if (m) {
            e.tackon = norm(m[1]);
            e.mean = e.mean.replace(/^\(w\/-\w+\)\s*/, "");
            this.packs.push(e);
          }
          if (s[0]) add(s[0], e.id, 1);
          if (s[1]) add(s[1], e.id, 2);
          break;
        }
        case "ADJ":
          if (e.a.comp === "COMP") add(s[0], e.id, 3);
          else if (e.a.comp === "SUPER") add(s[0], e.id, 4);
          else s.forEach((st, k) => st && add(st, e.id, k + 1));
          break;
        case "NUM":
          if (e.a.sort !== "X") add(s[0], e.id, SORT_KEY[e.a.sort] || 1);
          else s.forEach((st, k) => st && add(st, e.id, k + 1));
          break;
        case "V":
          s.forEach((st, k) => {
            if (st) add(st, e.id, k + 1);
            else if (e.a.kind === "TO_BE" && k === 1) add("", e.id, 2);
          });
          break;
        default:
          s.forEach((st, k) => st && add(st, e.id, k + 1));
      }
    }
    this.packTackons = [...new Set(this.packs.map((p) => p.tackon))].sort((a, b) => b.length - a.length);

    this.byEnding = new Map();
    for (const x of this.infl) {
      let l = this.byEnding.get(x.end);
      if (!l) this.byEnding.set(x.end, (l = []));
      l.push(x);
    }
    this.maxEnd = Math.max(...this.infl.map((x) => x.end.length));
    this.prefixes = (data.pre || []).map(([t, conn, from, to, mean]) => ({ t: norm(t), conn: norm(conn), from, mean }));
    this.suffixes = (data.suf || []).map(([t, conn, at, mean], id) => {
      const toPos = at[2];
      const toA = obj(ENTRY_LAYOUT[toPos], at.slice(3, -1));
      return { id, t: norm(t), conn: norm(conn), from: at[0], fromKey: +at[1], toPos, toA, toKey: +at[at.length - 1], mean };
    });
    this.derived = new Map();
    this.nextId = this.entries.length + 1000;

    // Pronoun families. Whitaker spreads one pronoun (qui, quae, quod / quis, quid) over many
    // entries: one per variant group of endings and per use (relative, interrogative...).
    // Entries sharing a stem become one family with the whole paradigm and all their senses.
    const fam = new Map();
    for (const e of this.entries) {
      if (e.pos !== "PRON" || !e.ns[0] || e.ns[0] === "zzz" || e.needs) continue;
      const k = e.a.which + "|" + e.ns[0];
      if (!fam.has(k)) fam.set(k, []);
      fam.get(k).push(e);
    }
    this.families = [];
    for (const [k, members] of fam) {
      if (new Set(members.map((m) => m.a.var)).size < 2) continue;
      const best = members.find((m) => m.stems[1] && m.stems[1] !== "zzz") || members[0];
      const rank = (m) => FREQ_RANK[m.f.freq] || 0;
      const top = members.slice().sort((a, b) => rank(b) - rank(a))[0];
      const senses = [];
      for (const m of members) {
        const mean = m.mean.replace(/\s+/g, " ").trim();
        const same = senses.find((x) => x.kind === m.a.kind);
        if (!same) senses.push({ kind: m.a.kind, mean, freq: m.f.freq });
        else if (!same.mean.includes(mean)) same.mean = (same.mean.replace(/;?\s*$/, ";") + " " + mean).trim();
      }
      const varWeight = {};
      for (const m of members) varWeight[m.a.var] = (varWeight[m.a.var] || 0) + 1;
      const F = { varWeight, id: this.nextId++, stems: best.stems.slice(), ns: best.ns.slice(), pos: "PRON", a: { which: members[0].a.which, var: "*", kind: "FAMILY" }, f: top.f, mean: senses.map((x) => x.mean).join(" "), senses, members, isFamily: true };
      for (const m of members) m.family = F;
      // qui, quae, quod: the data lists qua and quae equally; textbooks give quae for the neuter plural
      if (F.ns[0] === "qu") F.prefer = (y) => (y.a.num === "P" && y.a.gender === "N" && y.end === "ae" ? 1 : 0);
      this.families.push(F);
      this.familyById = this.familyById || new Map();
      this.familyById.set(F.id, F);
    }
    this.uniqIndex = new Map();
    for (const u of this.uniq) {
      let l = this.uniqIndex.get(u.form);
      if (!l) this.uniqIndex.set(u.form, (l = []));
      l.push(u);
    }
  }

  const genderOk = (eg, ig) =>
    ig === "X" || eg === "X" || ig === eg || (ig === "C" && (eg === "M" || eg === "F")) || (eg === "C" && (ig === "M" || ig === "F"));
  const declOk = (ew, ev, iw, iv) => (iw === "0" || iw === ew) && (iv === "0" || iv === ev || ev === "*");

  Engine.prototype.matches = function (e, x, packMode) {
    const ip = x.pos;
    if (packMode) {
      if (e.pos !== "PACK" || ip !== "PRON") return false;
      return declOk(e.a.which, e.a.var, x.a.which, x.a.var);
    }
    if (ip === "N") return e.pos === "N" && declOk(e.a.which, e.a.var, x.a.which, x.a.var) && genderOk(e.a.gender, x.a.gender);
    if (ip === "PRON") return e.pos === "PRON" && declOk(e.a.which, e.a.var, x.a.which, x.a.var);
    if (ip === "ADJ") {
      if (e.pos !== "ADJ" || !declOk(e.a.which, e.a.var, x.a.which, x.a.var)) return false;
      const c = e.a.comp;
      if (x.a.comp === "X") return true;
      if (c === "POS") return x.a.comp === "POS";
      if (c === "COMP" || c === "SUPER") return x.a.comp === c;
      return true;
    }
    if (ip === "NUM") {
      if (e.pos !== "NUM" || !declOk(e.a.which, e.a.var, x.a.which, x.a.var)) return false;
      return e.a.sort === "X" || e.a.sort === x.a.sort;
    }
    if (ip === "V" || ip === "VPAR" || ip === "SUPINE") {
      if (e.pos !== "V" || !declOk(e.a.which, e.a.var, x.a.which, x.a.var)) return false;
      const kind = e.a.kind;
      if (ip === "V") {
        if (kind === "DEP" && x.a.voice === "ACTIVE") return false;
        if (kind === "SEMIDEP" && x.a.voice === "PASSIVE" && ["PRES", "IMPF", "FUT"].includes(x.a.tense)) return false;
        if (kind === "IMPERS" && (x.a.person === "1" || x.a.person === "2")) return false;
        if (kind === "TO_BE" && x.a.voice === "PASSIVE") return false;
      }
      if (ip === "VPAR" && kind === "DEP" && x.a.tense === "PERF" && x.a.voice === "ACTIVE") return false;
      return true;
    }
    return false;
  };

  // Core analysis of one normalized word, without enclitics.
  const locOk = (e) => e.pos !== "N" || e.a.kind === "L" || e.a.kind === "W" || (/^[A-Z]/.test(e.stems[0]) && e.a.kind !== "P") || ["dom", "ru", "hum", "mil", "bell", "rur"].includes(e.ns[0]);
  Engine.locOk = locOk;
  Engine.prototype.analyzeBare = function (w, packTackon, needs) {
    const out = [];
    const minCut = Math.max(0, w.length - this.maxEnd);
    for (let cut = w.length; cut >= minCut; cut--) {
      const ending = w.slice(cut);
      const xs = this.byEnding.get(ending);
      if (!xs) continue;
      const cands = this.stemIndex.get(w.slice(0, cut));
      if (!cands) continue;
      for (const x of xs) {
        for (const [eid, key] of cands) {
          if (key !== x.key) continue;
          const e = this.entries[eid];
          if (this.noNames && this.bibleNames.has(eid)) continue;
          if (packTackon) {
            if (e.pos !== "PACK" || e.tackon !== packTackon) continue;
            if (!this.matches(e, x, true)) continue;
          } else if (!this.matches(e, x, false)) continue;
          if (e.needs && e.needs !== needs) continue;
          if (x.a.case === "LOC" && !locOk(e)) continue;
          out.push({ e, x, stem: e.stems[key - 1], ending: x.end });
        }
      }
    }
    if (!packTackon) {
      for (const [eid, info] of this.direct.get(w) || []) out.push({ e: this.entries[eid], direct: info });
      for (const u of this.uniqIndex.get(w) || []) out.push({ u });
    }
    return out;
  };

  const isPron = (r, ...ws) => (r.e && (r.e.pos === "PRON") && ws.includes(r.e.a.which)) || (r.u && r.u.pos === "PRON" && ws.includes(r.u.a.which));
  const isGen = (r) => (r.x && r.x.a.case === "GEN") || (r.u && r.u.a.case === "GEN");
  const isAbl = (r) => (r.x && r.x.a.case === "ABL") || (r.u && r.u.a.case === "ABL");
  const notIndecl = (r) => !(r.e && (r.e.pos === "INTERJ" || r.e.pos === "PREP"));
  // [ending, meaning, which base words it attaches to] (from Whitaker's ADDONS.LAT)
  const ENCLITICS = [
    ["que", "and", notIndecl],
    ["ne", "(asks a yes/no question)", notIndecl],
    ["ue", "or", notIndecl],
    ["cum", "with", (r) => isPron(r, "5", "4", "1") && isAbl(r)],
    ["dem", "the same", (r) => isPron(r, "4")],
    ["met", "-self, own (emphatic)", (r) => isPron(r, "4", "5") || (r.e && r.e.pos === "ADJ" && r.e.a.which === "1")],
    ["pte", "own (emphatic)", (r) => isPron(r, "4", "5") || (r.e && r.e.pos === "ADJ" && r.e.a.which === "1")],
    ["ce", "this here (emphatic)", (r) => isPron(r, "3")],
    ["cine", "this? (hic + -ce + -ne)", (r) => isPron(r, "3")],
    ["modi", "of this/that kind", (r) => isPron(r, "3", "4", "1") && isGen(r)],
    ["cumque", "-ever", (r) => (r.e && (r.e.pos === "ADJ" || r.e.pos === "PRON" || r.e.pos === "ADV")) || (r.u && true)],
    ["cunque", "-ever", (r) => (r.e && (r.e.pos === "ADJ" || r.e.pos === "PRON" || r.e.pos === "ADV")) || (r.u && true)],
    ["est", "is (contracted)", (r) => isPron(r, "4")],
    ["uis", "-ever, any you like", (r) => r.e && r.e.pos === "ADJ"],
    ["familias", "of the family", (r) => r.e && r.e.pos === "N"],
  ];

  // Comparatives/superlatives of adjectives listed without comparison stems (stultus -> stultior, stultissimus)
  Engine.prototype.analyzeComp = function (w) {
    const out = [];
    if (!this._compInfl) this._compInfl = this.infl.filter((x) => x.pos === "ADJ" && x.a.which === "0" && (x.a.comp === "COMP" || x.a.comp === "SUPER"));
    for (const x of this._compInfl) {
      if (!w.endsWith(x.end)) continue;
      const base = w.slice(0, w.length - x.end.length);
      const tries = x.key === 3 ? [[base.endsWith("i") ? base.slice(0, -1) : null, 2]] : [[base.endsWith("issi") ? base.slice(0, -4) : null, 2], [base.endsWith("rri") ? base.slice(0, -2) : null, 1], [base.endsWith("lli") ? base.slice(0, -3) : null, 2]];
      for (const [st, key] of tries) {
        if (!st) continue;
        for (const [eid, k] of this.stemIndex.get(st) || []) {
          const e = this.entries[eid];
          if (k !== key || e.pos !== "ADJ" || e.a.comp !== "POS" || !["1", "3"].includes(e.a.which)) continue;
          out.push({ e, x, stem: e.stems[key - 1] + base.slice(st.length), ending: x.end, genComp: true });
        }
      }
    }
    return out;
  };

  const ADV_LIKE = { ADV: true };
  // Words built with one of Whitaker's suffixes: ministro -> ministratio
  Engine.prototype.analyzeSuffix = function (w) {
    const out = [];
    for (const s of this.suffixes) {
      if (!w.includes(s.t)) continue;
      const fake = { pos: s.toPos, a: s.toA };
      if (!s._infl) s._infl = s.toPos === "ADV" ? [{ pos: "ADV", end: "", key: s.toKey, a: {}, freq: "A", age: "X" }] : this.infl.filter((x) => (x.pos === s.toPos || (s.toPos === "V" && false)) && this.matches(Object.assign({ stems: [] }, fake), x, false) && (s.toKey === 0 || x.key === s.toKey));
      for (const x of s._infl) {
        const tail = s.t + x.end;
        if (!w.endsWith(tail) || w.length <= tail.length + 1) continue;
        const base = w.slice(0, w.length - tail.length);
        if (s.conn && !base.endsWith(s.conn)) continue;
        for (const [eid, key] of this.stemIndex.get(base) || []) {
          const be = this.entries[eid];
          if (this.noNames && this.bibleNames.has(eid)) continue;
          if ((s.from !== "X" && be.pos !== s.from) || key !== s.fromKey) continue;
          const dk = s.id + "|" + eid;
          let d = this.derived.get(dk);
          if (!d) {
            const st = be.stems[key - 1] + s.t;
            const stems = [st, st, st, st];
            d = { id: this.nextId++, stems, ns: stems.map(norm), pos: s.toPos, a: Object.assign({}, s.toA), f: be.f, derived: { from: be, suffix: s }, mean: s.mean.replace(/;\s*$/, "") + " (from " + be.stems[0] + "…: " + be.mean.split(/[;]/)[0].trim() + ")" };
            this.derived.set(dk, d);
          }
          if (s.toPos === "ADV") out.push({ e: d, direct: { comp: s.toA.comp || "POS" }, trick: { kind: "suffix", suffix: s.t } });
          else out.push({ e: d, x, stem: d.stems[0], ending: x.end, trick: { kind: "suffix", suffix: s.t } });
        }
      }
    }
    return out;
  };

  // Words + attached endings, no spelling fallbacks.
  Engine.prototype.analyzeCore = function (w, depth) {
    depth = depth || 0;
    let res = this.analyzeBare(w).concat(this.analyzeComp(w)).map((r) => Object.assign(r, { enclitic: null }));
    for (const t of this.packTackons) {
      if (w.length > t.length + 1 && w.endsWith(t)) {
        for (const r of this.analyzeBare(w.slice(0, -t.length), t)) res.push(Object.assign(r, { enclitic: null, pack: t }));
      }
    }
    if (depth < 2) {
      for (const [t, m, ok] of ENCLITICS) {
        const minBase = ["que", "ne", "ue"].includes(t) ? 2 : 1;
        if (w.length >= t.length + minBase && w.endsWith(t)) {
          const base = w.slice(0, -t.length);
          let sub = this.analyzeCore(base, depth + 1).filter((r) => !r.enclitic || depth === 0);
          // a word that only exists with this ending (idem = i + dem, uterque = uter + que) is the
          // word itself, not the word plus an enclitic
          for (const r of this.analyzeBare(base, null, t)) if (r.e && r.e.needs === t) res.push(Object.assign(r, { enclitic: null }));
          sub = sub.filter(ok);
          for (const r0 of sub) {
            const r = Object.assign({}, r0);
            r.enclitic = { text: t, meaning: m, inner: r0.enclitic || null };
            res.push(r);
          }
        }
      }
    }
    return res;
  };

  // Spelling rules ported from Whitaker's WORDS (TRICKS, syncope, prefix assimilation)
  const ANY_TRICKS = [["ae", "e"], ["bul", "bol"], ["bol", "bul"], ["cl", "cul"], ["cu", "quu"], ["quu", "cu"], ["f", "ph"], ["ph", "f"], ["h", ""], ["oe", "e"], ["uul", "uol"], ["uol", "uul"], ["md", "nd"], ["mpt", "mt"], ["mps", "ms"]];
  const START_TRICKS = [
    ["adgn", "agn"], ["agn", "adgn"], ["adsc", "asc"], ["asc", "adsc"], ["adsp", "asp"], ["asp", "adsp"], ["arqu", "arcu"], ["ae", "e"], ["al", "hal"], ["am", "ham"], ["ar", "har"], ["aur", "or"],
    ["dampn", "damn"], ["dir", "disr"], ["dir", "der"], ["del", "dil"], ["ecf", "eff"], ["ecs", "exs"], ["es", "ess"], ["ess", "es"], ["ex", "exs"], ["eid", "id"], ["el", "hel"], ["e", "ae"],
    ["faen", "fen"], ["fen", "faen"], ["faen", "foen"], ["fed", "foed"], ["foed", "fed"], ["fet", "foet"], ["foet", "fet"], ["f", "ph"], ["gna", "na"], ["har", "ar"], ["hal", "al"], ["ham", "am"], ["hel", "el"], ["hol", "ol"], ["hum", "um"],
    ["k", "c"], ["c", "k"], ["lub", "lib"], ["lib", "lub"], ["mani", "manu"], ["na", "gna"], ["nihil", "nil"], ["nil", "nihil"], ["obt", "opt"], ["opt", "obt"], ["obs", "ops"], ["ops", "obs"], ["ol", "hol"], ["opp", "op"], ["or", "aur"],
    ["ph", "f"], ["pre", "prae"], ["prae", "pre"], ["subsc", "susc"], ["susc", "subsc"], ["subsp", "susp"], ["susp", "subsp"], ["subc", "susc"], ["succ", "susc"], ["subt", "supt"], ["subt", "sust"], ["sust", "subt"], ["supt", "subt"],
    ["transu", "trau"], ["trau", "transu"], ["ul", "hul"], ["uol", "uul"], ["y", "i"], ["z", "di"],
    ["abs", "aps"], ["aps", "abs"], ["acq", "adq"], ["adq", "acq"], ["ante", "anti"], ["anti", "ante"], ["circum", "circun"], ["circun", "circum"], ["con", "com"], ["com", "con"], ["co", "com"], ["co", "con"], ["conl", "coll"], ["coll", "conl"],
    ["inb", "imb"], ["imb", "inb"], ["inp", "imp"], ["imp", "inp"], ["nun", "non"], ["quadri", "quadru"], ["quadru", "quadri"], ["se", "ce"], ["ce", "se"],
  ];
  const MEDIEVAL = [["col", "caul"], ["e", "ae"], ["o", "u"], ["i", "y"], ["ism", "sm"], ["isp", "sp"], ["ist", "st"], ["iz", "z"], ["esm", "sm"], ["esp", "sp"], ["est", "st"], ["ez", "z"], ["di", "z"], ["f", "ph"], ["is", "ix"], ["b", "p"], ["d", "t"], ["s", "x"], ["x", "s"], ["ci", "ti"], ["nt", "nct"], ["s", "ns"], ["ch", "c"], ["c", "ch"], ["th", "t"], ["t", "th"], ["ig", "ic"], ["ss", "s"], ["mn", "n"]];
  // prefixes that assimilate their last consonant: ad- (accedo), in- (illustro), ob- (oppono), sub- (succedo), con- (colligo)
  const SLURS = ["ad", "in", "ob", "sub", "con"];

  function subsAll(w, a, b) {
    const out = [];
    let i = w.indexOf(a);
    while (i !== -1) {
      out.push(w.slice(0, i) + b + w.slice(i + a.length));
      i = w.indexOf(a, i + 1);
    }
    return out;
  }
  function slurs(w) {
    const out = [];
    for (const p of SLURS) {
      const base = p.slice(0, -1);
      // assimilated: a + doubled consonant -> ad + consonant
      if (w.startsWith(base) && w.length > base.length + 2) {
        const c1 = w[base.length], c2 = w[base.length + 1];
        if (c1 === c2 && !"aeiou".includes(c1)) out.push(p + w.slice(base.length + 1));
      }
      // unassimilated -> assimilated: adsumo -> assumo
      if (w.startsWith(p) && w.length > p.length + 1 && !"aeiou".includes(w[p.length])) out.push(base + w[p.length] + w.slice(p.length));
    }
    return out;
  }
  function syncopes(w) {
    const out = [];
    for (let i = 0; i < w.length - 1; i++) {
      if (w.slice(i, i + 2) === "ii") out.push(w.slice(0, i + 1) + "u" + w.slice(i + 1)); // abiit -> abiuit
      if (w.slice(i, i + 3) === "ier") out.push(w.slice(0, i + 1) + "u" + w.slice(i + 1)); // audierunt -> audiuerunt
      const two = w.slice(i, i + 2);
      if (["as", "es", "is", "os"].includes(two)) out.push(w.slice(0, i + 1) + "ui" + w.slice(i + 1)); // audisset -> audiuisset, nosti -> nouisti
      if (["ar", "er", "or"].includes(two)) out.push(w.slice(0, i + 1) + "ue" + w.slice(i + 1)); // amarunt -> amauerunt
      if ((w[i] === "s" || w[i] === "x") && w[i + 1] === "t") out.push(w.slice(0, i + 1) + "is" + w.slice(i + 1)); // dixti -> dixisti
    }
    return out;
  }
  const isPerfSys = (r) => r.x && r.x.pos === "V" && ["PERF", "PLUP", "FUTP"].includes(r.x.a.tense);

  Engine.prototype.fallback = function (w) {
    const tryList = (cands, tag, filter) => {
      const out = [];
      const seen = new Set();
      for (const c of cands) {
        if (c === w || seen.has(c) || c.length < 2) continue;
        seen.add(c);
        let rs = this.analyzeCore(c);
        if (filter) rs = rs.filter(filter);
        for (const r of rs) out.push(Object.assign(r, { trick: { kind: tag, form: c } }));
      }
      return out;
    };
    let r = tryList(syncopes(w), "syncope", isPerfSys);
    if (r.length) return r;
    if (w.length < 4) return [];
    const dbl = [];
    for (let i = 1; i < w.length - 1; i++) {
      if ("aeiou".includes(w[i])) continue;
      if (w[i] === w[i + 1]) dbl.push(w.slice(0, i) + w.slice(i + 1)); // nummularius <- numularius
      else if ("aeiou".includes(w[i - 1]) && "aeiour".includes(w[i + 1])) dbl.push(w.slice(0, i + 1) + w[i] + w.slice(i + 1)); // reperit -> repperit
    }
    r = tryList(ANY_TRICKS.flatMap(([a, b]) => subsAll(w, a, b)).concat(dbl, w.endsWith("y") ? [] : subsAll(w, "y", "i")), "spelling"); // y for i: lacryma, hyems (no Latin word ends in y)
    if (r.length) return r;
    r = tryList(START_TRICKS.filter(([a]) => w.startsWith(a)).map(([a, b]) => b + w.slice(a.length)), "spelling");
    if (r.length) return r;
    r = tryList(slurs(w), "prefix");
    if (r.length) return r;
    // prefixes: super + gaudeo, re + aedifico
    for (const p of this.prefixes) {
      if (!w.startsWith(p.t) || w.length < p.t.length + 3) continue;
      if (p.conn && w[p.t.length] !== p.conn) continue;
      const rest = w.slice(p.t.length);
      const rs = this.analyzeCore(rest).filter((x) => p.from === "X" || (x.e && x.e.pos === p.from) || (x.u && x.u.pos === p.from));
      for (const x of rs) r.push(Object.assign(x, { trick: { kind: "prefixed", prefix: p.t, mean: p.mean, rest } }));
    }
    if (r.length) return r;
    r = this.analyzeSuffix(w);
    if (r.length) return r;
    r = tryList(MEDIEVAL.flatMap(([a, b]) => subsAll(w, a, b)), "medieval");
    if (r.length) return r;
    // two words written as one: te + ipsum, unum + quemque
    for (let i = 2; i <= w.length - 2; i++) {
      const A = this.analyzeCore(w.slice(0, i)).filter((x) => (x.e && ["PRON", "NUM", "ADJ", "PACK"].includes(x.e.pos)) || (x.u && x.u.pos === "PRON"));
      if (!A.length) continue;
      const aNum = A.some((x) => x.e && x.e.pos === "NUM");
      const B = this.analyzeCore(w.slice(i)).filter((x) => (x.e && (x.e.pos === "PRON" || x.e.pos === "PACK" || (aNum && x.e.pos === "NUM"))) || (x.u && x.u.pos === "PRON"));
      if (!B.length) continue;
      const parts = [w.slice(0, i), w.slice(i)];
      return A.concat(B).map((x) => Object.assign(x, { trick: { kind: "compound", parts } }));
    }
    return [];
  };

  // A Roman numeral printed in capitals (Psalmus David. XLVI., in III Metaphysicae): its value, or 0.
  // D and M begin too few numbers in these texts to outweigh the abbreviations (D. T., M. Augustinus).
  const ROMAN = /^(?:C{1,4}|CD)?(?:XC|XL|IL|L?X{0,4})(?:IX|IV|V?I{0,4})$/;
  const DIGIT = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500 };
  function romanValue(input) {
    const t = String(input).replace(/[^\p{L}]+$/u, "");
    if (!t || !ROMAN.test(t)) return 0;
    return [...t].reduce((n, c, i) => n + (DIGIT[c] < (DIGIT[t[i + 1]] || 0) ? -DIGIT[c] : DIGIT[c]), 0);
  }

  Engine.prototype.analyze = function (input) {
    const w = norm(input);
    if (!w) return [];
    const value = romanValue(input);
    if (value) {
      const orig = String(input).replace(/[^\p{L}]+$/u, "");
      const u = { id: "roman" + value, form: w, orig, pos: "NUM", a: { case: "X", num: "X", gender: "X", sort: "CARD" }, f: flagsObj("XXXAX"), mean: `${value}; the number ${value} in Roman numerals;` };
      return [{ u, score: 100 }];
    }
    let res = this.analyzeCore(w);
    // a Bible name is only itself: no misspelling, prefix or suffix of one (Ahicam is not from Ahias)
    if (!res.length) {
      this.noNames = true;
      try { res = this.fallback(w); } finally { this.noNames = false; }
    }
    // Whitaker lists some deponents twice: as an active verb (domino) and as a deponent (dominor) with
    // the same meaning, so the passive forms of the active line (dominabitur "he will be ruled") may
    // really be the deponent's ("he will rule"). Where the deponent line is the commoner one (or a
    // correction ranks it, tools/corrections.json), it takes those forms; else the passive stays
    // (punitur "is punished"), and the deponent is dropped as a duplicate below.
    const depKey = (r) => r.e.stems[0] + "|" + JSON.stringify(r.x.a);
    const isV = (r) => r.e && r.e.pos === "V" && r.x && r.x.pos === "V" && r.x.a.voice === "PASSIVE" && !(r.x.a.mood === "IMP" && r.x.a.tense === "FUT") && !r.u; // (dominator is the ruler, not "rule!")
    const deps = new Map();
    for (const r of res) if (isV(r) && r.e.a.kind === "DEP") deps.set(depKey(r), r.e);
    if (deps.size) {
      res = res.filter((r) => {
        if (!isV(r) || r.e.a.kind === "DEP" || r.e.a.kind === "SEMIDEP") return true;
        const d = deps.get(depKey(r));
        return !(d && (this.rank[d.id] > 0 || (FREQ_RANK[d.f.freq] || 0) > (FREQ_RANK[r.e.f.freq] || 0)));
      });
    }
    // score + dedupe
    const seen = new Set();
    res = res.filter((r) => {
      const k = r.u
        ? "u" + r.u.id + (r.enclitic ? r.enclitic.text : "")
        : (r.e.mean + "|" + r.e.pos + "|" + (r.x ? r.x.pos + JSON.stringify(r.x.a) : JSON.stringify(r.direct)) + "|" + (r.enclitic ? r.enclitic.text : "") + "|" + (r.trick ? r.trick.form || "" : ""));
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    res = res.concat(gerunds(res));
    for (const r of res) r.score = this.score(r);
    if (/e$/.test(w)) adverbInE(res);
    this.stepBack(w, res);
    this.capitals(input, res);
    res.sort((a, b) => b.score - a.score);
    return res;
  };
  // Readings a reader does not need offered next to the likely one:
  // - a word tools/corrections.json says yields to another of the same form (populus: "the people",
  //   not "the poplar tree"). Only this form is lowered; the word's other forms keep their score.
  // - a word plus -que, -ne... where the form is a common word of its own (domine "O Lord!", not
  //   "of the house?"; atque "and", not "and but").
  Engine.prototype.stepBack = function (w, res) {
    // crevitque is nothing but crevit + -que, so its readings step back as crevit's do
    const end = res.length && res[0].enclitic ? res[0].enclitic.text : "";
    const split = ["que", "ne", "ue"].includes(end) && res.every((r) => r.enclitic && r.enclitic.text === end && !r.enclitic.inner);
    const base = split ? w.slice(0, -end.length) : w;
    const plain = res.filter((r) => (split || !r.enclitic) && !r.trick && !(r.x && r.x.pos === "SUPINE"));
    const has = new Set(plain.filter((r) => r.e).map((r) => r.e.id));
    const start = new Map(res.map((r) => [r, r.score]));
    // (measured against the likely word in the same case where it has one, so that cælum "chisel" stays out of reach
    // of "heaven" as an object too, not only as a subject, which scores higher)
    const best = (ids, x) => {
      const likely = plain.filter((r) => r.e && ids.includes(r.e.id));
      const same = x && x.a.case ? likely.filter((r) => r.x && r.x.a.case === x.a.case) : [];
      return Math.max(...(same.length ? same : likely).map((r) => start.get(r)));
    };
    const own = !split && plain.some((r) => r.score >= 62);
    for (const r of res) {
      if (r.enclitic) {
        if (own && ["que", "ne", "ue", "cumque"].includes(r.enclitic.text)) r.score -= 20;
      }
      if (!r.e) continue;
      for (const [to, forms, by] of this.yields[r.e.id] || []) {
        // a reading with an ending split off (sua + -ve) steps back only where the whole word is named
        // (suavis, undecumque), or where it can be nothing else (crevitque)
        if ((forms.length || (r.enclitic && !split)) && !forms.includes(w) && !forms.includes(base)) continue;
        if (to.length && !to.some((id) => has.has(id))) continue;
        r.back = true; // tools/tags/refresh.js drops a context tag that names it
        r.score = by ? r.score - by : to.length ? Math.min(r.score, best(to, r.x) - 30) : r.score - 40;
      }
    }
  };
  // A capital tells a name from a common word of the same form: "Core" is Core, "Levi" is Levi, but
  // "levi" is "light", "gallus" the cock and not the Gaul. A marked Bible name (tools/corrections.json,
  // "names") goes ahead of every other reading of a capitalized word. Other capitalized entries only
  // step back when the word is lower-case, as any word may be capitalized to open a sentence.
  Engine.prototype.capitals = function (input, res) {
    const top = (list) => Math.max(...list.map((r) => r.score));
    const names = res.filter((r) => r.e && this.names.has(r.e.id));
    const rest = res.filter((r) => !names.includes(r));
    if (/^[^\p{L}]*\p{Lu}/u.test(input)) {
      if (!names.length || !rest.length) return;
      const up = top(rest) + 1 - top(names);
      if (up > 0) for (const r of names) r.score += up;
      return;
    }
    const proper = res.filter((r) => r.e && (r.e.pos === "N" || r.e.pos === "ADJ") && /^[A-Z]/.test(r.e.stems[0]) && !this.preferred.has(r.e.id));
    if (proper.length < res.length) for (const r of proper) { r.score -= 40; r.back = true; }
  };
  // The gerund (movendo "by moving", essendi "of being") is spelled like the neuter singular of the
  // gerundive, which is all Whitaker lists; each such reading gets a gerund twin (x.a.gerund).
  // Its nominative is the infinitive, so it has none.
  function gerunds(res) {
    const out = [];
    for (const r of res) {
      const x = r.x;
      if (!x || x.pos !== "VPAR" || x.a.tense !== "FUT" || x.a.voice !== "PASSIVE" || x.a.num !== "S") continue;
      if (!["GEN", "DAT", "ACC", "ABL"].includes(x.a.case) || !["N", "X"].includes(x.a.gender)) continue;
      if (!/nd[io]$|ndum$/.test((r.stem || "") + (r.ending || ""))) continue;
      out.push(Object.assign({}, r, { x: Object.assign({}, x, { a: Object.assign({}, x.a, { gender: "N", gerund: true }) }) }));
    }
    return out;
  }

  // An adverb in -e spelled like a vocative in -e (directe, recte, publice, male) is almost always
  // the adverb: a vocative singular is rare in prose, and the adjective's ("O straight one!") or a
  // noun's (malus "mast") used to outrank it; so do superlatives (optime "best", maxime). Words
  // with no such adverb are left alone (Domine).
  function adverbInE(res) {
    const isVoc = (r) => r.x && ["N", "ADJ", "VPAR"].includes(r.x.pos) && r.x.a.case === "VOC" && r.x.a.num === "S" && !r.enclitic;
    if (!res.some(isVoc)) return;
    const adv = res.filter((r) => r.direct && r.e && r.e.pos === "ADV" && !r.enclitic && !r.trick);
    if (!adv.length) return;
    // The adverb takes the place the vocative had, ahead of what only tied with it: the adjective's
    // frequency is the better guide, as Whitaker rates many of these adverbs rarer than they are.
    // Then the vocatives drop below it.
    const top = Math.max(...res.filter(isVoc).map((r) => r.score));
    for (const r of adv) r.score = Math.max(r.score, top + 0.5);
    for (const r of res) if (isVoc(r)) r.score -= 40;
  }

  Engine.prototype.score = function (r) {
    const f = r.u ? r.u.f : r.e.f;
    let s = (FREQ_RANK[f.freq] || 1) * 10;
    if (r.x) s += (FREQ_RANK[r.x.freq] || 1) * 3 + (r.x.age === "X" ? 2 : 0);
    if (r.direct) s += 18;
    // a bonus set in tools/corrections.json ("rank"), for a word that must win a tie it loses on
    // frequency alone: utrum "whether" against the neuter of uter "which of two"
    if (r.e && this.rank[r.e.id] && !r.enclitic) s += this.rank[r.e.id];
    // A noun's own dictionary form (nominative singular) is almost always what the reader means:
    // patientia = "patience", not the neuter plural of the participle patiens.
    if (r.x && r.x.pos === "N" && r.x.a.case === "NOM" && r.x.a.num === "S" && !r.enclitic && r.x.age === "X") s += 15; // not an archaic one (inimicos = inimicus)
    // Iudaei: a people is named in the plural ("the Jews") more than one of them in the genitive
    if (r.x && r.x.pos === "N" && r.e && r.e.a.kind === "G" && r.x.a.num === "P") s += 1;
    // qua: the relative ("by which") before the indefinite of si qua ("any")
    if (r.x && r.x.pos === "PRON" && r.x.end === "a" && r.x.a.num === "S" && r.e && r.e.stems[0] === "qu" && r.e.pos === "PRON" && !r.pack && r.e.a.kind !== "REL") s -= 6;
    // quae, neuter plural: the relative (mandata quae præcipio, "which") before the indefinite of si quae ("any things")
    if (r.x && r.x.pos === "PRON" && r.x.end === "ae" && r.x.a.gender === "N" && r.x.a.num === "P" && r.e && r.e.stems[0] === "qu" && !r.pack && r.e.a.kind !== "REL") s -= 3;
    // Ieremiæ, Tobiæ: "of Jeremias" far more than "to/for Jeremias"
    if (r.x && r.x.pos === "N" && r.x.a.case === "DAT" && r.x.a.num === "S" && r.x.end === "ae" && this.names.has(r.e.id)) s -= 0.5;
    // and one person has no plural: Ionæ is "of Jonas", not a nominative plural
    if (r.x && r.x.pos === "N" && r.x.a.num === "P" && r.e.a.kind === "P" && this.names.has(r.e.id)) s -= 2;
    // a plural is hardly ever a locative (Iudaeis "to the Jews", not "at/in")
    if (r.x && r.x.a.case === "LOC" && r.x.a.num === "P") s -= 5;
    // the supine is rare, and always spelled like the far commoner participle or a noun (factum, conspectu)
    if (r.x && r.x.pos === "SUPINE") s -= 25;
    // a lone -ndo/-ndi is more often the gerund; -ndum more often the gerundive (dicendum est)
    // (the ablative, "by ___ing", before the rarer dative)
    if (r.x && r.x.pos === "VPAR") s -= !r.x.a.gerund ? 3 : { ABL: 0.5, GEN: 1, DAT: 1.5 }[r.x.a.case] || 4;
    // Finite forms of esse are among the commonest words in Latin and must beat the bonus above
    // when they collide with a noun: sitis = "you may be", not "thirst".
    if (r.e && r.e.pos === "V" && r.e.a.kind === "TO_BE" && r.x && r.x.pos === "V") s += 10;
    // -re is far more often the infinitive than the rarer 2nd-singular passive in -re (= -ris):
    // dicere = "to say", not "you will be said"
    if (r.x && r.x.pos === "V" && r.x.a.mood === "INF" && r.x.a.tense === "PRES") s += 2;
    // quis, aliquis, quisquam: the nominative singular. Whitaker also lists them as an old short form
    // of dative/ablative plural (quis = quibus), which is far rarer.
    if (r.x && r.x.pos === "PRON" && r.x.end === "is" && (r.x.a.case === "DAT" || r.x.a.case === "ABL") && r.x.a.num === "P" && r.e && /^(qu|aliqu|[a-z]*qu)$/.test(r.e.stems[0] || "")) s -= 6;
    // isti: "these" before the dative "to this" (102 of 124 Vulgate verses)
    if (r.x && r.e && r.e.stems[0] === "ist" && r.x.end === "i" && r.x.a.case === "DAT") s -= 1;
    if (r.u) s += 20;
    if ("FGH".includes(f.age)) s -= 15; // medieval / scholarly / modern
    if ("AB".includes(f.age)) s -= 5;
    if (r.enclitic) s -= ["que", "ne", "ue"].includes(r.enclitic.text) ? 12 : 4;
    if (r.trick) s -= r.trick.kind === "syncope" ? 2 : r.trick.kind === "medieval" ? 10 : 6;
    if (r.pack) s += 5;
    return s;
  };

  // ---------- Generation (for dictionary forms and tables) ----------
  const adjRank = (x) => (FREQ_RANK[x.freq] || 0) - (x.age === "X" ? 0 : 1.5);
  Engine.prototype.inflFor = function (e, pred) {
    // all inflections that match entry e and predicate, best first
    if (!e._infl) {
      const packMode = e.pos === "PACK";
      e._infl = this.infl.filter((x) => {
        if (!this.matches(e, x, packMode)) return false;
        const st = this.keyStem(e, x.key);
        return st !== null;
      });
    }
    return e._infl
      .filter(pred)
      .sort((a, b) => adjRank(b) - adjRank(a) || (e.prefer ? e.prefer(b) - e.prefer(a) : 0) || (e.varWeight ? (e.varWeight[b.a.var] || 0) - (e.varWeight[a.a.var] || 0) : 0));
  };
  Engine.prototype.keyStem = function (e, key) {
    let st;
    if (e.pos === "ADJ" && (e.a.comp === "COMP" || e.a.comp === "SUPER")) st = key === (e.a.comp === "COMP" ? 3 : 4) ? e.stems[0] : null;
    else if (e.pos === "NUM" && e.a.sort !== "X") st = key === (SORT_KEY[e.a.sort] || 1) ? e.stems[0] : null;
    else st = e.stems[key - 1];
    if (st === undefined || st === null || st === "zzz") return null;
    if (st === "" && !(e.a.kind === "TO_BE" && key === 2)) return null;
    return st;
  };
  Engine.prototype.forms = function (e, pred, max) {
    const xs = this.inflFor(e, pred);
    const out = [];
    const top = xs.length ? adjRank(xs[0]) : 0;
    for (const x of xs) {
      if (adjRank(x) < top) break;
      const f = this.keyStem(e, x.key) + x.end;
      if (!out.includes(f)) out.push(f);
      if (out.length >= (max || 2)) break;
    }
    return out;
  };
  Engine.prototype.formsSplit = function (e, pred, max) {
    const xs = this.inflFor(e, pred);
    const out = [];
    const top = xs.length ? adjRank(xs[0]) : 0;
    for (const x of xs) {
      if (adjRank(x) < top) break;
      const s = this.keyStem(e, x.key);
      if (!out.some((o) => o.s + o.e === s + x.end)) out.push({ s, e: x.end, x });
      if (out.length >= (max || 2)) break;
    }
    return out;
  };
  const eq = (o) => (x) => Object.keys(o).every((k) => (k === "pos" ? x.pos === o.pos : x.a[k] === o[k]));
  Engine.prototype.form1 = function (e, o) {
    const f = this.forms(e, eq(o), 1);
    return f[0] || null;
  };

  // the part of speech a headword's note starts with, so every popup says what kind of word it is
  const POS_WORD = { N: "noun", V: "verb", ADJ: "adjective", PRON: "pronoun", PACK: "pronoun", NUM: "number", ADV: "adverb", PREP: "preposition", CONJ: "conjunction", INTERJ: "interjection" };
  // forms (nouns, adjectives, verbs and pronouns with more than one): each form in text, with what it is, so
  // a reader can be told (english.js headForms): x, its row in the endings table, or genders, the ones it is for
  const byGender = (parts) => {
    const out = [];
    for (const p of parts) {
      const same = out.find((o) => o.text === p.text);
      if (same) same.genders.push(p.g); else out.push({ text: p.text, genders: [p.g] });
    }
    return out;
  };
  const joined = (forms) => forms.map((f) => f.text).join(", ");
  // "noun, masculine, 2nd declension"
  const nounNote = (e) => {
    const gender = { M: "masculine", F: "feminine", N: "neuter", C: "masculine or feminine", X: "" }[e.a.gender] || "";
    const decl = { 1: "1st declension", 2: "2nd declension", 3: "3rd declension", 4: "4th declension", 5: "5th declension", 9: "indeclinable" }[e.a.which] || "";
    return ["noun", gender, decl].filter(Boolean).join(", ");
  };
  // Some suffixes come in two halves, one for the nominative (privat-io) and one for every other case
  // (privat-ion-is). A built noun's dictionary forms need both.
  const OBLIQUE = { io: "ion", sio: "sion", tio: "tion", itas: "itat", etas: "etat", tas: "tat", tus: "tut", udo: "udin", do: "don", go: "gon", men: "min", ifex: "ific", rix: "ric" };
  const NOMINATIVE = Object.fromEntries(Object.entries(OBLIQUE).map(([a, b]) => [b, a]));
  // a built noun's nominative and genitive singular, as rows like gx's below, and its nominative's suffix
  Engine.prototype.derivedNoun = function (e) {
    const { from, suffix: s } = e.derived, t = NOMINATIVE[s.t] || s.t;
    const row = (kase, text) => ({ text, x: { pos: "N", a: { which: e.a.which, var: e.a.var, case: kase, num: "S", gender: e.a.gender } } });
    if (OBLIQUE[t]) {
      const base = from.stems[s.fromKey - 1];
      return { t, forms: [row("NOM", base + t), row("GEN", base + OBLIQUE[t] + "is")] };
    }
    // one stem and the usual endings: motor, motoris
    const forms = ["NOM", "GEN"].map((kase) => { const f = this.form1(e, { pos: "N", case: kase, num: "S" }); return f && row(kase, f); });
    return { t, forms: forms.every(Boolean) ? forms : [] };
  };
  Engine.prototype.dictionaryForm = function (e, x) {
    if (e.derived) {
      const g0 = (o) => this.form1(e, o);
      const nom = g0({ pos: e.pos, case: "NOM", num: "S" }) || g0({ pos: e.pos, case: "NOM", num: "S", gender: "M" });
      const base = nom || e.stems[0];
      const built = (t) => "formed from " + this.dictionaryForm(e.derived.from).text + " + -" + t;
      const noun = e.pos === "N" ? this.derivedNoun(e) : null;
      // sig: what the context tags call this word (tags.js), which stays as the tags files have it
      if (noun && noun.forms.length) return { text: joined(noun.forms), forms: noun.forms, sig: base, note: [nounNote(e), built(noun.t)].join(", ") };
      return { text: base, note: (POS_WORD[e.pos] ? POS_WORD[e.pos] + ", " : "") + built(e.derived.suffix.t) };
    }
    const g = (o) => this.form1(e, o);
    const gx = (o) => { const f = this.formsSplit(e, eq(o), 1)[0]; return f ? { text: f.s + f.e, x: f.x } : null; };
    const parts = [];
    switch (e.pos) {
      case "N": {
        const nom = gx({ pos: "N", case: "NOM", num: "S" }) || gx({ pos: "N", case: "NOM", num: "P" }) || gx({ pos: "N", case: "X", num: "X" }); // an indeclinable noun (fas, esse) has one form for every case
        const gen = gx({ pos: "N", case: "GEN", num: "S" }) || gx({ pos: "N", case: "GEN", num: "P" });
        if (nom) parts.push(nom);
        if (gen && e.a.which !== "9") parts.push(gen);
        return { text: joined(parts), forms: parts, note: nounNote(e) };
      }
      case "ADJ": {
        const c = e.a.comp === "X" ? "POS" : e.a.comp;
        for (const gd of ["M", "F", "N"]) {
          const f = g({ pos: "ADJ", case: "NOM", num: "S", gender: gd, comp: c }) || g({ pos: "ADJ", case: "NOM", num: "S", gender: "X", comp: c }) || g({ pos: "ADJ", case: "NOM", num: "S", gender: "C", comp: c });
          if (f) parts.push({ text: f, g: gd });
        }
        if (parts.length === 3 && parts[0].text === parts[1].text && parts[1].text === parts[2].text) {
          const gen = gx({ pos: "ADJ", case: "GEN", num: "S", comp: c }) || gx({ pos: "ADJ", case: "GEN", num: "S", gender: "X", comp: c });
          const forms = byGender(parts).concat(gen || []);
          return { text: joined(forms), forms, note: "adjective" };
        }
        // uterque, plerusque: an entry that only occurs with its -que shows it in every form
        const forms = byGender(parts);
        if (e.needs) forms.forEach((p) => (p.text += e.needs));
        return { text: joined(forms) || e.stems[0], forms, note: "adjective" };
      }
      case "V": {
        const dep = e.a.kind === "DEP";
        const voice = dep ? "PASSIVE" : "ACTIVE";
        const p1 = gx({ pos: "V", tense: "PRES", voice, mood: "IND", person: "1", num: "S" }) || gx({ pos: "V", tense: "PRES", voice, mood: "IND", person: "3", num: "S" });
        const inf = gx({ pos: "V", tense: "PRES", voice, mood: "INF" });
        const perf = dep ? null : gx({ pos: "V", tense: "PERF", voice: "ACTIVE", mood: "IND", person: "1", num: "S" }) || gx({ pos: "V", tense: "PERF", voice: "ACTIVE", mood: "IND", person: "3", num: "S" });
        let ppp = gx({ pos: "VPAR", tense: "PERF", voice: "PASSIVE", case: "NOM", num: "S", gender: "M" }) || gx({ pos: "VPAR", tense: "PERF", voice: "PASSIVE", case: "NOM", num: "S", gender: "X" });
        if (e.a.kind === "TO_BE" || (!ppp && e.stems[3] && e.stems[3] !== "zzz")) ppp = gx({ pos: "VPAR", tense: "FUT", voice: "ACTIVE", case: "NOM", num: "S", gender: "M" }) || ppp;
        [p1, inf, perf, dep && ppp ? { text: ppp.text + " sum", x: ppp.x } : ppp].forEach((f) => f && parts.push(f));
        if (e.a.kind === "TO_BE" && e.stems[0] === "s") return { text: "sum, esse, fui, futurus", forms: parts, note: "irregular verb" };
        // Whitaker files the 4th conjugation (audio, audire) under the 3rd, as its variant 4
        const conj = e.a.which === "3" && e.a.var === "4" ? "4th conjugation" : { 1: "1st conjugation", 2: "2nd conjugation", 3: "3rd conjugation", 4: "4th conjugation", 5: "irregular", 6: "irregular", 7: "irregular", 8: "irregular", 9: "" }[e.a.which] || "";
        const kind = { DEP: "deponent", SEMIDEP: "semi-deponent", IMPERS: "impersonal", INTRANS: "intransitive", TRANS: "transitive", TO_BEING: "compound of esse", PERFDEF: "perfect forms only" }[e.a.kind];
        return { text: joined(parts) || e.stems[0], forms: parts, note: ["verb", conj, kind].filter(Boolean).join(", ") };
      }
      case "PRON":
      case "PACK": {
        if (e.isFamily) {
          const nom = (gd) => this.forms(e, (y) => y.pos === "PRON" && y.a.case === "NOM" && y.a.num === "S" && (y.a.gender === gd || (gd === "M" && y.a.gender === "C")), 2);
          const forms = byGender(["M", "F", "N"].map((gd) => ({ text: nom(gd).join(" / "), g: gd })).filter((p) => p.text));
          return { text: joined(forms) || e.stems[0], forms, note: "pronoun" };
        }
        const t = e.tackon || "", names = [];
        for (const num of ["S", "P"]) {
          for (const gd of ["M", "F", "N"]) {
            const f = g({ pos: "PRON", case: "NOM", num, gender: gd }) || (gd === "M" ? g({ pos: "PRON", case: "NOM", num, gender: "C" }) || g({ pos: "PRON", case: "NOM", num, gender: "X" }) : null);
            if (f) parts.push({ text: f + t, g: gd });
          }
          if (parts.length) break;
        }
        if (!parts.length && e.pos === "PACK") {
          // pack entries share the qui/quis paradigm: show its nominatives
          const st = e.stems[0];
          for (const end of ["is", "i", "ae", "id", "od"]) if (this.infl.some((y) => y.pos === "PRON" && y.a.which === e.a.which && y.a.case === "NOM" && y.a.num === "S" && y.end === end && y.key === 1)) names.push(st + end + t);
        }
        if (!parts.length) {
          const f = g({ pos: "PRON", case: "ACC", num: "S" }) || g({ pos: "PRON", case: "ACC", num: "P" }) || g({ pos: "PRON", case: "ACC" });
          if (f && !names.length) names.push(f + t);
        }
        const forms = byGender(parts);
        if (e.needs) forms.forEach((p) => (p.text += e.needs));
        return { text: joined(forms) || names.map((p) => p + (e.needs || "")).join(", ") || e.stems[0] + t, forms, note: "pronoun" };
      }
      case "NUM": {
        const s = e.a.sort === "X" ? (x && x.a && x.a.sort) || "CARD" : e.a.sort;
        const f = g({ pos: "NUM", case: "NOM", sort: s, gender: "M" }) || g({ pos: "NUM", case: "NOM", sort: s, gender: "X" }) || g({ pos: "NUM", case: "NOM", sort: s }) || e.stems[0];
        return { text: f, note: { CARD: "number", ORD: "ordinal number", DIST: "distributive number", ADVERB: "number adverb" }[s] + (e.a.value && e.a.value !== "0" ? " (" + e.a.value + ")" : "") };
      }
      case "ADV":
        return { text: e.stems.filter((s) => s && s !== "zzz").join(", "), note: "adverb" };
      case "PREP":
        return { text: e.stems[0], note: "preposition + " + ({ ACC: "accusative", ABL: "ablative", GEN: "genitive" }[e.a.case] || e.a.case) };
      case "CONJ":
        return { text: e.stems[0], note: "conjunction" };
      case "INTERJ":
        return { text: e.stems[0], note: "interjection" };
    }
    return { text: e.stems[0], note: "" };
  };

  // volo, nolo and malo: "you want" and "he wants" are whole words, not a stem and an ending, so the endings
  // list has none. In the order: you, he/she/it, you all.
  const WHOLE = { vol: ["vis", "vult", "vultis"], nol: ["non vis", "non vult", "non vultis"], mal: ["mavis", "mavult", "mavultis"] };
  Engine.prototype.table = function (e) {
    const f = (o) => this.formsSplit(e, eq(o), 2);
    const none = (v) => !v || !v.length;
    if (e.pos === "N") {
      const cases = ["NOM", "GEN", "DAT", "ACC", "ABL", "VOC", "LOC"];
      const rows = cases
        .map((c) => [c, this.formsSplit(e, eq({ pos: "N", case: c, num: "S" }), 1), this.formsSplit(e, eq({ pos: "N", case: c, num: "P" }), 1)])
        .filter((r) => r[0] !== "LOC" || (locOk(e) && (!none(r[1]) || !none(r[2]))));
      return [{ title: "Declension", cols: ["", "Singular", "Plural"], rows }];
    }
    if (e.pos === "ADJ" || e.pos === "PRON" || e.pos === "PACK" || e.pos === "NUM") {
      const pos = e.pos === "PACK" ? "PRON" : e.pos;
      const t = e.tackon || "";
      const extra = e.pos === "ADJ" ? { comp: e.a.comp === "X" ? "POS" : e.a.comp } : e.pos === "NUM" ? { sort: e.a.sort === "X" ? "CARD" : e.a.sort } : {};
      const cell = (c, n, g) => {
        const mx = e.isFamily ? 2 : 1;
        let r = this.formsSplit(e, eq(Object.assign({ pos, case: c, num: n, gender: g }, extra)), mx);
        if (e.isFamily && g !== "N") r = r.concat(this.formsSplit(e, eq(Object.assign({ pos, case: c, num: n, gender: "C" }, extra)), mx)).filter((v, i, arr) => arr.findIndex((w) => w.s + w.e === v.s + v.e) === i).slice(0, mx);
        if (!r.length) r = this.formsSplit(e, eq(Object.assign({ pos, case: c, num: n, gender: g === "N" ? "N" : "C" }, extra)), mx);
        if (!r.length) r = this.formsSplit(e, eq(Object.assign({ pos, case: c, num: n, gender: "X" }, extra)), mx);
        return r.map((x) => Object.assign({ t }, x));
      };
      const out = [];
      for (const [n, label] of [["S", "Singular"], ["P", "Plural"]]) {
        const rows = ["NOM", "GEN", "DAT", "ACC", "ABL"].map((c) => [c, cell(c, n, "M"), cell(c, n, "F"), cell(c, n, "N")]);
        if (rows.some((r) => r.slice(1).some((v) => !none(v)))) out.push({ title: label, cols: ["", "Masc.", "Fem.", "Neut."], rows });
      }
      if (e.pos === "ADJ" && e.a.comp === "X") {
        const cm = this.formsSplit(e, eq({ pos: "ADJ", case: "NOM", num: "S", comp: "COMP" }), 3);
        const sp = this.formsSplit(e, eq({ pos: "ADJ", case: "NOM", num: "S", comp: "SUPER", gender: "M" }), 1);
        if (cm.length || sp.length) out.push({ title: "Comparison", cols: ["", "Form"], rows: [["more ___ (comparative)", cm], ["most / very ___ (superlative)", sp]] });
      }
      return out;
    }
    if (e.pos === "V") {
      const out = [];
      const persons = [["1", "S"], ["2", "S"], ["3", "S"], ["1", "P"], ["2", "P"], ["3", "P"]];
      const plabel = ["I", "you", "he/she/it", "we", "you all", "they"];
      const voices = e.a.kind === "DEP" ? ["PASSIVE"] : e.a.kind === "TO_BE" || e.a.kind === "TO_BEING" ? ["ACTIVE"] : ["ACTIVE", "PASSIVE"];
      const tn = { PRES: "Present", IMPF: "Imperfect", FUT: "Future", PERF: "Perfect", PLUP: "Pluperfect", FUTP: "Future perfect" };
      for (const mood of ["IND", "SUB"]) {
        for (const voice of voices) {
          let tenses = mood === "IND" ? ["PRES", "IMPF", "FUT", "PERF", "PLUP", "FUTP"] : ["PRES", "IMPF", "PERF", "PLUP"];
          if (voice === "PASSIVE") tenses = tenses.filter((t) => ["PRES", "IMPF", "FUT"].includes(t));
          if (e.a.kind === "SEMIDEP" && voice === "PASSIVE") continue;
          const cols = [""].concat(tenses.map((t) => tn[t]));
          const rows = persons.map(([p, n], i) => [plabel[i]].concat(tenses.map((t) => f({ pos: "V", tense: t, voice, mood, person: p, num: n }))));
          const whole = e.a.which === "6" && e.a.var === "2" && mood === "IND" && voice === "ACTIVE" && WHOLE[e.stems[0]];
          if (whole) [1, 2, 4].forEach((i, k) => (rows[i][tenses.indexOf("PRES") + 1] = [{ s: whole[k], e: "" }]));
          if (rows.every((r) => r.slice(1).every(none))) continue;
          const vlabel = e.a.kind === "DEP" ? "(passive form, active meaning)" : voices.length > 1 ? voice.toLowerCase() : "";
          out.push({ title: (mood === "IND" ? "Indicative" : "Subjunctive") + " " + vlabel, cols, rows });
        }
      }
      if (voices.includes("PASSIVE") && e.a.kind !== "DEP") {
        const ppp = f({ pos: "VPAR", tense: "PERF", voice: "PASSIVE", case: "NOM", num: "S", gender: "M" });
        if (!none(ppp)) out.push({ title: "Perfect passive (two words)", cols: ["", "Form"], rows: [["I have been / was ___", [Object.assign({ t: " sum" }, ppp[0])]], ["I had been ___", [Object.assign({ t: " eram" }, ppp[0])]]] });
      }
      const v0 = voices[0];
      // volo and malo have no commands (noli, "don't", is real)
      const imp = e.a.which === "6" && e.a.var === "2" && e.stems[0] !== "nol" ? [] : [
        ["command to you", f({ pos: "V", tense: "PRES", voice: v0, mood: "IMP", person: "2", num: "S" })],
        ["command to you all", f({ pos: "V", tense: "PRES", voice: v0, mood: "IMP", person: "2", num: "P" })],
      ];
      const inf = [
        ["present", f({ pos: "V", tense: "PRES", voice: v0, mood: "INF" })],
        ["perfect", f({ pos: "V", tense: "PERF", voice: "ACTIVE", mood: "INF" })],
        // possum has no "to be going to be able": the endings list would make the non-word "potfore"
        ["future", e.a.kind === "TO_BEING" && e.stems[1] === "pot" ? [] : f({ pos: "V", tense: "FUT", voice: "ACTIVE", mood: "INF" })],
      ];
      if (voices.length > 1) inf.splice(1, 0, ["present passive", f({ pos: "V", tense: "PRES", voice: "PASSIVE", mood: "INF" })]);
      const par = [
        ["present (…ing)", f({ pos: "VPAR", tense: "PRES", voice: "ACTIVE", case: "NOM", num: "S", gender: "X" })],
        ["perfect (having been …ed)", f({ pos: "VPAR", tense: "PERF", voice: "PASSIVE", case: "NOM", num: "S", gender: "M" })],
        ["future (about to …)", f({ pos: "VPAR", tense: "FUT", voice: "ACTIVE", case: "NOM", num: "S", gender: "M" })],
        ["gerundive (to be …ed)", f({ pos: "VPAR", tense: "FUT", voice: "PASSIVE", case: "NOM", num: "S", gender: "M" })],
      ];
      const other = imp.concat(inf.map((r) => ["infinitive, " + r[0], r[1]]), par.map((r) => ["participle, " + r[0], r[1]])).filter((r) => !none(r[1]));
      if (other.length) out.push({ title: "Commands, infinitives, participles", cols: ["", "Form"], rows: other });
      return out;
    }
    return [];
  };

  // ---------- "Did you mean" ----------
  const ALPHA = "abcdefghiklmnopqrstuxyz";
  const RULES = [
    ["e", "ae"], ["e", "oe"], ["ae", "e"], ["oe", "e"], ["f", "ph"], ["ph", "f"], ["t", "th"], ["th", "t"], ["c", "ch"], ["ch", "c"],
    ["i", "y"], ["y", "i"], ["k", "c"], ["w", "u"], ["cu", "qu"], ["qu", "cu"], ["z", "s"], ["ii", "i"], ["i", "ii"], ["uu", "u"],
    ["x", "cs"], ["cs", "x"], ["ks", "x"], ["mn", "n"], ["sh", "s"],
  ];
  function rewrites(w) {
    const out = new Set();
    for (const [a, b] of RULES) {
      let i = w.indexOf(a);
      while (i !== -1) {
        out.add(w.slice(0, i) + b + w.slice(i + a.length));
        i = w.indexOf(a, i + 1);
      }
    }
    // double <-> single consonants
    for (let i = 0; i < w.length; i++) {
      if (!"aeiouy".includes(w[i])) {
        if (w[i] === w[i + 1]) out.add(w.slice(0, i) + w.slice(i + 1));
        else out.add(w.slice(0, i + 1) + w[i] + w.slice(i + 1));
      }
    }
    out.delete(w);
    return out;
  }
  function edits1(w) {
    const out = new Set();
    for (let i = 0; i <= w.length; i++) {
      const L = w.slice(0, i), R = w.slice(i);
      if (R) out.add(L + R.slice(1));
      if (R.length > 1) out.add(L + R[1] + R[0] + R.slice(2));
      for (const c of ALPHA) {
        if (R) out.add(L + c + R.slice(1));
        out.add(L + c + R);
      }
    }
    out.delete(w);
    return out;
  }

  Engine.prototype.suggest = function (input, opts) {
    opts = opts || {};
    const w = norm(input);
    const max = opts.max || 6;
    const budget = opts.budgetMs || 700;
    const t0 = Date.now();
    const found = new Map(); // form -> {cost, best}
    const tryWord = (c, cost) => {
      if (c.length < 1 || found.has(c)) return;
      const r = this.analyzeCore(c).filter((x) => !x.enclitic);
      for (const x of r) x.score = this.score(x);
      r.sort((a, b) => b.score - a.score);
      if (!r.length) return;
      found.set(c, { form: c, cost, best: r[0], score: r[0].score - cost * 14 });
    };
    if (!w) return [];
    for (const c of rewrites(w)) tryWord(c, 0.5);
    const e1 = edits1(w);
    for (const c of e1) tryWord(c, 1);
    if (found.size < 3 && w.length >= 4) {
      outer: for (const c1 of [...rewrites(w), ...e1]) {
        for (const c of edits1(c1)) {
          if (c !== w) tryWord(c, 2);
          if (Date.now() - t0 > budget) break outer;
        }
      }
    }
    found.delete(w);
    const seen = new Set();
    return [...found.values()]
      .sort((a, b) => b.score - a.score)
      .filter((s) => {
        const k = s.best.u ? "u" + s.best.u.mean : this.dictionaryForm(s.best.e).text + "|" + s.best.e.pos;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, max);
  };

  // English -> Latin: search meanings
  Engine.prototype.searchEnglish = function (q, max) {
    const t = q.trim().toLowerCase();
    if (!t || t.length < 2) return [];
    const re = new RegExp("(^|[^a-z])" + t.replace(/[^a-z ]/g, "") + "([^a-z]|$)", "i");
    const out = [];
    for (const e of this.entries) {
      if (e.pos === "PACK") continue;
      const m = e.mean;
      if (!re.test(m)) continue;
      const first = m.split(/[;,]/)[0];
      let s = (FREQ_RANK[e.f.freq] || 1) * 10 + (re.test(first) ? 25 : 0) - ("FGH".includes(e.f.age) ? 15 : 0);
      out.push({ e, score: s });
    }
    out.sort((a, b) => b.score - a.score);
    const seen = new Set();
    return out.filter((r) => {
      const k = r.e.stems.join("|") + r.e.pos + r.e.mean;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, max || 25);
  };

  Engine.norm = norm;
  root.LatinEngine = Engine;
  if (typeof module !== "undefined") module.exports = Engine;
})(typeof window !== "undefined" ? window : globalThis);
