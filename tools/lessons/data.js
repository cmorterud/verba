// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The grammar lessons at lessons/ (tools/site/collections/lessons.js draws them). Written by an AI model
// (Claude), for a reader who knows almost no Latin: the main point first, short sentences, examples.
//
// Every Latin example and question is a piece of a Bible verse, word for word as bible/ has it (the
// brackets and verse-line strokes aside). tests/lessons.test.js checks that, and checks each question's
// answer (check) against the verse's machine parse where there is one and the dictionary's readings of
// the word.
//
// part, on the first lesson of a group, is the heading over that group in the list at lessons/.
// A lesson: { id, title, gives (one line for the list), point, say: [paragraphs], table: { head, rows },
//   eg: [[ref, latin, english, is]], forms, more (folded), ask: [question] }
// forms: the endings of the words after a small word matter in this lesson, so its answers show them too (forms.js).
// is, there and in a question: the form of a word where the verse alone leaves two open, { "<word>": "ABL" } (a case, or IMP).
// ref is <book>-<chapter>-<verse>. A question:
//   { ref, la, word, is, words, q, options: [the right answer first], why, en (the piece in English), check }
//   words: [[latin, english]], the help under the question. It has every word of la but the one asked about
//     and those the question itself quotes. The reader is taken to know no Latin.
//   check: what the dictionary must allow for the word (case, num, person, tense, mood, voice; pos VPAR
//   for a participle, kind DEP for a deponent), and rel,
//   its job in the parse.
"use strict";

module.exports = [
  {
    part: "The basics",
    id: "who-does-it",
    title: "The ending says who does it",
    gives: "One Latin word can be a whole English sentence.",
    point: "Look at the end of a verb. It tells you who is doing the action.",
    say: [
      "A <b>verb</b> is an action word, like “love” or “see”. Latin often has no separate word for “I” or “they”. The verb’s ending says it.",
    ],
    table: {
      head: ["The verb ends in", "Who does it", "Example"],
      rows: [
        ["-o or -m", "I", "<i>amo</i>, I love"],
        ["-s", "you (one person)", "<i>amas</i>, you love"],
        ["-t", "he, she or it", "<i>amat</i>, he loves"],
        ["-mus", "we", "<i>amamus</i>, we love"],
        ["-tis", "you (several people)", "<i>amatis</i>, you all love"],
        ["-nt", "they", "<i>amant</i>, they love"],
      ],
    },
    eg: [
      ["mt-5-8", "Deum videbunt", "they will see God"],
      ["jo-13-34", "Mandatum novum do vobis", "I give you a new commandment"],
    ],
    more: "One odd one: in the past form that means “did” or “has done”, “I” ends in <i>-i</i> (<i>amavi</i>, I loved) and “you” ends in <i>-sti</i> (<i>amavisti</i>, you loved).",
    ask: [
      { ref: "jo-13-34", la: "Mandatum novum do vobis", word: "do", words: [["Mandatum novum", "a new commandment"], ["vobis", "to you"]], q: "Who is giving?", options: ["I", "you", "they"], why: "<i>do</i> ends in <b>-o</b>. That means “I”.", en: "I give you a new commandment", check: { person: "1", num: "S" } },
      { ref: "mt-5-8", la: "ipsi Deum videbunt", word: "videbunt", words: [["ipsi", "themselves"], ["Deum", "God"]], q: "Who will see?", options: ["they", "we", "he"], why: "<i>videbunt</i> ends in <b>-nt</b>. That means “they”.", en: "they will see God", check: { person: "3", num: "P", tense: "FUT" } },
      { ref: "jo-21-15", la: "scis quia amo te", word: "scis", words: [["quia", "that"], ["amo te", "I love you"]], q: "Who knows?", options: ["you (one person)", "I", "they"], why: "<i>scis</i> ends in <b>-s</b>. That means “you” (one person).", en: "you know that I love you", check: { person: "2", num: "S" } },
      { ref: "jo-3-2", la: "scimus quia a Deo venisti magister", word: "scimus", words: [["quia", "that"], ["a Deo", "from God"], ["venisti", "you have come"], ["magister", "as a teacher"]], q: "Who knows?", options: ["we", "you all", "they"], why: "<i>scimus</i> ends in <b>-mus</b>. That means “we”.", en: "we know that you have come from God as a teacher", check: { person: "1", num: "P" } },
      { ref: "mt-5-14", la: "estis lux mundi", word: "estis", words: [["lux mundi", "the light of the world"]], q: "Who is the light?", options: ["you (several people)", "we", "they"], why: "<i>estis</i> ends in <b>-tis</b>. That means “you all”.", en: "you are the light of the world", check: { person: "2", num: "P" } },
      { ref: "jo-3-16", la: "Sic enim Deus dilexit mundum", word: "dilexit", words: [["Sic enim", "for so"], ["Deus", "God"], ["mundum", "the world"]], q: "Who loved?", options: ["he", "I", "you"], why: "<i>dilexit</i> ends in <b>-t</b>. That means “he” (here: God).", en: "For God so loved the world", check: { person: "3", num: "S" } },
    ],
  },
  {
    id: "subject",
    title: "Who is doing it: the subject",
    gives: "Find the one the sentence is about.",
    point: "The subject is who or what does the action. Latin marks it with its ending, not its place.",
    say: [
      "Find the verb first. Then ask: <b>who</b> did it? That word is the <b>subject</b>. Its form is called the <b>nominative</b>.",
      "The subject can come before the verb or after it. So do not guess from the word order.",
    ],
    table: {
      head: ["A subject often ends in", "Example"],
      rows: [
        ["-us", "<i>Dominus</i>, the Lord"],
        ["-a", "<i>Maria</i>, Mary"],
        ["-um (only some words)", "<i>verbum</i>, the word"],
        ["-i or -ae (more than one)", "<i>cæli</i>, the heavens"],
        ["many others", "<i>veritas</i> (truth), <i>pater</i> (father), <i>lux</i> (light), <i>homo</i> (person)"],
      ],
    },
    eg: [
      ["jo-11-35", "lacrymatus est Iesus", "Jesus wept"],
      ["ps-18-2", "Cæli enarrant gloriam Dei", "The heavens tell the glory of God"],
    ],
    more: "Some endings are shared. <i>-a</i> can be one person or thing (<i>Maria</i>, <i>vita</i>) or several things (<i>verba</i>, words). The verb helps. If it ends in <i>-nt</i>, more than one did it. If it ends in <i>-t</i> with no <i>n</i>, usually one did.",
    ask: [
      { ref: "gn-1-1", la: "In principio creavit Deus cælum, et terram", word: "Deus", words: [["In principio", "in the beginning"], ["creavit", "created"], ["cælum", "heaven"], ["et", "and"], ["terram", "earth"]], q: "What is <i>Deus</i> (God) doing here?", options: ["It is the one who created", "It is the thing that was created", "It says when it happened"], why: "<i>Deus</i> (God) is the subject. He does the creating, even though the verb comes first.", en: "In the beginning God created heaven and earth", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-3-35", la: "Pater diligit Filium", word: "Pater", words: [["diligit", "loves"], ["Filium", "the Son"]], q: "What is <i>Pater</i> (the Father) doing?", options: ["He is the one who loves", "He is the one who is loved"], why: "<i>Pater</i> (the Father) is the subject form. <i>Filium</i> (the Son) has the ending for the one loved.", en: "The Father loves the Son", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-8-32", la: "et veritas liberabit vos", word: "veritas", words: [["et", "and"], ["liberabit", "will set free"], ["vos", "you"]], q: "What will set you free?", options: ["the truth", "you", "nothing is said"], why: "<i>veritas</i> (truth) is the subject. <i>vos</i> (you) are the ones set free.", en: "and the truth will set you free", check: { case: "NOM", rel: "nsubj" } },
      { ref: "mt-4-4", la: "Non in solo pane vivit homo", word: "homo", words: [["Non", "not"], ["in solo pane", "on bread alone"], ["vivit", "lives"]], q: "Who lives?", options: ["a person", "bread", "God"], why: "<i>homo</i> (a person) is the subject, at the very end. <i>pane</i> (bread) comes after <i>in</i>, so it is not the subject.", en: "A person does not live on bread alone", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-14-27", la: "non quomodo mundus dat, ego do vobis", word: "mundus", words: [["non", "not"], ["quomodo", "as"], ["dat", "gives"], ["ego", "I"], ["do", "give"], ["vobis", "to you"]], q: "<i>mundus</i> is “the world”. Who gives in the first part?", options: ["the world", "I", "you"], why: "<i>mundus</i> (the world) is the subject of <i>dat</i> (gives). <i>ego</i> (I) goes with <i>do</i> (I give).", en: "not as the world gives do I give to you", check: { case: "NOM", rel: "nsubj" } },
    ],
  },
  {
    id: "object",
    title: "Who it happens to: the object",
    gives: "The ending -m is a big clue.",
    point: "The object is who or what the action happens to. It often ends in -m. For more than one, it often ends in -s.",
    say: [
      "In “the Father loves the Son”, the Son is the <b>object</b>. The love happens to him. This form is called the <b>accusative</b>.",
    ],
    table: {
      head: ["An object often ends in", "Example"],
      rows: [
        ["-am", "<i>terram</i>, the earth"],
        ["-um", "<i>filium</i>, the son"],
        ["-em", "<i>lucem</i>, the light; <i>veritatem</i>, the truth"],
        ["-os, -as, -es (several)", "<i>gentes</i>, the nations"],
      ],
    },
    eg: [
      ["jo-8-32", "cognoscetis veritatem", "you will know the truth"],
      ["jo-3-35", "Pater diligit Filium", "The Father loves the Son"],
    ],
    more: "The word after <i>ad</i> (to) or <i>per</i> (through) gets this ending too. It is not an object then. Some words look the same as subject and as object, like <i>verbum</i> (word). They are called <b>neuter</b>. And <i>-es</i> can be a subject too.",
    ask: [
      { ref: "gn-1-4", la: "Et vidit Deus lucem", word: "lucem", words: [["Et", "and"], ["vidit", "saw"], ["Deus", "God"]], q: "What is <i>lucem</i> (light) doing?", options: ["It is what God saw", "It is the one who saw"], why: "<i>lucem</i> ends in <b>-em</b>. It is the object: the light is what was seen.", en: "And God saw the light", check: { case: "ACC", rel: "obj" } },
      { ref: "jo-6-35", la: "Ego sum panis vitæ: qui venit ad me, non esuriet", word: "me", words: [["Ego sum", "I am"], ["panis vitæ", "the bread of life"], ["qui", "who"], ["venit", "comes"], ["ad", "to"], ["non esuriet", "will not be hungry"]], q: "The Latin word <i>me</i> means “me”. What is it doing here?", options: ["Where the person comes: to me", "The one who is coming"], why: "<i>ad</i> means “to”. The word after it takes the object form, even a short one like <i>me</i>. So <i>ad me</i> is “to me”.", en: "I am the bread of life: whoever comes to me will not be hungry", check: { case: "ACC" } },
      { ref: "lc-2-7", la: "Et peperit filium suum primogenitum", word: "filium", words: [["Et", "and"], ["peperit", "she gave birth to"], ["suum", "her"], ["primogenitum", "firstborn"]], q: "Which is true about <i>filium</i> (son)?", options: ["It is who was born", "It is who gave birth"], why: "<i>filium</i> (son) ends in <b>-um</b>: the object. The mother is hidden in the verb <i>peperit</i> (she gave birth).", en: "And she gave birth to her firstborn son", check: { case: "ACC", rel: "obj" } },
      { ref: "mt-6-11", la: "Panem nostrum supersubstantialem da nobis hodie", word: "Panem", words: [["nostrum", "our"], ["supersubstantialem", "supersubstantial (people usually say “daily”)"], ["da", "give"], ["nobis", "to us"], ["hodie", "today"]], q: "What is asked for?", options: ["bread", "us", "today"], why: "<i>Panem</i> (bread) ends in <b>-em</b>. It is the object of <i>da</i> (give).", en: "Give us today our supersubstantial bread (the usual prayer says “daily bread”)", check: { case: "ACC", rel: "obj" } },
      { ref: "ps-99-3", la: "ipse fecit nos", word: "nos", words: [["ipse", "he himself"], ["fecit", "made"]], q: "What does <i>nos</i> mean here?", options: ["us: we were made", "we: we did the making"], why: "<i>ipse</i> (he himself) does the making. <i>nos</i> is who he made. <i>nos</i> can mean “we” or “us”, so the rest of the sentence decides.", en: "he made us", check: { case: "ACC", rel: "obj" } },
    ],
  },
  {
    id: "is",
    title: "Saying what something is",
    gives: "The six present forms of “to be”.",
    point: "Learn sum, es, est, sumus, estis, sunt. They mean “am, are, is”.",
    say: [
      "These words link two things: “I am the way”. When you say one thing <b>is</b> another, both take the <b>subject</b> form. There is no object.",
      "Latin sometimes leaves “is” out. Then you add it in English.",
      "For the past, <i>erat</i> is “was”.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["sum", "I am"], ["es", "you are (one person)"], ["est", "he, she or it is"],
        ["sumus", "we are"], ["estis", "you are (several)"], ["sunt", "they are"],
      ],
    },
    eg: [
      ["jo-10-11", "Ego sum pastor bonus", "I am the good shepherd"],
      ["1jo-4-8", "Deus charitas est", "God is love"],
    ],
    more: "<i>erant</i> is “were”. The future is <i>erit</i> (will be).",
    ask: [
      { ref: "jo-14-6", la: "sum via, et veritas, et vita", word: "sum", words: [["via", "the way"], ["et", "and"], ["veritas", "the truth"], ["vita", "the life"]], q: "What does <i>sum</i> mean?", options: ["I am", "you are", "they are"], why: "<i>sum</i> is “I am”.", en: "I am the way, and the truth, and the life", check: { person: "1", num: "S" } },
      { ref: "mt-16-16", la: "es Christus, filius Dei vivi", word: "es", words: [["Christus", "the Christ"], ["filius Dei vivi", "the Son of the living God"]], q: "What does <i>es</i> mean?", options: ["you are", "he is", "I am"], why: "<i>es</i> is “you are”, said to one person.", en: "You are the Christ, the Son of the living God", check: { person: "2", num: "S" } },
      { ref: "jo-18-38", la: "Quid est veritas?", word: "est", words: [["Quid", "what"], ["veritas", "truth"]], q: "What does <i>est</i> mean?", options: ["is", "are", "was"], why: "<i>est</i> is “is”.", en: "What is truth?", check: { person: "3", num: "S", tense: "PRES" } },
      { ref: "jo-1-1", la: "In principio erat verbum", word: "erat", words: [["In principio", "in the beginning"], ["verbum", "the Word"]], q: "What does <i>erat</i> mean?", options: ["was", "is", "will be"], why: "<i>erat</i> is the past: “was”.", en: "In the beginning was the Word", check: { tense: "IMPF" } },
      { ref: "mt-5-3", la: "quoniam ipsorum est regnum cælorum", word: "regnum", is: { regnum: "NOM" }, words: [["quoniam", "for"], ["ipsorum", "theirs"], ["est", "is"], ["cælorum", "of the heavens"]], q: "<i>regnum</i> is “kingdom”. What is it doing here?", options: ["The subject: the kingdom is theirs", "The object: they take the kingdom"], why: "“Is” has no object. <i>regnum</i> (kingdom) is the subject.", en: "for theirs is the kingdom of heaven", check: { case: "NOM" } },
    ],
  },
  {
    id: "of",
    title: "“Of”: the genitive",
    gives: "Whose is it?",
    point: "Latin often says “of” with an ending instead of a word.",
    say: [
      "<i>Dei</i> means “of God” or “God’s”. This form is called the <b>genitive</b>. It usually sits next to the thing it belongs with.",
    ],
    table: {
      head: ["“Of” often ends in", "Example"],
      rows: [
        ["-i", "<i>Dei</i>, of God"],
        ["-ae (also written -æ)", "<i>vitæ</i>, of life"],
        ["-is", "<i>patris</i>, of the father"],
        ["-orum, -arum, -um (several)", "<i>cælorum</i>, of the heavens"],
      ],
    },
    eg: [
      ["ps-18-2", "gloriam Dei", "the glory of God"],
      ["jo-6-35", "panis vitæ", "the bread of life", { vitæ: "GEN" }],
    ],
    more: "These endings have other jobs too. <i>-i</i> and <i>-æ</i> can also be several subjects: <i>cæli</i>, the heavens. <i>-is</i> can be a plain subject: <i>panis</i>, bread. <i>-um</i> is often an object. Look for the word it belongs with.",
    ask: [
      { ref: "mt-5-14", la: "Vos estis lux mundi", word: "mundi", is: { mundi: "GEN" }, words: [["Vos estis", "you are"], ["lux", "the light"]], q: "What does <i>mundi</i> mean?", options: ["of the world", "to the world", "the world (doing something)"], why: "<i>mundi</i> ends in <b>-i</b>: “of the world”. So, “the light of the world”.", en: "You are the light of the world", check: { case: "GEN" } },
      { ref: "jo-6-35", la: "Ego sum panis vitæ", word: "vitæ", is: { vitæ: "GEN" }, words: [["Ego sum", "I am"], ["panis", "bread"]], q: "Which is right?", options: ["bread of life", "life of bread"], why: "<i>vitæ</i> is the “of” word: “of life”. <i>panis</i> also ends in -is, but here it is the plain subject form: “bread”.", en: "I am the bread of life", check: { case: "GEN" } },
      { ref: "ps-18-2", la: "Cæli enarrant gloriam Dei", word: "Dei", words: [["Cæli", "the heavens"], ["enarrant", "tell"], ["gloriam", "the glory"]], q: "Whose glory?", options: ["God’s", "the heavens’"], why: "<i>Dei</i> is “of God”. It stands next to <i>gloriam</i>. <i>Cæli</i> also ends in -i, but here it is who does the telling: the heavens.", en: "The heavens tell the glory of God", check: { case: "GEN" } },
      { ref: "mt-5-3", la: "regnum cælorum", word: "cælorum", words: [["regnum", "the kingdom"]], q: "What does <i>cælorum</i> mean?", options: ["of the heavens", "the heavens (as the object)", "in heaven"], why: "<i>-orum</i> is “of” with several. So “of the heavens”.", en: "the kingdom of the heavens", check: { case: "GEN", num: "P" } },
      { ref: "gn-4-9", la: "Num custos fratris mei sum ego?", word: "fratris", is: { fratris: "GEN" }, words: [["Num", "a word that opens a question"], ["custos", "keeper, guard"], ["mei", "my"], ["sum ego", "am I"]], q: "What does <i>fratris</i> mean?", options: ["of the brother", "the brother (who does something)", "to the brother"], why: "<i>fratris</i> ends in <b>-is</b>: “of my brother”. So, “my brother’s keeper”.", en: "Am I my brother’s keeper?", check: { case: "GEN" } },
    ],
  },
  {
    id: "to-for",
    title: "“To” and “for”: the dative",
    gives: "Who gets it?",
    point: "The dative is the one who gets something, or the one it is for.",
    say: [
      "In “give us bread”, <i>us</i> is who gets it. Latin has a form for this, called the <b>dative</b>. Say “to” or “for” in English.",
      "Going <b>to</b> a place is different. Latin uses <i>ad</i>: <i>ad patrem</i>, to the father.",
    ],
    table: {
      head: ["The dative is often", "Example"],
      rows: [
        ["mihi, tibi", "to me, to you"],
        ["ei, eis", "to him or her, to them"],
        ["nobis, vobis", "to us, to you all"],
        ["-o, -i", "<i>Domino</i>, to the Lord; <i>patri</i>, to the father"],
      ],
    },
    eg: [
      ["mt-6-11", "da nobis", "give to us"],
      ["jo-14-27", "Pacem relinquo vobis", "I leave peace to you"],
    ],
    more: "<i>nobis</i>, <i>vobis</i> and <i>-o</i> can also be the “by, with, from” form. If a small word like <i>in</i> or <i>cum</i> (with) stands before it, it is not “to”.",
    ask: [
      { ref: "jo-4-7", la: "Da mihi bibere", word: "mihi", words: [["Da", "give"], ["bibere", "to drink"]], q: "What does <i>mihi</i> mean?", options: ["to me", "I (doing it)", "of me"], why: "<i>mihi</i> is “to me”. The sentence means “Give me a drink”.", en: "Give me to drink", check: { case: "DAT" } },
      { ref: "jo-13-34", la: "Mandatum novum do vobis", word: "vobis", words: [["Mandatum novum", "a new commandment"], ["do", "I give"]], q: "Who gets the commandment?", options: ["you", "me", "God"], why: "<i>vobis</i> is “to you” (several people).", en: "I give you a new commandment", check: { case: "DAT" } },
      { ref: "ps-117-1", la: "Confitemini Domino quoniam bonus", word: "Domino", words: [["Confitemini", "give praise"], ["quoniam", "for"], ["bonus", "good"]], q: "What does <i>Domino</i> mean here?", options: ["to the Lord", "the Lord (speaking)", "of the Lord"], why: "<i>Domino</i> is the dative: praise is given <b>to</b> the Lord.", en: "Give praise to the Lord, for he is good", check: { case: "DAT" } },
      { ref: "mc-2-5", la: "dimittuntur tibi peccata tua", word: "tibi", words: [["dimittuntur", "are forgiven"], ["peccata tua", "your sins"]], q: "What does <i>tibi</i> add?", options: ["The forgiveness is for you", "You are the one forgiving", "The sins are someone else’s"], why: "<i>tibi</i> is “for you”.", en: "your sins are forgiven you", check: { case: "DAT" } },
      { ref: "gn-3-12", la: "dedit mihi de ligno", word: "mihi", words: [["dedit", "she gave"], ["de ligno", "from the tree"]], q: "Who was given fruit of the tree?", options: ["me", "her", "them"], why: "<i>mihi</i> is “to me”.", en: "she gave me from the tree", check: { case: "DAT" } },
    ],
  },
  {
    id: "small-words",
    forms: true,
    title: "Small words: in, to, with, from",
    gives: "They change the ending of the next word.",
    point: "Read the small word and the word after it together, as one piece.",
    say: [
      "A <b>preposition</b> is a small word like “in” or “with”. In Latin, it decides the form of the word after it.",
      "<i>in</i> is the one to watch. With one ending it means “in” (staying). With another it means “into” (moving).",
      "<i>in cælis</i> is “in the heavens”. <i>in cælum</i> is “into heaven”. If the word after <i>in</i> ends in <i>-m</i>, it usually means “into” or “onto”.",
    ],
    table: {
      head: ["Small word", "Means"],
      rows: [
        ["in", "in, on; or into"],
        ["ad", "to, toward"],
        ["cum", "with"],
        ["de", "from, about"],
        ["ex or e", "out of"],
        ["a or ab", "from, by"],
        ["per", "through"],
      ],
    },
    eg: [
      ["mt-6-9", "in cælis", "in the heavens"],
      ["act-9-4", "cadens in terram", "falling onto the ground", { cadens: "NOM" }],
    ],
    more: "The form used for “by, with, from” is called the <b>ablative</b>. <i>in</i> with this form means “in”. <i>in</i> with the object form (the <b>accusative</b>) is usually “into”, but not always: <i>credit in eum</i> is “believes in him”. <i>cum</i> can also start a part of the sentence that has its own verb. Then it means “when” or “since”: <i>cum vidisset</i>, “when he had seen”.",
    ask: [
      { ref: "jo-14-6", la: "nemo venit/ ad Patrem, nisi per me", word: "per", words: [["nemo", "no one"], ["venit", "comes"], ["ad Patrem", "to the Father"], ["nisi", "except"]], q: "What does <i>per me</i> mean?", options: ["through me", "with me", "from me"], why: "<i>per</i> means “through”.", en: "no one comes to the Father except through me", check: {} },
      { ref: "lc-18-13", la: "nolebat nec oculos ad cælum levare", word: "ad", words: [["nolebat", "he did not want"], ["nec", "not even"], ["oculos", "his eyes"], ["levare", "to lift"]], q: "What does <i>ad cælum</i> mean?", options: ["to heaven", "from heaven", "in heaven"], why: "<i>ad</i> means “to” or “toward”.", en: "he would not even lift his eyes to heaven", check: {} },
      { ref: "gn-1-4", la: "et divisit lucem a tenebris", word: "tenebris", words: [["et", "and"], ["divisit", "he divided"], ["lucem", "the light"]], q: "What does <i>a tenebris</i> mean?", options: ["from the darkness", "into the darkness", "of the darkness"], why: "<i>a</i> means “from”.", en: "and he divided the light from the darkness", check: { case: "ABL" } },
      { ref: "jo-8-12", la: "non ambulat in tenebris", word: "tenebris", words: [["non", "not"], ["ambulat", "walks"], ["in", "in, or into"]], q: "Is it “in” or “into” the darkness?", options: ["in: walking around inside it", "into: moving from outside"], why: "<i>tenebris</i> does not end in <b>-m</b>. So <i>in</i> means “in”.", en: "he does not walk in darkness", check: { case: "ABL" } },
      { ref: "lc-15-18", la: "Surgam, et ibo ad patrem meum", word: "patrem", words: [["Surgam", "I will get up"], ["et", "and"], ["ibo", "I will go"], ["meum", "my"]], q: "<i>ad</i> tells you. Where will he go?", options: ["to his father", "with his father", "away from his father"], why: "<i>ad</i> means “to”.", en: "I will get up and go to my father", check: { case: "ACC" } },
    ],
  },
  {
    id: "declensions",
    title: "Why endings differ: declensions",
    gives: "Nouns come in five families, each with its own endings.",
    point: "Latin nouns come in five families. Each family has its own set of endings.",
    say: [
      "A family like this is called a <b>declension</b>. They are just numbered: 1st, 2nd, 3rd, 4th and 5th.",
      "So one job can have different endings. <i>terram</i> (land) and <i>vocem</i> (voice) are both the object. One ends in <i>-am</i> and the other in <i>-em</i>, because they are in different families.",
      "You don’t have to learn this table. Come back to it when an ending puzzles you.",
      "A noun always stays in its own family. A describing word, like “good” or “your”, can use another family’s endings. <i>fides</i> (faith) is in the 5th, but “your faith” is <i>fides tua</i>, with the 1st family’s <i>-a</i>. The next lesson shows how that works.",
    ],
    table: {
      head: ["Family", "Subject", "Object", "“Of”"],
      rows: [
        ["<b>1st</b><br><i>terra</i>, land", "-a", "-am", "-æ"],
        ["<b>2nd</b><br><i>servus</i>, servant", "-us, -er or -um", "-um", "-i"],
        ["<b>3rd</b><br><i>vox</i>, voice", "many kinds", "-em", "-is"],
        ["<b>4th</b><br><i>manus</i>, hand", "-us", "-um", "-us"],
        ["<b>5th</b><br><i>dies</i>, day", "-es", "-em", "-ei"],
      ],
    },
    more: "Look down the “Object” column: every ending there has <i>-m</i>. The 2nd and 4th even share the same one, <i>-um</i>. The table is for one person or thing. For several, the endings change again: see <a href=\"./#declensions-nouns\">every ending of the five families</a>. To find a noun’s family, look at its “of” form, the second word in its dictionary entry. <i>vox, vocis</i> has <i>-is</i>, so it is 3rd. “It” words have one more rule: their subject and object forms are always the same. <i>nomen</i> (name) is both.",
    eg: [
      ["mc-11-22", "Habete fidem", "Have faith"],
      ["mt-6-11", "Panem nostrum", "our bread"],
      ["mc-5-34", "fides tua", "your faith"],
    ],
    ask: [
      { ref: "jo-20-1", la: "vidit lapidem", word: "lapidem", words: [["vidit", "she saw"]], q: "<i>lapidem</i> (stone) is in the 3rd family. What job does its ending show?", options: ["the object: she saw the stone", "the subject: the stone saw her", "“of”: she saw something of the stone"], why: "In the 3rd family, <b>-em</b> is the object ending. So the stone is what she saw.", en: "she saw the stone", check: { case: "ACC" } },
      { ref: "lc-1-42", la: "fructus ventris tui", word: "ventris", is: { ventris: "GEN", tui: "GEN" }, words: [["fructus", "the fruit"], ["tui", "your"]], q: "<i>ventris</i> (womb) is in the 3rd family too. What does <b>-is</b> tell you?", options: ["“of”: the fruit of your womb", "the object: something happens to the womb", "the subject: the womb does something"], why: "In the 3rd family, <b>-is</b> is the “of” ending. <i>tui</i> (your) is an “of” form too. It is a describing word, and a womb is a “he” word in Latin. With a “he” word it uses the 2nd family’s endings, so it ends in <b>-i</b>.", en: "the fruit of your womb", check: { case: "GEN" } },
      { ref: "jo-1-9", la: "Erat lux vera", word: "lux", words: [["Erat", "it was"], ["vera", "true"]], q: "The dictionary says <i>lux, lucis</i> (light). The second word is its “of” form. Which family is it in?", options: ["the 3rd", "the 1st", "the 2nd"], why: "Its “of” form, <i>lucis</i>, ends in <b>-is</b>. Only the 3rd family does that.", en: "it was the true light", check: { case: "NOM" } },
      { ref: "ps-37-3", la: "confirmasti super me manum tuam", word: "tuam", words: [["confirmasti", "you have laid firmly"], ["super me", "on me"], ["manum", "hand"]], q: "<i>tuam</i> (your) goes with <i>manum</i> (hand). Why does it end in <b>-am</b>, not <b>-um</b>?", options: ["It uses another family’s endings", "It is a different job in the sentence", "It describes “me”"], why: "Both words are the object. <i>manum</i> is in the 4th family, so it ends in <b>-um</b>. <i>tuam</i> is a describing word, so it changes to fit its noun. A hand is a “she” word in Latin. With a “she” word, <i>tuam</i> uses the 1st family’s ending: <b>-am</b>.", en: "you have laid your hand firmly on me", check: { case: "ACC" } },
      { ref: "jo-8-56", la: "ut videret diem meum", word: "diem", words: [["ut", "that"], ["videret", "he might see"], ["meum", "my"]], q: "<i>diem</i> (day) and <i>meum</i> (my) go together. Why do they end differently?", options: ["They use different families’ endings", "One is the subject, the other the object", "One is for several days"], why: "Both are the object. <i>diem</i> is in the 5th family, where the object ends in <b>-em</b>. <i>meum</i> is a describing word, and those never use the 5th family’s endings. They change to fit the noun. A day is a “he” word here. With a “he” word, <i>meum</i> uses the 2nd family’s ending: <b>-um</b>.", en: "that he might see my day", check: { case: "ACC" } },
    ],
  },
  {
    id: "describing-words",
    title: "Describing words: two kinds",
    gives: "One kind switches between two declensions. The other always uses the 3rd.",
    point: "Describing words come in two kinds. Each word stays in its own kind, whatever noun it describes.",
    say: [
      "A describing word is a word like “good” or “every”. Its grammar name is <b>adjective</b>. Its ending changes to match its noun. But it never copies the noun’s declension.",
      "<b>The first kind is like <i>bonus</i> (good).</b> With a “he” or “it” word it uses 2nd declension endings. With a “she” word it uses 1st declension endings.",
      "<b>The second kind is like <i>omnis</i> (every, all).</b> It always uses 3rd declension endings, with “he”, “she” and “it” words.",
      "The dictionary entry shows you the kind. <i>bonus, bona, bonum</i> ends in <i>-us, -a, -um</i>, so it is the first kind. <i>omnis, omne</i> ends in <i>-is, -e</i>, so it is the second.",
    ],
    table: {
      head: ["With", "First kind", "Second kind"],
      rows: [
        ["a “he” word", "<i>bonus</i>", "<i>omnis</i>"],
        ["a “she” word", "<i>bona</i>", "<i>omnis</i>"],
        ["an “it” word", "<i>bonum</i>", "<i>omne</i>"],
      ],
    },
    more: "Both kinds are common. The first has <i>magnus</i> (great), <i>sanctus</i> (holy), <i>meus</i> (my) and <i>tuus</i> (your). The second has <i>fortis</i> (strong), <i>dulcis</i> (sweet), <i>similis</i> (like) and <i>fidelis</i> (faithful). A few of the second kind look different in the dictionary, like <i>felix</i> (happy). “-ing” words, like <i>dicens</i> (saying), use 3rd declension endings too. Small words like <i>hic</i> (this) and <i>ille</i> (that) have some endings of their own. No describing word uses 4th or 5th declension endings. The table shows the subject form for one. The other forms stay in the same declensions: <i>bonum</i> and <i>omnem</i> are object forms for a “he” word.",
    eg: [
      ["ps-105-48", "omnis populus", "all the people"],
      ["lc-1-49", "sanctum nomen", "holy name"],
    ],
    ask: [
      { ref: "mt-15-28", la: "magna est fides tua", word: "magna", words: [["est", "is"], ["fides", "faith"], ["tua", "your"]], q: "The dictionary says <i>magnus, magna, magnum</i> (great). Which kind is it?", options: ["the first kind, like <i>bonus</i>", "the second kind, like <i>omnis</i>"], why: "It has <b>-us, -a, -um</b>, like <i>bonus, bona, bonum</i>. <i>fides</i> (faith) is a “she” word in Latin, so here it is <i>magna</i>.", en: "your faith is great", check: { case: "NOM" } },
      { ref: "ps-65-4", la: "Omnis terra adoret te", word: "Omnis", words: [["terra", "the earth"], ["adoret", "let it adore"], ["te", "you"]], q: "<i>terra</i> (earth) is in the 1st declension. Why does <i>Omnis</i> (all) end in <b>-is</b>, not <b>-a</b>?", options: ["It always uses 3rd declension endings", "It describes “you”, not the earth", "It means “of all”"], why: "<i>omnis</i> is the second kind. It uses 3rd declension endings with every noun, even one in the 1st, like <i>terra</i>.", en: "let all the earth adore you", check: { case: "NOM" } },
      { ref: "mt-7-17", la: "omnis arbor bona", word: "bona", words: [["omnis", "every"], ["arbor", "tree"]], q: "<i>omnis</i> (every) and <i>bona</i> (good) both describe the tree. Why do they end differently?", options: ["They are different kinds of describing word", "Only one of them matches the tree", "One is for several trees"], why: "<i>arbor</i> (tree) is a “she” word in Latin. <i>bona</i> is the first kind, so with a “she” word it uses the 1st declension’s <b>-a</b>. <i>omnis</i> is the second kind, so it uses the 3rd declension’s <b>-is</b>. Both match the tree.", en: "every good tree", check: { case: "NOM" } },
      { ref: "jo-1-9", la: "illuminat omnem hominem", word: "omnem", words: [["illuminat", "it lights up"], ["hominem", "person"]], q: "<i>omnis</i> has become <i>omnem</i>. What does the <b>-em</b> tell you?", options: ["“every person” is the object", "“every person” is the subject", "it means “of every person”"], why: "<b>-em</b> is the 3rd declension’s object ending. The describing word changes with its noun’s job, but stays in the 3rd.", en: "it lights up every person", check: { case: "ACC" } },
      { ref: "ps-116-1", la: "Laudate Dominum omnes Gentes", word: "omnes", is: { omnes: "VOC", Gentes: "VOC" }, words: [["Laudate", "praise"], ["Dominum", "the Lord"], ["Gentes", "nations"]], q: "Is <i>omnes</i> for one nation or several?", options: ["several: all nations", "one: every nation"], why: "For one it would be <i>omnis</i>. <b>-es</b> is a 3rd declension ending for several, and <i>Gentes</i> has it too.", en: "Praise the Lord, all nations", check: { num: "P" } },
    ],
  },
  {
    id: "matching",
    title: "Words that go together",
    gives: "Matching endings show which describing word goes where.",
    point: "A describing word matches its noun. The two can be far apart.",
    say: [
      "A <b>noun</b> names a person or thing. An <b>adjective</b> describes it, like “good” or “new”.",
      "They match in three ways: the same form (subject, object, “of”…), one or several, and the same <b>gender</b>. (Latin treats every noun as a “he”, “she” or “it” word.)",
      "The endings often look alike: <i>magnam misericordiam</i> (great mercy).",
      "But they don’t have to. Each <b>declension</b> (family of words) has its own endings. In <i>pastor bonus</i> (good shepherd), <i>pastor</i> is in the 3rd declension, and <i>bonus</i> is a describing word: with a “he” word, it uses the 2nd declension’s endings. So they look different. But both words are in the subject form, both are for one, and both are “he” words. So they match.",
      "What if both words use the same declension’s endings? In the 1st and 2nd, they nearly always look alike: <i>terra bona</i> (good land). In the 3rd, they often don’t: <i>omnis homo</i> (every person).",
      "So endings that look alike are a good clue. Endings that look different don’t rule a match out.",
    ],
    more: "The 3rd declension has more than one ending for some forms. In the subject form its nouns come in many shapes: <i>homo</i>, <i>vox</i>, <i>pastor</i>. In the “by, with, from, in” form most of its nouns end in <i>-e</i>, but words like <i>omnis</i> end in <i>-i</i>: <i>omni carne</i>. The 2nd has a few words with no added ending in the subject form, like <i>puer</i> (boy): <i>puer bonus</i>, good boy.",
    eg: [
      ["jo-10-11", "pastor bonus", "the good shepherd"],
      ["jo-13-34", "Mandatum novum", "a new commandment"],
      ["jo-2-10", "Omnis homo", "every person"],
      ["gn-7-15", "ex omni carne", "from all flesh"],
    ],
    ask: [
      { ref: "ps-50-3", la: "secundum magnam misericordiam tuam", word: "magnam", words: [["secundum", "according to"], ["misericordiam", "mercy"], ["tuam", "your"]], q: "Which word does <i>magnam</i> (great) describe?", options: ["misericordiam (mercy)", "tuam (your)", "secundum (according to)"], why: "<i>magnam</i> and <i>misericordiam</i> (mercy) are in the same form. Here you can see it: both end in <b>-am</b>. So they belong together: “great mercy”. <i>tuam</i> (your) ends in <b>-am</b> too, because it also describes the mercy.", en: "according to your great mercy", check: { case: "ACC" } },
      { ref: "jo-11-43", la: "voce magna clamavit", word: "magna", is: { voce: "ABL" }, words: [["voce", "with a voice"], ["clamavit", "he cried out"]], q: "What is great here?", options: ["the voice", "the crowd", "Lazarus"], why: "<i>voce</i> means “with a voice”: its ending puts it in the “with” form. <i>magna</i> (great) is in the “with” form too. Both are for one thing, and both are “she” words. So <i>magna</i> describes the voice: “with a great voice”. The endings <b>-e</b> and <b>-a</b> look different only because <i>voce</i> is in the 3rd declension and <i>magna</i> is a describing word: with a “she” word, it uses the 1st declension’s endings.", en: "he cried with a loud voice", check: { case: "ABL" } },
      { ref: "jo-13-34", la: "Mandatum novum do vobis", word: "novum", words: [["Mandatum", "commandment"], ["do", "I give"], ["vobis", "to you"]], q: "What is new?", options: ["the commandment", "you", "the giver"], why: "<i>novum</i> (new) and <i>Mandatum</i> (commandment) are in the same form: both end in <b>-um</b>. So the commandment is what is new.", en: "I give you a new commandment", check: { case: "ACC" } },
      { ref: "lc-2-10", la: "evangelizo vobis gaudium magnum", word: "magnum", words: [["evangelizo", "I bring good news of"], ["vobis", "to you"], ["gaudium", "joy"]], q: "What is great?", options: ["the joy", "the people", "the angel"], why: "<i>magnum</i> (great) and <i>gaudium</i> (joy) are in the same form: both end in <b>-um</b>. So the joy is what is great.", en: "I bring you good news, a great joy", check: { case: "ACC" } },
      { ref: "jo-15-5", la: "hic fert fructum multum", word: "multum", words: [["hic", "this one"], ["fert", "bears"], ["fructum", "fruit"]], q: "What is there much of?", options: ["fruit", "this man", "nothing"], why: "<i>multum</i> (much) and <i>fructum</i> (fruit) are both the object, both for one, and both “he” words. So it is “much fruit”. They are in different families: <i>fructum</i> is in the 4th declension, and <i>multum</i> uses the 2nd’s endings. But those two families have the same object ending, <b>-um</b>.", en: "this one bears much fruit", check: { case: "ACC" } },
    ],
  },
  {
    id: "past",
    title: "Two kinds of past",
    gives: "“Was doing” or “did”?",
    point: "-ba- means it was going on. The other past means it happened, done.",
    say: [
      "The <b>imperfect</b> is for something that was going on, or kept happening. Look for <b>-ba-</b>.",
      "The <b>perfect</b> is for something finished. It often changes the middle of the word, and has these endings: <i>-i</i> (I), <i>-isti</i> (you), <i>-it</i> (he, she), <i>-imus</i> (we), <i>-istis</i> (you all), <i>-erunt</i> (they).",
      "<i>erat</i> (was) is an imperfect too, though it has no -ba-.",
    ],
    table: {
      head: ["Imperfect (going on)", "Perfect (finished)"],
      rows: [
        ["<i>dicebat</i>, he was saying", "<i>dixit</i>, he said"],
        ["<i>vocabat</i>, he was calling", "<i>vocavit</i>, he called"],
        ["<i>erat</i>, he was", "<i>fuit</i>, he was, he has been"],
      ],
    },
    more: "A third past means “had done”: <i>formaverat</i>, he had formed.",
    eg: [
      ["lc-23-34", "Iesus autem dicebat", "And Jesus was saying"],
      ["jo-16-33", "ego vici mundum", "I have overcome the world"],
    ],
    ask: [
      { ref: "lc-23-34", la: "Iesus autem dicebat", word: "dicebat", words: [["Iesus", "Jesus"], ["autem", "and"]], q: "What does <i>dicebat</i> mean?", options: ["was saying", "will say", "says"], why: "The <b>-ba-</b> means it was going on.", en: "And Jesus was saying", check: { tense: "IMPF" } },
      { ref: "jo-16-33", la: "ego vici mundum", word: "vici", words: [["ego", "I"], ["mundum", "the world"]], q: "What does <i>vici</i> mean?", options: ["I have overcome", "I was overcoming", "I will overcome"], why: "<i>vici</i> is the finished past of <i>vinco</i> (I overcome). The <i>-i</i> means “I”.", en: "I have overcome the world", check: { tense: "PERF", person: "1" } },
      { ref: "gn-1-1", la: "In principio creavit Deus cælum, et terram", word: "creavit", words: [["In principio", "in the beginning"], ["Deus", "God"], ["cælum", "heaven"], ["et", "and"], ["terram", "earth"]], q: "Was the creating finished or going on?", options: ["finished: God created", "going on: God was creating"], why: "<i>creavit</i> ends in <b>-vit</b>. That is the finished past: “created”.", en: "In the beginning God created heaven and earth", check: { tense: "PERF" } },
      { ref: "lc-18-13", la: "percutiebat pectus suum", word: "percutiebat", words: [["pectus suum", "his breast"]], q: "How did he beat his breast?", options: ["He kept doing it", "He did it once and finished", "He will do it"], why: "<b>-ba-</b> is the going-on past: “he was beating”.", en: "he was beating his breast", check: { tense: "IMPF" } },
      { ref: "mt-9-2", la: "offerebant ei paralyticum", word: "offerebant", words: [["ei", "to him"], ["paralyticum", "a paralysed man"]], q: "What does <i>offerebant</i> mean?", options: ["they were bringing", "he brought", "they will bring"], why: "<b>-ba-</b> (going on) and <b>-nt</b> (they).", en: "they were bringing him a paralysed man", check: { tense: "IMPF", num: "P" } },
    ],
  },
  {
    id: "conjugations",
    title: "Families of verbs: conjugations",
    gives: "Verbs come in four families, each with its own endings.",
    point: "Latin verbs come in four families. The family decides which endings a verb uses.",
    say: [
      "A family like this is called a <b>conjugation</b>. It is the same idea as a declension, but for verbs.",
      "The “to …” form shows the family. <i>amare</i> (to love) ends in <i>-are</i>, so it is in the 1st.",
      "Here is why it matters. <i>videt</i> means “he sees”. But <i>dicet</i> means “he <b>will</b> say”. Both end in <i>-et</i>. They are in different families, so the same ending means different things.",
      "You don’t have to learn this table. Come back to it when an ending puzzles you.",
    ],
    table: {
      head: ["Family", "“To …”", "He … now", "He will …"],
      rows: [
        ["<b>1st</b><br>love", "<i>amare</i>", "<i>amat</i>", "<i>amabit</i>"],
        ["<b>2nd</b><br>see", "<i>videre</i>", "<i>videt</i>", "<i>videbit</i>"],
        ["<b>3rd</b><br>say", "<i>dicere</i>", "<i>dicit</i>", "<i>dicet</i>"],
        ["<b>4th</b><br>hear", "<i>audire</i>", "<i>audit</i>", "<i>audiet</i>"],
      ],
    },
    more: "The 2nd and 3rd look alike in the “to …” form: <i>videre</i>, <i>dicere</i>. The difference is in the sound. The first e of <i>-ere</i> is long in the 2nd and short in the 3rd. The “I” form helps too: in the 2nd it ends in <i>-eo</i>, as in <i>video</i> (I see). Or tap the verb on Verba, and the popup names its family. The finished past ends the same way in all four: <i>amavit</i> (he loved), <i>dixit</i> (he said). A few common verbs follow no family, like <i>est</i> (is) and <i>potest</i> (can). See <a href=\"./#declensions-charts\">every form in the verb charts</a>.",
    eg: [
      ["mt-4-10", "dicit ei Iesus", "Jesus says to him"],
      ["ps-36-40", "liberabit eos", "he will set them free"],
    ],
    ask: [
      { ref: "ps-36-28", la: "Dominus amat iudicium", word: "amat", words: [["Dominus", "the Lord"], ["iudicium", "justice"]], q: "The “to …” form of <i>amat</i> (loves) is <i>amare</i>. Which family is it in?", options: ["the 1st", "the 2nd", "the 4th"], why: "<i>amare</i> ends in <b>-are</b>. Only the 1st family does that.", en: "the Lord loves justice", check: { tense: "PRES", person: "3" } },
      { ref: "mt-6-6", la: "pater tuus qui videt in abscondito", word: "videt", words: [["pater", "father"], ["tuus", "your"], ["qui", "who"], ["in abscondito", "in secret"]], q: "<i>videt</i> is from <i>videre</i> (to see), in the 2nd family. What does it mean?", options: ["he sees", "he will see", "he saw"], why: "In the 2nd family, <b>-et</b> means “now”. “He will see” is <i>videbit</i>.", en: "your father, who sees in secret", check: { tense: "PRES", person: "3" } },
      { ref: "mt-21-26", la: "dicet nobis", word: "dicet", words: [["nobis", "to us"]], q: "<i>dicet</i> is from <i>dicere</i> (to say), in the 3rd family. What does it mean?", options: ["he will say", "he says", "he said"], why: "In the 3rd family, <b>-et</b> means “will”. “He says” is <i>dicit</i>.", en: "he will say to us", check: { tense: "FUT", person: "3" } },
      { ref: "jo-18-37", la: "audit vocem meam", word: "audit", words: [["vocem", "voice"], ["meam", "my"]], q: "<i>audit</i> is from <i>audire</i> (to hear), in the 4th family. Is it now, or “will”?", options: ["now: he hears", "“will”: he will hear"], why: "In the 4th family, <b>-it</b> means “now”.", en: "he hears my voice", check: { tense: "PRES", person: "3" } },
      { ref: "ps-54-18", la: "exaudiet vocem meam", word: "exaudiet", words: [["vocem", "voice"], ["meam", "my"]], q: "<i>exaudiet</i> is from <i>exaudire</i> (to hear, to listen to), in the 4th family too. Is it now, or “will”?", options: ["“will”: he will hear", "now: he hears"], why: "In the 4th family, <b>-et</b> means “will”, as it does in the 3rd. “He hears” is <i>exaudit</i>.", en: "he will hear my voice", check: { tense: "FUT", person: "3" } },
    ],
  },
  {
    id: "future",
    title: "What will happen: the future",
    gives: "Two spellings to know.",
    point: "For “will”, look for -bo, -bis, -bit, -bunt. Some verbs use -am, -es, -et, -emus, -etis, -ent instead.",
    say: [
      "Latin puts “will” inside the verb. There are two spellings, and each verb uses only one of them. Its <b>conjugation</b> (family) decides which. The 1st and 2nd use <i>-bo, -bis, -bit</i>. The 3rd and 4th use <i>-am, -es, -et</i>.",
      "Be careful with <i>-es</i> and <i>-et</i>. <i>dicet</i> is “he will say”, but <i>habet</i> is “he has”. The family tells you: <i>dicere</i> is in the 3rd, and <i>habere</i> is in the 2nd.",
    ],
    table: {
      head: ["Spelling", "Examples"],
      rows: [
        ["-bo, -bis, -bit, -bunt", "<i>liberabit</i>, he will set free; <i>videbunt</i>, they will see"],
        ["-am, -es, -et, -etis, -ent", "<i>reficiam</i>, I will refresh; <i>invenietis</i>, you will find"],
      ],
    },
    eg: [
      ["mt-7-7", "quærite, et invenietis", "seek, and you will find"],
      ["jo-8-32", "veritas liberabit vos", "the truth will set you free"],
    ],
    more: "One common verb breaks the rule. <i>ire</i> (to go) looks like the 4th family, but “I will go” is <i>ibo</i>. A verb ending in <i>-am</i> can also mean “let me” or “may I”. The sentence decides. <i>ero, eris, erit</i> mean “I will be, you will be, he will be”.",
    ask: [
      { ref: "mt-11-28", la: "et ego reficiam vos", word: "reficiam", words: [["et", "and"], ["ego", "I"], ["vos", "you"]], q: "What does <i>reficiam</i> mean?", options: ["I will refresh", "I refreshed", "he refreshes"], why: "<b>-am</b> here means “I will”. It is a promise.", en: "and I will refresh you", check: { tense: "FUT", person: "1" } },
      { ref: "jo-8-32", la: "et cognoscetis veritatem", word: "cognoscetis", words: [["et", "and"], ["veritatem", "the truth"]], q: "When is this?", options: ["in the future: you will know", "in the past: you knew", "now: you know"], why: "<i>-etis</i> here is the future: “you all will know”.", en: "and you will know the truth", check: { tense: "FUT", num: "P" } },
      { ref: "mt-7-7", la: "Petite, et dabitur vobis", word: "dabitur", words: [["Petite", "ask!"], ["et", "and"], ["vobis", "to you"]], q: "What does <i>dabitur</i> mean?", options: ["it will be given", "it was given", "give!"], why: "<b>-bi-</b> is “will”, and <b>-tur</b> means it is done to something.", en: "Ask, and it will be given to you", check: { tense: "FUT", voice: "PASSIVE" } },
      { ref: "lc-15-18", la: "Surgam, et ibo ad patrem meum", word: "ibo", words: [["Surgam", "I will get up"], ["et", "and"], ["ad patrem meum", "to my father"]], q: "What does <i>ibo</i> mean?", options: ["I will go", "I went", "go!"], why: "<b>-bo</b> is “I will”. <i>ibo</i>: I will go.", en: "I will get up and go to my father", check: { tense: "FUT", person: "1" } },
      { ref: "ps-22-1", la: "et nihil mihi deerit", word: "deerit", words: [["et", "and"], ["nihil", "nothing"], ["mihi", "for me"]], q: "<i>erit</i> is “will be”. What does <i>deerit</i> mean?", options: ["will be missing", "was missing", "is missing"], why: "<i>erit</i> means “will be”, so <i>deerit</i> is “will be missing”.", en: "and nothing will be missing for me", check: { tense: "FUT" } },
    ],
  },
  {
    id: "commands",
    title: "Commands and calling someone",
    gives: "“Come!”, “Lord!” and “do not”.",
    point: "A command is a short verb form. The person spoken to has a form of their own.",
    say: [
      "A command is called the <b>imperative</b>. To one person it often ends in <i>-a, -e</i> or <i>-i</i>: <i>salva</i>, save! To several it usually ends in <i>-te</i>: <i>venite</i>, come!",
      "The name of the person you speak to is in the <b>vocative</b>. It usually looks like the subject. The big exception: <i>-us</i> becomes <i>-e</i> (<i>Dominus</i>, <i>Domine</i>).",
      "<i>Noli</i> or <i>nolite</i> with another verb means “do not”.",
    ],
    eg: [
      ["mt-8-25", "Domine, salva nos", "Lord, save us"],
      ["mt-11-28", "Venite ad me omnes", "Come to me, all of you", { omnes: "VOC" }],
    ],
    more: "Some commands end in <i>-mini</i>: <i>confitemini</i>, give praise. A few are extra short: <i>dic</i>, say; <i>fac</i>, do. Some names change differently: <i>Deus</i> stays <i>Deus</i>, <i>filius</i> becomes <i>fili</i>, and <i>Iesus</i> becomes <i>Iesu</i>.",
    ask: [
      { ref: "mt-8-25", la: "Domine, salva nos, perimus", word: "salva", words: [["Domine", "Lord"], ["nos", "us"], ["perimus", "we are perishing"]], q: "What is <i>salva</i>?", options: ["a command: save!", "a fact: he saves"], why: "<i>salva</i> is the short command form, said to one person.", en: "Lord, save us, we are perishing", check: { mood: "IMP", num: "S" } },
      { ref: "mt-8-25", la: "Domine, salva nos, perimus", word: "Domine", words: [["salva", "save!"], ["nos", "us"], ["perimus", "we are perishing"]], q: "Why does it end in <b>-e</b>?", options: ["Someone is speaking to the Lord", "The Lord is the object", "It means “of the Lord”"], why: "<i>Domine</i> is the form for calling out to <i>Dominus</i>, the Lord.", en: "Lord, save us, we are perishing", check: { case: "VOC" } },
      { ref: "mt-7-7", la: "pulsate, et aperietur vobis", word: "pulsate", words: [["et", "and"], ["aperietur", "it will be opened"], ["vobis", "to you"]], q: "Who is told to knock?", options: ["several people", "one person"], why: "A command ending in <b>-te</b> is for several.", en: "knock, and it will be opened to you", check: { mood: "IMP", num: "P" } },
      { ref: "jo-11-43", la: "Lazare veni foras", word: "veni", is: { veni: "IMP" }, words: [["Lazare", "Lazarus"], ["foras", "out"]], q: "What does <i>veni foras</i> mean?", options: ["come out!", "I came out", "he comes out"], why: "<i>veni</i> here is a command: “come!”. It is spoken to Lazarus. (<i>veni</i> can also mean “I came”.)", en: "Lazarus, come out", check: { mood: "IMP" } },
      { ref: "lc-2-10", la: "Nolite timere", word: "Nolite", words: [["timere", "to be afraid"]], q: "What does <i>Nolite timere</i> mean?", options: ["Do not be afraid", "You are afraid", "Be very afraid"], why: "<i>Nolite</i> + a verb means “do not”.", en: "Do not be afraid", check: { mood: "IMP", num: "P" } },
    ],
  },
  {
    id: "done-to",
    title: "Done to them: the passive",
    gives: "The -r endings.",
    point: "Endings with r, like -tur and -ntur, usually mean the action is done to the subject.",
    say: [
      "Compare: “he calls” and “he <b>is called</b>”. The second is the <b>passive</b>. Latin says it with the ending.",
      "To show who did it, Latin uses <i>a</i> or <i>ab</i> (by).",
    ],
    table: {
      head: ["He does it", "It is done to him"],
      rows: [
        ["<i>vocat</i>, he calls", "<i>vocatur</i>, he is called"],
        ["<i>vocant</i>, they call", "<i>vocantur</i>, they are called"],
      ],
    },
    eg: [
      ["mt-5-9", "filii Dei vocabuntur", "they will be called children of God", { filii: "NOM", Dei: "GEN" }],
    ],
    more: "Some verbs only have these endings but the subject does the action. They are called <b>deponent</b>. <i>loquor</i> means “I speak”, not “I am spoken”. The past passive is two words: <i>vocatus est</i>, “he was called”. Deponent verbs do this too, but the subject still does it: <i>lacrymatus est</i>, “he wept”. <i>factum est</i> can also mean “it happened”.",
    ask: [
      { ref: "mc-2-5", la: "dimittuntur tibi peccata tua", word: "dimittuntur", words: [["tibi", "for you"], ["peccata tua", "your sins"]], q: "What does <i>dimittuntur</i> mean?", options: ["are forgiven", "they forgive", "forgive!"], why: "<b>-ntur</b>: it is done to them. The sins are forgiven.", en: "your sins are forgiven you", check: { voice: "PASSIVE", num: "P" } },
      { ref: "mt-5-9", la: "quoniam filii Dei vocabuntur", word: "vocabuntur", words: [["quoniam", "for"], ["filii Dei", "children of God"]], q: "Are they calling, or being called?", options: ["being called", "calling others"], why: "<b>-ntur</b>: it is done to them. <b>-bu-</b> means “will”: “they will be called”.", en: "for they will be called children of God", check: { voice: "PASSIVE", tense: "FUT" } },
      { ref: "mt-7-7", la: "pulsate, et aperietur vobis", word: "aperietur", words: [["pulsate", "knock!"], ["et", "and"], ["vobis", "to you"]], q: "What happens?", options: ["It will be opened", "You will open it", "It opened something"], why: "<b>-tur</b>: it is done to it.", en: "knock, and it will be opened to you", check: { voice: "PASSIVE" } },
      { ref: "gn-1-3", la: "Et facta est lux", word: "facta", words: [["Et", "and"], ["lux", "light"]], q: "<i>facta</i> with <i>est</i> is a past form. What does <i>facta est</i> mean?", options: ["was made", "has made", "will make"], why: "<i>facta</i> with <i>est</i> is a past form: “was made”.", en: "And light was made", check: {} },
    ],
  },
  {
    id: "who-which",
    title: "“Who” and “which”",
    gives: "qui, quae, quod join a description on.",
    point: "qui, quae and quod (who, which) often start a description.",
    say: [
      "“The man <b>who</b> came” has two parts. <i>qui</i> starts the second part, and it points back to a word.",
      "Read the main part first. Then read the “who” part.",
    ],
    table: {
      head: ["Latin", "Often means"],
      rows: [
        ["qui, quae", "who, which"],
        ["quem, quam", "whom (the object)"],
        ["cuius", "whose"],
        ["cui", "to whom"],
        ["quod", "which; also “because” or “that”"],
      ],
    },
    eg: [
      ["mt-6-9", "Pater noster, qui es in cælis", "Our Father, who are in heaven"],
    ],
    more: "At the start of a sentence, <i>qui</i> often just means “and he”: <i>Qui respondit</i>, “And he answered”.",
    ask: [
      { ref: "mt-4-4", la: "in omni verbo, quod procedit de ore Dei", word: "quod", words: [["in omni verbo", "by every word"], ["procedit", "comes out"], ["de ore", "from the mouth"], ["Dei", "of God"]], q: "What does <i>quod</i> point back to?", options: ["verbo (word)", "Dei (God)", "ore (mouth)"], why: "It is the word that comes out of God’s mouth.", en: "by every word that comes out of the mouth of God", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-6-35", la: "qui venit ad me, non esuriet", word: "qui", words: [["venit", "comes"], ["ad me", "to me"], ["non esuriet", "will not be hungry"]], q: "What does <i>qui</i> mean here?", options: ["whoever, the one who", "why", "which thing"], why: "Here <i>qui</i> does not point back to any word. So it means “the one who”.", en: "whoever comes to me will not be hungry", check: { rel: "nsubj" } },
      { ref: "lc-2-11", la: "Salvator, qui est Christus Dominus", word: "qui", words: [["Salvator", "a Saviour"], ["est", "is"], ["Christus", "Christ"], ["Dominus", "the Lord"]], q: "Who is <i>qui</i>?", options: ["the Saviour", "the shepherds", "David"], why: "<i>qui</i> points back to <i>Salvator</i> (Saviour), the word just before.", en: "a Saviour, who is Christ the Lord", check: { case: "NOM" } },
      { ref: "gn-2-8", la: "posuit hominem quem formaverat", word: "quem", words: [["posuit", "he placed"], ["hominem", "the man"], ["formaverat", "he had formed"]], q: "Who was formed?", options: ["the man", "the one who put him there"], why: "<i>quem</i> is “whom”, the object. It points back to <i>hominem</i> (the man).", en: "he placed the man whom he had formed", check: { case: "ACC", rel: "obj" } },
    ],
  },
  {
    id: "so-that",
    title: "“So that”: ut and ne",
    gives: "Purpose, and the verb form that goes with it.",
    point: "ut usually means “so that” or “that”. ne means “so that not”.",
    say: [
      "After <i>ut</i> and <i>ne</i>, the verb usually has a different form, called the <b>subjunctive</b>. In English you often say “may” or “might”.",
      "For example, <i>habet</i> is “he has”. <i>ut habeat</i> is “that he may have”.",
      "The same form can stand alone, for a wish. Then say “let” or “may”.",
    ],
    eg: [
      ["jo-16-33", "ut in me pacem habeatis", "so that in me you may have peace", { me: "ABL" }],
      ["jo-3-16", "ut omnis, qui credit in eum, non pereat", "so that everyone who believes in him may not perish"],
    ],
    more: "If the verb after <i>ut</i> is a plain form, <i>ut</i> means “as” or “when”.",
    ask: [
      { ref: "jo-16-33", la: "ut in me pacem habeatis", word: "ut", words: [["in me", "in me"], ["pacem", "peace"], ["habeatis", "you may have"]], q: "What does <i>ut</i> mean here?", options: ["so that", "because", "when"], why: "<i>ut</i> with <i>habeatis</i> (you may have) gives the purpose.", en: "so that in me you may have peace", check: {} },
      { ref: "ex-20-12", la: "ut sis longævus super terram", word: "sis", words: [["longævus", "long-lived"], ["super terram", "in the land"]], q: "What does <i>ut sis</i> mean?", options: ["so that you may be", "as you are", "because you were"], why: "<i>sis</i> is the “may” form of “you are”.", en: "so that you may be long-lived in the land", check: { mood: "SUB", person: "2" } },
      { ref: "jo-3-16", la: "ut omnis, qui credit in eum, non pereat, sed habeat vitam æternam", word: "habeat", words: [["ut", "so that"], ["omnis qui", "everyone who"], ["credit in eum", "believes in him"], ["non pereat", "may not perish"], ["sed", "but"], ["vitam æternam", "eternal life"]], q: "Why is it <i>habeat</i> and not <i>habet</i>?", options: ["It follows ut: “may have”", "It is in the past", "It is a command to you"], why: "It is still part of the <i>ut</i> (so that) sentence.", en: "so that everyone who believes in him may not perish, but may have eternal life", check: { mood: "SUB", person: "3" } },
      { ref: "gn-1-3", la: "Fiat lux", word: "Fiat", words: [["lux", "light"]], q: "What does <i>Fiat lux</i> mean?", options: ["Let there be light", "There was light", "He makes light"], why: "<i>Fiat</i> is a subjunctive used for a wish or order: “let it be made”.", en: "Let there be light", check: { mood: "SUB" } },
    ],
  },
  {
    part: "Words you meet everywhere",
    id: "he-him",
    title: "Him, his, to him",
    gives: "The little words that point back to someone.",
    point: "eum is “him”. eius is “his”. ei is “to him”.",
    say: [
      "These words point back to someone already named. About 4 in every 10 Gospel verses have one.",
      "Some of them fit more than one person. <i>eius</i> can be “his”, “her” or “its”. Look back to see who is meant.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["eum", "him"],
        ["eam", "her"],
        ["eos, eas", "them"],
        ["eius", "his, her, its"],
        ["eorum, earum", "their"],
        ["ei", "to him, to her"],
        ["eis", "to them"],
      ],
    },
    eg: [
      ["jo-1-10", "mundus eum non cognovit", "the world did not know him"],
      ["jo-1-14", "vidimus gloriam eius", "we saw his glory"],
    ],
    more: "After a small word you will also see <i>eo</i> and <i>ea</i>: <i>cum eo</i>, with him. There, <i>eis</i> is just “them”: <i>cum eis</i>, with them. Latin treats many things as “he” or “she”, so <i>eum</i> and <i>eam</i> can also be “it”. There is a second word for “his”, “her” and “their”: <i>suus</i>. It usually means the subject’s own. <i>populum suum</i> is “his own people”.",
    ask: [
      { ref: "lc-2-7", la: "et pannis eum involvit", word: "eum", words: [["et", "and"], ["pannis", "in cloths"], ["involvit", "she wrapped"]], q: "What does <i>eum</i> mean?", options: ["him", "his", "to him"], why: "<i>eum</i> is “him”. It points back to the baby.", en: "and she wrapped him in cloths", check: { case: "ACC", num: "S" } },
      { ref: "mt-1-25", la: "et vocavit nomen eius Iesum", word: "eius", words: [["et", "and"], ["vocavit", "he called"], ["Iesum", "Jesus"]], q: "What does <i>nomen eius</i> mean?", options: ["his name", "a name for them", "he is the name"], why: "<i>eius</i> is “his”. It points back to the son.", en: "and he called his name Jesus", check: { case: "GEN", num: "S" } },
      { ref: "jo-4-7", la: "Dicit ei Iesus: Da mihi bibere", word: "ei", words: [["Dicit", "says"], ["Iesus", "Jesus"], ["Da mihi", "give me"], ["bibere", "to drink"]], q: "Jesus is talking with a woman. What does <i>ei</i> mean?", options: ["to her", "his", "them"], why: "<i>ei</i> can be “to him” or “to her”. The person here is a woman, so it is “to her”.", en: "Jesus says to her: Give me a drink", check: { case: "DAT", num: "S" } },
      { ref: "lc-24-31", la: "Et aperti sunt oculi eorum", word: "eorum", words: [["Et", "and"], ["aperti sunt", "were opened"], ["oculi", "eyes"]], q: "Whose eyes were opened?", options: ["their eyes", "his eyes", "my eyes"], why: "<i>eorum</i> is “their”. It points back to several people.", en: "And their eyes were opened", check: { case: "GEN", num: "P" } },
      { ref: "jo-10-27", la: "et ego cognosco eas", word: "eas", words: [["et", "and"], ["ego", "I"], ["cognosco", "know"]], q: "Jesus is talking about his sheep. What does <i>eas</i> mean?", options: ["them", "her", "their"], why: "<i>eas</i> is “them”. Latin treats <i>oves</i> (sheep) as a “she” word. So it is <i>eas</i>, not <i>eos</i>.", en: "and I know them", check: { case: "ACC", num: "P" } },
    ],
  },
  {
    id: "this-that",
    title: "This and that",
    gives: "Pointing at someone: hic, ille, ipse.",
    point: "hic is “this”. ille is “that”. Either one can also just mean “he”.",
    say: [
      "Next to a person or thing, they point at it: <i>hic homo</i>, this man.",
      "Alone, they stand for a person or thing: <i>ille</i>, that one, so “he”.",
      "<i>ipse</i> adds weight: “he himself”.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["hic, hæc, hoc", "this"],
        ["hunc, hanc", "this (the object)"],
        ["hæc, alone", "often “these things”"],
        ["ille, illa, illud", "that; he, she, it"],
        ["illum, illam", "that; him, her (the object)"],
        ["illis", "often “to them”"],
        ["ipse, ipsa", "he himself, she herself"],
      ],
    },
    eg: [
      ["mt-26-26", "hoc est corpus meum", "this is my body"],
      ["mt-3-17", "Hic est filius meus dilectus", "This is my beloved son"],
    ],
    more: "<i>hic</i> can also be a different word that means “here”: <i>non est hic</i>, “he is not here”. A third pointing word, <i>iste</i>, means “this” or “that” too.",
    ask: [
      { ref: "mc-15-39", la: "Vere hic homo Filius Dei erat", word: "hic", words: [["Vere", "truly"], ["Filius Dei", "the Son of God"], ["erat", "was"]], q: "What does <i>hic homo</i> mean?", options: ["this man", "every man", "no man"], why: "<i>hic</i> stands next to <i>homo</i> (man) and points at him: “this man”.", en: "Truly this man was the Son of God", check: { case: "NOM", num: "S" } },
      { ref: "jo-1-8", la: "non erat ille lux", word: "ille", words: [["non erat", "was not"], ["lux", "the light"]], q: "The verse is about John the Baptist. What does <i>ille</i> mean?", options: ["he", "them", "here"], why: "<i>ille</i> stands alone, so it means “that one”, or just “he”.", en: "he was not the light", check: { case: "NOM", num: "S" } },
      { ref: "jo-13-17", la: "Si hæc scitis, beati eritis", word: "hæc", words: [["Si", "if"], ["scitis", "you know"], ["beati", "blessed"], ["eritis", "you will be"]], q: "What does <i>hæc</i> mean here?", options: ["these things", "this woman", "that man"], why: "<i>hæc</i> stands alone, and it is what they know: “these things”.", en: "If you know these things, you will be blessed", check: { case: "ACC", num: "P" } },
      { ref: "jo-3-30", la: "Illum oportet crescere, me autem minui", word: "Illum", words: [["oportet", "must"], ["crescere", "grow"], ["me", "me"], ["autem", "and"], ["minui", "become less"]], q: "John the Baptist is talking about Jesus. Who must grow?", options: ["Jesus: “him”", "John: “me”"], why: "<i>Illum</i> is “him”. After <i>oportet</i> (it must be), Latin says “him to grow”. English says “he must grow”.", en: "He must grow, and I must become less", check: { case: "ACC", num: "S" } },
      { ref: "mt-1-21", la: "ipse enim salvum faciet populum suum", word: "ipse", words: [["enim", "for"], ["salvum faciet", "will save"], ["populum suum", "his people"]], q: "What does <i>ipse</i> mean?", options: ["he himself", "his own", "this people"], why: "<i>ipse</i> is “he himself”. It stresses who will do the saving.", en: "for he himself will save his people", check: { case: "NOM", num: "S" } },
    ],
  },
  {
    id: "joining-words",
    title: "Joining words: but, for, so",
    gives: "They tell you how two sentences fit together.",
    point: "autem is “but” or “and”. enim is “for”. ergo is “so”.",
    say: [
      "Nearly half of all Gospel verses have a word like these. They are short, but they show how the thought moves.",
      "<i>autem</i>, <i>enim</i> and <i>vero</i> do not come first. They usually stand second. In English, move them to the front.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["autem", "but, and, now"],
        ["sed, vero", "but"],
        ["enim, nam", "for (here comes the reason)"],
        ["ergo, igitur, itaque", "so, therefore"],
        ["tunc", "then"],
      ],
    },
    eg: [
      ["mt-22-14", "Multi enim sunt vocati, pauci vero electi", "For many are called, but few are chosen", { electi: "NOM" }],
      ["mt-5-22", "Ego autem dico vobis", "But I say to you"],
    ],
    more: "<i>autem</i> is often very light. In a story it may only mark the next step. Then you can say “and”, or leave it out. There is also a tiny “and” that is stuck on the end of a word: <b>-que</b>. <i>deditque</i> is “and he gave”.",
    ask: [
      { ref: "mt-6-21", la: "Ubi enim est thesaurus tuus, ibi est et cor tuum", word: "enim", words: [["Ubi", "where"], ["est", "is"], ["thesaurus tuus", "your treasure"], ["ibi", "there"], ["et", "also"], ["cor tuum", "your heart"]], q: "What does <i>enim</i> mean?", options: ["for", "but", "then"], why: "<i>enim</i> is “for”. This sentence gives the reason for what was said before.", en: "For where your treasure is, there your heart is too", check: {} },
      { ref: "jo-18-37", la: "Ergo rex es tu?", word: "Ergo", words: [["rex", "king"], ["es", "are"], ["tu", "you"]], q: "What does <i>Ergo</i> mean?", options: ["so", "but", "because"], why: "<i>Ergo</i> is “so”. Pilate works it out from what Jesus just said.", en: "So you are a king?", check: {} },
      { ref: "jo-14-19", la: "Vos autem videtis me", word: "autem", words: [["Vos", "you"], ["videtis", "see"], ["me", "me"]], q: "The words just before say that the world does not see Jesus. What does <i>autem</i> mean?", options: ["but", "because", "so"], why: "The world does not see him, <b>but</b> you do. <i>autem</i> marks the change.", en: "But you see me", check: {} },
      { ref: "mt-5-17", la: "non veni solvere, sed adimplere", word: "sed", words: [["non", "not"], ["veni", "I came"], ["solvere", "to undo"], ["adimplere", "to fulfil"]], q: "What does <i>sed</i> mean?", options: ["but", "and", "for"], why: "<i>sed</i> is “but”. It often follows a “not”: not this, <b>but</b> that.", en: "I did not come to undo, but to fulfil", check: {} },
      { ref: "lc-1-38", la: "Dixit autem Maria", word: "autem", words: [["Dixit", "said"], ["Maria", "Mary"]], q: "Where does <i>autem</i> go in English?", options: ["At the front: “And Mary said”", "At the end: “Mary said and”"], why: "In Latin it stands second. In English you say it first.", en: "And Mary said", check: {} },
    ],
  },
  {
    id: "asking",
    title: "Asking a question",
    gives: "Who, what, where, how.",
    point: "quis is “who?”. quid is “what?” or “why?”. ubi is “where?”.",
    say: [
      "The question word usually comes near the front, as in English.",
      "Two words hint at the answer. <i>nonne</i> expects “yes”. <i>numquid</i> usually expects “no”.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["quis?", "who?"],
        ["quem?", "whom?"],
        ["quid?", "what? or why?"],
        ["ubi?", "where?"],
        ["unde?", "from where?"],
        ["quomodo?", "how?"],
        ["quare?", "why?"],
      ],
    },
    eg: [
      ["jo-1-19", "Tu quis es?", "Who are you?"],
      ["jo-1-38", "ubi habitas?", "where do you live?"],
    ],
    more: "Sometimes there is no question word. Then only the question mark tells you: <i>rex es tu?</i>, “are you a king?”. And after <i>si</i> (if), <i>quis</i> means “anyone”: <i>si quis sitit</i>, “if anyone is thirsty”.",
    ask: [
      { ref: "lc-10-29", la: "Et quis est meus proximus?", word: "quis", words: [["Et", "and"], ["est", "is"], ["meus proximus", "my neighbour"]], q: "What does <i>quis</i> mean?", options: ["who", "where", "why"], why: "<i>quis</i> asks “who?”.", en: "And who is my neighbour?", check: { case: "NOM" } },
      { ref: "jo-20-15", la: "Mulier, quid ploras?", word: "quid", words: [["Mulier", "woman"], ["ploras", "you are crying"]], q: "What does <i>quid</i> mean here?", options: ["why", "who", "where"], why: "<i>quid</i> is often “what”. But “what are you crying?” makes no sense, so here it is “why”.", en: "Woman, why are you crying?", check: {} },
      { ref: "jo-20-15", la: "quem quæris?", word: "quem", words: [["quæris", "you are looking for"]], q: "What does <i>quem</i> ask?", options: ["whom are you looking for?", "who is looking for you?", "why are you looking?"], why: "<i>quem</i> ends in <b>-m</b>, like many words for who it happens to. It asks about the one being looked for.", en: "Whom are you looking for?", check: { case: "ACC" } },
      { ref: "lc-17-17", la: "et novem ubi sunt?", word: "ubi", words: [["et", "and"], ["novem", "nine"], ["sunt", "are they"]], q: "What does Jesus ask about the nine?", options: ["where they are", "who they are", "how they are"], why: "<i>ubi</i> asks “where?”.", en: "and where are the nine?", check: {} },
      { ref: "lc-1-34", la: "Quomodo fiet istud", word: "Quomodo", words: [["fiet", "will happen"], ["istud", "this"]], q: "What does <i>Quomodo</i> mean?", options: ["how", "when", "who"], why: "<i>Quomodo</i> asks “how?”.", en: "How will this happen", check: {} },
      { ref: "lc-17-17", la: "Nonne decem mundati sunt?", word: "Nonne", words: [["decem", "ten"], ["mundati sunt", "were made clean"]], q: "What answer does Jesus expect?", options: ["yes", "no"], why: "<i>Nonne</i> expects “yes”: “Weren’t ten made clean?”", en: "Weren’t ten made clean?", check: {} },
    ],
  },
  {
    id: "said-that",
    title: "“That” or “because”: quia",
    gives: "One word, two jobs.",
    point: "After a verb like “say”, “know” or “believe”, quia usually means “that”. In other places it usually means “because”.",
    say: [
      "So look at the verb just before it.",
      "<i>quod</i> and <i>quoniam</i> can do both jobs too.",
      "Before someone’s exact words, <i>quia</i> can work like an opening quotation mark. Then you leave it out.",
    ],
    table: {
      head: ["What comes before", "It means", "Example"],
      rows: [
        ["say, know, see, hear, believe, think", "usually “that”", "<i>scis quia amo te</i>, you know that I love you"],
        ["anything else", "usually “because”", "<i>quia ego vivo</i>, because I live"],
      ],
    },
    eg: [
      ["jo-4-19", "video quia Propheta es tu", "I see that you are a prophet"],
      ["jo-14-19", "quia ego vivo, et vos vivetis", "because I live, you will live too"],
    ],
    more: "Latin has one more way to say “that”, and it uses no word for it. The person goes in the object form, and the verb becomes “to …”. <i>quem me esse dicitis?</i> is word for word “whom do you say me to be?”. In good English: “who do you say that I am?”. This is called the <b>accusative + infinitive</b>: the object form plus the “to …” form.",
    ask: [
      { ref: "jo-21-15", la: "tu scis quia amo te", word: "quia", words: [["tu scis", "you know"], ["amo te", "I love you"]], q: "<i>scis</i> is “you know”. What does <i>quia</i> mean?", options: ["that", "because", "who"], why: "It comes after “you know”, so it is “that”.", en: "you know that I love you", check: {} },
      { ref: "jo-20-29", la: "Quia vidisti me Thoma credidisti", word: "Quia", words: [["vidisti me", "you have seen me"], ["Thoma", "Thomas"], ["credidisti", "you have believed"]], q: "What does <i>Quia</i> mean?", options: ["because", "that", "which"], why: "Jesus is speaking, but here <i>Quia</i> is part of what he says. It joins his two halves: <b>because</b> you have seen me, you have believed.", en: "Because you have seen me, Thomas, you have believed", check: {} },
      { ref: "mc-14-18", la: "Amen dico vobis, quia unus ex vobis tradet me", word: "quia", words: [["Amen", "truly"], ["dico vobis", "I say to you"], ["unus ex vobis", "one of you"], ["tradet me", "will betray me"]], q: "<i>dico vobis</i> is “I say to you”. What does <i>quia</i> mean?", options: ["that", "because", "until"], why: "It comes after “I say”, so it is “that”.", en: "Amen I say to you that one of you will betray me", check: {} },
      { ref: "mt-5-3", la: "Beati pauperes spiritu: quoniam ipsorum est regnum cælorum", word: "quoniam", words: [["Beati", "blessed"], ["pauperes spiritu", "the poor in spirit"], ["ipsorum", "theirs"], ["est", "is"], ["regnum cælorum", "the kingdom of heaven"]], q: "What does <i>quoniam</i> mean here?", options: ["because", "that", "but"], why: "It tells you <b>why</b> they are blessed. You can also say “for”.", en: "Blessed are the poor in spirit, because the kingdom of heaven is theirs", check: {} },
      { ref: "jo-20-18", la: "annuncians discipulis: Quia vidi Dominum", word: "Quia", words: [["annuncians", "telling"], ["discipulis", "the disciples"], ["vidi", "I have seen"], ["Dominum", "the Lord"]], q: "Mary Magdalene is telling the disciples something. What does <i>Quia</i> do?", options: ["It opens her words: “I have seen the Lord”", "It gives a reason: “because I saw the Lord”"], why: "It comes after “telling”, and her exact words follow. So it works like a quotation mark.", en: "telling the disciples: “I have seen the Lord”", check: {} },
    ],
  },
  {
    id: "if",
    title: "“If” and “unless”",
    gives: "si, nisi, and an odd-looking verb.",
    point: "si is “if”. nisi is “unless” or “except”.",
    say: [
      "After <i>si</i> you often meet a verb with <b>-eri-</b> near the end, like <i>credideris</i>.",
      "Word for word, that is “if you <b>will have</b> believed”. English just says “if you believe”.",
      "A verb in <i>-isses</i> or <i>-isset</i> is different. Then the “if” did <b>not</b> happen: <i>si venisset</i>, “if he had come”.",
    ],
    table: {
      head: ["Latin", "Word for word", "Say"],
      rows: [
        ["si credideris", "if you will have believed", "if you believe"],
        ["si dimiseritis", "if you all will have forgiven", "if you all forgive"],
      ],
    },
    eg: [
      ["jo-14-15", "Si diligitis me: mandata mea servate", "If you love me, keep my commandments"],
      ["jo-11-40", "si credideris, videbis gloriam Dei", "if you believe, you will see the glory of God"],
    ],
    more: "This verb form is called the <b>future perfect</b>. It comes after other words too: <i>cum venerit</i>, “when he comes”.",
    ask: [
      { ref: "mt-4-3", la: "Si filius Dei es", word: "Si", words: [["filius Dei", "the Son of God"], ["es", "you are"]], q: "What does <i>Si</i> mean?", options: ["if", "yes", "so"], why: "<i>Si</i> is “if”.", en: "If you are the Son of God", check: {} },
      { ref: "mt-6-14", la: "Si enim dimiseritis hominibus peccata eorum", word: "dimiseritis", words: [["Si", "if"], ["enim", "for"], ["hominibus", "people"], ["peccata eorum", "their sins"]], q: "How do you say <i>Si dimiseritis</i> in good English?", options: ["if you forgive", "if they forgave you", "if I forgive"], why: "Word for word it is “if you all will have forgiven”. English says “if you forgive”.", en: "For if you forgive people their sins", check: { tense: "FUTP", person: "2", num: "P" } },
      { ref: "lc-13-3", la: "nisi pœnitentiam habueritis, omnes similiter peribitis", word: "nisi", words: [["pœnitentiam habueritis", "you repent"], ["omnes", "all"], ["similiter", "in the same way"], ["peribitis", "you will perish"]], q: "What does <i>nisi</i> mean?", options: ["unless", "because", "when"], why: "<i>nisi</i> is “if not”, so “unless”.", en: "unless you repent, you will all perish in the same way", check: {} },
      { ref: "mc-2-7", la: "Quis potest dimittere peccata, nisi solus Deus?", word: "nisi", words: [["Quis potest", "who can"], ["dimittere", "forgive"], ["peccata", "sins"], ["solus Deus", "God alone"]], q: "What does <i>nisi</i> mean here?", options: ["except", "if", "and"], why: "No new verb follows <i>nisi</i>. Then it is “except”.", en: "Who can forgive sins, except God alone?", check: {} },
      { ref: "jo-11-21", la: "si fuisses hic, frater meus non fuisset mortuus", word: "fuisses", words: [["si", "if"], ["hic", "here"], ["frater meus", "my brother"], ["non fuisset mortuus", "would not have died"]], q: "Was Jesus there?", options: ["No: “if you had been here”", "Yes: “because you were here”"], why: "<i>fuisses</i> is “you had been”. After <i>si</i>, it is about something that did not happen.", en: "if you had been here, my brother would not have died", check: { tense: "PLUP", mood: "SUB", person: "2" } },
    ],
  },
  {
    part: "More verbs and longer sentences",
    id: "to-do",
    title: "“To do” something",
    gives: "The verb form in -re.",
    point: "A verb that ends in -re usually means “to …”: videre is “to see”.",
    say: [
      "This form is called the <b>infinitive</b>. It usually leans on another verb, like “can” or “want”.",
      "Find that other verb first. Then add the “to …” word.",
    ],
    table: {
      head: ["The other verb", "Means"],
      rows: [
        ["potest", "he can"],
        ["vult", "he wants to"],
        ["debet", "he must, he ought to"],
        ["licet", "it is allowed to"],
        ["oportet", "it is necessary to"],
        ["venit", "he comes to, he came to"],
      ],
    },
    eg: [
      ["mc-2-7", "Quis potest dimittere peccata", "Who can forgive sins"],
      ["mt-5-17", "non veni solvere, sed adimplere", "I did not come to undo, but to fulfil"],
    ],
    more: "“To be” is <i>esse</i>. “To be done” ends in <i>-i</i>: <i>vocare</i> is “to call”, <i>vocari</i> is “to be called”. Watch out for <i>miserere</i>. It looks like a “to …” word, but it is a command: “have mercy!”",
    ask: [
      { ref: "mt-8-2", la: "Domine, si vis, potes me mundare", word: "mundare", words: [["Domine", "Lord"], ["si vis", "if you want to"], ["potes", "you can"], ["me", "me"]], q: "What can the Lord do?", options: ["make me clean", "be made clean", "find me clean"], why: "<i>mundare</i> is “to make clean”. With <i>potes</i>: “you can make me clean”.", en: "Lord, if you want to, you can make me clean", check: { mood: "INF", voice: "ACTIVE" } },
      { ref: "mt-6-24", la: "Nemo potest duobus dominis servire", word: "servire", words: [["Nemo", "no one"], ["potest", "can"], ["duobus", "two"], ["dominis", "masters"]], q: "What can no one do?", options: ["serve two masters", "be two masters", "have two servants"], why: "<i>servire</i> is “to serve”. <i>Nemo potest</i> is “no one can”.", en: "No one can serve two masters", check: { mood: "INF" } },
      { ref: "jo-4-7", la: "Venit mulier de Samaria haurire aquam", word: "haurire", words: [["Venit", "comes"], ["mulier", "a woman"], ["de Samaria", "from Samaria"], ["aquam", "water"]], q: "What does <i>haurire</i> tell you?", options: ["Why she came: to draw water", "What she did before: she had drawn water", "An order: draw water!"], why: "After a verb of coming, the <b>-re</b> form can say what for.", en: "A woman from Samaria comes to draw water", check: { mood: "INF" } },
      { ref: "jo-3-30", la: "Illum oportet crescere", word: "crescere", words: [["Illum", "him"], ["oportet", "it is necessary for"]], q: "What does <i>crescere</i> mean?", options: ["to grow", "he grew", "he will grow"], why: "The <b>-re</b> ending is “to”. <i>oportet</i> is “it is necessary”.", en: "He must grow", check: { mood: "INF" } },
      { ref: "mt-2-2", la: "et venimus adorare eum", word: "adorare", words: [["et", "and"], ["venimus", "we have come"], ["eum", "him"]], q: "Why did the wise men come?", options: ["to worship him", "because he worshipped", "to be worshipped"], why: "<i>adorare</i> is “to worship”. It says what they came for.", en: "and we have come to worship him", check: { mood: "INF", voice: "ACTIVE" } },
    ],
  },
  {
    id: "doing",
    title: "“-ing” words: dicens",
    gives: "Saying, coming, sitting.",
    point: "-ns at the end, or -nt- before the ending, often means “-ing”: dicens is “saying”.",
    say: [
      "It is made from a verb, but it <b>describes</b> someone. It is called a <b>participle</b>.",
      "Its ending matches the person it describes. That tells you who is doing it.",
    ],
    table: {
      head: ["Latin", "Who is saying it"],
      rows: [
        ["dicens", "one person, the subject"],
        ["dicentem", "one person, the object"],
        ["dicentes", "several people"],
        ["dicentis", "“of” one person"],
      ],
    },
    eg: [
      ["mc-1-14", "venit Iesus in Galilæam, prædicans Evangelium", "Jesus came into Galilee, preaching the gospel", { prædicans: "NOM" }],
      ["mt-9-9", "vidit hominem sedentem", "he saw a man sitting"],
    ],
    more: "If <i>-nt</i> is the very end of the word, it is a plain verb with “they”: <i>dicunt</i>, they say. <i>-ntur</i> is a plain verb too: <i>vocantur</i>, they are called. A participle can also stand alone. Then it means the person who does it: <i>clamantis</i>, “of someone crying out”. And with <i>erat</i> it makes “was …-ing”: <i>erat prædicans</i>, he was preaching.",
    ask: [
      { ref: "lc-15-5", la: "imponit in humeros suos gaudens", word: "gaudens", is: { gaudens: "NOM" }, words: [["imponit", "he puts it"], ["in humeros suos", "on his shoulders"]], q: "A man puts his lost sheep on his shoulders. What does <i>gaudens</i> mean?", options: ["rejoicing", "he will rejoice", "to rejoice"], why: "<b>-ns</b> is “-ing”. It describes the man.", en: "he puts it on his shoulders, rejoicing", check: { pos: "VPAR", case: "NOM", tense: "PRES" } },
      { ref: "jo-1-29", la: "vidit Ioannes Iesum venientem ad se", word: "venientem", words: [["vidit", "saw"], ["Ioannes", "John"], ["Iesum", "Jesus"], ["ad se", "to him"]], q: "Who is coming?", options: ["Jesus", "John"], why: "<i>venientem</i> ends in <b>-em</b>, an object ending. So it goes with <i>Iesum</i>, the one who was seen.", en: "John saw Jesus coming to him", check: { pos: "VPAR", case: "ACC", num: "S" } },
      { ref: "lc-2-20", la: "Et reversi sunt pastores glorificantes, et laudantes Deum", word: "laudantes", words: [["Et", "and"], ["reversi sunt", "went back"], ["pastores", "the shepherds"], ["glorificantes", "glorifying"], ["et", "and"], ["Deum", "God"]], q: "Who is praising?", options: ["the shepherds", "God"], why: "<i>laudantes</i> ends in <b>-es</b>: several people. It goes with <i>pastores</i> (shepherds). <i>Deum</i> is the one they praise.", en: "And the shepherds went back, glorifying and praising God", check: { pos: "VPAR", case: "NOM", num: "P" } },
      { ref: "mt-3-3", la: "Vox clamantis in deserto", word: "clamantis", words: [["Vox", "a voice"], ["in deserto", "in the desert"]], q: "What does <i>Vox clamantis</i> mean?", options: ["the voice of someone crying out", "they cry out with a voice", "a voice that you hear"], why: "<b>-nt-</b> is “-ing”, and <b>-is</b> is “of”. So: “of someone crying out”.", en: "The voice of someone crying out in the desert", check: { pos: "VPAR", case: "GEN", num: "S" } },
    ],
  },
  {
    id: "already-done",
    title: "“Sent”, “called”, “wrapped”",
    gives: "Words in -tus and -sus.",
    point: "A verb form in -tus or -sus usually means it was done to them: missus is “sent”.",
    say: [
      "This is a <b>participle</b> too: a verb form that describes someone. But <i>mittens</i> is “sending”, and <i>missus</i> is “sent”.",
      "The ending changes to match who it was done to: <i>missus</i>, <i>missa</i>, <i>missum</i>.",
    ],
    table: {
      head: ["Doing it", "Done to them"],
      rows: [
        ["<i>vocans</i>, calling", "<i>vocatus</i>, called"],
        ["<i>mittens</i>, sending", "<i>missus</i>, sent"],
        ["<i>ponens</i>, putting", "<i>positus</i>, put"],
      ],
    },
    eg: [
      ["jo-1-6", "Fuit homo missus a Deo", "There was a man sent by God"],
      ["mt-5-14", "Non potest civitas abscondi supra montem posita", "A city set on a mountain cannot be hidden"],
    ],
    more: "Not every word in <i>-tus</i> is one of these. <i>fructus</i> is just “fruit”. And a few verbs use this form for the doer: <i>locutus</i> is “having spoken”. The lesson “Looks passive, but isn’t” has more of them.",
    ask: [
      { ref: "lc-2-12", la: "Invenietis infantem pannis involutum", word: "involutum", words: [["Invenietis", "you will find"], ["infantem", "a baby"], ["pannis", "in cloths"]], q: "What does <i>involutum</i> tell you about the baby?", options: ["He is wrapped", "He is wrapping something", "He will wrap something"], why: "<i>involutum</i> is “wrapped”. Someone did it to him. How do you know it is the baby? <i>infantem</i> (baby) is the object: the one they will find. <i>involutum</i> is in the object form too, so it describes him. The endings <b>-em</b> and <b>-um</b> look different, but they do the same job.", en: "You will find a baby wrapped in cloths", check: { pos: "VPAR", case: "ACC", tense: "PERF" } },
      { ref: "mc-16-6", la: "Iesum quæritis Nazarenum, crucifixum", word: "crucifixum", words: [["Iesum Nazarenum", "Jesus of Nazareth"], ["quæritis", "you are looking for"]], q: "What does <i>crucifixum</i> mean?", options: ["crucified", "crucifying", "to crucify"], why: "It was done to Jesus. <i>Iesum</i> and <i>crucifixum</i> both end in <b>-um</b>, the object form here, because he is the one they are looking for. The same form shows that they belong together.", en: "You are looking for Jesus of Nazareth, who was crucified", check: { pos: "VPAR", case: "ACC", tense: "PERF" } },
      { ref: "lc-1-42", la: "benedictus fructus ventris tui", word: "benedictus", is: { fructus: "NOM" }, words: [["fructus", "the fruit"], ["ventris tui", "of your womb"]], q: "What is blessed?", options: ["the fruit", "the womb"], why: "<i>benedictus</i> (blessed) and <i>fructus</i> (fruit) both end in <b>-us</b>. Here that is the subject form, for one thing. The same form shows that they belong together, so the fruit is what is blessed.", en: "blessed is the fruit of your womb", check: { case: "NOM", num: "S" } },
      { ref: "mt-27-26", la: "Iesum autem flagellatum tradidit eis", word: "flagellatum", words: [["Iesum", "Jesus"], ["autem", "but"], ["tradidit", "he handed over"], ["eis", "to them"]], q: "<i>flagellatum</i> is “whipped”. <i>tradidit</i> is “he handed over”. Which came first?", options: ["the whipping", "the handing over"], why: "This form (<i>-tus</i>, here <i>-tum</i>) is for something already done. So Jesus was whipped first.", en: "but he handed Jesus over to them after having him whipped", check: { pos: "VPAR", case: "ACC", tense: "PERF" } },
    ],
  },
  {
    id: "two-word-past",
    title: "A past in two words: missus est",
    gives: "It says “is”, but it means “was”.",
    point: "A word in -tus or -sus plus est is the past: missus est is “he was sent”.",
    say: [
      "<i>est</i> alone is “is”. But read <i>missus est</i> as one piece: “<b>was</b> sent”.",
      "For several, it is <i>sunt</i>: <i>missi sunt</i>, they were sent.",
      "The two words can be apart, or the other way round.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["<i>missus est</i>", "he was sent"],
        ["<i>natus est</i>", "he was born"],
        ["<i>vocatum est</i>", "it was called"],
        ["<i>factum est</i>", "it was made, it became, it happened"],
        ["<i>facta sunt</i>", "they were made"],
      ],
    },
    eg: [
      ["lc-1-26", "missus est Angelus Gabriel a Deo", "the angel Gabriel was sent by God"],
      ["lc-24-31", "aperti sunt oculi eorum", "their eyes were opened"],
    ],
    more: "Sometimes English sounds better with “are” or “is”: <i>multi sunt vocati</i>, “many are called”. With <i>erat</i> or <i>esset</i> (was) in place of <i>est</i>, it usually means “had been”.",
    ask: [
      { ref: "lc-2-11", la: "natus est vobis hodie Salvator", word: "natus", words: [["est", "is"], ["vobis", "for you"], ["hodie", "today"], ["Salvator", "a Saviour"]], q: "What does <i>natus est</i> mean?", options: ["was born", "will be born", "is giving birth"], why: "<i>natus</i> plus <i>est</i> is the past. You can also say “has been born”.", en: "today a Saviour was born for you", check: { pos: "VPAR", case: "NOM" } },
      { ref: "jo-1-3", la: "Omnia per ipsum facta sunt", word: "facta", words: [["Omnia", "all things"], ["per ipsum", "through him"], ["sunt", "are"]], q: "What does <i>facta sunt</i> mean?", options: ["were made", "are making", "will be made"], why: "<i>facta</i> plus <i>sunt</i>: “they were made”. It is about <i>Omnia</i> (all things).", en: "All things were made through him", check: { pos: "VPAR", case: "NOM", num: "P" } },
      { ref: "jo-1-14", la: "Et verbum caro factum est", word: "factum", words: [["Et", "and"], ["verbum", "the Word"], ["caro", "flesh"], ["est", "is"]], q: "What does <i>factum est</i> mean here?", options: ["became", "becomes", "will become"], why: "<i>factum est</i> is a past. “Was made flesh” and “became flesh” are both right.", en: "And the Word became flesh", check: { pos: "VPAR", case: "NOM", num: "S" } },
      { ref: "lc-15-24", la: "perierat, et inventus est", word: "inventus", words: [["perierat", "he had been lost"], ["et", "and"], ["est", "is"]], q: "What happened to the son?", options: ["He was found", "He found someone", "He is looking for someone"], why: "<i>inventus est</i> is “he was found”. It was done to him.", en: "he had been lost, and he was found", check: { pos: "VPAR", case: "NOM", num: "S" } },
    ],
  },
  {
    id: "looks-passive",
    title: "Looks passive, but isn’t",
    gives: "loquitur is “he speaks”.",
    point: "A few common verbs have -r endings, but the subject still does the action. sequitur is “he follows”, not “he is followed”.",
    say: [
      "Most verbs in <i>-tur</i> mean it is done <b>to</b> someone. These do not. The subject does it.",
      "They are called <b>deponent</b> verbs. You learn them one by one. Start with these.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["loquor", "I speak"],
        ["sequor", "I follow"],
        ["morior", "I die"],
        ["miror", "I am amazed, I wonder at"],
        ["confiteor", "I confess, I praise"],
        ["revertor", "I go back"],
      ],
    },
    eg: [
      ["jo-10-27", "sequuntur me", "they follow me"],
      ["jo-3-11", "quod scimus loquimur", "we speak of what we know"],
    ],
    more: "How can you tell? In a dictionary, their first form ends in <i>-r</i>: <i>loquor</i>. Their finished past is two words, and it is not passive either: <i>secutus est</i>, “he followed”. Their “to …” form ends in <i>-i</i>: <i>loqui</i>, “to speak”. Their command to one person ends in <i>-re</i>: <i>sequere me</i>, “follow me”.",
    ask: [
      { ref: "jo-8-12", la: "qui sequitur me, non ambulat in tenebris", word: "sequitur", words: [["qui", "who"], ["me", "me"], ["non ambulat", "does not walk"], ["in tenebris", "in darkness"]], q: "Jesus is speaking. Who is following?", options: ["The person follows Jesus", "Jesus follows the person"], why: "<i>sequitur</i> is “he follows”. <i>me</i> is the one he follows.", en: "whoever follows me does not walk in darkness", check: { kind: "DEP", person: "3", num: "S" } },
      { ref: "jo-4-27", la: "cum muliere loquebatur", word: "loquebatur", words: [["cum muliere", "with a woman"]], q: "What does <i>loquebatur</i> mean?", options: ["he was speaking", "he was spoken about", "he will speak"], why: "<i>loquor</i> is “I speak”. The <b>-ba-</b> means it was going on.", en: "he was speaking with a woman", check: { kind: "DEP", tense: "IMPF" } },
      { ref: "jo-21-23", la: "discipulus ille non moritur", word: "moritur", words: [["discipulus", "disciple"], ["ille", "that"], ["non", "not"]], q: "What does <i>non moritur</i> mean?", options: ["does not die", "is not killed", "did not die"], why: "<i>morior</i> is “I die”. It is something you do, even with the <i>-tur</i> ending.", en: "that disciple does not die", check: { kind: "DEP", tense: "PRES" } },
      { ref: "mt-9-9", la: "Et surgens, secutus est eum", word: "secutus", words: [["Et", "and"], ["surgens", "getting up"], ["est", "is"], ["eum", "him"]], q: "Jesus has just called Matthew. What does <i>secutus est eum</i> mean?", options: ["he followed him", "he was followed by him"], why: "It has the two-word past, but <i>sequor</i> (I follow) is one of these verbs. So Matthew does the following.", en: "And he got up and followed him", check: { kind: "DEP", case: "NOM" } },
    ],
  },
  {
    id: "let-it",
    title: "“Let it be”: wishes",
    gives: "The verb form behind “Thy kingdom come”.",
    point: "A special verb form means “may it happen” or “let it happen”: fiat is “let it be done”.",
    say: [
      "It is the same form you met after <i>ut</i> (so that): the <b>subjunctive</b>. When it stands on its own, it is often a wish or a request.",
      "You can often spot it by the vowel before the ending. It is not the usual one.",
    ],
    table: {
      head: ["Plain", "Wish"],
      rows: [
        ["<i>venit</i>, he comes", "<i>veniat</i>, let him come"],
        ["<i>audit</i>, he hears", "<i>audiat</i>, let him hear"],
        ["<i>imus</i>, we go", "<i>eamus</i>, let us go"],
        ["<i>turbatur</i>, it is troubled", "<i>turbetur</i>, let it be troubled"],
      ],
    },
    eg: [
      ["mt-6-10", "Fiat voluntas tua", "May your will be done"],
      ["lc-2-15", "Transeamus usque Bethlehem", "Let us go over to Bethlehem"],
    ],
    more: "The trick is knowing the usual vowel. Verbs whose “to …” form ends in <i>-are</i> change <b>a</b> to <b>e</b>. Most other verbs get an <b>a</b>. “To be” goes its own way: <i>sit</i>, let it be. The subjunctive has other jobs too, for example after <i>cum</i> or in a question inside a sentence. Then English often just uses a normal verb.",
    ask: [
      { ref: "mt-6-10", la: "Adveniat regnum tuum", word: "Adveniat", words: [["regnum tuum", "your kingdom"]], q: "What does <i>Adveniat</i> mean?", options: ["may it come", "it came", "it is coming"], why: "<i>advenit</i> is “it comes”. The <b>a</b> in <i>adveniat</i> makes it a wish.", en: "May your kingdom come", check: { mood: "SUB", person: "3" } },
      { ref: "mt-6-9", la: "sanctificetur nomen tuum", word: "sanctificetur", words: [["nomen tuum", "your name"]], q: "What does <i>sanctificetur</i> mean?", options: ["may it be made holy", "it was made holy", "he makes it holy"], why: "The <b>e</b> makes it a wish, and <b>-tur</b> means it is done to the name.", en: "may your name be made holy", check: { mood: "SUB", voice: "PASSIVE" } },
      { ref: "mc-4-9", la: "Qui habet aures audiendi, audiat", word: "audiat", words: [["Qui", "whoever"], ["habet", "has"], ["aures", "ears"], ["audiendi", "for hearing"]], q: "What does <i>audiat</i> mean?", options: ["let him hear", "he hears", "he heard"], why: "<i>audit</i> is “he hears”. The <b>a</b> makes it “let him hear”.", en: "Whoever has ears to hear, let him hear", check: { mood: "SUB", person: "3" } },
      { ref: "jo-11-16", la: "Eamus et nos", word: "Eamus", words: [["et nos", "we too"]], q: "What does <i>Eamus</i> mean?", options: ["let us go", "they went", "you are going"], why: "<b>-mus</b> is “we”. As a wish, that is “let us”.", en: "Let us go too", check: { mood: "SUB", person: "1", num: "P" } },
      { ref: "jo-14-1", la: "Non turbetur cor vestrum", word: "turbetur", words: [["Non", "not"], ["cor vestrum", "your heart"]], q: "Is Jesus stating a fact, or asking for something?", options: ["Asking: do not let your heart be troubled", "A fact: your heart is not troubled"], why: "The plain form is <i>turbatur</i>. The <b>e</b> in <i>turbetur</i> makes it a request.", en: "Do not let your heart be troubled", check: { mood: "SUB", voice: "PASSIVE" } },
    ],
  },
  {
    id: "by-with",
    title: "“With”, “by” and “at” with no small word",
    gives: "Sometimes the ending is all you get.",
    point: "Sometimes a word’s ending already says “with”, “by” or “at”. There is no small word for it, so you add one in English.",
    say: [
      "This ending is the “by, with, from” form, called the <b>ablative</b>. You have met it after small words like <i>in</i> and <i>cum</i> (with). It can also stand alone.",
      "Is it a <b>thing</b>? Try “with”: it was done with that thing.",
      "Is it a <b>time</b>? Try “at”, “on” or “for”.",
    ],
    table: {
      head: ["What it tells you", "Example"],
      rows: [
        ["what it was done with", "<i>verbo</i>, with a word"],
        ["how it was done", "<i>voce magna</i>, with a loud voice"],
        ["when", "<i>nocte</i>, at night; <i>tertia die</i>, on the third day"],
      ],
    },
    eg: [
      ["mt-15-8", "Populus hic labiis me honorat", "This people honours me with their lips", { labiis: "ABL" }],
      ["jo-3-2", "Hic venit ad Iesum nocte", "He came to Jesus at night", { nocte: "ABL" }],
    ],
    more: "Common endings are <i>-o, -a, -e</i> for one and <i>-is, -ibus</i> for several. <i>-o</i>, <i>-is</i> and <i>-ibus</i> can also be “to” or “for”. A person is more often “to”. A thing is more often “with”.",
    ask: [
      { ref: "mt-8-16", la: "et eiiciebat spiritus verbo", word: "verbo", is: { verbo: "ABL" }, words: [["et", "and"], ["eiiciebat", "he was driving out"], ["spiritus", "the spirits"]], q: "What does <i>verbo</i> mean here?", options: ["with a word", "of a word", "the word (doing something)"], why: "It is a thing, and there is no small word. It says what he did it <b>with</b>.", en: "and he was driving out the spirits with a word", check: { case: "ABL" } },
      { ref: "mt-17-22", la: "et tertia die resurget", word: "die", is: { die: "ABL" }, words: [["et", "and"], ["tertia", "third"], ["resurget", "he will rise again"]], q: "What does <i>tertia die</i> mean?", options: ["on the third day", "of the third day", "with three days"], why: "<i>die</i> (day) is a time word, so it says <b>when</b>.", en: "and on the third day he will rise again", check: { case: "ABL" } },
      { ref: "lc-2-7", la: "et pannis eum involvit", word: "pannis", is: { pannis: "ABL" }, words: [["et", "and"], ["eum", "him"], ["involvit", "she wrapped"]], q: "What does <i>pannis</i> tell you?", options: ["What she wrapped him with: cloths", "Who she gave him to", "Who did the wrapping"], why: "<i>pannis</i> is “with cloths”. In English we say “in cloths”.", en: "and she wrapped him in cloths", check: { case: "ABL", num: "P" } },
      { ref: "lc-7-38", la: "et unguento ungebat", word: "unguento", is: { unguento: "ABL" }, words: [["et", "and"], ["ungebat", "she was anointing"]], q: "What does <i>unguento</i> mean?", options: ["with ointment", "of ointment", "to the ointment"], why: "It is the thing she did it <b>with</b>.", en: "and she was anointing them with ointment", check: { case: "ABL" } },
      { ref: "mt-4-2", la: "cum ieiunasset quadraginta diebus", word: "diebus", is: { diebus: "ABL" }, words: [["cum ieiunasset", "when he had fasted"], ["quadraginta", "forty"]], q: "What does <i>quadraginta diebus</i> mean here?", options: ["for forty days", "to forty days", "of forty days"], why: "It is a time word. Here it says how long.", en: "when he had fasted for forty days", check: { case: "ABL", num: "P" } },
    ],
  },
  {
    id: "when-cum",
    forms: true,
    title: "“When”: the other cum",
    gives: "And how Latin says “had done”.",
    point: "cum can be “with”: cum eo, with him. When it starts a part with its own verb, it is usually “when”.",
    say: [
      "Often that verb ends in <b>-isset</b> or <b>-asset</b>, which means “had”: <i>cum dixisset</i>, “when he had said”.",
      "Without <i>cum</i>, “had” usually has <b>-era-</b>: <i>dixerat</i>, “he had said”.",
      "<i>cum</i> can also come second: <i>Hæc cum dixisset</i>, “when he had said these things”.",
    ],
    table: {
      head: ["Latin", "English"],
      rows: [
        ["<i>cum eo</i>", "with him"],
        ["<i>cum dixisset</i>", "when he had said"],
        ["<i>cum oratis</i>", "when you pray"],
      ],
    },
    eg: [
      ["jo-20-20", "cum hoc dixisset, ostendit eis manus", "when he had said this, he showed them his hands"],
      ["mt-6-5", "Et cum oratis", "And when you pray"],
    ],
    more: "Sometimes “since” or “although” fits better than “when”. <i>erat</i> alone is just “was”. The “had” past is called the <b>pluperfect</b>.",
    ask: [
      { ref: "jo-9-6", la: "Hæc cum dixisset, expuit in terram", word: "cum", words: [["Hæc", "these things"], ["dixisset", "he had said"], ["expuit", "he spat"], ["in terram", "on the ground"]], q: "What does <i>cum</i> mean here?", options: ["when", "with"], why: "It has a verb of its own, <i>dixisset</i> (he had said). So it is “when”.", en: "When he had said these things, he spat on the ground", check: {} },
      { ref: "jo-4-27", la: "cum muliere loquebatur", word: "cum", words: [["muliere", "a woman"], ["loquebatur", "he was speaking"]], q: "What does <i>cum</i> mean here?", options: ["with", "when"], why: "<i>cum</i> goes with a person, <i>muliere</i>. It does not start a new part. So: “with a woman”.", en: "he was speaking with a woman", check: {} },
      { ref: "mt-4-2", la: "Et cum ieiunasset quadraginta diebus", word: "ieiunasset", words: [["Et", "and"], ["cum", "when"], ["quadraginta diebus", "for forty days"]], q: "What does <i>cum ieiunasset</i> mean?", options: ["when he had fasted", "when he fasts", "when he will fast"], why: "<b>-asset</b> is “had”.", en: "And when he had fasted for forty days", check: { tense: "PLUP", mood: "SUB" } },
      { ref: "mt-6-6", la: "cum oraveris, intra in cubiculum tuum", word: "cum", words: [["oraveris", "you pray"], ["intra", "go in!"], ["in cubiculum tuum", "into your room"]], q: "What does <i>cum</i> mean?", options: ["when", "with"], why: "It goes with a verb, <i>oraveris</i> (you pray). So it is “when”.", en: "when you pray, go into your room", check: {} },
      { ref: "mt-2-9", la: "stella, quam viderant in oriente", word: "viderant", words: [["stella", "the star"], ["quam", "which"], ["in oriente", "in the east"]], q: "When did they see the star?", options: ["Before this moment: they had seen it", "Later: they will see it", "Now: they see it"], why: "<b>-era-</b> is “had”, and <b>-nt</b> is “they”.", en: "the star, which they had seen in the east", check: { tense: "PLUP", num: "P" } },
    ],
  },
  {
    id: "with-this-done",
    title: "“With this done”",
    gives: "Two words that set the scene.",
    point: "Two words in the “by, with” form can set the scene: dimissis turbis is “with the crowds sent away”.",
    say: [
      "The first word is often a thing. The second says what was done to it, like “shut” or “opened”.",
      "Say it with “with” first. Then make it sound like English: “after”, “when”, “while” or “though”.",
    ],
    table: {
      head: ["Latin", "Word for word", "Better English"],
      rows: [
        ["<i>hymno dicto</i>", "with a hymn said", "after they sang a hymn"],
        ["<i>dimissis turbis</i>", "with the crowds sent away", "after he sent the crowds away"],
        ["<i>vespere facto</i>", "with evening come", "when evening came"],
      ],
    },
    eg: [
      ["mt-13-36", "dimissis turbis, venit in domum", "after he sent the crowds away, he came into the house", { dimissis: "ABL" }],
      ["mt-8-16", "Vespere autem facto", "And when evening came", { facto: "ABL" }],
    ],
    more: "This is called the <b>ablative absolute</b>. The second word can also be an “-ing” word: <i>eo loquente</i>, “while he was speaking”. The two words can swap places, and a small word like <i>autem</i> can stand between them.",
    ask: [
      { ref: "mt-26-30", la: "Et hymno dicto, exierunt in Montem oliveti", word: "dicto", is: { dicto: "ABL" }, words: [["Et", "and"], ["hymno", "hymn"], ["exierunt", "they went out"], ["in Montem oliveti", "to the Mount of Olives"]], q: "When did they go out?", options: ["after the hymn", "before the hymn"], why: "<i>hymno dicto</i> is “with the hymn said”. It was already done.", en: "And after they sang a hymn, they went out to the Mount of Olives", check: { pos: "VPAR", case: "ABL" } },
      { ref: "jo-20-26", la: "Venit Iesus ianuis clausis", word: "clausis", is: { ianuis: "ABL", clausis: "ABL" }, words: [["Venit", "came"], ["Iesus", "Jesus"], ["ianuis", "doors"]], q: "What does <i>ianuis clausis</i> mean?", options: ["with the doors shut", "to the shut doors", "he shuts the doors"], why: "Both words are in the “by, with” form. They set the scene: the doors were shut.", en: "Jesus came, though the doors were shut", check: { pos: "VPAR", case: "ABL", num: "P" } },
      { ref: "mt-2-11", la: "apertis thesauris suis obtulerunt ei munera", word: "apertis", is: { apertis: "ABL", thesauris: "ABL" }, words: [["thesauris suis", "their treasures"], ["obtulerunt", "they offered"], ["ei", "to him"], ["munera", "gifts"]], q: "<i>apertis</i> is “opened”. What did they do first?", options: ["opened their treasures", "offered him gifts"], why: "<i>apertis thesauris</i> is “with their treasures opened”. That came first.", en: "after they opened their treasures, they offered him gifts", check: { case: "ABL", num: "P" } },
      { ref: "lc-24-50", la: "elevatis manibus suis benedixit eis", word: "elevatis", is: { elevatis: "ABL" }, words: [["manibus suis", "his hands"], ["benedixit eis", "he blessed them"]], q: "What does <i>elevatis manibus suis</i> mean?", options: ["with his hands raised", "to his raised hands", "he will raise his hands"], why: "<i>manibus</i> (hands) is in the “by, with” form, for several. <i>elevatis</i> (raised) is in the same form, so the hands are what was raised. It shows how he stood as he blessed them.", en: "with his hands raised, he blessed them", check: { pos: "VPAR", case: "ABL", num: "P" } },
      { ref: "mt-6-6", la: "et clauso ostio, ora patrem tuum", word: "clauso", is: { clauso: "ABL" }, words: [["et", "and"], ["ostio", "door"], ["ora", "pray!"], ["patrem tuum", "to your Father"]], q: "What should you do before you pray?", options: ["shut the door", "open the door"], why: "<i>clauso ostio</i> is “with the door shut”.", en: "and with the door shut, pray to your Father", check: { pos: "VPAR", case: "ABL" } },
    ],
  },
];
