## confessions: OCR checked with the Verba engine

- Words: 5375. Parse as Latin: 5226 (97.2%).
- Automatic fixes: 5 joined, 6 letter-swap, 17 second-opinion, 7 split. Reviewed against the page image: 176 (see corrections.json for who read each).
- Flagged for review: 418 (not Latin 115, low confidence 110, could be 75, Archive OCR differs 87, grammar 106, at the page edge 34, unusual form 23, may run on to the next line 10, hyphen not joined 24, name? 11, in the margin, left out of the text 3).
- **23 corrections in corrections.json matched no word.**

### Automatic fixes

| Leaf | OCR read | Now reads | Rule |
| ---: | --- | --- | --- |
| 27 | val\| | valde; | joined |
| 27 | Doninum, | Dominum, | letter-swap |
| 28 | Deun | Deum | second-opinion |
| 29 | irasce\| | irasceris, | joined |
| 30 | tnos | tuos | second-opinion |
| 30 | sz | si | second-opinion |
| 30 | zniquitates | iniquitates | second-opinion |
| 31 | $er | $per | second-opinion |
| 31 | ntus | intus | second-opinion |
| 31 | iauca | pauca | second-opinion |
| 33 | igno\| | ignorat? | joined |
| 33 | etillo | et illo | split |
| 34 | Nonneab | Nonne ab | split |
| 34 | ralibus | talibus | letter-swap |
| 34 | [ta | [Ita | second-opinion |
| 36 | ma | magis | joined |
| 36 | nondumte | nondum te | split |
| 37 | pretate | pietate | second-opinion |
| 38 | animu | animus | second-opinion |
| 39 | 4micitia | 4Amicitia | second-opinion |
| 39 | iamnon | iam non | split |
| 39 | respon\| | respondebunt, | joined |
| 39 | Atsi | At si | split |
| 41 | rium, | num, | letter-swap |
| 42 | onae | bonae | second-opinion |
| 43 | seripturas | scripturas | letter-swap |
| 43 | rum | cum | second-opinion |
| 43 | TVide, | TVi de, | split |
| 43 | quo10do | quo do | split |
| 44 | ominem | hominem | second-opinion |
| 45 | aumum, | aurum, | second-opinion |
| 45 | ktque | atque | second-opinion |
| 45 | mostro | nostro | second-opinion |
| 45 | Tecit | Fecit | letter-swap |
| 45 | neus, | meus, | letter-swap |


### Flagged for review

| Leaf | Reads | Archive OCR | Why | Possible readings |
| ---: | --- | --- | --- | --- |
| 27 | I. |  | not Latin |  |
| 27 | M |  | not Latin |  |
| 27 | agnus |  | low confidence, could be "magnus" |  |
| 27 | valde; | val- | Archive OCR differs, grammar: parser can't place it (ADV, orphan) |  |
| 27 | laudare |  | could be "laudate" |  |
| 27 | testimoi | testimo- | not Latin, Archive OCR differs, at the page edge | testim oi |
| 27 | nium, |  | not Latin | uium |
| 27 | laudare |  | could be "laudate" |  |
| 27 | llaudare | laudare | not Latin, Archive OCR differs, low confidence |  |
| 27 | qin |  | not Latin, low confidence, at the page edge |  |
| 27 | te. |  | low confidence |  |
| 27 | qsit | sit | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 27 | laudare |  | could be "laudate" |  |
| 27 | isit, | sit, | unusual form, Archive OCR differs | is it |
| 27 | Aliud |  | low confidence |  |
| 27 | invocaqhunt, | invocahunt, | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 27 | Dominum, | Doninum, | Archive OCR differs |  |
| 27 | gQuaeram | quaeram | not Latin, Archive OCR differs, at the page edge |  |
| 27 | Invocat |  | may run on to the next line ("Invocatte") |  |
| 27 | praedicatoris |  | unusual form | prae dicatoris, praedica toris, praedicat oris, praedicator is |
| 28 | C. |  | not Latin |  |
| 28 | II. |  | could be "dii" |  |
| 28 | ipsumi? | ipsum | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 28 | estiz | est | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 28 | veniat |  | low confidence, at the page edge |  |
| 28 | Do-d | Do- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 28 | te* |  | grammar: parser can't place it (X, punct) |  |
| 28 | fit, |  | could be "sit" |  |
| 28 | te* |  | grammar: parser can't place it (X, punct) |  |
| 28 | Quoniam |  | low confidence |  |
| 28 | ades. |  | could be "cades" |  |
| 28 | quo |  | grammar: parser can't place it (PRON, orphan) |  |
| 28 | Quo |  | may run on to the next line ("Quote") |  |
| 28 | impl |  | not Latin |  |
| 28 | C. |  | not Latin |  |
| 28 | III. | HI. | Archive OCR differs |  |
| 28 | te* |  | grammar: parser can't place it (X, punct) |  |
| 28 | super |  | may run on to the next line ("supernos") |  |
| 28 | nos, |  | low confidence |  |
| 28 | maio- |  | could be "malo", hyphen not joined |  |
| 28 | res |  | could be "tres" |  |
| 28 | res |  | could be "tres" |  |
| 29 | Summe, |  | could be "summo" |  |
| 29 | tibi! |  | grammar: parser can't place it (X, punct) |  |
| 29 | irasceris, | irasce- | Archive OCR differs |  |
| 29 | mutas |  | grammar: number doesn't agree with 'consilium' (Plur vs Sing) |  |
| 29 | Supererogatur |  | unusual form | Super erogatur, Supere rogatur |
| 29 | debens; | ebens; | Archive OCR differs |  |
| 29 | vae |  | could be "qvae" |  |
| 29 | ntibus |  tibus | not Latin, Archive OCR differs |  |
| 29 | muti |  | could be "muri" |  |
| 29 | C. |  | not Latin |  |
| 29 | V. |  | not Latin |  |
| 29 | [irascaris |  | low confidence, at the page edge |  |
| 29 | amem |  | could be "amen", "famem" |  |
| 29 | Dic |  | could be "die" |  |
| 29 | Dic |  | could be "die" |  |
| 29 | dic, |  | could be "die" |  |
| 29 | qDomine; | Domine; | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 29 | dic |  | could be "die" |  |
| 29 | meae: |  | grammar: case doesn't agree with 'animae' (Dat vs Gen) |  |
| 29 | Qego | ego | name?, Archive OCR differs, low confidence, at the page edge |  |
| 29 | Moriar, |  | may run on to the next line ("Moriarne") |  |
| 29 | Quinosa | inosa | name?, Archive OCR differs, low confidence, at the page edge | Quin osa, quinoss |
| 29 | quae | hi | Archive OCR differs |  |
| 30 |  |  | in the margin, left out of the text |  |
| 30 | ad-1T | ad- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 30 | nets | ne | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 30 | contendo |  | low confidence |  |
| 30 | iniquitates |  | grammar: subject number doesn't agree with verb 'observaveris' (Plur vs Sing) |  |
| 30 | C. |  | not Latin |  |
| 30 | VI. |  | could be "cvi", "qvi", "svi" |  |
| 30 | quod. |  | low confidence, at the page edge |  |
| 30 | nescio, |  | low confidence, at the page edge |  |
| 30 | nescio* |  | grammar: parser can't place it (X, punct) |  |
| 30 | a |  | may run on to the next line ("aparentibus") |  |
| 30 | mater |  | grammar: subject number doesn't agree with verb 'implebant' (Sing vs Plur) |  |
| 30 | tu |  | grammar: subject number doesn't agree with verb 'dabas' (Sing vs Plur) |  |
| 30 | 'Tu |  | low confidence |  |
| 31 | icredidi, | credidi, | not Latin, Archive OCR differs | ic redidi |
| 31 | asta | ista | Archive OCR differs |  |
| 31 | $per |  | grammar: parser can't place it (X, cc) |  |
| 31 | i |  | not Latin |  |
| 31 | valeibant | valebant | not Latin, Archive OCR differs | vale ibant |
| 31 | J(taque |  | low confidence |  |
| 31 | similia |  | could be "similis" |  |
| 31 | meis, |  | grammar: case doesn't agree with 'voluntatibus' (Dat vs Abl) |  |
| 31 | Jllis | llis | Archive OCR differs, low confidence, at the page edge |  |
| 31 | quuos | uos | not Latin, Archive OCR differs, at the page edge |  |
| 31 | b |  | not Latin, low confidence |  |
| 31 | ggo | o | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | Bhihil | ihil | name?, Archive OCR differs, low confidence, at the page edge |  |
| 31 | dici |  | could be "diei" |  |
| 31 | immu\| |  | not Latin, at the page edge | iminu |
| 31 | iaabiles | abiles | not Latin, Archive OCR differs |  |
| 31 | oqp |  | not Latin, low confidence, at the page edge |  |
| 31 | abilium |  | unusual form | ab ilium |
| 31 | Dic |  | could be "die" |  |
| 31 | gneae | 1eae | not Latin, Archive OCR differs, at the page edge |  |
| 31 | quam | juam tihi | Archive OCR differs, low confidence, at the page edge |  |
| 31 | egi |  | could be "regi" |  |
| 31 | bihi | tihi eminas. | Archive OCR differs, low confidence |  |
| 31 | l |  | not Latin, low confidence |  |
| 31 | /ieat | icat ec | not Latin, Archive OCR differs, low confidence, grammar: parser can't place it (X, cc) | icat, cieat, uieat, vieat |
| 31 | pater |  | grammar: subject number doesn't agree with verb 'potuerunt' (Sing vs Plur) |  |
| 31 | rrides | rides iudari | not Latin, Archive OCR differs, low confidence |  |
| 31 | nudari | iudari | Archive OCR differs |  |
| 32 | fine |  | could be "sine" |  |
| 32 | summe |  | could be "summo" |  |
| 32 | summe |  | could be "summo" |  |
| 32 | ipsum |  | grammar: case doesn't agree with 'id' (Nom vs Acc) |  |
| 32 | es, |  | may run on to the next line ("eset") |  |
| 32 | tui |  | grammar: case doesn't agree with 'anni' (Nom vs Gen) |  |
| 32 | nostri |  | grammar: case doesn't agree with 'dies' (Gen vs Nom) |  |
| 32 | existent! |  | grammar: subject number doesn't agree with verb 'existent' (Sing vs Plur) |  |
| 32 | Tu |  | low confidence |  |
| 32 | idem |  | could be "fidem" |  |
| 32 | quam |  | low confidence |  |
| 32 | C. |  | not Latin |  |
| 32 | VII. |  | low confidence |  |
| 32 | feci- |  | hyphen not joined |  |
| 32 | sti |  | not Latin |  |
| 32 | est |  | low confidence |  |
| 32 | me?* |  | low confidence, grammar: parser can't place it (X, cc) |  |
| 32 | nunc |  | low confidence |  |
| 33 | mos |  | could be "nos", "amos" |  |
| 33 | ratio |  | could be "oratio" |  |
| 33 | exstir\| |  | not Latin |  |
| 33 | pamus |  | not Latin, grammar: parser can't place it (X, conj) | panus |
| 33 | subi | sub- | Archive OCR differs, low confidence |  |
| 33 | iectis |  | not Latin | lectis, icctis |
| 33 | liberis |  | grammar: case doesn't agree with 'hominibus' (Abl vs Dat) |  |
| 33 | imperiis, |  | low confidence |  |
| 33 | imbecil\| |  | not Latin |  |
| 33 | ani\|i | ani- | Archive OCR differs, low confidence |  |
| 33 | ignorat? | igno- | Archive OCR differs |  |
| 33 | ali\| |  | could be "mali" |  |
| 33 | infanti, |  | grammar: case doesn't agree with 'vitam' (Dat vs Acc) |  |
| 33 | proque |  | not Latin | pro que, preque |
| 33 | insinuasti, | iusinuasti, | Archive OCR differs |  |
| 33 | laudare |  | could be "laudate" |  |
| 33 | une, |  | could be "uno" |  |
| 33 | vixisise | vixisse | not Latin, Archive OCR differs, low confidence |  |
| 33 | nóon | non | not Latin, Archive OCR differs, low confidence |  |
| 33 | aliis |  | grammar: number doesn't agree with 'qua' (Plur vs Sing) |  |
| 34 | Quod |  | low confidence |  |
| 34 | oro |  | could be "ore" |  |
| 34 | fui? |  | could be "sui", "tui" |  |
| 34 | nulla |  | grammar: case doesn't agree with 'vestigia' (Nom vs Acc) |  |
| 34 | C. |  | not Latin |  |
| 34 | certo |  | could be "certe", grammar: case doesn't agree with 'verba' (Abl vs Acc) |  |
| 34 | gemitibus |  | grammar: parser can't place it (NOUN, orphan) |  |
| 34 | membrorum |  | low confidence |  |
| 34 | omnia, | ommia, | Archive OCR differs, low confidence |  |
| 34 | praesonabam |  | unusual form, grammar: case doesn't agree with 'memoria' (Acc vs Abl) | prae sonabam |
| 34 | natu- |  | hyphen not joined |  |
| 34 | talibus | ralibus | Archive OCR differs |  |
| 34 | soni- |  | hyphen not joined |  |
| 34 | petendis, |  | low confidence |  |
| 34 | verba |  | low confidence, grammar: subject number doesn't agree with verb 'colligebam' (Plur vs Sing) |  |
| 34 | maiorum |  | could be "malorum" |  |
| 35 | C. |  | not Latin |  |
| 35 | disce. |  | low confidence |  |
| 35 | co |  | not Latin, grammar: parser can't place it (X, obl:arg) |  |
| 35 | gebamur |  | not Latin |  |
| 35 | Adam. |  | grammar: number doesn't agree with 'filiis' (Sing vs Plur) |  |
| 35 | nostris, |  | grammar: case doesn't agree with 'sensibus' (Dat vs Abl) |  |
| 35 | exauq | exau- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 35 | meum; |  | low confidence |  |
| 35 | tuam |  | grammar: case doesn't agree with 'invocatio' (Acc vs Nom) |  |
| 35 | invocatio\| |  | unusual form, low confidence | in vocatio, invocat io |
| 35 | vapularem. |  | grammar: case doesn't agree with 'schola' (Acc vs Abl) |  |
| 35 | pientiam |  | unusual form | pient iam |
| 35 | meae, |  | grammar: case doesn't agree with 'plagae' (Dat vs Nom) |  |
| 35 | praegrandi |  | unusual form | prae grandi |
| 35 | parvi |  | grammar: subject number doesn't agree with verb 'aestimet' (Plur vs Sing) |  |
| 35 | nostri |  | grammar: case doesn't agree with 'parentes' (Gen vs Nom) |  |
| 36 | nos |  | grammar: subject number doesn't agree with verb 'voluisti' (Plur vs Sing) |  |
| 36 | maiorum |  | could be "malorum" |  |
| 36 | idem |  | could be "fidem" |  |
| 36 | C. |  | not Latin |  |
| 36 | X. |  | not Latin |  |
| 36 | peccatorum |  | grammar: parser can't place it (NOUN, orphan) |  |
| 36 | illi |  | grammar: case doesn't agree with 'animo' (Dat vs Abl) |  |
| 36 | magis | ma | Archive OCR differs |  |
| 36 | ludosque |  | low confidence |  |
| 36 | maiorum, |  | could be "malorum" |  |
| 36 | spectacu- |  | not Latin, hyphen not joined |  |
| 36 | lis |  | could be "iis", grammar: subject number doesn't agree with verb 'impediantur' (Sing vs Plur) |  |
| 36 | a |  | low confidence |  |
| 36 | talia |  | grammar: number doesn't agree with 'eden' (Plur vs Sing) |  |
| 36 | eden- |  | not Latin, hyphen not joined | ed en, edon, edem |
| 36 | misericordi- |  | hyphen not joined |  |
| 36 | eos, |  | low confidence |  |
| 36 | nondum te | nondunmte | Archive OCR differs |  |
| 36 | liberes |  | could be "liberos" |  |
| 36 | C. |  | not Latin |  |
| 37 | omnium |  | grammar: number doesn't agree with 'matris' (Plur vs Sing) |  |
| 37 | nostrum |  | grammar: case doesn't agree with 'Ecclesiae' (Nom vs Gen) |  |
| 37 | festinabunda, |  | unusual form |  |
| 37 | mundatio |  | unusual form |  |
| 37 | sordidarer, |  | not Latin | sordi darer |
| 37 | ius |  | could be "eius" |  |
| 37 | illa |  | grammar: subject number doesn't agree with verb 'satagebat' (Plur vs Sing) |  |
| 37 | potius |  | grammar: parser can't place it (ADV, orphan) |  |
| 37 | meo |  | grammar: case doesn't agree with 'bono' (Dat vs Abl) |  |
| 37 | an |  | may run on to the next line ("annon") |  |
| 37 | quanti |  | grammar: case doesn't agree with 'fluctus' (Nom vs Acc) |  |
| 37 | videbantur! |  | grammar: parser can't place it (X, punct) |  |
| 37 | illa |  | grammar: case doesn't agree with 'mater' (Acc vs Nom) |  |
| 38 | C. |  | not Latin |  |
| 38 | o |  | could be "eo" |  |
| 38 | Ita | ltade | Archive OCR differs |  |
| 38 | bene |  | may run on to the next line ("benefaciebas") |  |
| 38 | ipso |  | could be "ipse" |  |
| 38 | s. |  | not Latin |  |
| 38 | C. |  | not Latin |  |
| 38 | poenalesque |  | not Latin |  |
| 38 | va- |  | could be "qva", "sva", "tva", hyphen not joined, grammar: parser can't place it (X, conj) |  |
| 38 | nitate |  | not Latin | uitate, nitare |
| 38 | scri- |  | not Latin, hyphen not joined | seri |
| 38 | ptum |  | not Latin |  |
| 38 | errores, |  | grammar: subject number doesn't agree with verb 'nescio' (Plur vs Sing) |  |
| 38 | meorum:; | meorun; | Archive OCR differs, low confidence |  |
| 38 | Dido- |  | hyphen not joined |  |
| 38 | inter- |  | hyphen not joined |  |
| 38 | ipsum |  | grammar: number doesn't agree with 'ea' (Sing vs Plur) |  |
| 38 | mea, |  | grammar: case doesn't agree with 'vita' (Abl vs Nom) |  |
| 39 | mentem |  | could be "montem" |  |
| 39 | cogitationis |  | low confidence |  |
| 39 | dolerem, |  | could be "dolorem" |  |
| 39 | dolerem. |  | could be "dolorem" |  |
| 39 | honestiores |  | grammar: number doesn't agree with 'dementia' (Plur vs Sing) |  |
| 39 | ube\| |  | not Latin |  |
| 39 | riores |  | not Latin | ri ores |
| 39 | At |  | grammar: number doesn't agree with 'vela' (Sing vs Plur) |  |
| 39 | tegumentum |  | grammar: subject number doesn't agree with verb 'significant' (Sing vs Plur) |  |
| 39 | ma\|.. |  | not Latin, low confidence, grammar: parser can't place it (X, nmod) |  |
| 39 | respondebunt, | respon- | Archive OCR differs |  |
| 39 | esse. |  | low confidence |  |
| 39 | horum |  | grammar: number doesn't agree with 'vitae' (Plur vs Sing) |  |
| 40 | istis |  | grammar: number doesn't agree with 'amore' (Plur vs Sing) |  |
| 40 | utilioribus |  | grammar: number doesn't agree with 'amore' (Plur vs Sing) |  |
| 40 | Troiae |  | name? |  |
| 40 | C. |  | not Latin |  |
| 40 | Homerus |  | unusual form |  |
| 40 | Virgilius |  | name? |  |
| 40 | illum. |  | grammar: case doesn't agree with 'ego' (Acc vs Nom) |  |
| 40 | verba |  | grammar: subject number doesn't agree with verb 'noveram' (Plur vs Sing) |  |
| 40 | saevis |  | low confidence |  |
| 40 | Latina |  | grammar: subject number doesn't agree with verb 'noveram' (Plur vs Sing) |  |
| 40 | ioca |  | could be "loca" |  |
| 40 | poenali |  | unusual form | poenah |
| 40 | ista |  | grammar: number doesn't agree with 'curiositatem' (Plur vs Sing) |  |
| 40 | meticulosam |  | not Latin |  |
| 40 | haec |  | grammar: case doesn't agree with 'fluxum' (Nom vs Acc) |  |
| 40 | tuis, |  | grammar: case doesn't agree with 'legibus' (Dat vs Abl) |  |
| 40 | C. |  | not Latin |  |
| 40 | XV. |  | low confidence |  |
| 40 | Exaudi, |  | low confidence |  |
| 40 | meam, |  | may run on to the next line ("meamne") |  |
| 41 | amem |  | could be "amen", "famem" |  |
| 41 | totis |  | grammar: case doesn't agree with 'praecordiis' (Dat vs Abl) |  |
| 41 | lezo | lego | not Latin, Archive OCR differs, low confidence |  |
| 41 | via |  | could be "qvia" |  |
| 41 | C. |  | not Latin |  |
| 41 | vae |  | could be "qvae" |  |
| 41 | moris |  | could be "mons" |  |
| 41 | Evae |  | grammar: subject number doesn't agree with verb 'volves' (Plur vs Sing) |  |
| 41 | adulteran\| |  | not Latin, low confidence | adulter an, adulteram |
| 41 | tem? |  | not Latin |  |
| 41 | actum |  | could be "factum", "pactum" |  |
| 41 | adulte. |  | low confidence, grammar: parser can't place it (X, nmod) |  |
| 41 | num, | rium, | Archive OCR differs |  |
| 41 | aure |  | could be "auro" |  |
| 41 | pulvere | ulvere | Archive OCR differs |  |
| 41 | haec | aec | Archive OCR differs |  |
| 41 | Homerus, |  | unusual form |  |
| 41 | na |  | could be "una", "vna", grammar: parser can't place it (X, obl) |  |
| 41 | nos?fC(Cic. | nos?“ (Cic. | not Latin, Archive OCR differs, low confidence |  |
| 41 | o |  | could be "eo" |  |
| 41 | res |  | could be "tres" |  |
| 41 | tua |  | grammar: case doesn't agree with 'saxa' (Acc vs Nom) |  |
| 41 | hinc |  | grammar: case doesn't agree with 'verba' (Loc vs Nom) |  |
| 41 | verba |  | grammar: subject number doesn't agree with verb 'tur' (Plur vs Sing) |  |
| 41 | discun\| |  | not Latin | discum |
| 41 | tur, |  | not Latin |  |
| 41 | ]Ita |  | low confidence |  |
| 42 | Terentius |  | unusual form | Terent ius, torentius |
| 42 | Danaae |  | name? | Da naae, damaae |
| 42 | quondam |  | grammar: subject number doesn't agree with verb 'aiunt' (Sing vs Plur) |  |
| 42 | summa |  | grammar: case doesn't agree with 'sonitu' (Acc vs Abl) |  |
| 42 | caedebamur, |  | low confidence |  |
| 42 | b |  | not Latin |  |
| 42 | C. |  | not Latin |  |
| 42 | nego- |  | hyphen not joined |  |
| 42 | tium |  | not Latin |  |
| 42 | Italia |  | grammar: case doesn't agree with 'Teucrorum' (Nom vs Acc) |  |
| 42 | lunonem | Iunonem | not Latin, Archive OCR differs | luno nem, iunonem |
| 42 | vesti- |  | hyphen not joined |  |
| 42 | gia |  | not Latin, grammar: subject number doesn't agree with verb 'cogebamur' (Sing vs Plur) |  |
| 42 | quid |  | low confidence |  |
| 42 | o |  | could be "eo" |  |
| 42 | mihi |  | low confidence |  |
| 42 | illa |  | grammar: number doesn't agree with 'fumus' (Plur vs Sing) |  |
| 42 | omnia |  | grammar: case doesn't agree with 'fumus' (Acc vs Nom) |  |
| 42 | fumus |  | could be "sumus" |  |
| 42 | et |  | low confidence |  |
| 43 | ventus? |  | low confidence |  |
| 43 | ingeniium | ingenium | unusual form, Archive OCR differs, grammar: subject number doesn't agree with verb 'exerceretur' (Plur vs Sing) | ingenuum |
| 43 | tuae, |  | grammar: number doesn't agree with 'Laudes' (Sing vs Plur) |  |
| 43 | tuae |  | grammar: case doesn't agree with 'laudes' (Nom vs Acc) |  |
| 43 | iper | per | not Latin, Archive OCR differs, low confidence |  |
| 43 | scripturas | seripturas | Archive OCR differs |  |
| 43 | ipraeda | praeda | not Latin, Archive OCR differs |  |
| 43 | volatilibus. |  | grammar: case doesn't agree with 'ipraeda' (Abl vs Acc) |  |
| 43 | irransgressoribus | transgressoribus | not Latin, Archive OCR differs, low confidence |  |
| 43 | C. |  | not Latin |  |
| 43 | si |  | may run on to the next line ("sicum") |  |
| 43 | enunti |  | not Latin, low confidence |  |
| 43 | arent, |  rent, | Archive OCR differs, low confidence |  |
| 43 | co |  | not Latin, grammar: parser can't place it (X, obl) |  |
| 43 | nfundebantur; |  | not Latin |  |
| 43 | suas |  | grammar: case doesn't agree with 'libidines' (Acc vs Nom) |  |
| 43 | integris |  | grammar: case doesn't agree with 'verbis' (Dat vs Abl) |  |
| 43 | multum |  | grammar: case doesn't agree with 'misericors' (Acc vs Nom) |  |
| 43 | eruis |  | could be "seruis" |  |
| 43 | locorum |  | low confidence |  |
| 43 | qur | tur | Archive OCR differs, low confidence, at the page edge |  |
| 43 | minor | ninor | Archive OCR differs |  |
| 43 | qilederas | lederas | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 43 | Tid |  | name?, low confidence, at the page edge |  |
| 43 | TVi de, | Vide , | Archive OCR differs, at the page edge |  |
| 43 | quo do | quonodo | Archive OCR differs |  |
| 43 |  |  | in the margin, left out of the text |  |
| 43 | m |  | not Latin |  |
| 43 | in |  | low confidence |  |
| 43 | e |  | low confidence, could be "de", "me", "ne" |  |
| 43 | m |  | not Latin |  |
| 43 | Covrzxss- | CONFESS- | name?, Archive OCR differs, low confidence, hyphen not joined |  |
| 43 | B |  | not Latin |  |
| 44 | h |  | not Latin, grammar: parser can't place it (X, advmod) |  |
| 44 | Et |  | low confidence |  |
| 44 | poenales |  | unusual form |  |
| 44 | cupiditates! |  | grammar: number doesn't agree with 'cupiditates' (Sing vs Plur) |  |
| 44 | C. |  | not Latin |  |
| 44 | in |  | low confidence |  |
| 44 | erat |  | low confidence |  |
| 44 | tuis. |  | low confidence |  |
| 44 | tali- |  | hyphen not joined, grammar: case doesn't agree with 'bus' (Dat vs Abl) |  |
| 44 | lu- |  | hyphen not joined, grammar: parser can't place it (X, conj) |  |
| 44 | dendi, |  | unusual form |  |
| 44 | pa- |  | not Latin, hyphen not joined, grammar: parser can't place it (X, nmod) |  |
| 44 | quo |  | low confidence |  |
| 44 | ex- |  | hyphen not joined |  |
| 44 | cellentiae |  | not Latin |  |
| 44 | depre- |  | not Latin, hyphen not joined |  |
| 44 | henderem, |  | not Latin |  |
| 44 | ce- |  | not Latin, hyphen not joined |  |
| 44 | Non |  | low confidence |  |
| 45 | iest, | est, | not Latin, Archive OCR differs |  |
| 45 | oro |  | could be "ore" |  |
| 45 | jipsa | ipsa | not Latin, Archive OCR differs |  |
| 45 | set | et | Archive OCR differs, low confidence |  |
| 45 | pilulis |  | unusual form | piluhs |
| 45 | reges |  | low confidence |  |
| 45 | suctcedentibus | succedentibus | not Latin, Archive OCR differs, low confidence |  |
| 45 | isignum | signum | unusual form, Archive OCR differs, low confidence | is ignum |
| 45 | nisti: | aisti: | unusual form, Archive OCR differs, low confidence | uisti, misti |
| 45 | senitiebam, | sentiebam, | not Latin, Archive OCR differs |  |
| 45 | iliebam | simae diebam | not Latin, Archive OCR differs, low confidence | ihebam |
| 45 | m |  | not Latin |  |
| 45 | s0um, | mcorum, | Archive OCR differs, low confidence |  |
| 45 | cogita\| |  | low confidence |  |
| 45 | ionibus |  | grammar: number doesn't agree with 'veritate' (Plur vs Sing) |  |
| 45 | ivigebam, | vigebam, | not Latin, Archive OCR differs, low confidence |  |
| 45 | irugiebam | 'ugiebam tali | Archive OCR differs, low confidence |  |
| 45 | Tn | n | name?, Archive OCR differs, low confidence, at the page edge |  |
| 45 | iomnia | »mnia | not Latin, Archive OCR differs |  |
| 45 | mei |  | grammar: case doesn't agree with 'dona' (Gen vs Nom) |  |
| 45 |  |  | in the margin, left out of the text |  |
| 45 | Fecit | ecit | Archive OCR differs, at the page edge |  |
| 45 | bonis | »onis »eccabam, | Archive OCR differs, low confidence |  |
| 45 | omnibus, |  | grammar: case doesn't agree with 'bonis' (Dat vs Abl) |  |
| 45 | ipso, |  | could be "ipse" |  |
| 45 | qWme | ue | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 45 | Wues, | wes, | name?, Archive OCR differs, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 45 | meus, | neus, | Archive OCR differs |  |
| 45 | ero |  | could be "uero", "vero" |  |
| 45 | e |  | low confidence, could be "de", "me", "ne" |  |
| 45 | edi |  | low confidence, could be "dedi" |  |
| 46 | C, |  | not Latin, grammar: parser can't place it (X, obl) |  |
| 46 | I. |  | not Latin |  |
| 46 | amem, |  | could be "amen", "famem" |  |
| 46 | amem |  | could be "amen", "famem" |  |
| 46 | facio |  | could be "facie" |  |
| 46 | nequissimas |  | not Latin | nequis simas, nequiss imas |
| 46 | recogitationis |  | unusual form | re cogitationis, recogitat ionis |
| 46 | dulcescas |  | grammar: number doesn't agree with 'tu' (Plur vs Sing) |  |
| 46 | discis- |  | hyphen not joined |  |

...and 18 more in words.json.
