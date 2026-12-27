// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The grammar lessons at lessons/ (tools/site/collections/lessons.js draws them). Written by an AI model
// (Claude), for a reader who knows almost no Latin: the main point first, short sentences, examples.
//
// Every Latin example and question is a piece of a Bible verse, word for word as bible/ has it (the
// brackets and verse-line strokes aside). tests/lessons.test.js checks that, and checks each question's
// answer (check) against the verse's machine parse where there is one and the dictionary's readings of
// the word.
//
// A lesson: { id, title, gives (one line for the list), point, say: [paragraphs], table: { head, rows },
//   eg: [[ref, latin, english]], more (folded), ask: [question] }
// ref is <book>-<chapter>-<verse>. A question:
//   { ref, la, word, q, options: [the right answer first], why, en (the piece in English), check }
//   check: what the dictionary must allow for the word (case, num, person, tense, mood, voice), and rel,
//   its job in the parse.
"use strict";

module.exports = [
  {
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
      { ref: "jo-13-34", la: "Mandatum novum do vobis", word: "do", q: "Who is giving?", options: ["I", "you", "they"], why: "<i>do</i> ends in <b>-o</b>. That means “I”.", en: "I give you a new commandment", check: { person: "1", num: "S" } },
      { ref: "mt-5-8", la: "ipsi Deum videbunt", word: "videbunt", q: "Who will see?", options: ["they", "we", "he"], why: "<i>videbunt</i> ends in <b>-nt</b>. That means “they”.", en: "they will see God", check: { person: "3", num: "P", tense: "FUT" } },
      { ref: "jo-21-15", la: "Domine, tu scis quia amo te", word: "scis", q: "Who knows?", options: ["you (one person)", "I", "they"], why: "<i>scis</i> ends in <b>-s</b>. That means “you”. The word <i>tu</i> (you) is there too, to stress it.", en: "Lord, you know that I love you", check: { person: "2", num: "S" } },
      { ref: "1jo-4-16", la: "Et nos cognovimus", word: "cognovimus", q: "Who has come to know?", options: ["we", "you all", "they"], why: "<i>cognovimus</i> ends in <b>-mus</b>. That means “we”.", en: "And we have come to know", check: { person: "1", num: "P" } },
      { ref: "mt-5-14", la: "Vos estis lux mundi", word: "estis", q: "Who is the light?", options: ["you (several people)", "we", "they"], why: "<i>estis</i> ends in <b>-tis</b>. That means “you all”.", en: "You are the light of the world", check: { person: "2", num: "P" } },
      { ref: "jo-3-16", la: "Sic enim Deus dilexit mundum", word: "dilexit", q: "Is the one who loved I, you, or he?", options: ["he", "I", "you"], why: "<i>dilexit</i> ends in <b>-t</b>. That means “he” (here: God).", en: "For God so loved the world", check: { person: "3", num: "S" } },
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
        ["-um (only some words; -um is more often an object)", "<i>verbum</i>, the word"],
        ["-i or -ae (several)", "<i>cæli</i>, the heavens"],
        ["many others", "<i>veritas</i> (truth), <i>pater</i> (father), <i>lux</i> (light), <i>homo</i> (man)"],
      ],
    },
    eg: [
      ["jo-11-35", "lacrymatus est Iesus", "Jesus wept"],
      ["ps-18-2", "Cæli enarrant gloriam Dei", "The heavens tell the glory of God"],
    ],
    more: "Some endings are shared. <i>-a</i> can be one person or thing (<i>Maria</i>, <i>vita</i>) or several things (<i>verba</i>, words). The verb helps. <i>-nt</i> means several. A <i>-t</i> with no <i>n</i> before it usually means one.",
    ask: [
      { ref: "gn-1-1", la: "In principio creavit Deus cælum, et terram", word: "Deus", q: "What is <i>Deus</i> doing in this sentence?", options: ["It is the one who created", "It is the thing that was created", "It says when it happened"], why: "<i>Deus</i> (God) is the subject. He does the creating, even though the verb comes first.", en: "In the beginning God created heaven and earth", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-3-35", la: "Pater diligit Filium", word: "Pater", q: "What is <i>Pater</i> doing?", options: ["He is the one who loves", "He is the one who is loved"], why: "<i>Pater</i> (the Father) is the subject form. <i>Filium</i> (the Son) has the ending for the one loved.", en: "The Father loves the Son", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-8-32", la: "et veritas liberabit vos", word: "veritas", q: "What will set you free?", options: ["the truth", "you", "nothing is said"], why: "<i>veritas</i> (truth) is the subject. <i>vos</i> (you) are the ones set free.", en: "and the truth will set you free", check: { case: "NOM", rel: "nsubj" } },
      { ref: "mt-4-4", la: "Non in solo pane vivit homo", word: "homo", q: "Who lives?", options: ["a person", "bread", "God"], why: "<i>homo</i> (a person) is the subject, at the very end. <i>pane</i> (bread) comes after <i>in</i>, so it is not the subject.", en: "A person does not live on bread alone", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-14-27", la: "non quomodo mundus dat, ego do vobis", word: "mundus", q: "Who gives in the first part?", options: ["the world", "I", "you"], why: "<i>mundus</i> (the world) is the subject of <i>dat</i> (gives). <i>ego</i> (I) is the subject of <i>do</i>.", en: "not as the world gives do I give to you", check: { case: "NOM", rel: "nsubj" } },
    ],
  },
  {
    id: "object",
    title: "Who it happens to: the object",
    gives: "The ending -m is a big clue.",
    point: "The object is who or what the action happens to. It often ends in -m. For several, it often ends in -s.",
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
    more: "Some small words like <i>ad</i> (to) and <i>per</i> (through) take this form too. Then it is not an object. Some words, called <b>neuter</b>, look the same as subject and object. <i>verbum</i> is one. And <i>-es</i> can be a subject too.",
    ask: [
      { ref: "gn-1-4", la: "Et vidit Deus lucem", word: "lucem", q: "What is <i>lucem</i> doing?", options: ["It is what God saw", "It is the one who saw"], why: "<i>lucem</i> ends in <b>-em</b>. It is the object: the light is what was seen.", en: "And God saw the light", check: { case: "ACC", rel: "obj" } },
      { ref: "jo-6-35", la: "Ego sum panis vitæ: qui venit ad me, non esuriet", word: "me", q: "What is <i>me</i> here?", options: ["Where the person comes: to me", "The one who is coming"], why: "<i>ad</i> means “to”, and it takes the object form. So <i>ad me</i> is “to me”.", en: "I am the bread of life: whoever comes to me will not be hungry", check: { case: "ACC" } },
      { ref: "lc-2-7", la: "Et peperit filium suum primogenitum", word: "filium", q: "Which is true about <i>filium</i>?", options: ["It is who was born", "It is who gave birth"], why: "<i>filium</i> (son) ends in <b>-um</b>: the object. The mother is hidden in the verb <i>peperit</i> (she gave birth).", en: "And she gave birth to her firstborn son", check: { case: "ACC", rel: "obj" } },
      { ref: "mt-6-11", la: "Panem nostrum supersubstantialem da nobis hodie", word: "Panem", q: "What is asked for?", options: ["bread", "us", "today"], why: "<i>Panem</i> (bread) ends in <b>-em</b>. It is the object of <i>da</i> (give).", en: "Give us today our supersubstantial bread (the usual prayer says “daily bread”)", check: { case: "ACC", rel: "obj" } },
      { ref: "ps-99-3", la: "ipse fecit nos", word: "nos", q: "What does <i>nos</i> mean here?", options: ["us: we were made", "we: we did the making"], why: "<i>ipse</i> (he himself) does the making. <i>nos</i> is who he made. <i>nos</i> can mean “we” or “us”, so the rest of the sentence decides.", en: "he made us", check: { case: "ACC", rel: "obj" } },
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
    more: "The past is <i>erat</i> (was) and <i>erant</i> (were). The future is <i>erit</i> (will be).",
    ask: [
      { ref: "jo-14-6", la: "Ego sum via, et veritas, et vita", word: "sum", q: "What does <i>sum</i> mean?", options: ["I am", "you are", "they are"], why: "<i>sum</i> is “I am”.", en: "I am the way, and the truth, and the life", check: { person: "1", num: "S" } },
      { ref: "mt-16-16", la: "Tu es Christus, filius Dei vivi", word: "es", q: "What does <i>es</i> mean?", options: ["you are", "he is", "I am"], why: "<i>es</i> is “you are”, said to one person.", en: "You are the Christ, the Son of the living God", check: { person: "2", num: "S" } },
      { ref: "jo-18-38", la: "Quid est veritas?", word: "est", q: "What does <i>est</i> mean?", options: ["is", "are", "was"], why: "<i>est</i> is “is”.", en: "What is truth?", check: { person: "3", num: "S", tense: "PRES" } },
      { ref: "jo-1-1", la: "In principio erat verbum", word: "erat", q: "What does <i>erat</i> mean?", options: ["was", "is", "will be"], why: "<i>erat</i> is the past: “was”.", en: "In the beginning was the Word", check: { tense: "IMPF" } },
      { ref: "mt-5-3", la: "quoniam ipsorum est regnum cælorum", word: "regnum", q: "What is <i>regnum</i>?", options: ["The subject: the kingdom is theirs", "The object: they take the kingdom"], why: "“Is” has no object. <i>regnum</i> (kingdom) is the subject.", en: "for theirs is the kingdom of heaven", check: { case: "NOM" } },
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
        ["-ae or -æ", "<i>vitæ</i>, of life"],
        ["-is", "<i>patris</i>, of the father"],
        ["-orum, -arum, -um (several)", "<i>cælorum</i>, of the heavens"],
      ],
    },
    eg: [
      ["ps-18-2", "gloriam Dei", "the glory of God"],
      ["jo-6-35", "panis vitæ", "the bread of life"],
    ],
    more: "These endings have other jobs too. <i>-i</i> and <i>-æ</i> can also be several subjects: <i>cæli</i>, the heavens. <i>-is</i> can be a plain subject: <i>panis</i>, bread. <i>-um</i> is often an object. Look for the word it belongs with.",
    ask: [
      { ref: "mt-5-14", la: "Vos estis lux mundi", word: "mundi", q: "What does <i>mundi</i> mean?", options: ["of the world", "to the world", "the world (doing something)"], why: "<i>mundi</i> ends in <b>-i</b>: “of the world”. So, “the light of the world”.", en: "You are the light of the world", check: { case: "GEN" } },
      { ref: "jo-6-35", la: "Ego sum panis vitæ", word: "vitæ", q: "Which is right?", options: ["bread of life", "life of bread"], why: "<i>vitæ</i> is the “of” word: “of life”. <i>panis</i> also ends in -is, but here it is the plain subject form: “bread”.", en: "I am the bread of life", check: { case: "GEN" } },
      { ref: "ps-18-2", la: "Cæli enarrant gloriam Dei", word: "Dei", q: "Whose glory?", options: ["God’s", "the heavens’"], why: "<i>Dei</i> is “of God”. It stands next to <i>gloriam</i>. <i>Cæli</i> also ends in -i, but it is the subject: the verb <i>enarrant</i> (they tell) needs “they”.", en: "The heavens tell the glory of God", check: { case: "GEN" } },
      { ref: "mt-5-3", la: "regnum cælorum", word: "cælorum", q: "What does <i>cælorum</i> mean?", options: ["of the heavens", "the heavens (as the object)", "in heaven"], why: "<i>-orum</i> is “of” with several. So “of the heavens”.", en: "the kingdom of the heavens", check: { case: "GEN", num: "P" } },
      { ref: "gn-4-9", la: "Num custos fratris mei sum ego?", word: "fratris", q: "What does <i>fratris</i> mean?", options: ["of the brother", "the brother (who does something)", "to the brother"], why: "<i>fratris</i> ends in <b>-is</b>: “of my brother”. So, “my brother’s keeper”.", en: "Am I my brother’s keeper?", check: { case: "GEN" } },
    ],
  },
  {
    id: "to-for",
    title: "“To” and “for”: the dative",
    gives: "Who gets it?",
    point: "The dative is the one who gets something, or the one it is for.",
    say: [
      "In “give us bread”, <i>us</i> is who gets it. Latin has a form for this, called the <b>dative</b>. Say “to” or “for” in English.",
      "Going <b>to</b> a place is different. Latin uses <i>ad</i>: <i>ad patrem</i>, to my father.",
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
    more: "<i>nobis</i>, <i>vobis</i> and <i>-o</i> can also be the “by, with, from” form. If a small word like <i>in</i> or <i>cum</i> stands before it, it is not “to”.",
    ask: [
      { ref: "jo-4-7", la: "Da mihi bibere", word: "mihi", q: "What does <i>mihi</i> mean?", options: ["to me", "I (doing it)", "of me"], why: "<i>mihi</i> is “to me”. The sentence means “Give me a drink”.", en: "Give me to drink", check: { case: "DAT" } },
      { ref: "jo-13-34", la: "Mandatum novum do vobis", word: "vobis", q: "Who gets the commandment?", options: ["you", "me", "God"], why: "<i>vobis</i> is “to you” (several people).", en: "I give you a new commandment", check: { case: "DAT" } },
      { ref: "ps-117-1", la: "Confitemini Domino quoniam bonus", word: "Domino", q: "What does <i>Domino</i> mean here?", options: ["to the Lord", "the Lord (speaking)", "of the Lord"], why: "<i>Domino</i> is the dative: praise is given <b>to</b> the Lord.", en: "Give praise to the Lord, for he is good", check: { case: "DAT" } },
      { ref: "mc-2-5", la: "dimittuntur tibi peccata tua", word: "tibi", q: "What does <i>tibi</i> add?", options: ["The forgiveness is for you", "You are the one forgiving", "The sins of someone else"], why: "<i>tibi</i> is “for you”.", en: "your sins are forgiven you", check: { case: "DAT" } },
      { ref: "gn-3-12", la: "dedit mihi de ligno", word: "mihi", q: "Who was given fruit of the tree?", options: ["me", "her", "them"], why: "<i>mihi</i> is “to me”.", en: "she gave me from the tree", check: { case: "DAT" } },
    ],
  },
  {
    id: "small-words",
    title: "Small words: in, to, with, from",
    gives: "They change the ending of the next word.",
    point: "Read the small word and the word after it together, as one piece.",
    say: [
      "A <b>preposition</b> is a small word like “in” or “with”. In Latin, it decides the form of the word after it.",
      "<i>in</i> is the one to watch. With one ending it means “in” (staying). With another it means “into” (moving).",
      "<i>in cælis</i> is “in the heavens”. <i>in cælum</i> is “into heaven”. An <i>-m</i> after <i>in</i> usually means “into” or “onto”.",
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
      ["act-9-4", "cadens in terram", "falling onto the ground"],
    ],
    more: "The form used for “by, with, from” is called the <b>ablative</b>. <i>in</i> + ablative is “in”. <i>in</i> + accusative is “into”, but not always: <i>credit in eum</i> is “believes in him”. <i>cum</i> can also start a part of the sentence that has its own verb. Then it means “when” or “since”: <i>cum vidisset</i>, “when he had seen”.",
    ask: [
      { ref: "jo-14-6", la: "nemo venit/ ad Patrem, nisi per me", word: "per", q: "What does <i>per me</i> mean?", options: ["through me", "with me", "from me"], why: "<i>per</i> means “through”.", en: "no one comes to the Father except through me", check: {} },
      { ref: "lc-18-13", la: "nolebat nec oculos ad cælum levare", word: "ad", q: "What does <i>ad cælum</i> mean?", options: ["to heaven", "from heaven", "in heaven"], why: "<i>ad</i> means “to” or “toward”.", en: "he would not even lift his eyes to heaven", check: {} },
      { ref: "gn-1-4", la: "et divisit lucem a tenebris", word: "tenebris", q: "What does <i>a tenebris</i> mean?", options: ["from the darkness", "into the darkness", "of the darkness"], why: "<i>a</i> means “from”.", en: "and he divided the light from the darkness", check: { case: "ABL" } },
      { ref: "jo-8-12", la: "non ambulat in tenebris", word: "tenebris", q: "Is it “in” or “into” the darkness?", options: ["in: walking around inside it", "into: moving from outside"], why: "<i>tenebris</i> is in the ablative. So <i>in</i> means “in”.", en: "he does not walk in darkness", check: { case: "ABL" } },
      { ref: "lc-15-18", la: "Surgam, et ibo ad patrem meum", word: "patrem", q: "Where will he go?", options: ["to his father", "with his father", "away from his father"], why: "<i>ad</i> means “to”.", en: "I will get up and go to my father", check: { case: "ACC" } },
    ],
  },
  {
    id: "matching",
    title: "Words that go together",
    gives: "Matching endings show which describing word goes where.",
    point: "A describing word matches its noun. The two can be far apart.",
    say: [
      "A <b>noun</b> names a person or thing. An <b>adjective</b> describes it, like “good” or “new”.",
      "They match in three ways: the same form (subject, object, “of”…), one or several, and the same gender (masculine, feminine or neuter).",
      "The endings often look alike: <i>magnam misericordiam</i>. But not always: <i>pastor bonus</i> and <i>voce magna</i> match too.",
    ],
    eg: [
      ["jo-10-11", "pastor bonus", "the good shepherd"],
      ["jo-13-34", "Mandatum novum", "a new commandment"],
    ],
    ask: [
      { ref: "ps-50-3", la: "secundum magnam misericordiam tuam", word: "magnam", q: "Which word does <i>magnam</i> (great) describe?", options: ["misericordiam (mercy)", "tuam (your)", "secundum (according to)"], why: "<i>magnam</i> and <i>misericordiam</i> both end in <b>-am</b>: great mercy.", en: "according to your great mercy", check: { case: "ACC" } },
      { ref: "jo-11-43", la: "voce magna clamavit", word: "magna", q: "What is great here?", options: ["the voice", "the crowd", "Lazarus"], why: "<i>magna</i> matches <i>voce</i> (voice): “with a great voice”.", en: "he cried with a loud voice", check: { case: "ABL" } },
      { ref: "jo-13-34", la: "Mandatum novum do vobis", word: "novum", q: "What is new?", options: ["the commandment", "you", "the giver"], why: "<i>novum</i> matches <i>Mandatum</i>.", en: "I give you a new commandment", check: { case: "ACC" } },
      { ref: "lc-2-10", la: "evangelizo vobis gaudium magnum", word: "magnum", q: "What is great?", options: ["the joy", "the people", "the angel"], why: "<i>magnum</i> matches <i>gaudium</i> (joy).", en: "I bring you good news, a great joy", check: { case: "ACC" } },
      { ref: "jo-15-5", la: "hic fert fructum multum", word: "multum", q: "What is there much of?", options: ["fruit", "this man", "nothing"], why: "<i>multum</i> matches <i>fructum</i> (fruit).", en: "this one bears much fruit", check: { case: "ACC" } },
    ],
  },
  {
    id: "past",
    title: "Two kinds of past",
    gives: "“Was doing” or “did”?",
    point: "-ba- means it was going on. The other past means it happened, done.",
    say: [
      "The <b>imperfect</b> is for something that was going on, or kept happening. Look for <b>-ba-</b>.",
      "The <b>perfect</b> is for something finished. It often changes the middle of the word, and takes the endings <i>-i, -isti, -it, -imus, -istis, -erunt</i>.",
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
      { ref: "lc-23-34", la: "Iesus autem dicebat", word: "dicebat", q: "What does <i>dicebat</i> mean?", options: ["was saying", "will say", "says"], why: "The <b>-ba-</b> means it was going on.", en: "And Jesus was saying", check: { tense: "IMPF" } },
      { ref: "jo-16-33", la: "ego vici mundum", word: "vici", q: "What does <i>vici</i> mean?", options: ["I have overcome", "I was overcoming", "I will overcome"], why: "<i>vici</i> is the finished past of <i>vinco</i> (I overcome). The <i>-i</i> means “I”.", en: "I have overcome the world", check: { tense: "PERF", person: "1" } },
      { ref: "gn-1-1", la: "In principio creavit Deus cælum, et terram", word: "creavit", q: "Was the creating finished or going on?", options: ["finished: God created", "going on: God was creating"], why: "<i>creavit</i> ends in <b>-vit</b>. That is the finished past: “created”.", en: "In the beginning God created heaven and earth", check: { tense: "PERF" } },
      { ref: "lc-18-13", la: "percutiebat pectus suum", word: "percutiebat", q: "How did he beat his breast?", options: ["He kept doing it", "He did it once, and done", "He will do it"], why: "<b>-ba-</b> is the going-on past: “he was beating”.", en: "he was beating his breast", check: { tense: "IMPF" } },
      { ref: "mt-9-2", la: "offerebant ei paralyticum", word: "offerebant", q: "What does <i>offerebant</i> mean?", options: ["they were bringing", "he brought", "they will bring"], why: "<b>-ba-</b> (going on) and <b>-nt</b> (they).", en: "they were bringing him a paralysed man", check: { tense: "IMPF", num: "P" } },
    ],
  },
  {
    id: "future",
    title: "What will happen: the future",
    gives: "Two spellings to know.",
    point: "For “will”, look for -bo, -bis, -bit, -bunt. Some verbs use -am, -es, -et, -ent instead.",
    say: [
      "Latin puts “will” inside the verb. Which spelling a verb uses depends on the verb.",
      "Be careful with <i>-es</i> and <i>-et</i>. <i>dicet</i> is “he will say”, but <i>habet</i> is “he has”. You have to know the verb.",
    ],
    table: {
      head: ["Kind of verb", "Future looks like"],
      rows: [
        ["-are verbs, and -ēre verbs (long e)", "<i>liberabit</i>, he will set free; <i>videbunt</i>, they will see"],
        ["-ere verbs (short e) and most -ire verbs", "<i>reficiam</i>, I will refresh; <i>invenietis</i>, you will find"],
      ],
    },
    eg: [
      ["mt-7-7", "quærite, et invenietis", "seek, and you will find"],
      ["jo-8-32", "veritas liberabit vos", "the truth will set you free"],
    ],
    more: "A verb ending in <i>-am</i> can also mean “let me” or “may I”. The sentence decides. <i>ire</i> (to go) is an exception: <i>ibo</i>, I will go. <i>ero, eris, erit</i> mean “I will be, you will be, he will be”.",
    ask: [
      { ref: "mt-11-28", la: "et ego reficiam vos", word: "reficiam", q: "What does <i>reficiam</i> mean?", options: ["I will refresh", "I refreshed", "he refreshes"], why: "<b>-am</b> here means “I will”. It is a promise.", en: "and I will refresh you", check: { tense: "FUT", person: "1" } },
      { ref: "jo-8-32", la: "et cognoscetis veritatem", word: "cognoscetis", q: "When is this?", options: ["in the future: you will know", "in the past: you knew", "now: you know"], why: "<i>-etis</i> here is the future: “you all will know”.", en: "and you will know the truth", check: { tense: "FUT", num: "P" } },
      { ref: "mt-7-7", la: "Petite, et dabitur vobis", word: "dabitur", q: "What does <i>dabitur</i> mean?", options: ["it will be given", "it was given", "give!"], why: "<b>-bi-</b> is “will”, and <b>-tur</b> means it is done to something.", en: "Ask, and it will be given to you", check: { tense: "FUT", voice: "PASSIVE" } },
      { ref: "lc-15-18", la: "Surgam, et ibo ad patrem meum", word: "ibo", q: "What does <i>ibo</i> mean?", options: ["I will go", "I went", "go!"], why: "<b>-bo</b> is “I will”. <i>ibo</i>: I will go.", en: "I will get up and go to my father", check: { tense: "FUT", person: "1" } },
      { ref: "ps-22-1", la: "et nihil mihi deerit", word: "deerit", q: "What does <i>deerit</i> mean?", options: ["will be missing", "was missing", "is missing"], why: "<i>erit</i> means “will be”, so <i>deerit</i> is “will be missing”.", en: "and nothing will be missing for me", check: { tense: "FUT" } },
    ],
  },
  {
    id: "commands",
    title: "Commands and calling someone",
    gives: "“Come!”, “Lord!” and “do not”.",
    point: "A command is a short verb form. The person spoken to has a form of their own.",
    say: [
      "A command is called the <b>imperative</b>. To one person it often ends in <i>-a, -e</i> or <i>-i</i>. To several it usually ends in <i>-te</i>.",
      "The name of the person you speak to is in the <b>vocative</b>. It usually looks like the subject. The big exception: <i>-us</i> becomes <i>-e</i> (<i>Dominus</i>, <i>Domine</i>).",
      "<i>Noli</i> or <i>nolite</i> with another verb means “do not”.",
    ],
    eg: [
      ["mt-8-25", "Domine, salva nos", "Lord, save us"],
      ["mt-11-28", "Venite ad me omnes", "Come to me, all of you"],
    ],
    more: "Some commands end in <i>-mini</i>: <i>confitemini</i>, give praise. A few are extra short: <i>dic</i>, say; <i>fac</i>, do. Some names bend differently: <i>Deus</i> stays <i>Deus</i>, <i>filius</i> becomes <i>fili</i>, and <i>Iesus</i> becomes <i>Iesu</i>.",
    ask: [
      { ref: "mt-8-25", la: "Domine, salva nos, perimus", word: "salva", q: "What is <i>salva</i>?", options: ["a command: save!", "a fact: he saves"], why: "<i>salva</i> is the short command form, said to one person.", en: "Lord, save us, we are perishing", check: { mood: "IMP", num: "S" } },
      { ref: "mt-8-25", la: "Domine, salva nos, perimus", word: "Domine", q: "Why does it end in <b>-e</b>?", options: ["Someone is speaking to the Lord", "The Lord is the object", "It means “of the Lord”"], why: "<i>Domine</i> is the vocative of <i>Dominus</i>.", en: "Lord, save us, we are perishing", check: { case: "VOC" } },
      { ref: "mt-7-7", la: "pulsate, et aperietur vobis", word: "pulsate", q: "Who is told to knock?", options: ["several people", "one person"], why: "A command ending in <b>-te</b> is for several.", en: "knock, and it will be opened to you", check: { mood: "IMP", num: "P" } },
      { ref: "jo-11-43", la: "Lazare veni foras", word: "veni", q: "What does <i>veni foras</i> mean?", options: ["come out!", "I came out", "he comes out"], why: "<i>veni</i> here is a command: “come!”. It is spoken to <i>Lazare</i>. (<i>veni</i> can also mean “I came”.)", en: "Lazarus, come out", check: { mood: "IMP" } },
      { ref: "lc-2-10", la: "Nolite timere", word: "Nolite", q: "What does <i>Nolite timere</i> mean?", options: ["Do not be afraid", "You are afraid", "Be very afraid"], why: "<i>Nolite</i> + a verb means “do not”.", en: "Do not be afraid", check: { mood: "IMP", num: "P" } },
    ],
  },
  {
    id: "done-to",
    title: "Done to them: the passive",
    gives: "The -r endings.",
    point: "Endings with r, like -tur and -ntur, usually mean the action is done to the subject.",
    say: [
      "Compare: “he calls” and “he <b>is called</b>”. The second is the <b>passive</b>. Latin says it with the ending.",
      "Say who did it with <i>a</i> or <i>ab</i> (by).",
    ],
    table: {
      head: ["He does it", "It is done to him"],
      rows: [
        ["<i>vocat</i>, he calls", "<i>vocatur</i>, he is called"],
        ["<i>vocant</i>, they call", "<i>vocantur</i>, they are called"],
      ],
    },
    eg: [
      ["mt-5-9", "filii Dei vocabuntur", "they will be called children of God"],
    ],
    more: "Some verbs only have these endings but mean something active. They are called <b>deponent</b>. <i>loquor</i> means “I speak”, not “I am spoken”. The past passive is two words: <i>vocatus est</i>, “he was called”. Deponent verbs do this too, but stay active: <i>lacrymatus est</i>, “he wept”. <i>factum est</i> can also mean “it happened”.",
    ask: [
      { ref: "mc-2-5", la: "dimittuntur tibi peccata tua", word: "dimittuntur", q: "What does <i>dimittuntur</i> mean?", options: ["are forgiven", "they forgive", "forgive!"], why: "<b>-ntur</b>: it is done to them. The sins are forgiven.", en: "your sins are forgiven you", check: { voice: "PASSIVE", num: "P" } },
      { ref: "mt-5-9", la: "quoniam filii Dei vocabuntur", word: "vocabuntur", q: "Are they calling, or being called?", options: ["being called", "calling others"], why: "<b>-ntur</b> is passive. <b>-bu-</b> makes it future: “they will be called”.", en: "for they will be called children of God", check: { voice: "PASSIVE", tense: "FUT" } },
      { ref: "mt-7-7", la: "pulsate, et aperietur vobis", word: "aperietur", q: "What happens?", options: ["It will be opened", "You will open it", "It opened something"], why: "<b>-tur</b>: it is done to it.", en: "knock, and it will be opened to you", check: { voice: "PASSIVE" } },
      { ref: "gn-1-3", la: "Et facta est lux", word: "facta", q: "What does <i>facta est</i> mean?", options: ["was made", "has made", "will make"], why: "<i>facta</i> with <i>est</i> is a past form: “was made”.", en: "And light was made", check: {} },
    ],
  },
  {
    id: "who-which",
    title: "“Who” and “which”",
    gives: "qui, quae, quod join a description on.",
    point: "qui, quae and quod often start a description.",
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
      { ref: "mt-4-4", la: "in omni verbo, quod procedit de ore Dei", word: "quod", q: "What does <i>quod</i> point back to?", options: ["verbo (word)", "Dei (God)", "ore (mouth)"], why: "It is the word that comes out of God’s mouth.", en: "by every word that comes out of the mouth of God", check: { case: "NOM", rel: "nsubj" } },
      { ref: "jo-6-35", la: "qui venit ad me, non esuriet", word: "qui", q: "What does <i>qui</i> mean here?", options: ["whoever, the one who", "why", "which thing"], why: "Here <i>qui</i> does not point back to any word. So it means “the one who”.", en: "whoever comes to me will not be hungry", check: { rel: "nsubj" } },
      { ref: "lc-2-11", la: "Salvator, qui est Christus Dominus", word: "qui", q: "Who is <i>qui</i>?", options: ["the Saviour", "the shepherds", "David"], why: "<i>qui</i> points back to <i>Salvator</i> (Saviour), the word just before.", en: "a Saviour, who is Christ the Lord", check: { case: "NOM" } },
      { ref: "gn-2-8", la: "posuit hominem quem formaverat", word: "quem", q: "Who was formed?", options: ["the man", "the one who put him there"], why: "<i>quem</i> is “whom”, the object. It points back to <i>hominem</i> (the man).", en: "he placed the man whom he had formed", check: { case: "ACC", rel: "obj" } },
    ],
  },
  {
    id: "so-that",
    title: "“So that”: ut and ne",
    gives: "Purpose, and the verb form that goes with it.",
    point: "ut usually means “so that” or “that”. ne means “so that not”.",
    say: [
      "After <i>ut</i> and <i>ne</i>, the verb usually takes a different form, called the <b>subjunctive</b>. In English you often say “may” or “might”.",
      "For example, <i>habet</i> is “he has”. <i>ut habeat</i> is “that he may have”.",
    ],
    eg: [
      ["jo-16-33", "ut in me pacem habeatis", "so that in me you may have peace"],
      ["jo-3-16", "ut omnis, qui credit in eum, non pereat", "so that everyone who believes in him may not perish"],
    ],
    more: "If the verb after <i>ut</i> is a plain form, <i>ut</i> means “as” or “when”. The subjunctive also appears alone for wishes: <i>fiat lux</i>, “let there be light”.",
    ask: [
      { ref: "jo-16-33", la: "ut in me pacem habeatis", word: "ut", q: "What does <i>ut</i> mean here?", options: ["so that", "because", "when"], why: "<i>ut</i> with <i>habeatis</i> (you may have) gives the purpose.", en: "so that in me you may have peace", check: {} },
      { ref: "ex-20-12", la: "ut sis longævus super terram", word: "sis", q: "What does <i>ut sis</i> mean?", options: ["so that you may be", "as you are", "because you were"], why: "<i>sis</i> is the subjunctive of “you are”.", en: "so that you may be long-lived in the land", check: { mood: "SUB", person: "2" } },
      { ref: "jo-3-16", la: "ut omnis, qui credit in eum, non pereat, sed habeat vitam æternam", word: "habeat", q: "Why is it <i>habeat</i> and not <i>habet</i>?", options: ["It follows ut: “may have”", "It is in the past", "It is a command to you"], why: "It is still part of the <i>ut</i> (so that) sentence.", en: "so that everyone who believes in him may not perish, but may have eternal life", check: { mood: "SUB", person: "3" } },
      { ref: "gn-1-3", la: "Fiat lux", word: "Fiat", q: "What does <i>Fiat lux</i> mean?", options: ["Let there be light", "There was light", "He makes light"], why: "<i>Fiat</i> is a subjunctive used for a wish or order: “let it be made”.", en: "Let there be light", check: { mood: "SUB" } },
    ],
  },
];
