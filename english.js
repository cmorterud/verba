// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Plain-English explanations and rough literal translations for parsed Latin forms.
(function (root) {
  "use strict";

  // ---- English verb morphology ----
  const IRR = {}; // base -> [past, pastParticiple]
  `arise arose arisen|awake awoke awoken|be was been|bear bore borne|beat beat beaten|become became become|begin began begun|behold beheld beheld|bend bent bent|beseech besought besought|bet bet bet|bid bade bidden|bind bound bound|bite bit bitten|bleed bled bled|blow blew blown|break broke broken|breed bred bred|bring brought brought|build built built|rebuild rebuilt rebuilt|burn burned burned|burst burst burst|buy bought bought|cast cast cast|catch caught caught|choose chose chosen|cling clung clung|come came come|cost cost cost|creep crept crept|cut cut cut|deal dealt dealt|dig dug dug|do did done|draw drew drawn|drink drank drunk|drive drove driven|dwell dwelt dwelt|eat ate eaten|fall fell fallen|feed fed fed|feel felt felt|fight fought fought|find found found|flee fled fled|fling flung flung|fly flew flown|forbid forbade forbidden|forget forgot forgotten|forgive forgave forgiven|forsake forsook forsaken|freeze froze frozen|get got gotten|give gave given|go went gone|grind ground ground|grow grew grown|hang hung hung|have had had|hear heard heard|hew hewed hewn|hide hid hidden|hit hit hit|hold held held|hurt hurt hurt|keep kept kept|kneel knelt knelt|know knew known|lay laid laid|lead led led|lean leaned leaned|leap leapt leapt|learn learned learned|leave left left|lend lent lent|let let let|lie lay lain|light lit lit|lose lost lost|make made made|mean meant meant|meet met met|mistake mistook mistaken|overcome overcame overcome|pay paid paid|put put put|quit quit quit|read read read|rend rent rent|rid rid rid|ride rode ridden|ring rang rung|rise rose risen|run ran run|say said said|see saw seen|seek sought sought|sell sold sold|send sent sent|set set set|sew sewed sewn|shake shook shaken|shear sheared shorn|shed shed shed|shine shone shone|shoot shot shot|show showed shown|shrink shrank shrunk|shut shut shut|sing sang sung|sink sank sunk|sit sat sat|slay slew slain|sleep slept slept|slide slid slid|sling slung slung|smite smote smitten|sow sowed sown|speak spoke spoken|speed sped sped|spend spent spent|spill spilled spilled|spin spun spun|spit spat spat|split split split|spread spread spread|spring sprang sprung|stand stood stood|steal stole stolen|stick stuck stuck|sting stung stung|stink stank stunk|strew strewed strewn|stride strode stridden|strike struck struck|string strung strung|strive strove striven|swear swore sworn|sweep swept swept|swell swelled swollen|swim swam swum|swing swung swung|take took taken|teach taught taught|tear tore torn|tell told told|think thought thought|throw threw thrown|thrust thrust thrust|tread trod trodden|understand understood understood|undertake undertook undertaken|wake woke woken|wear wore worn|weave wove woven|weep wept wept|win won won|wind wound wound|withdraw withdrew withdrawn|withhold withheld withheld|withstand withstood withstood|wring wrung wrung|write wrote written|foretell foretold foretold|foresee foresaw foreseen|undergo underwent undergone|uphold upheld upheld|befall befell befallen|beget begot begotten|outdo outdid outdone|overthrow overthrew overthrown|mislead misled misled|forego forewent foregone|can could could`
    .split("|")
    .forEach((l) => {
      const [b, p, pp] = l.split(" ");
      IRR[b] = [p, pp];
    });
  const isV = (c) => "aeiou".includes(c);
  // longer words stressed on the last syllable double it too: "committed", "referring"
  const DOUBLES = /^(com|per|ad|sub|o|e|re|trans)mit$|^(com|ex|re|im|dis|pro)pel$|^(re|pre|de|in|con|trans)fer$|^(oc|re|in|con)cur$|^(rebel|abhor|deter|regret|control|begin|forget|beget)$/;
  function doubles(w) {
    if (DOUBLES.test(w)) return true;
    // short one-syllable CVC words double their final consonant (stop -> stopped)
    if (w.length < 3 || w.length > 5) return false;
    const [a, b, c] = w.slice(-3);
    const syl = (w.match(/[aeiou]+/g) || []).length;
    return syl === 1 && !isV(a) && isV(b) && !isV(c) && !"wxy".includes(c);
  }
  function past(v) {
    if (IRR[v]) return IRR[v][0];
    if (v.endsWith("e")) return v + "d";
    if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ied";
    if (doubles(v)) return v + v.slice(-1) + "ed";
    return v + "ed";
  }
  function pp(v) {
    if (IRR[v]) return IRR[v][1];
    return past(v);
  }
  function ing(v) {
    if (v === "be") return "being";
    if (v.endsWith("ie")) return v.slice(0, -2) + "ying";
    if (v.endsWith("e") && !v.endsWith("ee") && v !== "be") return v.slice(0, -1) + "ing";
    if (doubles(v)) return v + v.slice(-1) + "ing";
    return v + "ing";
  }
  function s3(v) {
    if (v === "have") return "has";
    if (v === "do") return "does";
    if (v === "go") return "goes";
    if (/(s|x|z|ch|sh|o)$/.test(v)) return v + "es";
    if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ies";
    return v + "s";
  }


  // ---- numbers: cardinal word -> ordinal / distributive / adverb ----
  const ORDINAL = { one: "first", two: "second", three: "third", four: "fourth", five: "fifth", six: "sixth", seven: "seventh", eight: "eighth", nine: "ninth", ten: "tenth", eleven: "eleventh", twelve: "twelfth", thirteen: "thirteenth", fourteen: "fourteenth", fifteen: "fifteenth", sixteen: "sixteenth", seventeen: "seventeenth", eighteen: "eighteenth", nineteen: "nineteenth", twenty: "twentieth", thirty: "thirtieth", forty: "fortieth", fifty: "fiftieth", sixty: "sixtieth", seventy: "seventieth", eighty: "eightieth", ninety: "ninetieth", hundred: "hundredth", thousand: "thousandth" };
  const TIMES = { one: "once", two: "twice", three: "three times" };
  function numberForm(gloss, sort) {
    const m = /^(.*?)([a-z]+)$/.exec(String(gloss || "").trim());
    if (!m || !ORDINAL[m[2]]) return gloss;
    if (sort === "ORD") return "the " + m[1] + ORDINAL[m[2]];
    if (sort === "DIST") return gloss + " each";
    const whole = String(gloss).trim();
    return TIMES[whole] || whole + " times";
  }

  // ---- gloss extraction ----
  function firstGloss(mean) {
    let m = (mean || "")
      .replace(/\[[^\]]*\]/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\bw\/\w+/g, "")
      .replace(/~/g, "");
    let parts = m.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    let g = parts[0] || "";
    // "be away/absent" -> "be away"; "love/like" -> "love". A slash left after a space, where a
    // bracket was dropped ("singing (esp. birds)/playing"), can't be shortened that way: drop it
    // and the word after it (this loop used to spin forever on such meanings, e.g. concentus).
    for (let prev = ""; prev !== g && /\//.test(g);) { prev = g; g = g.replace(/([^\s/]+)\/[^\s/]*/g, "$1"); }
    g = g.replace(/\s*\/[^\s/]*/g, "");
    g = g.replace(/\s+/g, " ").trim();
    g = g.replace(/^(to|a|an|the)\s+/i, "");
    return g;
  }
  // "it is right" (oportet), "it pleases" (libet): a verb whose only subject is "it"
  const ITS = /^it (\w+s)\b/;
  function splitVerb(g) {
    const w = g.replace(ITS, (m, v) => ({ is: "be", has: "have" }[v] || v.replace(/(ss|sh|ch|x)es$/, "$1").replace(/([^s])s$/, "$1"))).split(" ");
    return { verb: (w[0] || "").toLowerCase(), rest: w.slice(1).join(" ") };
  }

  const SUBJ = { "1S": "I", "2S": "you", "3S": "he/she/it", "1P": "we", "2P": "you all", "3P": "they" };
  function beForm(tense, pn) {
    if (tense === "PRES") return { "1S": "am", "3S": "is" }[pn] || "are";
    if (tense === "PAST") return pn === "1S" || pn === "3S" ? "was" : "were";
  }

  // a subjunctive that English says as an ordinary verb. a.cum: it stands after "cum" (popup.js readAs)
  const plainSub = (a) => a.mood === "SUB" && (a.tense === "PERF" || !!a.cum);
  function verbPhrase(gloss, a, deponent) {
    const { verb, rest } = splitVerb(gloss);
    if (!verb) return "";
    // nescio "not know": "I do not know", "she did not know", "to not know", "will not know"
    if (verb === "not" && rest) {
      const said = verbPhrase(rest, a, deponent);
      const plain = (a.mood === "IND" || plainSub(a)) && (deponent || a.voice === "ACTIVE") && splitVerb(rest).verb !== "be";
      if (plain && (a.tense === "PRES" || a.tense === "PERF")) return (SUBJ[a.person + a.num] || "") + " " + (a.tense === "PERF" ? "did" : a.person + a.num === "3S" ? "does" : "do") + " not " + rest;
      if (a.mood === "INF") return said.replace(/^to (have )?/, "to $1not ").replace("to have not", "to not have");
      if (a.mood === "IMP") return said.replace(/^(\([^)]*\)|let \S+) /, (m) => (m[0] === "(" ? m + "do not " : m + "not "));
      return said.replace(/\b(will|may|would|had|have|am|is|are|was|were)\b/, "$1 not");
    }
    const R = rest ? " " + rest : "";
    const pn = a.person + a.num;
    const subj = pn === "3S" && ITS.test(gloss) ? "it" : SUBJ[pn] || "";
    let voice = a.voice;
    if (deponent) voice = "ACTIVE";
    const be = verb === "be";
    const t = a.tense;
    let p = "";
    if (a.mood === "IND" && voice === "ACTIVE") {
      if (t === "PRES") p = be ? beForm("PRES", pn) : pn === "3S" ? s3(verb) : verb;
      else if (t === "IMPF") p = be ? beForm("PAST", pn) : beForm("PAST", pn) + " " + ing(verb);
      else if (t === "FUT") p = "will " + verb;
      else if (t === "PERF") p = be ? beForm("PAST", pn) : past(verb);
      else if (t === "PLUP") p = "had " + pp(verb);
      else if (t === "FUTP") p = "will have " + pp(verb);
      return subj + " " + p + R;
    }
    if (a.mood === "IND" && voice === "PASSIVE") {
      if (t === "PRES") p = beForm("PRES", pn) + " (being) " + pp(verb);
      else if (t === "IMPF") p = beForm("PAST", pn) + " being " + pp(verb);
      else if (t === "FUT") p = "will be " + pp(verb);
      else if (t === "PERF") p = beForm("PAST", pn) + " " + pp(verb);
      else if (t === "PLUP") p = "had been " + pp(verb);
      else if (t === "FUTP") p = "will have been " + pp(verb);
      else p = "have been " + pp(verb);
      return subj + " " + p + R;
    }
    // The perfect subjunctive is nearly always a plain past in English ("how I preached to you"), seldom "may
    // have", and so is any subjunctive after "cum" (cum audisset, "when he had heard"): say it as the indicative.
    if (plainSub(a)) {
      const said = verbPhrase(gloss, Object.assign({}, a, { mood: "IND" }), deponent);
      // cum audiret: "he heard" reads better than "he was hearing", which it can also be
      if (!a.cum || t !== "IMPF" || be) return said;
      const past1 = verbPhrase(gloss, Object.assign({}, a, { mood: "IND", tense: "PERF" }), deponent);
      return past1 + "  (or: " + said + ")";
    }
    if (a.mood === "SUB") {
      const act = voice === "ACTIVE";
      if (t === "PRES") p = act ? "may " + verb : "may be " + pp(verb);
      else if (t === "IMPF") p = act ? "would " + verb : "would be " + pp(verb);
      else if (t === "PLUP") p = act ? "would have " + pp(verb) : "would have been " + pp(verb);
      return subj + " " + p + R;
    }
    if (a.mood === "IMP") {
      const who = a.person === "2" ? (a.num === "P" ? "you all" : "you") : a.num === "P" ? "them" : "him/her/it";
      const v = voice === "ACTIVE" ? verb : "be " + pp(verb);
      if (a.person === "3") return "let " + who + " " + v + R + "!";
      if (t === "FUT") return "(" + who + ") " + v + R + "! (in future / as a rule)";
      return "(" + who + ") " + v + R + "!";
    }
    if (a.mood === "INF") {
      if (voice === "ACTIVE") {
        if (t === "PRES") return "to " + verb + R;
        if (t === "PERF") return "to have " + pp(verb) + R;
        if (t === "FUT") return "to be about to " + verb + R;
      } else {
        if (t === "PRES") return "to be " + pp(verb) + R;
        if (t === "PERF") return "to have been " + pp(verb) + R;
        if (t === "FUT") return "to be about to be " + pp(verb) + R;
      }
    }
    return "";
  }

  function participlePhrase(gloss, a, deponent) {
    if (/^not \w/.test(gloss)) return "not " + participlePhrase(gloss.slice(4), a, deponent).replace(/^\(having been\) /, "");
    const { verb, rest } = splitVerb(gloss);
    const R = rest ? " " + rest : "";
    if (a.tense === "PRES") return ing(verb) + R;
    if (a.tense === "PERF") return deponent ? "having " + pp(verb) + R : verb === "be" ? "having been" + R : "(having been) " + pp(verb) + R;
    if (a.tense === "FUT" && a.voice === "ACTIVE") return "about to " + verb + R;
    if (a.tense === "FUT") return "(needing) to be" + (verb === "be" ? "" : " " + pp(verb)) + R;
    return "";
  }

  const IRR_PL = { man: "men", woman: "women", child: "children", foot: "feet", tooth: "teeth", mouse: "mice", person: "people", ox: "oxen", goose: "geese", wife: "wives", life: "lives", knife: "knives", wolf: "wolves", leaf: "leaves", thief: "thieves", half: "halves", genus: "genera", sheep: "sheep", deer: "deer", fish: "fish" };
  // The head noun is the last word before a phrase that follows it ("wise man" -> "wise men",
  // "teacher of wisdom" -> "teachers of wisdom"); it used to be the first ("wises man").
  const AFTER_HEAD = /^(of|in|on|at|to|for|from|with|by|who|which|that|as|or|and|between|among|into|under|without|near)$/;
  const POSTMOD = /^(\w+ed|made|born|known|guilty|done|given|taken|left|seen|held)$/;
  const PARTICLE = /^(about|up|out|over|back|down|away|forth|upon|against|before|again|together|off|aside|beforehand|apart|around|through)$/;
  function plural(n) {
    const w = n.split(" ");
    let i = w.findIndex((x, j) => j > 0 && AFTER_HEAD.test(x));
    i = (i < 0 ? w.length : i) - 1;
    // a phrase that follows the head without a preposition: "one asserting status", "one born of
    // gold", "sum deposited in a civil process"
    const k = w.findIndex((x, m) => m > 0 && m <= i && (/^(a|an|the)$/.test(x) || /ing$/.test(x)));
    if (k > 0) i = k - 1;
    if (i > 0 && POSTMOD.test(w[i])) i--;
    // a verbal noun with its particle or adverb: "changing about" -> "changings about",
    // "follower continually" -> "followers continually"
    const j = w.findIndex((x, m) => m < i && /(ing|er|or)$/.test(x) && (PARTICLE.test(w[m + 1]) || /ly$/.test(w[m + 1])));
    if (j >= 0) i = j;
    let h = w[i];
    // already plural: "his men", "carnal things", "body parts"
    if (Object.values(IRR_PL).includes(h) && !IRR_PL[h] || /[^aiosu]s$/.test(h)) return n;
    if (IRR_PL[h]) h = IRR_PL[h];
    else if (/[aeiou]sis$/.test(h)) h = h.slice(0, -2) + "es"; // hypostases, bases
    else if (/(s|x|z|ch|sh)$/.test(h)) h += "es";
    else if (/[^aeiou]y$/.test(h)) h = h.slice(0, -1) + "ies";
    else h += "s";
    w[i] = h;
    return w.join(" ");
  }
  function nounPhrase(gloss, a, proper) {
    let n = gloss;
    if (a.num === "P" && !proper) n = plural(n);
    const the = proper ? "" : "the ";
    switch (a.case) {
      case "NOM": return the + n + " (as the subject)";
      case "VOC": return "O " + n + "! (speaking to)";
      case "GEN": return "of " + the + n;
      case "DAT": return "to/for " + the + n;
      case "ACC": return the + n + " (as the object)";
      case "ABL": return "by/with/from " + the + n;
      case "LOC": return "at/in " + n;
    }
    return n;
  }

  // ---- term explanations ----
  const T = {
    PRES: ["present tense", "happening now (or generally true)"],
    IMPF: ["imperfect tense", "was going on, or kept happening, in the past"],
    FUT: ["future tense", "will happen"],
    PERF: ["perfect tense", "it happened and is finished: did it, or has done it"],
    PLUP: ["pluperfect tense", "had already happened before something else in the past"],
    FUTP: ["future perfect tense", "will be finished by some later time"],
    ACTIVE: ["active voice", "the subject does the action"],
    PASSIVE: ["passive voice", "the action is done to the subject (is ___ed)"],
    IND: ["indicative mood", "a plain fact, or a question about one"],
    SUB: ["subjunctive mood", "not a plain fact: a wish, a purpose or a \"might\""],
    IMP: ["imperative mood", "a command"],
    INF: ["infinitive", "the \"to ___\" form of a verb"],
    "1S": ["1st person singular", "I"],
    "2S": ["2nd person singular", "you (one person)"],
    "3S": ["3rd person singular", "he, she or it"],
    "1P": ["1st person plural", "we"],
    "2P": ["2nd person plural", "you all (more than one person)"],
    "3P": ["3rd person plural", "they"],
    NOM: ["nominative case", "the subject: who or what the sentence is about (\"the girl sings\")"],
    VOC: ["vocative case", "someone you are talking to (\"Marcus!\")"],
    GEN: ["genitive case", "\"of\", or whose it is (\"of the girl\", \"the girl's\")"],
    DAT: ["dative case", "\"to\" or \"for\" someone (\"I give it to the girl\")"],
    ACC: ["accusative case", "the object: who or what the action happens to (\"I see the girl\"); also after some small words like ad (to)"],
    ABL: ["ablative case", "by, with, from, in or on; often after a small word like cum (with)"],
    LOC: ["locative case", "\"at\" a place (\"at home\", \"in Rome\"); rare"],
    S: ["singular", "one"],
    P: ["plural", "more than one"],
    M: ["masculine", "a masculine word; this is grammar, so it can be a thing as well as a man"],
    F: ["feminine", "a feminine word; this is grammar, so it can be a thing as well as a woman"],
    N: ["neuter", "a word that is neither masculine nor feminine"],
    C: ["masculine or feminine", "can be masculine or feminine"],
    POS: ["positive degree", "the plain form (\"good\")"],
    COMP: ["comparative degree", "more ___, or rather ___ (\"better\")"],
    SUPER: ["superlative degree", "most ___, or very ___ (\"best\", \"very good\")"],
    PPL: ["participle", "a verb used to describe someone or something, like \"running\" in \"a running man\""],
    GERUND: ["gerund", "a verb used as a thing, like \"loving\" in \"the art of loving\""],
    GERUNDIVE: ["gerundive", "a verb form that means \"to be ___ed\" or \"must be ___ed\""],
    SUPINE: ["supine", "a rare verb form that means \"to ___\" (\"easy to say\", \"they come to watch\")"],
    DEP: ["deponent verb", "looks passive, but translate it as a normal verb (\"hortatur\" = \"he encourages\")"],
  };
  // Which question each label answers, shown beside its explanation
  const CAT = {
    PRES: "When?", IMPF: "When?", FUT: "When?", PERF: "When?", PLUP: "When?", FUTP: "When?",
    ACTIVE: "Who acts?", PASSIVE: "Who acts?", DEP: "Who acts?",
    IND: "What kind of statement?", SUB: "What kind of statement?", IMP: "What kind of statement?", INF: "What kind of form?",
    "1S": "Who is the subject?", "2S": "Who is the subject?", "3S": "Who is the subject?", "1P": "Who is the subject?", "2P": "Who is the subject?", "3P": "Who is the subject?",
    NOM: "Its job in the sentence", VOC: "Its job in the sentence", GEN: "Its job in the sentence", DAT: "Its job in the sentence", ACC: "Its job in the sentence", ABL: "Its job in the sentence", LOC: "Its job in the sentence",
    S: "How many?", P: "How many?", M: "Gender", F: "Gender", N: "Gender", C: "Gender",
    POS: "How much?", COMP: "How much?", SUPER: "How much?", PPL: "What kind of form?", GERUND: "What kind of form?", GERUNDIVE: "What kind of form?", SUPINE: "What kind of form?",
  };
  const term = (k) => (T[k] ? { key: k, label: T[k][0], help: T[k][1], cat: CAT[k] || "" } : null);

  // The whole label in plain English, in short sentences
  const TENSE_S = { PRES: "It is happening now, or is true in general.", IMPF: "It was going on, or kept happening, in the past.", FUT: "It will happen.", PERF: "It happened and is finished.", PLUP: "It had already happened before something else in the past.", FUTP: "It will be finished by some later time." };
  // (a subjunctive's tense says less about when)
  const TENSE_SUB = { PRES: "It is about now or later.", IMPF: "It often goes with a verb in the past.", PERF: "It is about something finished.", PLUP: "It is about something that came before another past event." };
  const VOICE_S = { ACTIVE: "The subject does it.", PASSIVE: "It is done to the subject." };
  const MOOD_S = { IND: "", SUB: "It is not a plain fact, but a wish, a purpose or a \"might\"." };
  const PERF_SUB_S = "This form is called a \"subjunctive\". Latin often uses it for a verb inside a bigger sentence, as in \"how I preached\". English then says it the normal way. After ne it can mean \"don't\".";
  const WHO_S = { "1S": "\"I\"", "2S": "\"you\" (one person)", "3S": "\"he\", \"she\" or \"it\"", "1P": "\"we\"", "2P": "\"you all\"", "3P": "\"they\"" };
  const CASE_S = { NOM: "the subject (who or what the verb is about), or what the subject is", VOC: "someone being spoken to", GEN: "\"of\", or whose something is", DAT: "\"to\" or \"for\" someone", ACC: "the object (who or what the action happens to), or it follows a small word like ad (to)", ABL: "\"by\", \"with\", \"from\", \"in\" or \"on\"", LOC: "\"at\" or \"in\" a place" };
  const GEN_S = { M: "masculine", F: "feminine", N: "neuter", C: "masculine or feminine" };
  const CUM_S = "This form is called a \"subjunctive\". Latin uses it after cum when cum means \"when\", \"since\" or \"although\". English then says it the normal way.";
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // jobless: leave out what its case says (one entry for several cases lists those itself: describeCases)
  function summary(r, jobless) {
    const pos = r.u ? r.u.pos : r.x ? r.x.pos : r.e && r.e.pos;
    const a = r.u ? r.u.a : r.x ? r.x.a : {};
    const kind = r.u ? r.u.a.kind : r.e && r.e.a.kind;
    const dep = kind === "DEP";
    const voice = dep ? "It looks passive, but the subject does it." : kind === "TO_BE" ? "" : VOICE_S[a.voice];
    if (pos === "V") {
      // a word Whitaker lists as a verb with no conjugation (MANE, the writing on the wall): nothing to explain
      if (!TENSE_S[a.tense] && !MOOD_S[a.mood] && a.mood !== "INF") return "It never changes form.";
      const say = (...xs) => xs.filter(Boolean).join(" ");
      if (a.mood === "INF") return say("The \"to ___\" form of the verb.", voice, { PERF: "It is about something already finished.", FUT: "It is about something still to come." }[a.tense]);
      if (a.mood === "IMP") return (a.voice === "PASSIVE" && !dep ? "A command to be ___ed" : "A command") + ", given to " + (a.person === "3" ? "someone else (\"let him/her/them ___\")" : a.num === "P" ? "more than one person" : "one person") + ".";
      return say("The subject is " + (WHO_S[a.person + a.num] || "not named") + ".", voice, (a.mood === "SUB" ? TENSE_SUB : TENSE_S)[a.tense], plainSub(a) ? (a.cum ? CUM_S : PERF_SUB_S) : MOOD_S[a.mood]);
    }
    if (pos === "VPAR" && a.gerund) return "A verb used as a thing (\"___ing\")." + (jobless ? "" : " Its job: " + (CASE_S[a.case] || "") + ".");
    if (pos === "VPAR") {
      const what = a.tense === "FUT" && a.voice === "PASSIVE" ? "A verb used to describe something: \"to be ___ed\" or \"must be ___ed\"" : "A verb used to describe someone or something (" + ({ PRES: "\"___ing\"", PERF: dep ? "\"having ___ed\"" : "\"having been ___ed\"", FUT: "\"about to ___\"" }[a.tense] || "") + ")";
      return what + ". It describes " + (a.gender && GEN_S[a.gender] ? "a " + GEN_S[a.gender] + " " : "a ") + (a.num === "P" ? "plural" : "singular") + " noun." + (jobless ? "" : " That noun's job: " + (CASE_S[a.case] || "") + ".");
    }
    if (pos === "ADJ") {
      const deg = a.comp === "COMP" ? "The \"more ___\" form. " : a.comp === "SUPER" ? "The \"most ___\" or \"very ___\" form. " : "";
      if (a.case === "X") return deg + "It never changes its ending.";
      return deg + "It describes " + (a.gender && GEN_S[a.gender] ? "a " + GEN_S[a.gender] + " " : "a ") + (a.num === "P" ? "plural" : "singular") + " noun." + (jobless ? "" : " That noun's job: " + (CASE_S[a.case] || "") + ".");
    }
    if (pos === "N" || pos === "PRON" || pos === "NUM") {
      if (!a.case || a.case === "X") return "It never changes its ending.";
      return (jobless ? "" : "Its job in the sentence: " + (CASE_S[a.case] || "") + ". ") + (a.num === "P" ? "There is more than one." : a.num === "S" ? "There is just one." : "It can be one or more than one.");
    }
    return "";
  }

  // The same verb in the other tenses, to show what the tense label changes
  function compare(r, engine) {
    if (!r.x || r.x.pos !== "V" || !["IND", "SUB"].includes(r.x.a.mood) || !r.e) return null;
    const a = r.x.a, e = r.e, dep = e.a.kind === "DEP";
    const gloss = firstGloss(e.mean);
    const tenses = a.mood === "IND" ? ["PRES", "IMPF", "FUT", "PERF", "PLUP", "FUTP"] : ["PRES", "IMPF", "PERF", "PLUP"];
    const rows = [];
    for (const t of tenses) {
      const f = engine.formsSplit(e, (x) => x.pos === "V" && x.a.tense === t && x.a.voice === a.voice && x.a.mood === a.mood && x.a.person === a.person && x.a.num === a.num, 1)[0];
      if (!f) continue;
      rows.push({ tense: T[t][0], form: f.s + f.e, s: f.s, e: f.e, english: verbPhrase(gloss, Object.assign({}, a, { tense: t }), dep).replace(/\s+/g, " ").trim(), current: t === a.tense });
    }
    if (rows.length < 2) return null;
    let other = null;
    if (!dep && e.a.kind !== "TO_BE") {
      const ov = a.voice === "ACTIVE" ? "PASSIVE" : "ACTIVE";
      const f = engine.formsSplit(e, (x) => x.pos === "V" && x.a.tense === a.tense && x.a.voice === ov && x.a.mood === a.mood && x.a.person === a.person && x.a.num === a.num, 1)[0];
      if (f) other = { voice: T[ov][0], form: f.s + f.e, s: f.s, e: f.e, english: verbPhrase(gloss, Object.assign({}, a, { voice: ov }), false).replace(/\s+/g, " ").trim() };
    }
    return { rows, other };
  }

  // what a suffix means, without the dictionary's own notes on how it is built ("[N -> ADJ]", "(Cicero -> Ciceronianus)")
  const suffixMean = (m) => m.split(";")[0].replace(/\s*\[[^\]]*\]/g, "").replace(/\s*\([^)]*[-=]>[^)]*\)/g, "").replace(/\s+/g, " ").trim();

  // The English for an indefinite pronoun (aliquis, quisquam, quisque, quidam) in the form's gender and
  // number, or null when the entry is not one of these. Whitaker gives one gloss for all genders.
  function indefinite(mean, e, a) {
    const m = (mean || "").trim().toLowerCase();
    const n = a.gender === "N", pl = a.num === "P";
    const stem = e && e.stems ? e.stems.join(" ") : "";
    let words;
    if (/^anyone\/anybody\/anything/.test(m) && /^(aliqu|alic)/.test(stem)) words = ["someone", "something", "some people", "some things"];
    else if (/^anyone\/anybody\/anything/.test(m)) words = ["anyone", "anything", "any people", "any things"];
    else if (/^any, anyone/.test(m) || /^any; anything/.test(m) || /^(quisq|quicq)/.test(stem)) words = ["anyone", "anything", "any people", "any things"];
    else if (/^each, each one/.test(m) || /^each one, every single one/.test(m)) words = ["each one", "each thing", "each of them", "each of them"];
    else if (/^a certain \(one\)/.test(m)) words = ["a certain person", "a certain thing", "some people", "some things"];
    // quidam with a noun: "a certain man", but "some men" for more than one. The subject forms quidam and
    // quaedam are spelled alike for both, so they show both, the commoner in the Vulgate first
    else if (/^(a )?certain\b/.test(m)) return !pl ? "a certain" : a.case !== "NOM" || n ? "some" : a.gender === "F" ? "a certain / some" : "some / a certain";
    // seipsum, ipsum: "himself/herself/itself" for one thing, "themselves" for more than one
    else if (/^(he himself|himself\/herself\/itself)/.test(m)) {
      if (pl) return "themselves";
      return { M: "himself", F: "herself", N: "itself" }[a.gender] || "himself/herself/itself";
    }
    // quidlibet, quidvis: "whatever" for the neuter, "whoever" for the masculine and feminine
    // quicumque (masculine or feminine): "whoever"; neuter: "whatever"
    // quaecumque is nearly always the neuter plural, "whatever things" (96 of 100 Vulgate verses)
    else if (/^who\/whatever, no matter who/.test(m)) return n || (a.gender === "F" && pl && a.case === "NOM") ? "whatever" : "whoever";
    // quilibet: "any" (quilibet homo "any man"); quidlibet, which stands alone: "anything"
    else if (/^whoever\/whatever you please/.test(m) || /^whatever, whichever, no matter, what you please/.test(m)) return n && e.a.var === "6" ? "anything" : "any";
    else if (/^whoever(\/whatever)? (you please|it be)/.test(m)) return (n ? "whatever " : "whoever ") + m.match(/(you please|it be)/)[1];
    // quippiam ("some one"), quispiam: "something" for the neuter, "someone" otherwise
    else if (m === "some one" || /^some\/any one\/thing/.test(m) || /^any\/somebody, any, some/.test(m)) words = ["someone", "something", "some people", "some things"];
    else return null;
    return words[(pl ? 2 : 0) + (n ? 1 : 0)];
  }

  // The relative qui, quae, quod by the form's gender and case, or null for another word. Latin gives things
  // a gender too, so the feminine is mostly "which", and the other cases may be either; only the masculine
  // subject qui is nearly always a person. (Counts against the Douay-Rheims: tools/audit/REPORT.md.)
  function relative(mean, a) {
    if (!/^who; that; which/.test(mean || "") || a.gender === "N") return null;
    if (a.case === "NOM") return a.gender === "F" ? "which / who" : "who";
    if (a.case === "GEN") return "whose / of which";
    return a.gender === "F" ? "which / whom" : "whom / which";
  }

  // A word with two common senses ("a/ab": "by" and "from") shows both: the words the two readings share
  // stay, the words that differ are joined with a slash ("he orders / rules").
  // mean: the meaning to use instead of the entry's own (verse-meanings.json)
  function describe(r, engine, mean) {
    if (mean) return describeOne(r, engine, mean);
    const d = describeOne(r, engine);
    const e = r.e;
    if (!e || !e.also || r.u || (e.derived && !e.own) || special(r)) return d;
    const d2 = describeOne(r, engine, e.also);
    const merge = (x, y) => {
      const A = x.split(" "), B = y.split(" ");
      let i = 0;
      while (i < A.length && i < B.length && A[i] === B[i]) i++;
      let j = 0;
      while (j < A.length - i && j < B.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
      const m1 = A.slice(i, A.length - j).join(" "), m2 = B.slice(i, B.length - j).join(" ");
      if (!m1 || !m2) return x;
      return A.slice(0, i).concat([m1 + " / " + m2], A.slice(A.length - j)).join(" ");
    };
    // the perfect shows "he ordered  (or: he has ordered)": merge each half on its own
    const parts = (t) => /^(.*?)\s+\(or: (.*)\)$/.exec(t) || [t, t, null];
    const p1 = parts(d.english), p2 = parts(d2.english);
    d.english = merge(p1[1], p2[1]) + (p1[2] && p2[2] ? " (or: " + merge(p1[2], p2[2]) + ")" : p1[2] ? " (or: " + p1[2] + ")" : "");
    return d;
  }

  // a passive or a superlative that English says with another word (aquinas.js): videtur, "it seems"; ultimus, "last"
  const special = (r) => (r.e && r.x && ((r.x.pos === "V" && r.x.a.voice === "PASSIVE" && r.e.passive) || (r.x.a.comp === "SUPER" && r.e.superl))) || "";
  // One spelling in several cases, alike in everything else (peccantes: nominative, accusative, vocative),
  // as one entry: what describe and summary say, with the meaning once and a job for each case.
  const caseOf = (r) => (r.u ? r.u.a : r.x ? r.x.a : {}).case;
  function describeCases(rs, engine) {
    const ds = rs.map((r) => describe(r, engine));
    // "the sins (as the subject)" and "the sins (as the object)" are both "the sins": the jobs say the rest
    const means = ds.map((d) => d.english.replace(/ \((?:as the subject|as the object|speaking to)\)/, ""));
    // the vocative's "O sins!" goes with its job, not beside the meaning at the top
    const ownLine = (i) => caseOf(rs[i]) === "VOC" && !means.some((m, j) => j !== i && m === means[i]);
    const english = [...new Set(means.filter((m, i) => !ownLine(i)))];
    const notes = [...new Set(ds.flatMap((d) => d.notes.map((n) => n.replace(/( noun) in the \w+ case\.$/, "$1."))))];
    const pos = rs[0].u ? rs[0].u.pos : rs[0].x.pos;
    const who = pos === "ADJ" || (pos === "VPAR" && !rs[0].x.a.gerund) ? "That noun" : "It";
    return {
      english, notes,
      tags: ds[0].tags.filter((t) => t.key !== caseOf(rs[0])),
      summary: [summary(rs[0], true), who + " can do " + (rs.length > 2 ? "any" : "either") + " of these jobs. The rest of the sentence shows which one:"].filter(Boolean).join(" "),
      jobs: rs.map((r, i) => ({ r, tag: term(caseOf(r)), say: CASE_S[caseOf(r)], english: ownLine(i) ? means[i] : "" })),
    };
  }
  function describeOne(r, engine, alt) {
    // returns {tags:[{label,help}], english: string, note: string}
    const tags = [];
    let english = "";
    const notes = [];
    const e = r.e;
    const meanSrc = alt || special(r) || (r.u ? r.u.mean : e.mean);
    let gloss = firstGloss(meanSrc);
    if (e && e.derived && !e.own) { // e.own: aquinas.js gives it a meaning of its own
      const bg = firstGloss(e.derived.from.mean);
      const { verb, rest } = splitVerb(bg);
      const sm = e.derived.suffix.mean.toLowerCase();
      const R = rest ? " " + rest : "";
      if (e.derived.from.pos === "V" && e.pos === "N") gloss = /doer|one who/.test(sm) ? (verb.endsWith("e") ? verb + "r" : doubles(verb) ? verb + verb.slice(-1) + "er" : verb + "er") + R : ing(verb) + R;
      else if (e.derived.from.pos === "V" && e.pos === "ADJ") gloss = ing(verb) + R;
      else if (e.derived.from.pos === "ADJ" && e.pos === "N") gloss = bg.replace(/y$/, "i") + "ness";
      else if (e.pos === "ADV") gloss = bg + "ly";
      else gloss = bg;
    }
    const pos = r.u ? r.u.pos : r.x ? r.x.pos : e.pos;
    const a = r.u ? r.u.a : r.x ? r.x.a : {};
    // Whitaker gives one cardinal meaning ("three") to a number's every form; the stem the form uses
    // (ordinal, distributive, adverb) says "third", "three each", "three times" (tertius is not "three")
    if (pos === "NUM" && a.sort && /^(ORD|DIST|ADVERB)$/.test(a.sort)) gloss = numberForm(gloss, a.sort);
    const kind = r.u ? r.u.a.kind : e && e.a.kind;
    const deponent = kind === "DEP";
    const push = (k) => {
      const t = term(k);
      if (t) tags.push(t);
    };

    if (pos === "V") {
      if (a.mood === "INF") {
        push(a.tense);
        if (!deponent) push(a.voice);
        push("INF");
      } else {
        push(a.tense);
        if (!deponent) push(a.voice);
        push(a.mood);
        push(a.person + a.num);
      }
      if (deponent) {
        tags.push(term("DEP"));
        notes.push("It looks passive, but translate it as a normal verb. Verbs like this are called deponent.");
      }
      if (kind === "IMPERS") notes.push("Its subject is usually just \"it\", as in \"it rains\". Verbs like this are called impersonal.");
      english = verbPhrase(gloss, a, deponent || !!(e && e.passive && a.voice === "PASSIVE"));
      if ((a.mood === "IND" || a.mood === "SUB") && a.tense === "PERF") {
        const { verb, rest } = splitVerb(gloss);
        const subj = /^it /.test(english) ? "it" : SUBJ[a.person + a.num] || "";
        if (verb === "not" && rest) english += "  (or: " + subj + " " + (a.person + a.num === "3S" ? "has" : "have") + " not " + pp(splitVerb(rest).verb) + rest.replace(/^\S+/, "") + ")";
        else if (verb && verb !== "be") english += "  (or: " + subj + " " + (a.person + a.num === "3S" ? "has" : "have") + " " + pp(verb) + (rest ? " " + rest : "") + ")";
      }
      if (a.mood === "SUB" && !plainSub(a)) notes.push("\"May\" and \"would\" are only a rough guide. In a sentence, English often uses a normal verb instead.");
    } else if (pos === "VPAR" && a.gerund) {
      push("GERUND");
      push(a.case);
      const { verb, rest } = splitVerb(gloss);
      const v = ing(verb) + (rest ? " " + rest : "");
      english = { GEN: "of " + v, DAT: "to/for " + v, ACC: v, ABL: "by " + v }[a.case] || v;
      if (a.case === "ACC") notes.push("This form comes after a small word like ad: ad " + ((r.stem || "") + (r.ending || "")) + " = \"for " + v + "\".");
    } else if (pos === "VPAR") {
      const isGerundive = a.tense === "FUT" && a.voice === "PASSIVE";
      if (isGerundive) push("GERUNDIVE");
      else {
        push(a.tense);
        if (!deponent) push(a.voice);
        push("PPL");
      }
      push(a.case);
      push(a.num);
      if (a.gender && a.gender !== "X") push(a.gender);
      english = participlePhrase(gloss, a, deponent);
      const formTxt = (r.stem || "") + (r.ending || "");
      if (a.tense === "PERF" && a.case === "NOM") {
        const pl = a.num === "P";
        const who = pl ? "they" : { F: "she", N: "it" }[a.gender] || "he";
        const aux = pl ? "sunt" : "est";
        const vb = splitVerb(gloss).verb;
        notes.push("Next to a form of \"sum\" (\"to be\"), the two words make one verb: \"" + formTxt + " " + aux + "\" = \"" + who + " " + (deponent ? past(vb) : (pl ? "were" : "was") + " " + pp(vb)) + "\".");
      }
      if (isGerundive && /nd/.test(formTxt)) notes.push("The gerund looks similar: \"" + formTxt.replace(/nd[a-z]*$/, "ndi") + "\" = \"of " + ing(splitVerb(gloss).verb) + "\".");
    } else if (pos === "SUPINE") {
      push("SUPINE");
      push(a.case);
      english = "to " + splitVerb(gloss).verb;
    } else if (pos === "N" || pos === "PRON" || pos === "NUM" || pos === "ADJ") {
      if (pos === "ADJ" && a.comp && a.comp !== "POS") push(a.comp);
      if (a.case && a.case !== "X") push(a.case);
      if (a.num && a.num !== "X") push(a.num);
      if (a.gender && a.gender !== "X" && pos !== "N" && !(pos === "PRON" && a.gender === "C")) push(a.gender);
      if (pos === "N" && e && e.a.gender) push(e.a.gender === "X" ? null : e.a.gender);
      if (a.case === "X") notes.push("This word never changes its ending.");
      if (pos === "N" && /^no one, nobody/i.test(meanSrc || "")) {
        // nemo: a pronoun in all but its listing, so no "the" and no "(as the subject)"
        const NEMO = { GEN: "of no one", DAT: "to/for no one", ABL: "by/with/from no one" };
        english = NEMO[a.case] || "no one";
      } else if (pos === "N") {
        // a people in the plural reads as a common noun: Iudaeorum = "of the Jews"
        const people = e && e.a.kind === "G" && a.num === "P" && !/[si]$/.test(gloss);
        const proper = !people && (e ? /^[A-Z]/.test(e.stems[0]) : /^[A-Z]/.test(r.u.orig));
        english = nounPhrase(gloss, a, proper);
      } else if (pos === "ADJ") {
        const adj = gloss;
        const IC = { good: ["better", "best"], bad: ["worse", "worst"], great: ["greater", "greatest"], big: ["bigger", "biggest"], large: ["larger", "largest"], small: ["smaller", "smallest"], little: ["less", "least"], early: ["earlier", "earliest"], previous: ["earlier", "first"], many: ["more", "most"], few: ["fewer", "fewest"], much: ["more", "most"], high: ["higher", "highest"], low: ["lower", "lowest"], near: ["nearer", "nearest"], outer: ["outer", "outermost"], inner: ["inner", "innermost"], better: ["better", "best"] };
        const ic = IC[adj.toLowerCase()];
        // the gloss is a superlative already: "nearest", not "most nearest"
        if (a.comp === "SUPER" && /^(nearest|highest|greatest|lowest|worst|best|inmost|last)$/.test(adj)) english = adj;
        else english = a.comp === "COMP" ? (ic ? ic[0] : "more " + adj) + " / rather " + adj : a.comp === "SUPER" ? (ic ? ic[1] : "most " + adj) + " / very " + adj : adj;
        const caseLbl = (term(a.case) || {}).label;
        if (caseLbl) notes.push("A describing word matches its noun. This one goes with a " + [(term(a.gender) || {}).label, (term(a.num) || {}).label, "noun"].filter(Boolean).join(" ") + " in the " + caseLbl + ".");
      } else {
        const OBL = { i: "me", we: "us", he: "him", she: "her", they: "them", who: "whom", "he/she/it": "him/her/it" };
        let pg = gloss;
        // indefinite pronouns: the dictionary lists one gloss for every gender ("anyone/anybody/anything"),
        // so aliquid read "anyone". The neuter says "thing", the masculine/feminine "someone", and so on.
        const ind = indefinite(meanSrc || "", e, a);
        const rel = relative(meanSrc, a);
        if (ind) pg = ind;
        else if (rel) pg = rel;
        // hi "these", illae "those"
        else if (a.num === "P" && /^(this|that)$/.test(pg)) pg = pg === "this" ? "these" : "those";
        // is, ea, id ("he/she/it/they (by GENDER/NUMBER)"): the pronoun the form's gender and number
        // give, so eas is "them", not "him"
        if (/^he\/she\/it/i.test(meanSrc || "")) pg = a.num === "P" ? "they" : a.gender === "F" ? "she" : a.gender === "N" ? "it" : a.gender === "M" ? "he" : "he/she/it";
        if (ind || rel) { /* already fitted to gender and number */ }
        else if (a.gender === "N" && /^who\b/i.test(pg)) pg = /\?/.test(pg) || /^who\/what\/which\?/i.test(meanSrc || "") ? "what?" : "which, what";
        else if (a.case && a.case !== "NOM" && a.case !== "VOC" && OBL[pg.toLowerCase()]) pg = OBL[pg.toLowerCase()];
        english = pg;
        if (a.case === "GEN" && !rel) english = "of " + pg;
        else if (a.case === "DAT") english = "to/for " + pg;
        else if (a.case === "ABL") english = "by/with/from " + pg;
      }
    } else if (r.direct) {
      if (e.pos === "ADV") {
        push(r.direct.comp === "X" ? "POS" : r.direct.comp);
        const g = gloss;
        const IC = { well: ["better", "best"], soon: ["sooner", "soonest"], early: ["earlier", "earliest"], badly: ["worse", "worst"], much: ["more", "most"], little: ["less", "least"], "too little": ["less", "least, not at all"] };
        const ic = IC[g.toLowerCase()];
        // an adverb listed on its own as a comparative or superlative already means it (maxime "especially")
        const own = e.a.comp === "COMP" || e.a.comp === "SUPER";
        english = own ? g : r.direct.comp === "COMP" ? (ic ? ic[0] : "more " + g) : r.direct.comp === "SUPER" ? (ic ? ic[1] : "most / very " + g) : g;
        notes.push("Adverbs never change their ending.");
      } else if (e.pos === "PREP") {
        push(e.a.case);
        english = gloss;
        notes.push("A small word that goes in front of a noun (a preposition). The noun after it goes in the " + ((term(e.a.case) || {}).label || e.a.case) + ".");
      } else {
        english = gloss;
        notes.push(e.pos === "CONJ" ? "A joining word, like \"and\" or \"because\" (a conjunction). It never changes form." : "An exclamation, like \"oh!\" (an interjection). It never changes form.");
      }
    }
    // a word with no forms to translate (cumi, eleison: an indeclinable verb) still says what it means
    if (!english.trim()) english = gloss;
    const T2 = r.trick;
    if (T2) {
      const f = (x) => (x || "").replace(/u(?=[aeio])/g, (m, i, str) => (i === 0 || "aeio".includes(str[i - 1]) ? "v" : m));
      if (T2.kind === "syncope") notes.unshift("Short for " + f(T2.form) + ". Latin often drops the -v- in the perfect tense.");
      else if (T2.kind === "spelling") notes.unshift("Another spelling of " + f(T2.form) + ".");
      else if (T2.kind === "medieval") notes.unshift("Probably a later or Church Latin spelling of " + f(T2.form) + ". Check the context.");
      else if (T2.kind === "prefix") notes.unshift("Same word as " + f(T2.form) + ": the end of the prefix changes to match the next letter (ad + s → ass).");
      else if (T2.kind === "prefixed") notes.unshift("Compound word: " + T2.prefix + "- (" + T2.mean.replace(/;\s*$/, "") + ") + " + f(T2.rest) + ".");
      else if (T2.kind === "suffix") notes.unshift("This word is not in the dictionary. It is built from " + (e && e.derived ? engine.dictionaryForm(e.derived.from).text + " (" + firstGloss(e.derived.from.mean) + ")" : "another word") + " + the ending -" + T2.suffix + " (" + (e && e.derived ? suffixMean(e.derived.suffix.mean) : "") + "). So the translation is a best guess.");
      else if (T2.kind === "compound") notes.unshift("Two words written as one: " + T2.parts.map(f).join(" + ") + ".");
    }
    if (r.genComp) notes.unshift("This is the " + (a.comp === "COMP" ? "\"more ___\" (comparative)" : "\"most ___\" (superlative)") + " form of the word.");
    if (r.enclitic) notes.unshift("Ends in \"-" + (r.enclitic.text === "ue" ? "ve" : r.enclitic.text) + "\" (" + r.enclitic.meaning + "), a small word stuck onto the end.");
    if (r.enclitic && r.enclitic.text === "que") english = "and " + english;
    if (r.enclitic && r.enclitic.text === "ue") english = "or " + english;
    if (r.enclitic && r.enclitic.text === "cum") english = "with " + english.replace(/^by\/with\/from /, "");
    if (r.enclitic && r.enclitic.text === "ne") english += "?";
    return { tags: tags.filter(Boolean), english: english.replace(/\s+/g, " ").trim(), notes };
  }

  // A dictionary lists a word by a few of its forms (meditor, meditari, meditatus sum). To a beginner they
  // look like three words, so each gets what it says: [{ text, english }] for a verb ("I meditate", "to
  // meditate", "I meditated") or a noun ("the king", "of the king"), or { text, use } where the forms mean the
  // same and differ in gender. [] for a word with one form. hw: engine.dictionaryForm(e).
  const GENDERS = { M: "masculine", F: "feminine", N: "neuter" };
  function headForms(hw, e, engine) {
    const forms = hw.forms || [];
    if (forms.length < 2) return [];
    return forms.map((f) => {
      if (f.genders) return { text: f.text, use: f.genders.length === 3 ? "any gender" : f.genders.map((g) => GENDERS[g]).join(" or ") };
      if (e.pos === "ADJ") return { text: f.text, use: "the “of” form" };
      // meditatus sum: two words that make one verb
      const x = / sum$/.test(f.text) ? { pos: "V", a: { mood: "IND", tense: "PERF", voice: "PASSIVE", person: "1", num: "S" } } : f.x;
      let english = describe({ e, x }, engine, e.mean).english
        .replace(/ \(or: .*\)$/, "").replace(/ \(as the subject\)$/, "").replace(/^(\(having been\)|having been) /, "").replace("(being) ", "");
      if (e.a.kind === "IMPERS") english = english.replace(/^he\/she\/it /, "it ");
      return { text: f.text, english };
    });
  }

  const AGE = { A: "archaic", B: "early Latin", C: "classical", D: "late Latin", E: "later Latin", F: "medieval", G: "scholarly/Renaissance", H: "modern" };
  const FREQ = { A: "very common", B: "common", C: "fairly common", D: "uncommon", E: "rare", F: "very rare", I: "inscriptions only", M: "graffiti only", N: "Pliny only" };

  // For a label on a parse: what it means, and the other choices in the same category,
  // each with this word's form when it has one.
  const GROUPS = {
    tense: { title: "Tense: when it happens", keys: ["PRES", "IMPF", "FUT", "PERF", "PLUP", "FUTP"] },
    voice: { title: "Voice: who does the action", keys: ["ACTIVE", "PASSIVE"] },
    mood: { title: "Mood: what kind of statement", keys: ["IND", "SUB", "IMP", "INF"] },
    person: { title: "Person and number: who the subject is", keys: ["1S", "2S", "3S", "1P", "2P", "3P"] },
    case: { title: "Case: its job in the sentence", keys: ["NOM", "GEN", "DAT", "ACC", "ABL", "VOC", "LOC"] },
    num: { title: "Number: how many", keys: ["S", "P"] },
    gender: { title: "Gender", keys: ["M", "F", "N"] },
    comp: { title: "Degree: how much", keys: ["POS", "COMP", "SUPER"] },
  };
  const groupOf = (k) => Object.keys(GROUPS).find((g) => GROUPS[g].keys.includes(k)) || (k === "C" ? "gender" : null);
  function options(r, key, engine) {
    const g = groupOf(key);
    const t = term(key);
    if (!g || !t) return t ? { title: t.label, help: t.help, items: [] } : null;
    const e = r.e, x = r.x;
    const a = x ? x.a : r.u ? r.u.a : {};
    const pos = x ? x.pos : r.u ? r.u.pos : e && e.pos;
    const dep = e && e.a.kind === "DEP";
    let keys = GROUPS[g].keys;
    if (g === "case" && !keys.some((k) => k === "LOC" && key === "LOC")) keys = keys.filter((k) => k !== "LOC");
    if (g === "mood" && pos === "V" && a.mood !== "INF") keys = keys.filter((k) => k !== "INF").concat(["INF"]);
    const form = (pred) => {
      if (!e || !x || e.derived) return "";
      const f = engine.formsSplit(e, pred, 1)[0];
      return f ? { s: f.s, e: f.e } : "";
    };
    const items = keys.map((k) => {
      let f = "";
      if (pos === "V" && x) {
        const base = { tense: a.tense, voice: a.voice, mood: a.mood, person: a.person, num: a.num };
        let want = Object.assign({}, base);
        if (g === "tense") want.tense = k;
        if (g === "voice") want.voice = k;
        if (g === "person") { want.person = k[0]; want.num = k[1]; }
        if (g === "mood") {
          const finite = a.mood === "IND" || a.mood === "SUB";
          const pn = ["1", "2", "3"].includes(a.person) && ["S", "P"].includes(a.num) ? { person: a.person, num: a.num } : { person: "3", num: "S" };
          if (k === "IND") want = Object.assign({ tense: finite ? a.tense : "PRES", voice: a.voice, mood: "IND" }, pn);
          if (k === "SUB") want = Object.assign({ tense: finite && ["PRES", "IMPF", "PERF", "PLUP"].includes(a.tense) ? a.tense : "PRES", voice: a.voice, mood: "SUB" }, pn);
          if (k === "IMP") want = { tense: "PRES", voice: a.voice, mood: "IMP", person: "2", num: a.person === "2" && ["S", "P"].includes(a.num) ? a.num : "S" };
          if (k === "INF") want = { tense: a.mood === "INF" ? a.tense : ["PERF", "PLUP", "FUTP"].includes(a.tense) ? "PERF" : "PRES", voice: a.voice, mood: "INF" };
        }
        const perfSys = ["PERF", "PLUP", "FUTP"].includes(want.tense) && (want.mood === "IND" || want.mood === "SUB");
        if (dep && g === "voice") f = "";
        else if (perfSys && (want.voice === "PASSIVE" || dep)) {
          // perfect-system passives (and deponents) are two words: participle + a form of sum
          const pl = want.num === "P";
          const ppp = form((y) => y.pos === "VPAR" && y.a.tense === "PERF" && y.a.voice === "PASSIVE" && y.a.case === "NOM" && y.a.num === (pl ? "P" : "S") && (y.a.gender === "M" || y.a.gender === "X" || y.a.gender === "C"));
          const SUM = { IND: { PERF: ["sum", "es", "est", "sumus", "estis", "sunt"], PLUP: ["eram", "eras", "erat", "eramus", "eratis", "erant"], FUTP: ["ero", "eris", "erit", "erimus", "eritis", "erunt"] }, SUB: { PERF: ["sim", "sis", "sit", "simus", "sitis", "sint"], PLUP: ["essem", "esses", "esset", "essemus", "essetis", "essent"] } };
          const idx = (+want.person - 1) + (pl ? 3 : 0);
          const aux = (SUM[want.mood] && SUM[want.mood][want.tense] || [])[idx];
          f = ppp && aux ? { s: ppp.s, e: ppp.e, t: " " + aux } : "";
        } else f = form((y) => y.pos === "V" && Object.keys(want).every((kk) => want[kk] === undefined || y.a[kk] === want[kk]));
      } else if (x && ["N", "ADJ", "PRON", "NUM", "VPAR"].includes(pos)) {
        const want = { case: a.case, num: a.num, gender: a.gender };
        if (g === "case") want.case = k;
        if (g === "num") want.num = k;
        if (g === "gender") want.gender = k;
        const gOk = (y) => pos === "N" || g !== "gender" ? true : y.a.gender === want.gender || y.a.gender === "X" || (y.a.gender === "C" && want.gender !== "N");
        const extra = (y) => (pos === "ADJ" ? (g === "comp" ? y.a.comp === k : y.a.comp === a.comp) : true) && (pos === "VPAR" ? y.a.tense === a.tense && y.a.voice === a.voice : true);
        const ag = a.gender;
        const gm = (yg) => pos === "N" || !ag || ag === "X" || yg === ag || yg === "X" || yg === "C" || (ag === "C" && (yg === "M" || yg === "F"));
        if (pos === "N" && g === "gender") f = "";
        else f = form((y) => y.pos === pos && y.a.case === want.case && y.a.num === want.num && (g === "gender" ? gOk(y) : gm(y.a.gender)) && extra(y));
      }
      const cur = k === key || (g === "gender" && key === "C" && (k === "M" || k === "F"));
      return { key: k, label: T[k][0], help: T[k][1], form: f, current: cur };
    });
    let note = "";
    if (pos === "N" && g === "gender") note = "A noun's gender never changes. Describing words change their ending to match it.";
    if (dep && g === "voice") note = "This verb only has passive-looking forms, but translate them as a normal verb. It is called a deponent verb.";
    if (g === "mood" && pos === "V") note = "The subjunctive has no one English match. Its meaning depends on the sentence.";
    return { title: GROUPS[g].title, label: t.label, help: t.help, items, note };
  }

  root.LatinEnglish = { headForms, options, describe, describeCases, hasJob: (c) => !!CASE_S[c], summary, compare, verbPhrase, firstGloss, AGE, FREQ, term, T, CAT, _v: { past, pp, ing, s3, plural } };
  if (typeof module !== "undefined") module.exports = root.LatinEnglish;
})(typeof window !== "undefined" ? window : globalThis);
