// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The books Aquinas cites by a shortened name: "in VI Ethic." is book 6 of Aristotle's Ethics, "I ad Cor. XIII" is
// 1 Corinthians 13. Used in his two Summas and his talks only. sentence.js asks find() once per paragraph, and the popup shows
// what it says of a word instead of looking it up ("cor" is also "heart", and "Ethic" is no word at all).
//
//   find(text, known, talks) -> [{ at, end, ... }], one for each shortened word (at, end: its place in the text)
//     word     the Latin word it is short for ("Ethicorum") and its English ("of the Ethics"); short: false where it stands in full
//     title    the book ("Ethics"), by: who wrote it (a key of PEOPLE), or null where there is none to name
//     maybe    where several people wrote a book of that name and the sentence doesn't say which: their keys
//     book     a book of the Bible (an id of bible/books.json); chapter, verse (the talks), last ("ult.", the last chapter);
//              printed: what the page says, where it names the wrong place (SLIPS)
//     part     the part of the book, where a number says it: ["book", 6]; on: a comment on the book ("super Ioan.")
//     note     what else a reader should know; url: where the book can be read on Verba
//
// The rule for a doubtful one is to say less: no author is named unless the title has only one, or the sentence names him.
(function (root) {
  "use strict";

  // who wrote them: [name, who that was, how the texts name him]
  const PEOPLE = {
    aristotle: ["Aristotle", "A Greek thinker who lived about 1,600 years before Aquinas. Aquinas quotes him all the time, and calls him just “the Philosopher”.", /Philosoph(us|um|i|o)|Aristotel/],
    augustine: ["Augustine", "A bishop in North Africa, around the year 400. Aquinas quotes no other Christian writer more.", /Augustin/],
    hilary: ["Hilary of Poitiers", "A bishop in France in the 300s.", /Hilari(us|um|i|o)\b/],
    boethius: ["Boethius", "A Roman thinker and statesman, around the year 500.", /Bo[eë]t(h)?i/],
    ambrose: ["Ambrose", "The bishop of Milan in the late 300s, and the man who baptized Augustine.", /Ambrosi/],
    jerome: ["Jerome", "The man who put much of the Bible into Latin, around the year 400.", /Hieronym/],
    basil: ["Basil the Great", "A Greek bishop in the 300s.", /Basili(us|um|i|o)\b/],
    didymus: ["Didymus the Blind", "A Greek-speaking teacher in Egypt in the 300s.", /Didym/],
    gregory: ["Gregory the Great", "The pope around the year 600.", /Gregori/],
    dionysius: ["Dionysius", "A Greek Christian writer from around the year 500. He wrote under the name of Dionysius, a man St. Paul converted in Athens, and Aquinas believed he was that man.", /Dionysi/],
    cicero: ["Cicero", "A Roman politician and writer, from the century before Christ. Aquinas calls him Tullius.", /Tulli|Cicero/],
    seneca: ["Seneca", "A Roman thinker who lived at the same time as St. Paul.", /Seneca/],
    isidore: ["Isidore of Seville", "A bishop in Spain, around the year 600.", /Isidor/],
    chrysostom: ["John Chrysostom", "A Greek bishop, around the year 400. He was famous for his sermons.", /Chrysostom/],
    bernard: ["Bernard of Clairvaux", "A French abbot, about a hundred years before Aquinas.", /Bernard/],
    anselm: ["Anselm", "The archbishop of Canterbury, around the year 1100.", /Anselm/],
    origen: ["Origen", "A Greek Bible scholar in the 200s.", /Origen/],
    cassian: ["John Cassian", "A monk in the south of France, around the year 420.", /Cassian/],
    hraban: ["Hrabanus Maurus", "A German abbot and bishop in the 800s.", /Raban/],
    hugh: ["Hugh of St. Victor", "A teacher in Paris, about a hundred years before Aquinas.", /Hugo/],
    lombard: ["Peter Lombard", "A teacher in Paris, about a hundred years before Aquinas. Aquinas calls him “the Master”.", /Magist(er|r)/],
    richard: ["Richard of St. Victor", "A teacher in Paris, about a hundred years before Aquinas.", /Ricard(us|um|i|o)\b/],
    leo: ["Leo the Great", "The pope around the year 450.", /Leo\b/],
    cyprian: ["Cyprian", "A bishop in North Africa in the 200s. He was killed for his faith.", /Cyprian/],
    nemesius: ["Nemesius", "A bishop in Syria, around the year 400.", /Nemesi[uo]/],
    gennadius: ["Gennadius", "A priest in Marseille in the late 400s.", /Gennadi/],
    pomerius: ["Julianus Pomerius", "A priest in the south of France, around the year 500.", /Pomeri/],
    martin: ["Martin of Braga", "A bishop in Portugal in the 500s.", /Martin/],
    aquinas: ["Aquinas himself", "He is pointing to another of his own books.", /$^/],
  };

  // The books. Each has its Latin title, every word with its English ("Divinis=divine", spaces as "_"); such a word may be cut
  // short, to three letters or to the number after "~". A word with no English must be there as it stands. […] may be left out.
  // by: one name; or several, where the sentence has to say; or { usual, or }, where it is the
  // first unless the sentence names another; parts: what its parts are called, and how many there are
  const LAW = "It is the main collection of Church law in Aquinas’s time, put together by a man named Gratian around the year 1140.";
  const POPES = "It is a collection of letters in which popes settled questions of Church law.";
  const WORKS = [
    // Church law
    ["Decretis|Decreto=decisions~6", "Decretum", null, null, LAW],
    ["de Consecratione=making_holy~5", "Decretum", null, null, LAW + " This is its last part, on the sacraments."],
    ["Decretis=decisions de Poenitentia=repentance", "Decretum", null, null, LAW + " This is the part on repentance."],
    ["Causa=case qu", "Decretum", null, null, LAW + " Its second part is a list of legal cases."],
    ["Codice=the_law_book de Legibus=laws et Constitutionibus=decisions Principum=of_rulers", "Code of Justinian", null, null, "It is a collection of Roman law, made for the emperor Justinian in the 500s."],
    // the popes' letters: each part has a name of its own, and "Extra" stands first
    ["Extra=outside_(the_older_law_book) de Celebratione=celebrating Missarum=of_Masses", "Decretals", null, null, POPES],
    ["Extra=outside_(the_older_law_book) de Statu=the_state Monachorum=of_monks [et Canonicorum=of_canons Regularium=under_a_rule]", "Decretals", null, null, POPES],
    ["Extra=outside_(the_older_law_book) de Renuntiatione=giving_up_(an_office)", "Decretals", null, null, POPES],
    ["Extra=outside_(the_older_law_book) de Poenitentiis=repentance [et Remissionibus=forgiveness]", "Decretals", null, null, POPES],
    ["Extra=outside_(the_older_law_book) de Regularibus=people_under_a_rule_(monks_and_nuns) [et transeuntibus=those_who_move ad Religionem=religious_life]", "Decretals", null, null, POPES],
    ["Extra=outside_(the_older_law_book)", "Decretals", null, null, POPES],
    ["Sexto de Regularibus=people_under_a_rule_(monks_and_nuns)", "Decretals, Book Six", null, null, POPES],
    // Aristotle
    ["Ethicorum=of_the_Ethics", "Ethics", "aristotle", ["book", 10], "It is about how to live well."],
    ["Physicorum=of_the_Physics", "Physics", "aristotle", ["book", 8], "It is about nature, change and movement."],
    ["Metaphysicorum|Metaphysicae=of_the_Metaphysics~5", "Metaphysics", "aristotle", ["book", 14], "It is about what it means for anything to exist."],
    ["Politicorum|Politicae=of_the_Politics~5", "Politics", "aristotle", ["book", 8], "It is about how people live together in a city or a state."],
    ["Rhetoricorum|Rhetoricae=of_the_Rhetoric~4", "Rhetoric", { usual: "aristotle", or: ["cicero"] }, ["book", 3], "It is about how to speak and persuade."],
    ["Posteriorum=of_the_later_ones_(the_later_Analytics)~5", "Posterior Analytics", "aristotle", ["book", 2], "It is about how we prove things and come to know them."],
    ["Topicorum=of_the_Topics~5", "Topics", { usual: "aristotle", or: ["cicero", "boethius"] }, ["book", 8], "It is about how to argue well."],
    ["Peri=about Hermeneias=interpretation~4", "On Interpretation", "aristotle", ["book", 2], "It is about sentences, and what makes them true or false."],
    ["Perihermeneias=about_interpretation~5", "On Interpretation", "aristotle", ["book", 2], "It is about sentences, and what makes them true or false."],
    ["Elenchorum=of_the_Refutations~5", "On Sophistical Refutations", "aristotle", ["book", 2], "It is about bad arguments that look good."],
    ["Praedicamentorum|Praedicamentis=of_the_Categories~7", "Categories", "aristotle", null, "It is about the kinds of things that can be said of anything."],
    ["Caeli|Caelo|Coelo=the_heavens et Mundi|Mundo=the_world", "On the Heavens", "aristotle", ["book", 4], "It is about the stars, and how things move."],
    ["de Generatione=coming_to_be Animalium=of_animals", "On the Generation of Animals", "aristotle", ["book", 5], "It is about how animals come to be born."],
    ["de Generatione=coming_to_be [et Corruptione=passing_away]", "On Coming-to-Be and Passing-Away", "aristotle", ["book", 2], "It is about how things begin and stop existing."],
    ["de Partibus=the_parts Animalium=of_animals", "On the Parts of Animals", "aristotle", ["book", 4]],
    ["de Historia=the_study Animalium=of_animals", "The History of Animals", "aristotle", ["book", 10]],
    ["de Animalibus=animals~6", "On Animals", "aristotle", ["book", 19], "In Aquinas’s time, three of Aristotle’s works on animals were counted as one."],
    ["Meteororum|Meteorologicorum=of_the_Meteorology~5", "Meteorology", "aristotle", ["book", 4], "It is about weather, comets and the sea."],
    ["de Somno|Somniis=sleep et Vigilia=being_awake", "On Sleep and Waking", "aristotle"],
    ["de Somno|Somniis=sleep", "On Sleep", "aristotle"],
    ["de Memoria=memory [et Reminiscentia=remembering]", "On Memory", "aristotle"],
    ["de Sensu=sense et Sensato=what_is_sensed~5", "On Sense and What Is Sensed", "aristotle"],
    ["de Longitudine=length et Brevitate=shortness Vitae=of_life", "On Long and Short Life", "aristotle"],
    ["de Problematibus=problems~5", "Problems", "aristotle", null, "It goes under Aristotle’s name, but his students may have written it."],
    // Augustine
    ["[de] Trinitate=the_Trinity", "On the Trinity", ["augustine", "hilary", "boethius", "ambrose", "richard"], ["book", 15], "It is about God as Father, Son and Holy Spirit."],
    ["[de] Civitate=the_city Dei=of_God", "The City of God", "augustine", ["book", 22]],
    ["super Genesim=Genesis ad Litteram|litteram=the_letter_(word_for_word)", "The Literal Meaning of Genesis", "augustine", ["book", 12], "It explains the first chapters of the Bible."],
    ["super Genesim=Genesis contra Manichaeos=the_Manichees_(a_religion_Augustine_had_left)", "On Genesis, Against the Manichees", "augustine", ["book", 2]],
    ["de Gratia=grace et [de] Libero=free Arbitrio=choice", "On Grace and Free Choice", ["augustine", "bernard", "anselm"]],
    ["de Libero=free Arbitrio=choice", "On Free Choice", "augustine", ["book", 3], "It asks why people can do wrong."],
    ["de Doctrina=teaching Christiana=Christian", "On Christian Teaching", "augustine", ["book", 4], "It is about how to read the Bible and explain it."],
    ["[de] Sermone=the_sermon Domini=of_the_Lord [in Monte=the_mountain]", "The Lord’s Sermon on the Mount", "augustine", ["book", 2], "It explains Matthew 5 to 7."],
    ["de Verbis=the_words Domini=of_the_Lord", "On the Words of the Lord", "augustine", null, "It is a collection of his sermons on the Gospels."],
    ["de Verbis=the_words Apostoli=of_the_Apostle", "On the Words of the Apostle", "augustine", null, "It is a collection of his sermons on St. Paul’s letters."],
    ["Enchiridion=handbook~6", "Handbook on Faith, Hope and Love", "augustine"],
    ["Confessionum=of_the_Confessions~4", "Confessions", "augustine", ["book", 13], "It is the story of his life, told to God."],
    ["Retractationum=of_the_second_looks~6", "Retractations", "augustine", ["book", 2], "Here he goes back over his own books and corrects them."],
    ["Soliloquiorum=of_the_talks_with_oneself~6", "Soliloquies", "augustine", ["book", 2], "He talks with his own reason."],
    ["de Vera=true Religione=religion", "On True Religion", "augustine"],
    ["contra Faustum=Faustus", "Against Faustus", "augustine", ["book", 33], "Faustus was a teacher of the Manichees, a religion Augustine had left."],
    ["contra Iulianum=Julian~5", "Against Julian", "augustine", ["book", 6], "Julian was a bishop who disagreed with him about grace."],
    ["contra [Epistolam=the_letter] Parmeniani=of_Parmenian~5", "Against the Letter of Parmenian", "augustine", ["book", 3]],
    ["contra Donatistas=the_Donatists_(a_group_that_had_split_from_the_Church)~6", "Against the Donatists", "augustine"],
    ["contra Maximinum=Maximinus~5", "Against Maximinus", "augustine"],
    ["contra Adamantum=Adamantus Manichaei|Manichaeum=the_Manichee~4", "Against Adamantus", "augustine"],
    ["de Natura=the_nature Boni=of_the_good", "On the Nature of the Good", "augustine"],
    ["de Natura=nature et Gratia=grace", "On Nature and Grace", "augustine"],
    ["de Natura=the_nature Hominis=of_man", "On Human Nature", "nemesius", null, "Aquinas believed Gregory of Nyssa had written it."],
    ["de Correptione=correction et Gratia=grace", "On Correction and Grace", "augustine"],
    ["de Praedestinatione=being_chosen Sanctorum=of_the_saints", "On the Predestination of the Saints", "augustine", null, "It is about how God chooses people."],
    ["de Bono=the_good Perseverantiae=of_keeping_on", "On the Gift of Perseverance", "augustine"],
    ["de Perfectione=the_perfection [Hominis|Humanae=human] Iustitiae=of_justice", "On Human Perfection in Justice", "augustine"],
    ["de Bono=the_good Coniugali|Coniugii=of_marriage", "On the Good of Marriage", "augustine"],
    ["de Adulterinis=adulterous Coniugiis=marriages", "On Adulterous Marriages", "augustine"],
    ["de Nuptiis=marriage et Concupiscentia=desire", "On Marriage and Desire", "augustine"],
    ["de Operibus=the_work Monachorum=of_monks", "On the Work of Monks", "augustine"],
    ["de [Sancta=holy] Virginitate=virginity~5", "On Virginity", ["augustine", "ambrose", "jerome", "cyprian"]],
    ["de Consensu=the_agreement Evangelistarum|Evangelistis=of_the_Gospel_writers~4", "On the Agreement of the Gospels", "augustine", ["book", 4]],
    ["[de] Quaestionibus|Quaestionum=questions Evangeliorum|Evangelii=of_the_Gospels~4", "Questions on the Gospels", "augustine", ["book", 2]],
    ["[de] Quaestionibus|Quaestionum=questions Veteris=of_the_Old [et Novi=of_the_New] Testamenti=Testament", "Questions on the Old and New Testament", null, null, "Aquinas believed Augustine had written it. The real writer lived around the same time, and his name is lost."],
    ["[de] Quaestionibus|Quaestionum=questions Novi=of_the_New [et Veteris=of_the_Old] Testamenti=Testament", "Questions on the Old and New Testament", null, null, "Aquinas believed Augustine had written it. The real writer lived around the same time, and his name is lost."],
    ["Octoginta=eighty trium=three Quaestionum=questions~2", "On Eighty-Three Questions", "augustine"],
    ["Octogintatrium|Octogintatribus=eighty-three Quaestionum=questions~2", "On Eighty-Three Questions", "augustine"],
    ["Hypognosticon=of_the_reminders~6", "Hypognosticon", null, null, "Aquinas believed Augustine had written it. Nobody knows who did."],
    ["de Duabus=two Animabus=souls", "On the Two Souls", "augustine"],
    ["de Duabus=two Naturis=natures", "On the Two Natures", "boethius", null, "It is about how Christ is both God and man."],
    ["de Utilitate=the_usefulness Credendi=of_believing", "On the Usefulness of Believing", "augustine"],
    ["de Haeresibus=heresies~5", "On Heresies", "augustine"],
    ["de Catechizandis=being_taught Rudibus=beginners", "On Teaching Beginners", "augustine"],
    ["de Unico=the_one Baptismo=baptism", "On the One Baptism", "augustine"],
    ["de Baptismo=the_baptism Parvulorum=of_little_children", "On the Baptism of Infants", "augustine", ["book", 3]],
    ["de [Peccatorum=of_sins] Meritis=what_is_deserved et Remissione=forgiveness", "On What Sins Deserve and How They Are Forgiven", "augustine", ["book", 3]],
    ["de Spiritu=the_spirit et Littera=the_letter", "On the Spirit and the Letter", "augustine"],
    ["de Spiritu=the_Spirit Sancto=Holy", "On the Holy Spirit", ["ambrose", "basil", "didymus"]],
    ["de Moribus=the_way_of_life Ecclesiae=of_the_Church", "On the Way of Life of the Catholic Church", "augustine"],
    // others
    ["de Ecclesiasticis=Church Dogmatibus=teachings", "On the Teachings of the Church", "gennadius", null, "It was long believed to be Augustine’s."],
    ["de Vita=life Contemplativa=given_to_prayer_and_thought", "On the Contemplative Life", "pomerius", ["book", 3], "Aquinas believed a writer named Prosper had written it."],
    ["de Dispensatione=making_exceptions et Praecepto=the_rule", "On Precept and Dispensation", "bernard", null, "It is about when a monk’s rule may be bent."],
    ["de Gratia=grace Veteris=of_the_Old [et Novi=of_the_New] Testamenti=Testament", "On the Grace of the New Testament", "augustine"],
    ["de Gratia=grace Novi=of_the_New Testamenti=Testament", "On the Grace of the New Testament", "augustine"],
    ["de Poenitentia=repentance", "On Repentance", ["augustine", "ambrose"]],
    ["de Oratione=prayer et Ieiunio=fasting", "On Prayer and Fasting", ["augustine", "leo"]],
    ["de Oratione=prayer Dominica=of_the_Lord", "On the Lord’s Prayer", "cyprian"],
    ["de Nativitate=the_birth [Domini=of_the_Lord]", "On the Birth of the Lord", ["augustine", "leo"]],
    ["de Epiphania=Epiphany_(the_feast_of_the_wise_men)", "On Epiphany", ["augustine", "leo", "gregory"]],
    ["de Synodis=the_synods_(meetings_of_bishops)", "On the Synods", "hilary"],
    ["de Hebdomadibus=the_groups_of_seven~4", "On the Hebdomads", "boethius", null, "It asks how things can be good just by existing."],
    ["de Consolatione=the_consolation [Philosophiae=of_philosophy]~5", "The Consolation of Philosophy", "boethius", ["book", 5], "He wrote it in prison, waiting to be put to death."],
    ["de Officiis=duties~4", "On Duties", ["ambrose", "cicero"], ["book", 3]],
    ["Hexaemeron=the_six_days~5", "On the Six Days", ["basil", "ambrose"], null, "It is about how God made the world."],
    ["de Sacramentis=the_sacraments~5", "On the Sacraments", ["ambrose", "hugh"]],
    ["Moralium=of_the_Morals", "Morals on Job", "gregory", ["book", 35], "It explains the book of Job in the Bible."],
    ["Dialogorum=of_the_Dialogues~4", "Dialogues", "gregory", ["book", 4], "It tells the lives of Italian saints."],
    ["Pastorali|Pastoralis=for_a_shepherd_(a_priest)~6", "Pastoral Care", "gregory", ["part", 4], "It tells bishops and priests how to care for people."],
    ["Registro=the_letter_book~5", "Letters", "gregory"],
    ["Etymologiarum=of_the_word_origins~4", "Etymologies", "isidore", ["book", 20], "It is a kind of encyclopedia. It explains things by where their names come from."],
    ["Synonymis|Synonymorum=words_that_mean_the_same~5", "Synonyms", "isidore", ["book", 2]],
    ["Divinis=divine Nominibus=names", "On the Divine Names", "dionysius", ["chapter", 13], "It is about the names we use for God."],
    ["Caelestis|Coelestis|Caelesti=of_heaven Hierarchiae|Hierarchia=the_ranking", "The Celestial Hierarchy", "dionysius", ["chapter", 15], "It is about the ranks of the angels."],
    ["Angelicae|Angelica=of_the_angels Hierarchiae|Hierarchia=the_ranking", "The Celestial Hierarchy", "dionysius", ["chapter", 15], "It is about the ranks of the angels."],
    ["Ecclesiasticae|Ecclesiastica=of_the_Church Hierarchiae|Hierarchia=the_ranking", "The Ecclesiastical Hierarchy", "dionysius", ["chapter", 7], "It is about the Church’s ranks and ceremonies."],
    ["Mysticae|Mystica=hidden Theologiae|Theologia=theology", "Mystical Theology", "dionysius", ["chapter", 5]],
    ["de Tusculanis=at_Tusculum_(his_country_house) Quaestionibus=questions", "Tusculan Disputations", "cicero", ["book", 5], "It is about what makes a life happy."],
    ["de Beneficiis=kind_acts~5", "On Kind Acts", "seneca", ["book", 7], "It is about giving and being thankful."],
    ["de Clementia=mercy", "On Mercy", "seneca", ["book", 2], "He wrote it for the emperor Nero."],
    ["de Quatuor=four Virtutibus=virtues", "On the Four Virtues", "martin", null, "Aquinas believed Seneca had written it."],
    ["de Compunctione=sorrow_for_sin~5", "On Sorrow for Sin", "chrysostom"],
    ["de Consideratione=thinking_things_over~6", "On Consideration", "bernard", ["book", 5], "It is advice for a pope."],
    ["de Conceptu=the_conception Virginali=by_a_virgin", "On the Virgin Conception", "anselm"],
    ["Monologio=talking_alone~5", "Monologion", "anselm"],
    ["Periarchon=about_first_things~6", "On First Principles", "origen", ["book", 4]],
    ["de Institutis|Institutione=the_way_of_life Coenobiorum=of_monasteries", "Institutes", "cassian", ["book", 12], "It is about how monks live."],
    ["de Institutione=the_training Clericorum=of_the_clergy", "On the Training of the Clergy", "hraban", ["book", 3]],
    ["Sententiarum=of_the_Sentences~4", "Sentences", "lombard", ["book", 4], "It was the textbook for every theology student then."],
    ["[Summa] Contra|contra=against Gentiles=the_nations_(people_who_don’t_share_the_faith)", "Summa contra Gentiles", "aquinas", ["book", 4]],
    ["de Veritate=truth", "Questions on Truth", "aquinas"],
    // the Bible, where its book has a longer name
    ["Prima=first Canonica=letter_to_all_Christians Ioannis=of_John", "Sermons on the First Letter of John", "augustine"],
    ["super Epistolam=the_letter Ioannis=of_John", "Sermons on the First Letter of John", "augustine"],
    ["Actus|Actibus=acts Apostolorum=of_the_apostles", "Acts", null, null, "A book of the New Testament. It tells what the apostles did after Jesus went up to heaven.", "act"],
  ];

  // The Bible: [id, chapters, title, the word in full, its English, min letters], and for a name that counts several, the ids in
  // their order. extra: short forms that are not the start of the word
  const LETTER = "A letter in the Bible.", GOSPEL = "One of the four Gospels, which tell the life of Jesus.", OLD = "A book of the Old Testament, in the Bible.", PAUL = "A letter of St. Paul, in the Bible.";
  const KINGS = "A book of the Old Testament. Aquinas’s Bible counts four books of Kings. Most Bibles today call the first two 1 and 2 Samuel, and the last two 1 and 2 Kings.";
  const CHRON = "A book of the Old Testament. Aquinas’s Bible calls Chronicles “Paralipomenon”, a Greek word for “things left out”.";
  const BIBLE = [
    [{ gn: 50 }, "Genesis", "Genesis", 3, OLD], [{ ex: 40 }, "Exodus|Exodi", "Exodus", 3, OLD], [{ lv: 27 }, "Leviticus|Levitici", "Leviticus", 3, OLD],
    [{ nm: 36 }, "Numeri|Numerorum", "Numbers", 3, OLD], [{ dt: 34 }, "Deuteronomium|Deuteronomii", "Deuteronomy", 3, OLD], [{ jos: 24 }, "Iosue", "Joshua", 3, OLD],
    [{ jdc: 21 }, "Iudicum", "of the Judges", 4, OLD], [{ "1rg": 31, "2rg": 24, "3rg": 22, "4rg": 25 }, "Regum", "of the Kings", 3, KINGS],
    [{ "1par": 29, "2par": 36 }, "Paralipomenon", "of things left out", 5, CHRON], [{ esr: 10, neh: 13 }, "Esdrae", "Ezra", 4, "A book of the Old Testament. Aquinas’s Bible counts Ezra and Nehemiah as two books of Ezra."],
    [{ tob: 14 }, "Tobiae|Tobias", "Tobit", 3, OLD], [{ est: 16 }, "Esther", "Esther", 4, OLD], [{ ps: 150 }, "Psalmus|Psalmo|Psalmi", "psalm", 3, "One of the 150 songs and prayers in the Bible’s book of Psalms."],
    [{ pr: 31 }, "Proverbia|Proverbiorum", "proverbs", 4, "A book of wise sayings in the Old Testament."],
    [{ ecl: 12 }, "Ecclesiastes", "the preacher", 5, "A book of the Old Testament. Don’t mix it up with Eccli., which is another book, Sirach."],
    [{ sir: 51 }, "Ecclesiasticus|Ecclesiastici", "the Church’s book", 99, "A book of the Old Testament. Aquinas’s Bible calls it Ecclesiasticus. Don’t mix it up with Eccle., which is another book, Ecclesiastes.", /Eccli|Eccii/],
    [{ ct: 8 }, "Canticum|Canticorum|Cantica", "song", 4, "A love poem in the Old Testament."], [{ sap: 19 }, "Sapientiae|Sapientia", "wisdom", 3, OLD],
    [{ is: 66 }, "Isaias|Isaiae", "Isaiah", 3, OLD], [{ jr: 52 }, "Ieremias|Ieremiae|Hieremiae", "Jeremiah", 3, OLD, /Hierem|Jer/], [{ lam: 5 }, "Threni|Threnorum", "songs of grief", 4, "A book of the Old Testament: songs of grief over the fall of Jerusalem."],
    [{ bar: 6 }, "Baruch", "Baruch", 3, OLD], [{ ez: 48 }, "Ezechiel|Ezechielis", "Ezekiel", 4, OLD], [{ dn: 14 }, "Daniel|Danielis", "Daniel", 3, OLD], [{ am: 9 }, "Amos", "Amos", 2, OLD],
    [{ mch: 7 }, "Michaeas|Michaeae", "Micah", 4, OLD], [{ hab: 3 }, "Habacuc", "Habakkuk", 3, OLD], [{ soph: 3 }, "Sophonias|Sophoniae", "Zephaniah", 4, OLD],
    [{ zach: 14 }, "Zacharias|Zachariae", "Zechariah", 3, OLD], [{ mal: 4 }, "Malachias|Malachiae", "Malachi", 5, OLD], [{ "1mcc": 16, "2mcc": 15 }, "Machabaeorum", "of the Maccabees", 4, OLD],
    [{ mt: 28 }, "Matthaeus|Matthaei|Matthaeum", "Matthew", 3, GOSPEL], [{ mc: 16 }, "Marcus|Marci|Marcum", "Mark", 4, GOSPEL], [{ lc: 24 }, "Lucas|Lucae|Lucam", "Luke", 3, GOSPEL],
    [{ jo: 21 }, "Ioannes|Ioannis|Ioannem", "John", 2, GOSPEL], [{ act: 28 }, "Actus|Actuum|Actibus", "acts (things done)", 3, "A book of the New Testament. It tells what the apostles did after Jesus went up to heaven."],
    [{ rom: 16 }, "Romanos", "the Romans", 3, PAUL], [{ "1cor": 16, "2cor": 13 }, "Corinthios", "the Corinthians", 3, PAUL], [{ gal: 6 }, "Galatas", "the Galatians", 3, PAUL], [{ eph: 6 }, "Ephesios", "the Ephesians", 3, PAUL],
    [{ phlp: 4 }, "Philippenses", "the Philippians", 5, PAUL], [{ col: 4 }, "Colossenses", "the Colossians", 3, PAUL], [{ "1thes": 5, "2thes": 3 }, "Thessalonicenses", "the Thessalonians", 5, PAUL],
    [{ "1tim": 6, "2tim": 4 }, "Timotheum", "Timothy", 3, PAUL], [{ tit: 3 }, "Titum", "Titus", 3, PAUL], [{ phlm: 1 }, "Philemonem", "Philemon", 6, PAUL], [{ hbr: 13 }, "Hebraeos", "the Hebrews", 3, "A letter in the Bible. Aquinas believed St. Paul wrote it."],
    [{ jac: 5 }, "Iacobi|Iacobus", "James", 3, LETTER], [{ "1ptr": 5, "2ptr": 3 }, "Petri|Petrus", "Peter", 3, LETTER], [{ apc: 22 }, "Apocalypsis|Apocalypsi", "the unveiling", 4, "The last book of the Bible."],
  ];
  const NAMES = { gn: "Genesis", ex: "Exodus", lv: "Leviticus", nm: "Numbers", dt: "Deuteronomy", jos: "Joshua", jdc: "Judges", "1rg": "1 Samuel", "2rg": "2 Samuel", "3rg": "1 Kings", "4rg": "2 Kings", "1par": "1 Chronicles", "2par": "2 Chronicles",
    esr: "Ezra", neh: "Nehemiah", tob: "Tobit", jdt: "Judith", job: "Job", os: "Hosea", joel: "Joel", est: "Esther", ps: "Psalms", pr: "Proverbs", ecl: "Ecclesiastes", sir: "Sirach", ct: "Song of Songs", sap: "Wisdom", is: "Isaiah", jr: "Jeremiah", lam: "Lamentations", bar: "Baruch", ez: "Ezekiel",
    dn: "Daniel", am: "Amos", mch: "Micah", hab: "Habakkuk", soph: "Zephaniah", zach: "Zechariah", mal: "Malachi", "1mcc": "1 Maccabees", "2mcc": "2 Maccabees", mt: "Matthew", mc: "Mark", lc: "Luke", jo: "John", act: "Acts", rom: "Romans",
    "1cor": "1 Corinthians", "2cor": "2 Corinthians", gal: "Galatians", eph: "Ephesians", phlp: "Philippians", col: "Colossians", "1thes": "1 Thessalonians", "2thes": "2 Thessalonians", "1tim": "1 Timothy", "2tim": "2 Timothy", tit: "Titus", phlm: "Philemon",
    hbr: "Hebrews", jac: "James", "1ptr": "1 Peter", "2ptr": "2 Peter", "1jo": "1 John", "2jo": "2 John", "3jo": "3 John", apc: "Revelation" };
  // a name that is counted in the text but has no number there ("Et ad Cor. ...")
  const UNCOUNTED = { "1cor": "Corinthians", "1rg": "Kings", "1par": "Chronicles", "1thes": "Thessalonians", "1tim": "Timothy", "1ptr": "Peter", "1mcc": "Maccabees", esr: "Ezra" };

  // Places in the talks where the print names the wrong place, or one this Bible counts otherwise: how the line goes on, and
  // where the words are. Each was read beside the Bible's own text (tests/references.test.js compares them again).
  // One with no verse: the verse is right, but has another number here (Psalm 115 begins at 10 in some Bibles), so none is named
  const SLIPS = [
    ["Joan. 1: “Advocatum", "1jo 2:1"], ["Joan. 10, 18: “Potestatem", "jo 10:18"], ["Joan. 11, 27: “Unctio", "1jo 2:27"], ["Joan. 15, 1; et hoc in cruce", "jo 15:13"],
    ["Eccl. 29, 28: “Initium", "sir 29:28"], ["Eccl. 5, 8: “Ne tardes", "sir 5:8"], ["Eccle. 19, 1: “Operarius", "sir 19:1"], ["Eccl. 4, 6: “Est et aliud", "ecl 6:1"],
    ["Isa. 46, 17: “Ego Dominus", "is 48:17"], ["Isa. 7, 7: “Sion", "is 52:7"], ["Isai. 1, 4: “Audiam", "is 50:4"], ["Isa. 33, 10: “Regem", "is 33:17"],
    ["Paral. 29, 14: “Omnia tua", "1par 29:14"], ["Paralip. 21, 14: “Tua sunt", "1par 29:14"], ["Zach. 2, 3: “Convertimini", "zach 1:3"], ["Ezech. 11, 2: “Ingressus", "ez 3:24"],
    ["Psalm. 115, 5: “Omnes dii", "ps 95:5"], ["Psalm. 78, 5: “Aestimatus", "ps 87:5"], ["Psal. 15, 12. Augustinus", "ps 68:22"], ["Psalm. 98, 3: “Honor", "ps 98:4"], ["Psalm. 96, 2: “Lux", "ps 96:11"],
    ["Ephes. 4, 16: “In omnibus", "eph 6:16"], ["Ephes. 4, 10: “Unus", "eph 4:5"], ["Hebr. 2, 1: “Fides", "hbr 11:1"], ["Philip. 2, 2: “Omnis", "phlp 2:11"], ["Apoc. 5, 16: “Fecisti", "apc 5:10"],
    ["Matth. 28, 52: “Multa", "mt 27:52"], ["Matth. 16, 19: “Et portae", "mt 16:18"], ["Luc. 2, 35; secundo", "lc 1:35"], ["Lucae 1, 33: “Quod enim", "lc 1:35"], ["Gen. 18, 26): “Loquar", "gn 18:27"], ["Job. 11, 10: “Si bona", "job 2:10"], ["Proverb. 12: Superbi", "pr 11:2"],
    ["Ps. 113, 3, dicitur: “Omnia", "ps 113"], ["Psalm. 115, 12: “Quid", "ps 115"], ["Psalm. 15, 11: “Delectationes", "ps 15"], ["Thessal. 4, 12: “Nolumus", "1thes 4"],
    // the talk on the Ten Commandments
    ["Psalm. 46: “Multi", "ps 4:6"], ["Joan. 2, 14, “Qui non", "1jo 3:14"], ["Joan. 15, 25: “Jam", "jo 15:15"], ["Psalm. 104, 20: “Eloquium", "ps 104:19"], ["Joan. 2, 2: “Qui odit", "1jo 2:11"], ["Psalm. 128, 176", "ps 118:176"],
    ["Joan. 8, 24; ideo", "jo 8:34"], ["Isa. 6, 1: “Tantummodo", "is 4:1"], ["Mach. ult., 17: “In nomine", "mc 16:17"], ["Corinth. 6, 15: “Sed abluti", "1cor 6:11"], ["Hebr. 13, 10: “Beneficentiae", "hbr 13:16"], ["Eccli. 7, 2: “Filii", "sir 7:25"],
    ["Proverb. 24, 12: “Time", "pr 24:21"], ["Roman. 6, 13: “Stipendia", "rom 6:23"], ["Proverb. 24, 2: “Erue", "pr 24:11"], ["Psalm. 10, 3: “Laudatur", "ps 9:24"], ["Eccl. 2, 10: “Qui timetis", "sir 2:10"], ["Eccl. 23, 9: “Jurationi", "sir 23:9"],
    ["Eccl. 51, 35: “Modicum", "sir 51:35"], ["Eccl. 33, 29: “Multam", "sir 33:29"], ["Eccl. 23, 32: “Mulier", "sir 23:32"], ["Eccl. 28, 28: “Sepi", "sir 28:28"], ["Eccl. 23, 15: “Susurro", "sir 28:15"], ["Eccl. 7, 14: “Noli", "sir 7:14"],
    ["Eccl. 34, 4: “Ab immundo", "sir 34:4"], ["Eccl. 19, 23: “Est qui", "sir 19:23"], ["Eccl. 4, 30: “Non", "sir 4:30"], ["Eccl. 4, 26: “Non", "sir 4:26"], ["Eccl. 14, 3: “Viro", "sir 14:3"], ["Eccl. 31, 5: “Qui", "sir 31:5"],
    ["Eccl. 7, 20: “Neque", "sir 7:20"],
  ];

  const VALUE = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  function roman(w) {
    const s = String(w).toLowerCase().replace(/j/g, "i");
    if (!s || !/^c{0,2}(xc|xl|l?x{0,4})(ix|iv|v?i{0,4})$/.test(s)) return 0;
    return [...s].reduce((n, c, i) => n + (VALUE[s[i + 1]] > VALUE[c] ? -VALUE[c] : VALUE[c]), 0);
  }

  // ---------- the patterns ----------
  // between two words of a title: a stop, a space, and the small marks the scans leave there
  const SEP = "[^\\p{L};:?!]{1,6}", NUM = "[ivxlcIVXLC]{1,8}(?!\\p{L})";
  // the start of one word that is another whole word: never a shortened one
  const WHOLE = new Set(["Ecclesia", "Roma", "Levi", "Ioanne", "Joanne", "Luca", "Matthae", "Genesi", "Iacob", "Jacob", "Sermone", "Natura", "Somno", "Vita", "Gratia"]);
  // one word of a title: in full, or its start with a stop after it (or, for read() to judge, without one)
  function wordPattern(fulls, min, name) {
    const starts = new Set();
    for (const f of fulls) for (let n = Math.min(min, f.length); n < f.length; n++) if (!WHOLE.has(f.slice(0, n))) starts.add(f.slice(0, n));
    const all = [...new Set([...fulls, ...starts])].sort((a, b) => b.length - a.length);
    return `(?<${name}>${all.join("|")})(?!\\p{L})`;
  }
  // "de Divinis=divine Nominibus=names" -> a pattern, and its words [{ fulls, en }]
  function compile(title) {
    const min = +(/~(\d+)$/.exec(title) || [0, 3])[1], words = [];
    let out = "", first = true;
    const piece = (t) => {
      const [w, en] = t.split("=");
      if (en === undefined) return `[${w[0].toLowerCase()}${w[0].toUpperCase()}]${w.slice(1)}`;
      words.push({ fulls: w.split("|"), en: en.replace(/_/g, " ") });
      return wordPattern(w.split("|"), min, "w" + (words.length - 1));
    };
    for (const [, some, one] of title.replace(/~\d+$/, "").matchAll(/\[([^\]]+)\]|(\S+)/g)) {
      if (some) { const s = some.split(" ").map(piece).join(SEP); out += first ? `(?:${s}${SEP})?` : `(?:${SEP}${s})?`; }
      else { out += (first ? "" : SEP) + piece(one); first = false; }
    }
    return { re: new RegExp(`(?<!\\p{L})${out}(?!\\p{L})`, "gu"), words };
  }
  let works = null, bible = null, talksBible = null;
  // The talks are from another print (Parma): J where the Summas have I (Joan., Jac.), and a few shorter starts
  const TALKS = { ps: [2], phlp: [2], mal: [3], ecl: [4], sir: [99, /Eccli/], jac: [3, /Jacob/], hbr: [3, null, "Hebraeorum"], act: [3, null, "Actorum"] };
  // and books it names in full before a number, which the dictionary alone would take for other words ("Oseae" for "of bone")
  const TALKS_BOOKS = [[{ job: 42 }, "Job", "Job", 9, OLD], [{ jdt: 16 }, "Judith", "Judith", 9, OLD], [{ os: 14 }, "Osee|Oseae", "Hosea", 9, OLD], [{ joel: 3 }, "Joel|Joelis", "Joel", 9, OLD], [{ neh: 13 }, "Nehemiae", "Nehemiah", 5, OLD]];
  function build() {
    works = WORKS.map(([title, name, by, parts, note, book]) => ({ title: name, by: !by ? [] : typeof by === "string" ? [by] : by.usual ? [by.usual, ...by.or] : by, usual: (by && by.usual) || null, parts, note, book, ...compile(title) }));
    const book = ([ids, full, en, min, note, extra]) => {
      const fulls = full.split("|"), pat = wordPattern(fulls, min, "w0");
      return { ids: Object.entries(ids), fulls, en, note, re: new RegExp(`(?<!\\p{L})${extra ? `(?:${pat}|(?<x>${extra.source})(?!\\p{L}))` : pat}`, "gu") };
    };
    bible = BIBLE.map(book);
    talksBible = [...BIBLE, ...TALKS_BOOKS].map(([ids, full, en, min, note, extra]) => {
      const own = TALKS[Object.keys(ids)[0]] || [];
      return book([ids, full.replace(/(?<!\p{L})I(?=[aeou])/gu, "J") + (own[2] ? "|" + own[2] : ""), en, own[0] || min, note, own[1] || (own.length ? undefined : extra)]);
    });
  }

  const NEXT = new RegExp(`^,? ?${NUM}`, "u");
  // how many books each writer's has, where several wrote one of that name
  const SIZES = { "On the Trinity": { hilary: 12, boethius: 1, ambrose: 5, richard: 6 } };
  // the name nearest before the title, among those who wrote a book called that; or just after it
  function author(keys, before, after) {
    let best = null, at = -1;
    for (const k of keys) for (const m of before.matchAll(new RegExp(PEOPLE[k][2], "gu"))) if (m.index > at) { at = m.index; best = k; }
    if (best) return best;
    for (const k of keys) if (PEOPLE[k][2].test(after)) return k;
    return null;
  }
  // the end of the sentence before, as far as a text full of shortened words shows it
  const NEAR = 160;
  function clause(text, at) {
    const s = text.slice(Math.max(0, at - NEAR), at), cut = [...s.matchAll(/\p{Ll}{3,}[.?!] (?=(?:Sed|Ergo|Unde|Et|Praeterea|Ad|Respondeo|Item|Nam|Quia|Secundum|Non|Si|Hoc)\b)/gu)].pop();
    return cut ? s.slice(cut.index + cut[0].length) : s;
  }

  // talks: the text is one of Aquinas's talks, whose print has ordinary numbers ("Jac. 1, 6": chapter 1, verse 6)
  function find(text, known = () => false, talks = false) {
    if (!works) build();
    const value = (w) => (/^\d/.test(w) ? +w : roman(w));
    const out = [], taken = [];
    const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
    const stop = (end) => text[end] === ".";
    const number = (end) => NEXT.test(text.slice(end, end + 12));
    for (const k of works) {
      k.re.lastIndex = 0;
      for (let m; (m = k.re.exec(text));) {
        const end = m.index + m[0].length;
        if (!free(m.index, end)) continue;
        const words = [], before = text.slice(Math.max(0, m.index - 30), m.index);
        // one word with no stop after it is a title only where the text leads up to one: "in V Physic dicitur"
        const led = m[0].includes(" ") || /(?:^|[^\p{L}])(?:[IVXLCivxlc]+|[Ii]n|libro|sua)[^\p{L}]{1,3}$/u.test(before);
        let from = m.index, sure = false;
        k.words.forEach((w, i) => {
          const s = m.groups["w" + i];
          if (!s) return;
          const at = text.indexOf(s, from), full = w.fulls.includes(s);
          from = at + s.length;
          // (a word of the title that stands in full is left to the dictionary, if it is there)
          if (full && known(s) && s !== "Extra") return;
          if (stop(from) || number(from) || (led && !known(s)) || (s === "Extra" && /^, (?:[Dd]e|[Qq]ua) /.test(text.slice(from, from + 8)))) sure = true;
          words.push({ at, end: from, word: full ? s : w.fulls.find((f) => f.startsWith(s)), en: w.en, short: !full });
        });
        if (!words.length || !sure) continue;
        taken.push([m.index, end]);
        if (k.book) { for (const w of words) out.push({ ...w, title: k.title, by: null, note: k.note, bible: true, book: k.book }); continue; }
        const ref = { title: k.title, by: null, note: k.note || "" };
        let n = 0;
        if (k.parts) {
          const [kind, most] = k.parts;
          const x = kind === "chapter"
            ? /(?:^|[^\p{L}])([ivxlcIVXLC]+)[^\p{L}]{1,3}cap[^\p{L}]{1,3}(?:[Dd]e[^\p{L}]{1,3})?$/u.exec(before) || /cap[^\p{L}]{1,3}([ivxlcIVXLC]+)[^\p{L}]{1,3}(?:[Dd]e[^\p{L}]{1,3})?$/u.exec(before)
            : (talks && /(?:^|[^\p{L}\d])(\d{1,2}) $/u.exec(before)) || /(?:^|[^\p{L}])([ivxlcIVXLC]+)[^\p{L}]{1,3}(?:lib(?:ro|ri|er)?[^\p{L}]{1,3})?$/u.exec(before);
          n = x ? value(x[1]) : 0;
          // (a number the book doesn't reach is a slip of the scan, or belongs to something else)
          if (n > most) n = 0;
        }
        // "XV de Trin.": only Augustine's has that many books
        const who = k.by.filter((p) => !(n > ((SIZES[k.title] || {})[p] || 99)));
        ref.by = who.length === 1 ? who[0] : author(who, clause(text, m.index), text.slice(end, end + 30)) || k.usual;
        if (!ref.by && who.length) ref.maybe = who;
        if (n) ref.part = [k.parts[0], n];
        if (k.title === "Confessions" && n) ref.url = "conf-" + n;
        for (const w of words) out.push({ ...w, ...ref });
      }
    }
    for (const k of talks ? talksBible : bible) {
      k.re.lastIndex = 0;
      for (let m; (m = k.re.exec(text));) {
        const s = m.groups.w0 || m.groups.x, at = m.index, end = at + s.length;
        if (!free(at, end)) continue;
        const after = text.slice(end, end + 24), before = text.slice(Math.max(0, at - 14), at);
        const ch = talks ? /^[.,]{0,2} ?(\d{1,3}|ult\b)(?:[.,]{0,2} (\d{1,3}|ult\b))?/u.exec(after) : new RegExp(`^[.,]{0,2}[^\\p{L}\\d(]{0,3}(?:cap[.,]? )?(${NUM}|ult\\b)`, "u").exec(after);
        // (a whole name is left to the dictionary; but in the talks, one with a chapter after it is the book: "Job 25, 3", "Daniel. 7, 10")
        const full = k.fulls.includes(s), longer = k.fulls.find((f) => f.startsWith(s) && f !== s);
        if (full && !(talks && ch)) continue;
        if ((talks || !stop(end)) && !ch && (known(s) || m.groups.x)) continue;
        taken.push([at, end]);
        const n = (talks ? /(?:^|[^\p{L}\d])([1-4]) (?:ad )?$/u : /(?:^|[^\p{L}])(IV|III|II|I)[^\p{L}]{1,3}(?:[Aa]d?[^\p{L}]{1,4})?$/u).exec(before), count = n ? value(n[1]) : 0;
        let ids = k.ids, title = "", note = k.note, word = null;
        if (k.ids.length > 1) { if (count && k.ids[count - 1]) ids = [k.ids[count - 1]]; else title = UNCOUNTED[k.ids[0][0]]; }
        // "I Ioan." is the first letter of John
        else if (k.ids[0][0] === "jo" && count && count < 4 && !/(?:libro|lib\.) *(?:IV|III|II|I)[^\p{L}]*$/u.test(before)) { ids = [[count + "jo", [5, 1, 1][count - 1]]]; note = LETTER; }
        const ref = { title: title || NAMES[ids[0][0]], by: null, note, bible: true };
        if (!title) {
          const [id, chapters] = ids[0];
          ref.book = id;
          if (ch && ch[1] === "ult") { ref.last = true; ref.chapter = chapters; }
          else if (ch && value(ch[1]) && value(ch[1]) <= chapters) ref.chapter = value(ch[1]);
          if (talks && ref.chapter && +ch[2]) ref.verse = +ch[2];
          if (ref.chapter) ref.url = `bible-${id}-${ref.chapter}`;
        }
        const slip = talks && SLIPS.find(([t]) => text.startsWith(t, at));
        if (slip) {
          const [, id, c, v] = /^(\S+) (\d+)(?::(\d+))?$/.exec(slip[1]), was = [ref.book, ref.chapter, ref.verse];
          Object.assign(ref, { title: NAMES[id], book: id, chapter: +c, verse: +v || undefined, url: `bible-${id}-${c}` });
          if (id === "sir") word = ["Ecclesiasticus", "the Church’s book"], ref.note = BIBLE.find(([ids]) => ids.sir)[4];
          if (/^\djo$/.test(id)) ref.note = LETTER;
          else if (id === "jo" || id === "mc") ref.note = GOSPEL;
          // ("Eccl." is short for both books, so it isn't wrong for either)
          if ((id !== was[0] && s !== "Eccl") || +c !== was[1] && !(s === "Eccl" && id === "sir") || (v && +v !== was[2] && s !== "Eccl")) ref.printed = (n ? n[1] + " " : "") + s + ch[0];
        }
        if (/super[^\p{L}]{1,3}$/u.test(before)) ref.on = true;
        const short = !full || (stop(end) && !!longer);
        word = word || [m.groups.x ? k.fulls[0] : short ? longer : s, k.en];
        out.push({ at, end, word: word[0], en: word[1], short, ...ref });
      }
    }
    return out.sort((a, b) => a.at - b.at);
  }

  const api = { find, PEOPLE, WORKS, BIBLE, NAMES, SLIPS, TALKS_BOOKS };
  root.VerbaReferences = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
