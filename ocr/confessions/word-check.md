## confessions: OCR checked with the Verba engine

- Words: 5367. Parse as Latin: 5217 (97.2%).
- Automatic fixes: 6 letter-swap, 16 second-opinion, 4 joined, 7 split. Reviewed against the page image: 180 (see corrections.json for who read each).
- Flagged for review: 412 (not Latin 120, could be 72, may run on to the next line 12, grammar 108, Archive OCR differs 82, low confidence 110, unusual form 24, at the page edge 35, hyphen not joined 22, in the margin, left out of the text 2, name? 6).
- **21 corrections in corrections.json matched no word.**

### Automatic fixes

| Leaf | OCR read | Now reads | Rule |
| ---: | --- | --- | --- |
| 27 | Doninum, | Dominum, | letter-swap |
| 28 | Deun | Deum | second-opinion |
| 29 | irasce\| | irasceris, | joined |
| 29 | tibus | tibiis | letter-swap |
| 30 | tnos; | tuos; | second-opinion |
| 31 | i[ide | ii de | split |
| 31 | er | per | second-opinion |
| 31 | ntus | intus | second-opinion |
| 31 | g^auca | pauca | second-opinion |
| 33 | igno\| | ignorat? | joined |
| 33 | etillo | et illo | split |
| 34 | Nonneab | Nonne ab | split |
| 34 | ralibus | talibus | letter-swap |
| 35 | nvenimus | invenimus | second-opinion |
| 36 | ma | magis | joined |
| 36 | nondumte | nondum te | split |
| 37 | pretate | pietate | second-opinion |
| 38 | meoruni; | meorum; | letter-swap |
| 39 | 4micitia | 4Amicitia | second-opinion |
| 39 | iamnon | iam non | split |
| 39 | respon\| | respondebunt, | joined |
| 39 | Atsi | At si | split |
| 41 | rium, | num, | letter-swap |
| 42 | onae | bonae | second-opinion |
| 43 | seripturas | scripturas | letter-swap |
| 43 | /ide | /Vide | second-opinion |
| 43 | teneataut | teneat aut | split |
| 44 | ominem | hominem | second-opinion |
| 45 | augum, | aurum, | second-opinion |
| 45 | mignum | signum | second-opinion |
| 45 | otque | atque | second-opinion |
| 45 | mostro | nostro | second-opinion |
| 45 | cogitaionibus | cogitationibus | second-opinion |


### Flagged for review

| Leaf | Reads | Archive OCR | Why | Possible readings |
| ---: | --- | --- | --- | --- |
| 27 | I. |  | not Latin |  |
| 27 | M |  | not Latin |  |
| 27 | agnus |  | could be "magnus" |  |
| 27 | val. |  | not Latin, may run on to the next line ("valde"), grammar: parser can't place it (X, nmod) |  |
| 27 | laudare |  | could be "laudate" |  |
| 27 | testimoi | testimo- | not Latin, Archive OCR differs | testim oi |
| 27 | nium, |  | not Latin | uium |
| 27 | laudare |  | could be "laudate" |  |
| 27 | llaudare | laudare | not Latin, Archive OCR differs, low confidence |  |
| 27 | isit | sit | unusual form, Archive OCR differs | is it |
| 27 | laudare |  | could be "laudate" |  |
| 27 | isit, | sit, | unusual form, Archive OCR differs | is it |
| 27 | te" |  | low confidence, grammar: parser can't place it (X, punct) |  |
| 27 | invocabunt, | invocahunt, | Archive OCR differs |  |
| 27 | Dominum, | Doninum, | Archive OCR differs |  |
| 27 | Invocat |  | may run on to the next line ("Invocatte") |  |
| 27 | praedicatoris |  | unusual form | prae dicatoris, praedica toris, praedicat oris, praedicator is |
| 28 | C. |  | not Latin |  |
| 28 | II. |  | low confidence, could be "dii" |  |
| 28 | veniatf | veniat | not Latin, Archive OCR differs, low confidence, at the page edge | veniatt |
| 28 | Do-T | Do- | not Latin, Archive OCR differs, low confidence |  |
| 28 | te* |  | grammar: parser can't place it (X, punct) |  |
| 28 | esset, |  | low confidence |  |
| 28 | fit, |  | could be "sit" |  |
| 28 | te* |  | grammar: parser can't place it (X, punct) |  |
| 28 | ades. |  | could be "cades" |  |
| 28 | quo |  | grammar: parser can't place it (PRON, orphan) |  |
| 28 | Quo |  | may run on to the next line ("Quote") |  |
| 28 | impl |  | not Latin, low confidence |  |
| 28 | eo? |  | low confidence |  |
| 28 | C. |  | not Latin |  |
| 28 | super |  | may run on to the next line ("supernos") |  |
| 28 | sced | sed | not Latin, Archive OCR differs, low confidence | soed |
| 28 | maio- |  | could be "malo", hyphen not joined |  |
| 28 | res |  | could be "tres" |  |
| 28 | res |  | could be "tres" |  |
| 29 | Summe, |  | could be "summo" |  |
| 29 | tibi! |  | grammar: parser can't place it (X, punct) |  |
| 29 | irasceris, | irasce- | Archive OCR differs |  |
| 29 | mutas |  | grammar: number doesn't agree with 'consilium' (Plur vs Sing) |  |
| 29 | amisisti; |  | low confidence |  |
| 29 | Supererogatur |  | unusual form | Super erogatur, Supere rogatur |
| 29 | debens; | ebens; | Archive OCR differs |  |
| 29 | vae |  | could be "qvae" |  |
| 29 | tacent | tacen- | Archive OCR differs |  |
| 29 | tibiis | tibus | Archive OCR differs |  |
| 29 | muti |  | could be "muri" |  |
| 29 | C. |  | not Latin |  |
| 29 | V. |  | not Latin |  |
| 29 | irascaris |  | low confidence |  |
| 29 | qiipsa | ipsa | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 29 | amem |  | could be "amen", "famem" |  |
| 29 | Dic |  | could be "die" |  |
| 29 | qmiserationes | miserationes | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 29 | Dic |  | could be "die" |  |
| 29 | Q[Sic | Sie | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 29 | dic, |  | could be "die" |  |
| 29 | Domine; |  | low confidence |  |
| 29 | dic |  | could be "die" |  |
| 29 | meae: |  | grammar: case doesn't agree with 'animae' (Dat vs Gen) |  |
| 29 | gego | ego | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 29 | quinosa | inosa | not Latin, Archive OCR differs, low confidence, at the page edge | quin osa, quinoss |
| 29 | quae | hi | Archive OCR differs |  |
| 30 | ad |  | may run on to the next line ("adversum") |  |
| 30 | tecum |  | low confidence |  |
| 30 | iniquitates |  | grammar: subject number doesn't agree with verb 'observaveris' (Plur vs Sing) |  |
| 30 | Domine, |  | low confidence |  |
| 30 | C. |  | not Latin |  |
| 30 | VI. |  | could be "cvi", "qvi", "svi" |  |
| 30 | a |  | may run on to the next line ("aparentibus") |  |
| 30 | mater |  | grammar: subject number doesn't agree with verb 'implebant' (Sing vs Plur) |  |
| 30 | tu |  | grammar: subject number doesn't agree with verb 'dabas' (Sing vs Plur) |  |
| 31 | ii de | de | Archive OCR differs, at the page edge |  |
| 31 | qicredidi, | credidi, | not Latin, Archive OCR differs, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 31 | [5ta |  | not Latin, low confidence, at the page edge |  |
| 31 | mea |  | grammar: number doesn't agree with '5ta' (Plur vs Sing) |  |
| 31 | qiubi | ubi | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | per |  | at the page edge |  |
| 31 |  |  | in the margin, left out of the text |  |
| 31 | valeoant | valebant | not Latin, Archive OCR differs, at the page edge |  |
| 31 | Itaque |  | low confidence |  |
| 31 | ipinembra | membra | not Latin, Archive OCR differs, at the page edge |  |
| 31 | similia |  | could be "similis" |  |
| 31 | meis, |  | grammar: case doesn't agree with 'voluntatibus' (Dat vs Abl) |  |
| 31 | pauca |  | at the page edge |  |
| 31 | illis | llis | Archive OCR differs, low confidence, at the page edge |  |
| 31 | quuos | uos | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | lusi | uos bsi | Archive OCR differs, low confidence |  |
| 31 | scientes |  | low confidence |  |
| 31 | qzo | o | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | pihil | ihil | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | dici |  | could be "diei" |  |
| 31 | immuqabiles |  abiles | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | abilium |  | unusual form, low confidence | ab ilium |
| 31 | Dic |  | could be "die" |  |
| 31 | geae | 1eae | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | qouam | juam | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | egi |  | could be "regi" |  |
| 31 | qihi | tihi | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | /ieat | icat | not Latin, Archive OCR differs, low confidence, grammar: parser can't place it (X, cc) | icat, cieat, uieat, vieat |
| 31 | pater |  | grammar: subject number doesn't agree with verb 'potuerunt' (Sing vs Plur) |  |
| 31 | T'ec | ec | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | Irides | rides | Archive OCR differs, low confidence |  |
| 31 | ista |  | grammar: subject number doesn't agree with verb 'Irides' (Plur vs Sing) |  |
| 31 | Trimordiis | 'imordiis | name?, Archive OCR differs, low confidence, at the page edge |  |
| 31 | mea, |  | grammar: case doesn't agree with 'infantia' (Acc vs Abl) |  |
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
| 34 | GQuod | Quod | not Latin, Archive OCR differs, low confidence |  |
| 34 | oro |  | could be "ore" |  |
| 34 | fui? |  | could be "sui", "tui" |  |
| 34 | nulla |  | grammar: case doesn't agree with 'vestigia' (Nom vs Acc) |  |
| 34 | C. |  | not Latin |  |
| 34 | certo |  | could be "certe", grammar: case doesn't agree with 'verba' (Abl vs Acc) |  |
| 34 | ommnia, | ommia, | Archive OCR differs |  |
| 34 | praesonabam |  | unusual form, grammar: case doesn't agree with 'memoria' (Acc vs Abl) | prae sonabam |
| 34 | natu- |  | hyphen not joined |  |
| 34 | talibus | ralibus | Archive OCR differs |  |
| 34 | nutu |  | low confidence |  |
| 34 | sonitu |  | low confidence |  |
| 34 | [Ita |  | low confidence |  |
| 34 | verba |  | grammar: subject number doesn't agree with verb 'colligebam' (Plur vs Sing) |  |
| 34 | ore |  | low confidence |  |
| 34 | maiorum |  | could be "malorum" |  |
| 35 | C. |  | not Latin |  |
| 35 | disce, |  | low confidence |  |
| 35 | co |  | not Latin, grammar: parser can't place it (X, obl:arg) |  |
| 35 | gebamur |  | not Latin |  |
| 35 | Adam. |  | grammar: number doesn't agree with 'filiis' (Sing vs Plur) |  |
| 35 |  |  | in the margin, left out of the text |  |
| 35 | nostris, |  | grammar: case doesn't agree with 'sensibus' (Dat vs Abl) |  |
| 35 | exau. |  | not Latin | ex au |
| 35 | meum; |  | low confidence |  |
| 35 | tuam |  | grammar: case doesn't agree with 'invocatioq' (Acc vs Nom) |  |
| 35 | invocatioq | invocatio- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 35 | vapularem. |  | grammar: case doesn't agree with 'schola' (Acc vs Abl) |  |
| 35 | insiq | insi- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 35 | pientiam |  | unusual form | pient iam |
| 35 | nihil |  | low confidence |  |
| 35 | meae, |  | grammar: case doesn't agree with 'plagae' (Dat vs Nom) |  |
| 35 | praegrandi |  | unusual form | prae grandi |
| 35 | parvi |  | grammar: subject number doesn't agree with verb 'aestimet' (Plur vs Sing) |  |
| 35 | nostri |  | grammar: case doesn't agree with 'parentes' (Gen vs Nom) |  |
| 35 | de |  | may run on to the next line ("dehis") |  |
| 35 | Do! |  | low confidence, at the page edge, could be "de" |  |
| 36 | mine |  | low confidence |  |
| 36 | Ssed | Sed | unusual form, Archive OCR differs, low confidence, grammar: subject number doesn't agree with verb 'vocantur' (Sing vs Plur) | Ss ed |
| 36 | maiorum |  | could be "malorum", grammar: case doesn't agree with 'nugae' (Gen vs Nom) |  |
| 36 | maioribus |  | low confidence |  |
| 36 | idem |  | could be "fidem" |  |
| 36 | C. |  | not Latin |  |
| 36 | X. |  | not Latin |  |
| 36 | peccatorum |  | grammar: parser can't place it (NOUN, orphan) |  |
| 36 | illi |  | grammar: case doesn't agree with 'animo' (Dat vs Abl) |  |
| 36 | magis | ma | Archive OCR differs |  |
| 36 | Iudosque | ludosque | unusual form, Archive OCR differs, low confidence | Iu dosque, indosque, ludosque, iudesque |
| 36 | maiorum, |  | could be "malorum" |  |
| 36 | parvulis |  | may run on to the next line ("parvulissuis") |  |
| 36 | spectacu- |  | not Latin, hyphen not joined |  |
| 36 | lis |  | could be "iis", grammar: subject number doesn't agree with verb 'impediantur' (Sing vs Plur) |  |
| 36 | a |  | low confidence |  |
| 36 | studio, |  | low confidence |  |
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
| 38 | mihi, |  | low confidence |  |
| 38 | C. |  | not Latin |  |
| 38 | poenalesque |  | not Latin |  |
| 38 | scri- |  | not Latin, hyphen not joined | seri |
| 38 | ptum |  | not Latin |  |
| 38 | errores, |  | grammar: subject number doesn't agree with verb 'nescio' (Plur vs Sing) |  |
| 38 | meorum; | meorun; | Archive OCR differs |  |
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
| 43 | ingenium |  | low confidence |  |
| 43 | tuae, |  | grammar: number doesn't agree with 'Laudes' (Sing vs Plur) |  |
| 43 | tuae |  | grammar: case doesn't agree with 'laudes' (Nom vs Acc) |  |
| 43 | iper | per | not Latin, Archive OCR differs |  |
| 43 | scripturas | seripturas | Archive OCR differs |  |
| 43 | turpis |  | grammar: case doesn't agree with 'praeda' (Nom vs Abl) |  |
| 43 | praeda |  | low confidence |  |
| 43 | volatilibus. |  | grammar: number doesn't agree with 'praeda' (Plur vs Sing) |  |
| 43 | transgressoribus |  | low confidence |  |
| 43 | C. |  | not Latin |  |
| 43 | f |  | not Latin |  |
| 43 | erebar, |  | unusual form | orebar |
| 43 | us, |  | not Latin |  |
| 43 | goum | cum | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 43 | qibidines | libidines | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 43 | suas |  | grammar: case doesn't agree with 'qibidines' (Acc vs Nom) |  |
| 43 | integris |  | grammar: case doesn't agree with 'verbis' (Dat vs Abl) |  |
| 43 | qraces, | aces, | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 43 | multum |  | grammar: case doesn't agree with 'misericors' (Acc vs Nom) |  |
| 43 | eruis |  | could be "seruis" |  |
| 43 | Nam |  | low confidence |  |
| 43 | qtur | tur | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 43 | minor | ninor | Archive OCR differs |  |
| 43 | /Vide |  | grammar: parser can't place it (X, cc) |  |
| 43 | quoodo | quonodo | not Latin, Archive OCR differs, low confidence |  |
| 43 | m |  | not Latin |  |
| 43 | Avcus | AUGUST, | name?, Archive OCR differs, low confidence | svcus |
| 43 | T, |  | not Latin, low confidence, grammar: parser can't place it (X, nsubj) |  |
| 43 | CoNrzss- | CONFESS- | not Latin, Archive OCR differs, low confidence, hyphen not joined |  |
| 43 | B |  | not Latin, grammar: parser can't place it (X, mark) |  |
| 44 | h |  | not Latin, grammar: parser can't place it (X, mark) |  |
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
| 45 | iest, | est, | not Latin, Archive OCR differs, low confidence |  |
| 45 | oro |  | could be "ore" |  |
| 45 | get | et | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 45 | pilulis |  | unusual form | piluhs |
| 45 | aurum, |  | at the page edge |  |
| 45 | suctcedentibus | succedentibus | not Latin, Archive OCR differs |  |
| 45 | nisti; | aisti: | unusual form, Archive OCR differs | uisti, misti |
| 45 | C. |  | not Latin |  |
| 45 | senq | sen- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 45 | iebam, |  | low confidence |  |
| 45 | ilicbam | simae diebam | not Latin, Archive OCR differs, low confidence |  |
| 45 | m |  | not Latin |  |
| 45 | qvigebam, | vigebam, | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 45 | n |  | not Latin, grammar: parser can't place it (X, discourse) |  |
| 45 | imnia | »mnia | not Latin, Archive OCR differs | imma |
| 45 | mei |  | grammar: case doesn't agree with 'dona' (Gen vs Nom) |  |
| 45 | t |  | not Latin |  |
| 45 | ego. |  | grammar: parser can't place it (PRON, orphan) |  |
| 45 | omnibus, |  | grammar: case doesn't agree with 'bonis' (Dat vs Abl) |  |
| 45 | ipso, |  | could be "ipse" |  |
| 45 | ieus, | neus, | not Latin, Archive OCR differs | iens |
| 45 | ero |  | could be "uero", "vero" |  |
| 46 | C, |  | not Latin |  |
| 46 | I. |  | not Latin |  |
| 46 | amem, |  | could be "amen", "famem" |  |
| 46 | amem |  | could be "amen", "famem" |  |
| 46 | facio |  | could be "facie" |  |
| 46 | nequissimas |  | not Latin | nequis simas, nequiss imas |
| 46 | recogitationis |  | unusual form | re cogitationis, recogitat ionis |
| 46 | dulcescas |  | grammar: number doesn't agree with 'tu' (Plur vs Sing) |  |
| 46 | discis- |  | hyphen not joined |  |
| 46 | sus |  | could be "usus", "vsus" |  |
| 46 | uno |  | grammar: case doesn't agree with 'te' (Abl vs Acc) |  |
| 46 | evanui. |  | grammar: parser can't place it (X, obl) |  |
| 46 | mea, |  | grammar: case doesn't agree with 'species' (Nom vs Acc) |  |
| 46 | C. |  | not Latin |  |
| 46 | Vbant | Vabant | name?, Archive OCR differs, low confidence | ybant |

...and 12 more in words.json.
