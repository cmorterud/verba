## confessions: OCR checked with the Verba engine

- Words: 5738. Parse as Latin: 5221 (91.0%).
- Automatic fixes: 12 second-opinion, 5 split, 14 letter-swap, 1 joined. Reviewed against the page image: 171 (see corrections.json for who read each).
- Flagged for review: 883 (not Latin 461, could be 116, grammar 241, Archive OCR differs 184, low confidence 419, unusual form 33, name? 23, may run on to the next line 36, at the page edge 337, hyphen not joined 63).
- **30 corrections in corrections.json matched no word.**

### Automatic fixes

| Leaf | OCR read | Now reads | Rule |
| ---: | --- | --- | --- |
| 27 | oit, | sit, | second-opinion |
| 27 | ;guaeram | ;quaeram | second-opinion |
| 28 | Etquomodo | Et quomodo | split |
| 28 | Deun | Deum | second-opinion |
| 28 | niam | uiam | letter-swap |
| 29 | tacena | tacens | letter-swap |
| 29 | tibus | tibiis | letter-swap |
| 29 | tbi | tibi | second-opinion |
| 30 | tnos | tuos | second-opinion |
| 30 | insti- | iusti- | letter-swap |
| 30 | vole- | volo- | letter-swap |
| 31 | ntus | intus | second-opinion |
| 31 | omniu | omnium | second-opinion |
| 31 | memorie | memoria | second-opinion |
| 32 | tibus | tibiis | letter-swap |
| 33 | etillo | et illo | split |
| 34 | Nonneab | Nonne ab | split |
| 34 | ralibus | talibus | letter-swap |
| 34 | [ta | [Ita | second-opinion |
| 35 | tibus, | tibiis, | letter-swap |
| 36 | nondumte | nondum te | split |
| 37 | cu» | custos | joined |
| 37 | niam | uiam | letter-swap |
| 37 | serT | fert | letter-swap |
| 37 | quet | quot | second-opinion |
| 38 | animu | animus | second-opinion |
| 39 | 4micitia | 4Amicitia | second-opinion |
| 41 | rium, | num, | letter-swap |
| 43 | «grum | agrum | letter-swap |
| 43 | «qvide, | «qvi de, | split |
| 44 | isrum | istum | letter-swap |
| 44 | guae | suae | letter-swap |


### Flagged for review

| Leaf | Reads | Archive OCR | Why | Possible readings |
| ---: | --- | --- | --- | --- |
| 27 | I. |  | not Latin |  |
| 27 | M |  | not Latin |  |
| 27 | agnus |  | could be "magnus" |  |
| 27 | val. |  | not Latin, grammar: parser can't place it (X, nmod) |  |
| 27 | nuqmerus. | numerus. | not Latin, Archive OCR differs, low confidence |  |
| 27 | laudare |  | could be "laudate" |  |
| 27 | q |  | not Latin, low confidence |  |
| 27 | circumferens |  | low confidence |  |
| 27 | testimoqunium, | testimonium, | not Latin, Archive OCR differs, low confidence |  |
| 27 | laudare |  | could be "laudate" |  |
| 27 | [homo, |  | low confidence |  |
| 27 | [laudare |  | low confidence, could be "laudate" |  |
| 27 | inqiauietum | inquietum | not Latin, Archive OCR differs, low confidence |  |
| 27 | nostrum, |  | grammar: case doesn't agree with 'cor' (Acc vs Nom) |  |
| 27 | qnte. | inte. | not Latin, Archive OCR differs, low confidence |  |
| 27 | isit | sit | unusual form, Archive OCR differs | is it |
| 27 | laudare |  | could be "laudate" |  |
| 27 | q |  | not Latin, low confidence, grammar: parser can't place it (X, ccomp) |  |
| 27 | qAliud | Aliud | not Latin, Archive OCR differs, low confidence |  |
| 27 | borus | potius hunt, | not Latin, Archive OCR differs, low confidence | bo rus, boriis |
| 27 | sciaris? |  | low confidence |  |
| 27 | invocaqunt, | invocahunt, | not Latin, Archive OCR differs, low confidence |  |
| 27 | qquine | ine | not Latin, Archive OCR differs, low confidence |  |
| 27 | Et |  | low confidence |  |
| 27 | Doquuninum, | Doninum, | name?, Archive OCR differs, low confidence |  |
| 27 | .qenim | inim | not Latin, Archive OCR differs, low confidence, grammar: subject number doesn't agree with verb 'invenient' (Sing vs Plur) |  |
| 27 | Invocat |  | may run on to the next line ("Invocatte") |  |
| 27 | praedicatoris |  | unusual form | prae dicatoris, praedica toris, praedicat oris, praedicator is |
| 27 | CoNFxss. | CONFESS, | not Latin, Archive OCR differs, low confidence |  |
| 28 | C. |  | not Latin |  |
| 28 | II. |  | could be "dii" |  |
| 28 | b |  | not Latin, low confidence, at the page edge, may run on to the next line ("bet"), grammar: parser can't place it (NOUN, orphan) |  |
| 28 | ipsumB | ipsum | not Latin, Archive OCR differs, low confidence | ipsumh |
| 28 | estlz | est | not Latin, Archive OCR differs, low confidence |  |
| 28 | veniatll | veniat | not Latin, Archive OCR differs, low confidence |  |
| 28 | ^in |  | low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 28 | Do-B | Do- | not Latin, Archive OCR differs, low confidence |  |
| 28 | capiatl | capiat | not Latin, Archive OCR differs, low confidence |  |
| 28 | te* |  | low confidence, grammar: parser can't place it (X, conj) |  |
| 28 | qui- |  | hyphen not joined |  |
| 28 | B |  | not Latin |  |
| 28 | te* |  | grammar: parser can't place it (X, punct) |  |
| 28 | esset, |  | low confidence |  |
| 28 | ^quidquid |  | at the page edge, grammar: parser can't place it (X, cc) |  |
| 28 | fit, |  | could be "sit" |  |
| 28 | te* |  | grammar: parser can't place it (X, cc) |  |
| 28 | Bi |  | low confidence, could be "hi", "ibi", "ubi", grammar: parser can't place it (X, nmod) |  |
| 28 | B |  | not Latin |  |
| 28 | Ji |  | low confidence, could be "dji" |  |
| 28 | ades. |  | could be "cades" |  |
| 28 | es- |  | hyphen not joined |  |
| 28 | B». |  | not Latin, low confidence, at the page edge |  |
| 28 | sem, |  | not Latin |  |
| 28 | quo |  | grammar: parser can't place it (PRON, orphan) |  |
| 28 | Wi |  | name?, low confidence |  |
| 28 | v. |  | not Latin, at the page edge |  |
| 28 | omnia? |  | low confidence |  |
| 28 | Wn... |  | name?, low confidence, at the page edge, grammar: parser can't place it (X, root) |  |
| 28 | B:. |  | not Latin, low confidence, at the page edge |  |
| 28 | ter- |  | hyphen not joined |  |
| 28 | B-: |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 28 | ram |  | not Latin |  |
| 28 | impl |  | not Latin |  |
| 28 | C. |  | not Latin |  |
| 28 | III. | HI. | Archive OCR differs |  |
| 28 | quo- |  | hyphen not joined |  |
| 28 | uiam | niam | Archive OCR differs |  |
| 28 | BB |  | not Latin, low confidence, grammar: parser can't place it (X, advcl) |  |
| 28 | fi. |  | low confidence, at the page edge, may run on to the next line ("fiet"), could be "si", grammar: parser can't place it (X, conj) |  |
| 28 | IB.. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, orphan) |  |
| 28 | fil. |  | not Latin, low confidence, at the page edge |  |
| 28 | i. |  | not Latin, low confidence, at the page edge, may run on to the next line ("ite") |  |
| 28 | q. |  | not Latin, low confidence, at the page edge |  |
| 28 | gantur, |  | not Latin |  |
| 28 | noós, | nos, | not Latin, Archive OCR differs, low confidence | no os |
| 28 | T.paris, |  paris, | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 28 | E |  | low confidence, at the page edge, could be "de", "me", "ne" |  |
| 28 | Bcapere |  capere | name?, Archive OCR differs, low confidence, at the page edge | hcapere |
| 28 | h |  | not Latin, low confidence, at the page edge, may run on to the next line ("hsimul"), grammar: parser can't place it (X, nmod) |  |
| 28 | maio- |  | could be "malo", hyphen not joined |  |
| 28 | Wres |  res | name?, Archive OCR differs, low confidence, at the page edge |  |
| 28 | $pars |  | low confidence, at the page edge |  |
| 28 | res |  | could be "tres" |  |
| 28 | rogo,nisi |  | not Latin | rogo nisi |
| 29 | Domi[ |  | low confidence, at the page edge |  |
| 29 | num? |  | could be "unum", "vnum" |  |
| 29 | Summe, |  | could be "summo" |  |
| 29 | a |  | low confidence, at the page edge |  |
| 29 | misericor4 |  | not Latin, low confidence, at the page edge | miser icor, miseri cor |
| 29 | dissime |  | not Latin | dis sime, diss ime |
| 29 | bulcherrime | pulcherrime | unusual form, Archive OCR differs, low confidence |  |
| 29 | incomprehena] | incomprehen- | not Latin, Archive OCR differs, at the page edge |  |
| 29 | perducens |  | low confidence |  |
| 29 | sems[ | sem- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 29 | imI | im- | Archive OCR differs, at the page edge |  |
| 29 | plens |  | unusual form | pl ens, piens |
| 29 | spI] |  | low confidence, at the page edge |  |
| 29 | as |  | low confidence, at the page edge, could be "eas", "has", "uas" |  |
| 29 | irascea | irasce- | not Latin, Archive OCR differs, at the page edge |  |
| 29 | ris, |  | not Latin |  |
| 29 | mutas |  | grammar: number doesn't agree with 'consilium' (Plur vs Sing) |  |
| 29 | y |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 29 | Supererogatur |  | unusual form | Super erogatur, Supere rogatur |
| 29 | ai |  | at the page edge, could be "si", grammar: parser can't place it (X, obl:arg) |  |
| 29 | debens; | ebens; | Archive OCR differs |  |
| 29 | dixias | dixi- | not Latin, Archive OCR differs, low confidence, at the page edge | dixi as |
| 29 | p |  | not Latin, grammar: parser can't place it (X, obl) |  |
| 29 | vae |  | could be "qvae" |  |
| 29 | tacens | tacen- | Archive OCR differs, at the page edge |  |
| 29 | tibiis | tibus | Archive OCR differs |  |
| 29 | muti |  | could be "muri" |  |
| 29 | oil |  | not Latin, low confidence, at the page edge |  |
| 29 | C. |  | not Latin |  |
| 29 | a |  | low confidence, at the page edge |  |
| 29 | p |  | not Latin |  |
| 29 | iut | ut | not Latin, Archive OCR differs |  |
| 29 | am:a | am- | Archive OCR differs, low confidence, at the page edge |  |
| 29 | p |  | not Latin, low confidence, grammar: parser can't place it (X, mark) |  |
| 29 | u |  | not Latin, low confidence, at the page edge |  |
| 29 | iirascaris | irascaris | not Latin, Archive OCR differs |  |
| 29 | P |  | not Latin, low confidence, at the page edge |  |
| 29 | lipsa | ipsa | not Latin, Archive OCR differs |  |
| 29 | amem |  | could be "amen", "famem" |  |
| 29 | Dic |  | could be "die" |  |
| 29 | e |  | low confidence, could be "de", "me", "ne" |  |
| 29 | JiDic | Dic | not Latin, Archive OCR differs, low confidence | Ji Dic |
| 29 | dic, |  | could be "die" |  |
| 29 | dic |  | could be "die" |  |
| 29 | meae: |  | grammar: case doesn't agree with 'animae' (Dat vs Gen) |  |
| 29 | ^a |  | low confidence, at the page edge, grammar: parser can't place it (X, nmod) |  |
| 29 | pego | ego | not Latin, Archive OCR differs, low confidence |  |
| 29 | llam | ego am | not Latin, Archive OCR differs, low confidence | ilam |
| 29 | [ne | ie | Archive OCR differs, low confidence |  |
| 29 | Eimae | e | name?, Archive OCR differs, low confidence | einae |
| 29 | te. |  | may run on to the next line ("ted") |  |
| 29 | d |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 30 | gp |  | not Latin, low confidence, grammar: parser can't place it (X, obl) |  |
| 30 | meism | meis | not Latin, Archive OCR differs, low confidence, grammar: subject number doesn't agree with verb 'munda' (Sing vs Plur) |  |
| 30 | IE |  | not Latin, low confidence, grammar: parser can't place it (X, obl) |  |
| 30 | :Credo |  | low confidence, at the page edge |  |
| 30 | Cor.4, |  | low confidence |  |
| 30 | ad-I- | ad- | Archive OCR differs, low confidence, hyphen not joined |  |
| 30 | dimisistilf | dimisisti | not Latin, Archive OCR differs, low confidence |  |
| 30 | tecum,IP- | tecum, | not Latin, Archive OCR differs, low confidence, at the page edge, hyphen not joined, grammar: parser can't place it (X, obl) |  |
| 30 | nei-mentiatur | ne mentiatur | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 30 | con-m | con- | not Latin, Archive OCR differs, low confidence |  |
| 30 | si |  | low confidence |  |
| 30 | iniquitates |  | grammar: subject number doesn't agree with verb 'observaveris' (Plur vs Sing) |  |
| 30 | Domine,IBDomine, | Domine, Domine, | not Latin, Archive OCR differs, low confidence |  |
| 30 | C. |  | not Latin |  |
| 30 | VI. |  | could be "cvi", "qvi", "svi" |  |
| 30 | misericor- |  | not Latin, hyphen not joined | miser icor, miseri cor |
| 30 | B.diam |  diam | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 30 | IB. |  | not Latin, low confidence, at the page edge |  |
| 30 | quoniam |  | low confidence |  |
| 30 | B.. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl:arg) |  |
| 30 | IB.. |  | not Latin, low confidence, at the page edge |  |
| 30 | W.. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, csubj:relcl) |  |
| 30 | Bunde |  unde | name?, Archive OCR differs, low confidence, at the page edge | hunde |
| 30 | Pan |  an | Archive OCR differs, low confidence, at the page edge |  |
| 30 | nescio* |  | grammar: parser can't place it (X, punct) |  |
| 30 | B |  | not Latin, low confidence, at the page edge |  |
| 30 | W.. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, nsubj) |  |
| 30 | IB. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 30 | iusti- | insti- | Archive OCR differs, hyphen not joined |  |
| 30 | f.. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 30 | tutionem |  | unusual form |  |
| 30 | dis- |  | hyphen not joined |  |
| 30 | Ip |  | name?, low confidence |  |
| 30 | qB.. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, advcl:cmp) |  |
| 30 | IB. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 30 | volo- | vole- | Archive OCR differs, hyphen not joined |  |
| 30 | bant, |  | not Latin |  |
| 30 | IB.bonum |  bonum | not Latin, Archive OCR differs, low confidence, at the page edge | IBbo num |
| 30 | B.erat: |  erat: | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 30 | postnodum. | postmodum, | not Latin, Archive OCR differs, grammar: parser can't place it (X, root) | post nodum, postmodum |
| 30 | &.clamante |  | low confidence, at the page edge, grammar: parser can't place it (X, root) |  |
| 30 | T. |  | not Latin, low confidence, at the page edge |  |
| 30 | dele- |  | hyphen not joined |  |
| 30 | ctationibus, |  | not Latin |  |
| 30 | IHamplius. |  amplius, | not Latin, Archive OCR differs, low confidence, at the page edge | IHam plius |
| 31 | mipde | de | unusual form, Archive OCR differs, low confidence, at the page edge |  |
| 31 | m |  | not Latin, low confidence, at the page edge |  |
| 31 | Iicredidi, | credidi, | name?, Archive OCR differs, low confidence, grammar: parser can't place it (NOUN, orphan) | Ii credidi |
| 31 | q |  | not Latin, low confidence, at the page edge |  |
| 31 | pista | ista | Archive OCR differs |  |
| 31 | mea |  | grammar: case doesn't agree with 'pista' (Acc vs Nom) |  |
| 31 | t |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, nsubj) |  |
| 31 | qlubi | ubi | not Latin, Archive OCR differs, low confidence |  |
| 31 | ugpper | per | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | uip |  | not Latin, at the page edge |  |
| 31 | pi |  | not Latin, low confidence |  |
| 31 | valeaspbant | valebant | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | Itaque |  | low confidence |  |
| 31 | \|spnembra | membra | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | similia |  | could be "similis" |  |
| 31 | meis, |  | grammar: case doesn't agree with 'voluntatibus' (Dat vs Abl) |  |
| 31 | is |  | low confidence, at the page edge, could be "eis", "his" |  |
| 31 | qJpauca | pauca | not Latin, Archive OCR differs, low confidence, grammar: case doesn't agree with 'is' (Acc vs Nom) |  |
| 31 | as |  | low confidence, at the page edge, could be "eas", "has", "uas", grammar: parser can't place it (X, nsubj) |  |
| 31 | qlitis | litis | not Latin, Archive OCR differs, low confidence |  |
| 31 | de |  | may run on to the next line ("des") |  |
| 31 | s |  | not Latin, low confidence, at the page edge |  |
| 31 | «u |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 31 | a |  | low confidence |  |
| 31 | pipsi | bsi | not Latin, Archive OCR differs, low confidence |  |
| 31 | scientes |  | low confidence |  |
| 31 | s |  | not Latin, low confidence, at the page edge |  |
| 31 | TTu | Tu | not Latin, Archive OCR differs, low confidence |  |
| 31 | Baihil | ihil | name?, Archive OCR differs, low confidence |  |
| 31 | pgiorum, | orum, | not Latin, Archive OCR differs, low confidence |  |
| 31 | dici |  | could be "diei" |  |
| 31 | es, |  | may run on to the next line ("esoh") |  |
| 31 | oh |  | low confidence, at the page edge, could be "ob", grammar: parser can't place it (X, conj) |  |
| 31 | osBi |  | not Latin, low confidence, at the page edge, grammar: subject number doesn't agree with verb 'stant' (Sing vs Plur) | os Bi, oshi |
| 31 | spausae; | 'ausae; | not Latin, Archive OCR differs, low confidence, at the page edge | sp ausae |
| 31 | m |  | not Latin, grammar: subject number doesn't agree with verb 'manent' (Sing vs Plur) |  |
| 31 | immuaupabiles |  abiles | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | omnium |  | grammar: number doesn't agree with 'p' (Plur vs Sing) |  |
| 31 | p |  | not Latin, low confidence |  |
| 31 | abilium |  | unusual form | ab ilium |
| 31 | um |  | not Latin, grammar: parser can't place it (X, obl) |  |
| 31 | gpationes. | ationes. | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | Dic |  | could be "die" |  |
| 31 | icors | ieors | not Latin, Archive OCR differs |  |
| 31 | amqneae | 1eae | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | og |  | not Latin, low confidence, at the page edge |  |
| 31 | egi |  | could be "regi" |  |
| 31 | qe |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 31 | ,agpeminas. | eminas. | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | ogpeus? | neus? | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 31 | anq |  | not Latin, low confidence, at the page edge |  |
| 31 | icat |  | low confidence, could be "dicat" |  |
| 31 | pater |  | grammar: subject number doesn't agree with verb 'potuerunt' (Sing vs Plur) |  |
| 31 | aa |  | not Latin, low confidence, at the page edge |  |
| 31 | giec | ec | not Latin, Archive OCR differs, low confidence |  |
| 31 | ista |  | grammar: case doesn't agree with 'me' (Nom vs Acc) |  |
| 31 | novi, |  | may run on to the next line ("novique") |  |
| 31 | que |  | low confidence, at the page edge, could be "quo" |  |
| 31 | ai |  | low confidence, at the page edge, could be "si" |  |
| 31 | de |  | may run on to the next line ("deur") |  |
| 31 | ur |  | low confidence, at the page edge, could be "ut", "cur", "fur" |  |
| 31 | g |  | not Latin, low confidence, grammar: parser can't place it (X, cc) |  |
| 31 | mea, |  | grammar: case doesn't agree with 'infantia' (Acc vs Abl) |  |
| 32 | auctorita- |  | hyphen not joined |  |
| 32 | u |  | not Latin, at the page edge |  |
| 32 | tibiis | tibus | Archive OCR differs |  |
| 32 | e |  | low confidence, at the page edge, could be "de", "me", "ne" |  |
| 32 | uü |  | not Latin, at the page edge |  |
| 32 | fine |  | could be "sine" |  |
| 32 | i |  | not Latin, low confidence, at the page edge |  |
| 32 | Domi- |  | hyphen not joined |  |
| 32 | u |  | not Latin, at the page edge, may run on to the next line ("une") |  |
| 32 | b |  | not Latin, at the page edge |  |
| 32 | nos, |  | grammar: subject number doesn't agree with verb 'praeterquam' (Plur vs Sing) |  |
| 32 | h |  | not Latin, at the page edge, grammar: parser can't place it (X, acl:relcl) |  |
| 32 | summe |  | could be "summo" |  |
| 32 | i |  | not Latin, low confidence, at the page edge |  |
| 32 | summe |  | could be "summo" |  |
| 32 | ipsum |  | grammar: case doesn't agree with 'id' (Nom vs Acc) |  |
| 32 | n |  | not Latin, low confidence, at the page edge, may run on to the next line ("net"), grammar: parser can't place it (X, conj) |  |
| 32 | b |  | not Latin, low confidence, at the page edge, grammar: subject number doesn't agree with verb 'haberent' (Sing vs Plur) |  |
| 32 | ho- |  | not Latin, hyphen not joined, grammar: parser can't place it (X, conj) |  |
| 32 | E» |  | low confidence, at the page edge, could be "de", "me", "ne", grammar: case doesn't agree with 'dies' (Abl vs Nom) |  |
| 32 | diernus |  | not Latin |  |
| 32 | nostri |  | grammar: case doesn't agree with 'dies' (Gen vs Nom) |  |
| 32 | pa- |  | not Latin, hyphen not joined, grammar: parser can't place it (X, conj) |  |
| 32 | t |  | not Latin, at the page edge, grammar: subject number doesn't agree with verb 'transierunt' (Sing vs Plur) |  |
| 32 | trum |  | not Latin |  |
| 32 | exi- |  | hyphen not joined |  |
| 32 | i |  | not Latin, at the page edge |  |
| 32 | stent! |  | grammar: subject number doesn't agree with verb 'stent' (Sing vs Plur) |  |
| 32 | idem |  | could be "fidem" |  |
| 32 | crastina |  | grammar: subject number doesn't agree with verb 'at' (Plur vs Sing) |  |
| 32 | at- |  | hyphen not joined |  |
| 32 | que |  | could be "quo" |  |
| 32 | b |  | not Latin, at the page edge, grammar: parser can't place it (X, vocative) |  |
| 32 | n. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, root) |  |
| 32 | C. |  | not Latin |  |
| 32 | VIl. | VII. | not Latin, Archive OCR differs, low confidence |  |
| 32 | Vaepeccatis |  | name? | Vae peccatis |
| 32 | feci- |  | hyphen not joined |  |
| 32 | sti |  | not Latin |  |
| 32 | m |  | not Latin, at the page edge |  |
| 32 | T. |  | not Latin, low confidence, at the page edge |  |
| 32 | n |  | not Latin, low confidence, at the page edge, may run on to the next line ("nannis"), grammar: parser can't place it (X, cc) |  |
| 32 | Hn |  | name?, low confidence, grammar: parser can't place it (X, obl) |  |
| 32 | nec |  | low confidence |  |
| 32 | T. |  | not Latin, low confidence, at the page edge |  |
| 33 | sg |  | not Latin, low confidence, at the page edge |  |
| 33 | mos |  | could be "nos", "amos" |  |
| 33 | ratio |  | could be "oratio" |  |
| 33 | exstira | exstir- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 33 | g |  | not Latin, grammar: parser can't place it (X, conj) |  |
| 33 | pamus |  | not Latin | panus |
| 33 | quem« |  | at the page edge |  |
| 33 | g |  | not Latin, grammar: parser can't place it (X, conj) |  |
| 33 | proiicere. |  | may run on to the next line ("proiiceres") |  |
| 33 | s |  | not Latin, low confidence, at the page edge |  |
| 33 | g |  | not Latin, grammar: parser can't place it (X, nummod) |  |
| 33 | gq |  | not Latin, low confidence |  |
| 33 | sub129 |  | low confidence, at the page edge |  |
| 33 | iectis |  | not Latin | lectis, icctis |
| 33 | qui$qg | qui- | not Latin, Archive OCR differs, low confidence, at the page edge, grammar: number doesn't agree with 'bus' (Sing vs Plur) |  |
| 33 | «g$ |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 33 | sg |  | not Latin, low confidence, at the page edge |  |
| 33 | 4g. |  | not Latin, low confidence, at the page edge |  |
| 33 | imbecil4,q | imbecil- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 33 | ani40g | ani- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 33 | q |  | not Latin, low confidence, grammar: parser can't place it (X, cc) |  |
| 33 | q |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, cc) |  |
| 33 | igno.q | igno- | not Latin, Archive OCR differs, low confidence, at the page edge |  |
| 33 | rat? |  | not Latin |  |
| 33 | g |  | not Latin, low confidence, grammar: parser can't place it (X, advmod) |  |
| 33 | q |  | not Latin, low confidence |  |
| 33 | q. |  | not Latin, low confidence, at the page edge |  |
| 33 | q |  | not Latin, low confidence |  |
| 33 | j |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 33 | q |  | not Latin, low confidence |  |
| 33 | acces, |  | low confidence, at the page edge |  |
| 33 | gp. |  | not Latin, low confidence |  |
| 33 | 3u |  | not Latin, low confidence |  |
| 33 | qg |  | not Latin, low confidence, grammar: parser can't place it (X, advmod) |  |
| 33 | ali. |  | at the page edge, could be "mali" |  |
| 33 | q |  | not Latin, low confidence |  |
| 33 | q |  | not Latin, low confidence |  |
| 33 | infanti, |  | grammar: case doesn't agree with 'vitam' (Dat vs Acc) |  |
| 33 | o |  | low confidence, at the page edge, could be "eo" |  |
| 33 | gq |  | not Latin, low confidence, grammar: parser can't place it (X, punct) |  |
| 33 | mem. |  | at the page edge |  |
| 33 | q. |  | not Latin, low confidence |  |
| 33 | bris, |  | not Latin |  |
| 33 | proque |  | not Latin | pro que, preque |
| 33 | q |  | not Latin, low confidence |  |
| 33 | insinuasti, | iusinuasti, | Archive OCR differs |  |
| 33 | iu' |  | low confidence, at the page edge, could be "in", grammar: parser can't place it (X, nmod) |  |
| 33 | di |  | low confidence, grammar: parser can't place it (X, punct) |  |
| 33 | bes |  | could be "bos" |  |
| 33 | laudare |  | could be "laudate" |  |
| 33 | q |  | not Latin, grammar: parser can't place it (X, obl) |  |
| 33 | di |  | low confidence, grammar: parser can't place it (X, cc) |  |
| 33 | Mi |  | low confidence |  |
| 33 | une, |  | could be "uno" |  |
| 33 | "q |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 33 | Idi |  | low confidence, could be "uidi", "vidi" |  |
| 33 | vixis/ |  | unusual form, low confidence, at the page edge, grammar: parser can't place it (X, punct) | vix is |
| 33 | quse | se | not Latin, Archive OCR differs, low confidence |  |
| 33 | aliis |  | grammar: number doesn't agree with 'qua' (Plur vs Sing) |  |
| 33 | qegisse | egisse | not Latin, Archive OCR differs, low confidence |  |
| 33 | qi |  | not Latin, low confidence, grammar: parser can't place it (X, cc) |  |
| 33 | multum |  | grammar: case doesn't agree with 'coniectura' (Acc vs Nom) |  |
| 33 | qivitae | vitae | not Latin, Archive OCR differs, low confidence |  |
| 33 | u |  | not Latin, low confidence, at the page edge |  |
| 34 | iniquitate |  | low confidence |  |
| 34 | oro |  | could be "ore" |  |
| 34 | Do- |  | could be "de", hyphen not joined |  |
| 34 | h |  | not Latin, at the page edge, may run on to the next line ("hmine"), grammar: parser can't place it (X, obl) |  |
| 34 | fui? |  | could be "sui", "tui" |  |
| 34 | Z |  | not Latin, at the page edge, grammar: parser can't place it (X, obl) |  |
| 34 | il |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, obl) |  |
| 34 | nulla |  | grammar: case doesn't agree with 'vestigia' (Nom vs Acc) |  |
| 34 | C. |  | not Latin |  |
| 34 | pue- |  | not Latin, hyphen not joined |  |
| 34 | ritiam; |  | unusual form | titiam |
| 34 | in- |  | hyphen not joined |  |
| 34 | b |  | not Latin, at the page edge |  |
| 34 | fantiae? |  | not Latin |  |
| 34 | u |  | not Latin, at the page edge, may run on to the next line ("uiam") |  |
| 34 | T |  | not Latin, at the page edge |  |
| 34 | b; |  | not Latin, low confidence, at the page edge |  |
| 34 | iy |  | not Latin, low confidence, at the page edge |  |
| 34 | certo |  | could be "certe" |  |
| 34 | I |  | not Latin, at the page edge |  |
| 34 | W |  | not Latin, low confidence, at the page edge |  |
| 34 | e |  | low confidence, at the page edge, could be "de", "me", "ne" |  |
| 34 | W |  | not Latin, low confidence, at the page edge, grammar: number doesn't agree with 'motibus' (Sing vs Plur) |  |
| 34 | ommnia, | ommia, | Archive OCR differs |  |
| 34 | i |  | not Latin, low confidence, at the page edge |  |
| 34 | praesonabam |  | unusual form, grammar: case doesn't agree with 'memoria' (Acc vs Abl) | prae sonabam |
| 34 | it |  | low confidence, at the page edge, could be "ait", "fit", "sit", grammar: parser can't place it (X, obl) |  |
| 34 | é |  | not Latin, at the page edge, may run on to the next line ("écum"), grammar: parser can't place it (X, cc) |  |
| 34 | natu- |  | hyphen not joined |  |
| 34 | ü |  | not Latin, at the page edge |  |
| 34 | talibus | ralibus | Archive OCR differs, grammar: number doesn't agree with 'ü' (Plur vs Sing) |  |
| 34 | E |  | low confidence, at the page edge, could be "de", "me", "ne" |  |
| 34 | soni- |  | hyphen not joined |  |
| 34 | m. |  | not Latin, low confidence, at the page edge |  |
| 34 | m. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 34 | n. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 34 | voluntates |  | grammar: subject number doesn't agree with verb 'edomito' (Plur vs Sing) |  |
| 34 | a |  | low confidence, at the page edge, may run on to the next line ("aper") |  |
| 34 | m. |  | not Latin, at the page edge, grammar: parser can't place it (X, root) |  |
| 34 | ingres- |  | not Latin, hyphen not joined |  |
| 34 | sus |  | could be "usus", "vsus" |  |
| 34 | c. |  | not Latin, low confidence, at the page edge, grammar: parser can't place it (X, conj) |  |
| 34 | maiorum |  | could be "malorum" |  |
| 34 | n. |  | not Latin, at the page edge, grammar: parser can't place it (X, root) |  |
| 35 | C. |  | not Latin |  |
| 35 | Deus, |  | grammar: subject number doesn't agree with verb 'monent' (Sing vs Plur) |  |
| 35 | experi | exper- | unusual form, Archive OCR differs, low confidence, at the page edge | ex peri, expeti |

...and 483 more in words.json.
