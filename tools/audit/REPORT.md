# Meaning audit of the Vulgate (Dec 2026)

Question (Cody): how do we know we are not missing other wrong first meanings, like aestimo/accipio (James 1:7)?

## Method
Every Vulgate word is read as the popup shows it first (`tools/audit/extract.js`), and what the popup prints (e.g. "he/she/it may think") is looked for in the Douay-Rheims English of the verse (`tools/audit/score.py`, same crude word-stem match as `tools/douay`, compared with a random verse). Entries read 8+ times whose printed English is not in the verses, and that the first Douay pass (`tools/douay`) had not already read, were picked (`select.py`): 872 entries, 52,000 uses. Haiku read five verses of each (`items.js`), Sonnet read the 341 where Haiku found a problem or was unsure, independently.

## Counts
- Picked and read by Haiku: 872 entries (8+ uses).
- Haiku found nothing wrong: 531 (+63 unsure, sent on). Sent to Sonnet: 341.
- Sonnet: popup is fine 49; a meaning further down the list is the right one 79; no listed meaning fits 40; the headword is a different word than the verses use (a name, or a look-alike word) 107; the two readers disagree 66.
- Fixed in `tools/corrections.json`: 87 entries (4,809 uses). Regression snapshot of the first reading of every distinct word in all four texts: 1,255 of 93,180 words change (15,762 uses); each is a gloss change for these entries.
- Left for Cody: 32 clear but not applied, 66 disagreements, 107 wrong-word.
- Not read yet: 813 entries used 3 to 7 times (3,584 uses, flagged by the same score); everything used 1 or 2 times (not scored); entries whose first English is only a grammar word (his, not, all) and prepositions, conjunctions, pronouns, numerals (the match test cannot judge them).

## Clear but not applied (check wording)
| Entry | Uses | Popup shows | Sonnet's pick | Reads |
|---|---|---|---|---|
| saeculum | 323 | the ages (as the subject) | 5 = (in saecula => forever) / for ever | Haiku 5, Sonnet 5 |
| porro | 279 | at distance | 0 / now, but | Haiku 0, Sonnet 0 |
| ultra | 254 | beyond | 3 = more, more than, in addition, besides | Haiku 3, Sonnet 3 |
| major | 155 | the ancestors (as the subject) | 0 / elders, greater | Haiku 0, Sonnet 0 |
| amplus | 131 | greater / rather great | 0 / more | Haiku 0, Sonnet 0 |
| orbis | 77 | the circle (as the subject) | 4 = [orbis terrarum => world/(circle of lands)] / world | Haiku 4, Sonnet 4 |
| quippe | 73 | of course | 0 / for | Haiku 0, Sonnet 0 |
| gero | 70 | (having been) borne | 0 / do, acts done | Haiku 0, Sonnet 0 |
| extremus | 52 | to/for the rears | 0 / end, tip | Haiku 0, Sonnet 0 |
| suburbanus | 42 | to/for the people dwelling near the city | 0 / suburbs | Haiku 0, Sonnet 0 |
| continuus | 35 | incessant | 0 / immediately | Haiku 0, Sonnet 0 |
| maritus | 32 | nuptial | 0 / husband | Haiku 0, Sonnet 0 |
| omnino | 31 | entirely | 2 = [after negatives/with numerals => at all/in a | Haiku 2, Sonnet 2 |
| recenseo | 23 | (having been) reviewed | 2 = enumerate/count, make census/roll | Haiku 2, Sonnet 2 |
| penitus | 22 | inner | 0 / utterly, at all | Haiku 0, Sonnet 0 |
| coeo | 19 | to fit | 2 = have sexual intercourse | Haiku 2, Sonnet 2 |
| acquiesco | 17 | he/she/it lay with (or: he/she/it has lain with) | 3 = acquiesce/assent/submit / agree, consent | Haiku 3, Sonnet 3 |
| immineo | 16 | threatening | 2 = overhang, be imminent | Haiku 2, Sonnet 2 |
| commune | 15 | the joint property (as the subject) | 0 / common | Haiku 0, Sonnet 0 |
| planta | 13 | the cutting (as the subject) | 0 / sole, foot | Haiku 0, Sonnet 0 |
| recludo | 13 | he/she/it will open | 0 / shut up | Haiku 0, Sonnet 0 |
| obruo | 12 | they will cover up | 0 / stone | Haiku 0, Sonnet 0 |
| hyacinthina | 12 | the amethyst (as the subject) | 0 / violet | Haiku 0, Sonnet 0 |
| afficio | 12 | they will affect | 3 = cause (hurt/death), afflict, weaken | Haiku 3, Sonnet 3 |
| luminare | 11 | the window-shutters (as the subject) | 0 / lights | Haiku 0, Sonnet 0 |
| sagum | 11 | of the cloak | 0 / curtain | Haiku 0, Sonnet 0 |
| exigo | 9 | you will drive out | 0 / exact | Haiku 0, Sonnet 0 |
| labrum | 9 | the lip (as the subject) | 0 / laver | Haiku 0, Sonnet 0 |
| aversio | 9 | by/with/from the loathing | 0 / rebellion, apostasy | Haiku 0, Sonnet 0 |
| parum | 8 | least, not at all | 3 = (SUPER) not at all / not | Haiku 3, Sonnet 3 |
| utensilis | 8 | useful | 0 / furniture, vessels | Haiku 0, Sonnet 0 |
| seductus | 8 | distant | 0 / seduced, deceived | Haiku 0, Sonnet 0 |

## Readers disagree
| Entry | Uses | Popup shows | Sonnet's pick | Reads |
|---|---|---|---|---|
| fero | 404 | he/she/it brought (or: he/she/it has brought) | 4 = carry off, win, receive, produce / took | Haiku 4, Sonnet 4 (unsure) |
| custodio | 356 | (you all) guard! | 2 = take heed/care, observe | Haiku 2, Sonnet 2 (unsure) |
| pereo | 262 | he/she/it will die | 2 = be ruined, be destroyed | Haiku 2, Sonnet 2 (unsure) |
| orior | 126 | rising | 0 / east | Haiku 1, Sonnet 0 (unsure) |
| permaneo | 115 | he/she/it lasts | 2 = remain | Haiku 1, Sonnet 2 (unsure) |
| malitia | 112 | the ill will (as the subject) | 2 = wickedness | Haiku 2, Sonnet 2 (unsure) |
| induco | 101 | I will lead in | 3 = introduce | Haiku 1, Sonnet 3 (unsure) |
| comprehendo | 86 | he/she/it grasped (or: he/she/it has grasped) | 3 = catch/seize/grasp firmly | Haiku 3, Sonnet 3 (unsure) |
| tabula | 77 | the metal tablets (as the object) | 6 = plank/board, flat piece of wood / boards | Haiku 6, Sonnet 6 (unsure) |
| caedo | 76 | (having been) chopped | 2 = strike, smite, murder / strike, slay | Haiku 1, Sonnet 2 (unsure) |
| impero | 74 | to order | 2 = rule (over) (w/DAT) / rule, reign | Haiku 2, Sonnet 2 (unsure) |
| rapio | 66 | (having been) dragged off | 4 = seize, carry off | Haiku 4, Sonnet 4 (unsure) |
| sterno | 56 | to spread | 0 / bed, paved | Haiku 1, Sonnet 0 (unsure) |
| efficio | 55 | (having been) brought about | 0 / become, be made | Haiku 4, Sonnet 0 |
| quemadmodum | 55 | in what way | 2 = as, just as | Haiku 2, Sonnet 2 (unsure) |
| conspergo | 54 | (having been) sprinkled | 0 / temper, mix | Haiku 1, Sonnet 0 |
| gyrus | 50 | the circle (as the object) | 2 = circuit / round about | Haiku 2, Sonnet 2 (unsure) |
| concupiscentia | 48 | the longing (as the subject) | 2 = concupiscence / concupiscence, lust | Haiku 3, Sonnet 2 (unsure) |
| committo | 45 | they brought together (or: they have brought together) | 4 = engage (battle), set against / join battle | Haiku 4, Sonnet 4 (unsure) |
| contritio | 45 | the grief (as the subject) | 0 / destruction, affliction | Haiku 0, Sonnet 0 (unsure) |
| intendo | 44 | (you) hold out! | 0 / attend, look intently | Haiku 0, Sonnet 0 (unsure) |
| pronus | 38 | leaning forward | 2 = prone / prone, flat | Haiku 2, Sonnet 2 (unsure) |
| gratus | 37 | pleasing | 0 / without cause, acceptable | Haiku 0, Sonnet 0 (unsure) |
| humilitas | 37 | by/with/from the insignificance | 5 = humbleness / lowness, humility | Haiku 5, Sonnet 5 (unsure) |
| extermino | 37 | (having been) banished | 0 / destroy, lay waste | Haiku 0, Sonnet 0 (unsure) |
| occupo | 35 | he/she/it seized (or: he/she/it has seized) | 4 = capture, occupy / take, secure | Haiku 1, Sonnet 4 (unsure) |
| comparo | 31 | (having been) prepared | 0 / compare | Haiku 7, Sonnet 0 |
| insto | 31 | pursuing | 2 = approach, press hard | Haiku 2, Sonnet 2 (unsure) |
| calumnia | 29 | the sophistry (as the object) | 2 = false accusation/claim/statement/pretenses/ob / calumny, oppression | Haiku 2, Sonnet 2 (unsure) |
| inanis | 26 | void | 2 = vain / vain, empty | Haiku 2, Sonnet 2 (unsure) |
| incurvo | 25 | (having been) made crooked or bent | 2 = cause to bend down / bow down | Haiku 1, Sonnet 2 |
| principatus | 25 | the first place (as the object) | 2 = rule / rule, pre-eminence | Haiku 2, Sonnet 2 (unsure) |
| claritas | 25 | the clarity (as the object) | 0 / glory | Haiku 5, Sonnet 0 |
| defluo | 24 | he/she/it will flow down | 2 = descend/fall / fall away, fall off | Haiku 2, Sonnet 2 (unsure) |
| studium | 23 | the eagernesses (as the subject) | 0 / doings | Haiku 2, Sonnet 0 |
| conversor | 23 | having consorted | 3 = conduct oneself, behave/act / converse | Haiku 3, Sonnet 3 (unsure) |
| attero | 22 | (having been) rubbed | 0 / destroy | Haiku 6, Sonnet 0 (unsure) |
| invado | 20 | he/she/it entered (or: he/she/it has entered) | 3 = take possession of / seize | Haiku 3, Sonnet 3 (unsure) |
| jucunditas | 20 | by/with/from the charm | 0 / joy, mirth | Haiku 2, Sonnet 0 |
| vaco | 17 | he/she/it will be empty | 0 / give oneself to | Haiku 3, Sonnet 0 (unsure) |
| mansuesco | 17 | (having been) tamed | 0 / meek | Haiku 3, Sonnet 0 |
| maledicus | 16 | slanderous | 4 = evil-speaking | Haiku 2, Sonnet 4 (unsure) |
| deprehendo | 16 | (having been) seized | 6 = discover, discern, recognize | Haiku 6, Sonnet 6 (unsure) |
| continens | 16 | bordering | 0 / containing, contents | Haiku 0, Sonnet 0 (unsure) |
| demonstro | 15 | you pointed out (or: you have pointed out) | 2 = explain/describe/show, give an account of / show | Haiku 1, Sonnet 2 |
| suspicor | 14 | having mistrusted | 2 = suppose / think, deem | Haiku 2, Sonnet 2 (unsure) |
| dumtaxat | 14 | this extent | 2 = as long as / yet so, provided that | Haiku 2, Sonnet 2 (unsure) |
| lustro | 14 | (having been) reviewed | 3 = traverse/roam/move over/through / go through, survey | Haiku 3, Sonnet 3 (unsure) |
| praeclarus | 14 | very clear | 2 = splendid / fine, noble | Haiku 2, Sonnet 2 (unsure) |
| thalamus | 14 | the bedroom (as the object) | 0 / chamber | Haiku 1, Sonnet 0 |
| occubo | 13 | he/she/it would have lain | 2 = lie dead / die, set | Haiku 2, Sonnet 2 (unsure) |
| colonus | 13 | the farmer (as the subject) | 3 = settler, colonist / sojourner | Haiku 1, Sonnet 3 (unsure) |
| conficio | 13 | (having been) made | 0 / spent | Haiku 5, Sonnet 0 (unsure) |
| commentarius | 13 | to/for the notebooks | 0 / recorder | Haiku 2, Sonnet 0 |
| exprimo | 12 | (having been) squeezed | 4 = pronounce, express | Haiku 3, Sonnet 4 (unsure) |
| sphaerula | 12 | and of the small ball | 0 / bowl | Haiku 1, Sonnet 0 |
| graviter | 11 | violently | 3 = severely | Haiku 5, Sonnet 3 (unsure) |
| conversio | 11 | the rotation in complete circle (as the object) | 0 / conversion, captivity | Haiku 4, Sonnet 0 |
| maledicens | 10 | slanderous | 0 / cursing | Haiku 2, Sonnet 0 |
| perverto | 10 | you will have overthrown | 3 = destroy, ruin, corrupt / pervert | Haiku 2, Sonnet 3 |
| Orientalis | 9 | Easterner (as the subject) | 0 / east, eastern | Haiku 2, Sonnet 0 |
| honorabilis | 9 | honorific | 3 = honorable, that procures honor/esteem / honourable | Haiku 2, Sonnet 3 |
| insidiator | 8 | the one lying in ambush (as the object) | 0 / traitor | Haiku 0, Sonnet 0 (unsure) |
| omitto | 8 | to lay aside | 3 = let go / leave, cease | Haiku 3, Sonnet 3 (unsure) |
| census | 8 | the census (as the subject) | 2 = wealth/property / riches, record | Haiku 1, Sonnet 2 (unsure) |
| mitigo | 8 | he/she/it softens | 3 = soothe / appease | Haiku 3, Sonnet 3 (unsure) |

## Headword is a different word than the verses use (Sonnet)
These are not meaning problems: the popup reads the word as one dictionary entry but the verses show another (often a proper name such as Idumea read as umeo, or a look-alike form). They need a reading fix, not a gloss fix.
| Entry | Uses | Popup shows | What the verses show |
|---|---|---|---|
| desero | 367 | (having been) left | desert |
| rego | 239 | to be ruled | king |
| jus | 221 | or the law (as the subject) | Josue (name) |
| sino | 161 | (you) allow! | sin / but if |
| cubo | 156 | (having been) lain | cubit |
| torreo | 124 | parching | torrent |
| no | 120 | I may be swum | Nabat, Abner (names) |
| alum | 102 | the species of comfrey plant (as the subject) | Absalom (name) |
| custodia | 94 | the protection (as the object) | keep (verb custodio) |
| levis | 90 | light | Levi (name) |
| asa | 82 | the altar (as the subject) | Asa (name) |
| paulus | 77 | little | Paul |
| libanus | 74 | cake | Libanus (mountain) |
| solum | 72 | the bottom (as the subject) | only |
| corus | 64 | O north-west wind! (speaking to) | Core (name) / measure |
| spondeo | 61 | (having been) promised | bridegroom, spouse |
| edus | 56 | the kid (as the object) | Edom (name) |
| par | 56 | equal | Phares (name) / bear |
| vecto | 55 | you may transport | bar |
| sella | 54 | of the seats | Sellum (name) |
| abra | 54 | the maid (as the object) | Abram (name) |
| libra | 52 | of the scales | book |
| aro | 51 | I may be plowed | Aroer (name) |
| silus | 47 | snub-nosed | Silo |
| asser | 45 | the pole (as the subject) | Aser |
| loco | 45 | (you) place! | locus (place) |
| fax | 41 | of the torch | facio (do) |
| ora | 41 | the shore (as the subject) | os (mouth); oro (pray) |
| vadum | 40 | to/for the shallow place | vado (go) |
| alec | 40 | the herrings (as the subject) | Amalec |
| geno | 39 | to give birth to | genus (race) |
| adolesco | 39 | growing up | adoleo (burn) |
| dilectus | 39 | the levy (as the subject) | dilectus (beloved) |
| familiaris | 35 | domestic | familia (family) |
| caneo | 33 | being covered in white | cano (sing) |
| cavus | 32 | hollow | beware |
| pando | 29 | (having been) spread out | suffer / raisins |
| pello | 28 | you will beat | skin, curtain |
| anus | 27 | old | Anna / Ani (name) |
| Palatium | 27 | at/in Palatine Hill | palace |
| gaza | 26 | the treasure (as the object) | Gaza (city) |
| merx | 26 | the commodities (as the subject) | reward, merchandise |
| pendo | 25 | he/she/it will weigh out | hang |
| sapa | 24 | the new wine (as the subject) | Saba (name) |
| mico | 24 | (you) vibrate! | Micha (name) |
| anno | 23 | (you) swim to! | Anna (name) |
| lacus | 23 | to/for the pits | Lachis (city) |
| abium | 23 | the beings away (as the subject) | Abia (name) |
| cio | 23 | you move | Cis (name) |
| sero | 22 | (you) wreath! | sero (sow); Eser |
| luo | 22 | (having been) paid | lutum (clay) |
| caros | 22 | the variety of plant hypericum (as the object) | Accaron (name) |
| caleo | 21 | (needing) to be been kept warm | calendae (new moon) |
| uber | 21 | fertile | breast (uber noun) |
| capto | 21 | (you) try for! | capio (take) |
| amos | 21 | the love (as the subject) | Amos (name) |
| sinum | 20 | the bowl for serving wine (as the subject) | lap, bosom; Sina |
| passus | 20 | the step (as the subject) | suffer (patior) |
| austrum | 20 | the purple dye (as the subject) | south (auster) |
| levit | 19 | you may lift up | Levites (Levite) |
| pullum | 18 | the dark-gray cloth (as the subject) | colt (pullus) |
| similo | 18 | (you) imitate! | fine flour (simila) |
| rogus | 18 | to/for the funeral pyre | rogo (ask, beseech) |
| labes | 17 | of the landslips | lip, ledge (labium) |
| tersus | 17 | neat | Thersa (name) |
| penis | 17 | by/with/from the male sexual organ | almost (pene); with (penes) |
| aria | 17 | the open spaces (as the object) | Amaria (name) |
| pario | 16 | he/she/it may acquire | bear, bring forth |
| agens | 16 | the agent (as the subject) | give (thanks), do |
| osseus | 16 | bone- | Osee (name) |
| parcus | 16 | sparing | spare |
| Gallus | 16 | Gaul (as the subject) | cock |
| motus | 14 | the movement (as the subject) | moved (moveo) |
| mistes | 14 | of the initiates | mingled (misceo) |
| concilio | 14 | I unite | council, assembly |
| arte | 13 | closely | art (ars) |
| effero | 13 | he/she/it may make wild | carry out |
| mica | 13 | of the particle | Micha (name) |
| subo | 13 | (you) be in heat! | Soba (name) |
| cudo | 13 | (having been) beaten | Chusi (name) |
| unio | 13 | I will unite | Onias (name) |
| niteo | 12 | he/she/it was being shone | strive, rely upon |
| sueo | 12 | to be accustomed | Assuerus (name) |
| Venus | 11 | of Venus | come (venio) |
| beo | 11 | I am (being) blessed | Beor (name) |
| refert | 11 | he/she/it would have ited matters a difference of importance | report, relate |
| neo | 11 | I will spin | Nebo/Neri (name) |
| cuneus | 11 | the wedge (as the subject) | company, band |
| vastus | 11 | huge | Vasthi (name) |
| bannus | 11 | of the proclamation | Bani (name) |
| sipo | 11 | (you) throw! | Siba (name) |
| balis | 10 | by/with/from the unidentified plant | Bale/Bala (name) |
| satus | 10 | sprung | corn field; measure |
| pasca | 10 | the vinegar mixed in water (as the object) | feed |
| camus | 10 | the necklace (as the subject) | Chamos (idol) |
| bellicum | 10 | the signals for march (as the subject) | of war (adj.) |
| baanus | 10 | palm branch | Baana (name) |
| bannum | 10 | the proclamations (as the subject) | Banaias (name) |
| batus | 10 | the bramble (as the subject) | bate (measure) |
| persido | 10 | (you) settle down! | Persis (Persia) |
| belo | 9 | (you) bleat! | Bela (name) |
| gerra | 9 | the wicker-work screen (as the subject) | Gera (name) |
| salpa | 9 | the kind of stock-fish (as the subject) | Salphaad (name) |
| umeo | 9 | I may be wet | Idumea (Edom) |
| ammoneo | 8 | (having been) admonished | Ammonites |
| Regulus | 8 | Regulus (as the subject) | basilisk, petty king |
| sebum | 8 | the suets (as the subject) | Seba (name) |

## Church Latin dictionaries we could use (Cody's question)
| Source | Licence / status | Usable? | Helps first glosses? |
|---|---|---|---|
| Whitaker's WORDS (already in) | free to use (WHITAKER-LICENCE.txt) | yes | Its age/area flags exist (1,884 entries area E = ecclesiastical, 1,939 age F medieval) but it lists senses in classical order; the flags do not say which sense the Vulgate uses |
| Lewis & Short, Perseus XML (`PerseusDL/lexica`, github) | CC BY-SA, credit Perseus; 51,645 entries, clean text, not OCR | yes, with credit and a source list | Best new source: classical-first, but later "Eccl."/"Vulg." quotations mark Church senses (3,355 entries); e.g. thronus "an angelic order ... Vulg.". Can confirm, not reorder, by itself. Replaces the noisy archive.org OCR tested earlier |
| Du Cange, Glossarium mediae et infimae latinitatis (1678) | public domain | yes (tested in an earlier thread) | Medieval/Church usage, but entries are in Latin and long; slow to use for single glosses |
| Souter, Glossary of Later Latin to 600 A.D. (1949) | Oxford 1949; copyright in the US unclear (renewal unknown), expired in the UK | not until the status is checked | Very good for Vulgate senses; Whitaker already quotes it ("Souter") in a few meanings |
| Deferrari, Lexicon of St. Thomas Aquinas (1948-49) | Catholic University of America Press; no free licence found | no | Aquinas only, and it lists uses rather than short glosses |
| Niermeyer (Mediae Latinitatis Lexicon Minus), Blaise (Dictionnaire latin-français des auteurs chrétiens) | in copyright | no | would be ideal, cannot use |

Recommendation: use the Douay-Rheims check (this audit) to choose first glosses and Perseus Lewis & Short only as a second witness, because it is free (CC BY-SA, one-way compatible with the repository's GPL-3.0) and clean. Souter is the next best if Cody can confirm its status.

## Entries used 3 to 7 times (second run, same day)
Same method, but Haiku could answer "don't know" (Cody preferred that to false claims), and Sonnet then re-checked every fix Haiku proposed. A fix is applied only when both agree on the same meaning and the headword is the word the verses use.

- Read by Haiku: 813 entries (3,543 uses). Fine: 362. Don't know: 223 (verses are names, split, or too few). Haiku proposed a fix: 228.
- After Sonnet's check: both agree a listed meaning should come first: 162; both agree no listed meaning fits: 28 (not applied, new English needed); the headword is another word than the verses show: 29; disagree: 9.
- Applied: 148 entries in `tools/corrections.json`. Before/after snapshot (`before-after-rare.txt`): 852 of 93,180 distinct words change (6,510 uses). Left of the 162: 14 not applied (tueor and lenio twin entries; mereor, whose test pins "earns"; fundus, recondo, competo, lividus, ambitio, luteus, frigo, celeuma, vacuitas on a second look).

### No listed meaning fits (both readers; for Cody)
| Entry | Uses | Popup shows | English in the verses |
|---|---|---|---|
| emereo | 7 | they earn | buy |
| reticulum | 7 | the small net (as the subject) | caul (of the liver) |
| occumbo | 6 | he/she/it would meet with | set, go down |
| pupilla | 6 | the orphan girl (as the object) | apple of the eye |
| supporto | 6 | carrying up | bear with, support |
| compungo | 6 | (having been) pricked | be sorry, have compunction |
| impendeo | 5 | they were overhanging | spend |
| praecisus | 5 | abrupt | cut |
| romphea | 5 | the long spear (as the subject) | sword |
| verendus | 4 | awesome | nakedness, private parts |
| praecino | 4 | he/she/it was predicting | sing |
| cyathus | 4 | the 1 sextarius (as the subject) | cup |
| reticulus | 4 | and the small net (as the object) | caul |
| onocrotalus | 4 | the pelican (as the object) | bittern |
| dissero | 4 | he/she/it was planting at intervals | discuss, reason |
| trulla | 4 | the ladle (as the object) | trowel |
| vitrum | 4 | the woad (as the subject) | glass |
| framea | 4 | the spear used by the Germani (as the object) | sword |
| otiosus | 4 | to/for the private citizen | idle |
| vindex | 4 | the defender (as the subject) | avenger |
| ignobilitas | 4 | the obscurity (as the object) | dishonour |
| ostendo | 3 | (having been) shown | wonders |
| crustula | 3 | the little rind (as the object) | small cake |
| jubileus | 3 | wild shout | jubilee |
| probatissimus | 3 | most testing / very testing | finest, choicest |
| privatus | 3 | private | deprived of |
| eruca | 3 | the rocket (as the subject) | palmerworm |
| circumfulcio | 3 | he/she/it supported up around (or: he/she/it has supported up around) | shine round about |

### Headword is a different word than the verses use
| Entry | Uses | Popup shows | Verses show |
|---|---|---|---|
| pilum | 7 | of the javelin | hair / pestle (pilus, pilum) |
| clavo | 7 | I may nail | clavis, key |
| conserva | 7 | the fellow-slave (as the subject) | conservo, keep |
| Ion | 7 | at/in Isis | Jonas (prophet) |
| strido | 7 | I am (being) creaked | stridor, gnashing |
| chus | 6 | the liquid measure (as the subject) | Chus (name) |
| sido | 6 | I settle? | Sidon (city) |
| thema | 6 | the theme (as the subject) | Thema (name) |
| Rufus | 6 | Rufus (as the subject) | rufus, red |
| Melita | 6 | at/in Malta | Ismaelites |
| suo | 6 | I will be sewn together | Suar (name) |
| Ilion | 6 | Ilium (as the subject) | flanks |
| repo | 6 | you would be crept | find |
| mina | 6 | of the Greek weight unit | threats |
| saga | 5 | the witch (as the subject) | curtains |
| libet | 5 | to it pleases | freely |
| Ser | 5 | Chinese (as the subject) | sow |
| avium | 5 | the pathless region (as the subject) | bird |
| circus | 4 | the race course (as the object) | circum (around) |
| coctio | 3 | by/with/from the dealer | pottage |
| papilio | 3 | of the butterfly | tent |
| concio | 3 | I move | assembly |
| calx | 3 | by/with/from the heel | lime, plaster |
| optio | 3 | the adjutant (as the subject) | choice |
| cellarius | 3 | of the stewards | storehouse |
| rudis | 3 | the stick (as the subject) | raw, unskilled |
| medium | 3 | of the middle | Medus (a Mede) |
| nequior | 3 | the being unables (as the subject) | more wicked |
| praetorius | 3 | to/for the ex-praetor | praetorium, palace |

### Readers disagree
| Entry | Uses | Popup shows | Haiku / Sonnet |
|---|---|---|---|
| prodo | 6 | you will have projected | 8 / 0 |
| cupiditas | 5 | by/with/from the enthusiasm | 4 / 0 |
| pigmentum | 4 | the colorings (as the subject) | 0 / 5 |
| incanto | 4 | singing | 3 / 0 |
| constanter | 4 | firmly | 3 / 0 |
| globus | 3 | the ball (as the object) | 3 / 2 |
| concha | 3 | the mollusks (as the object) | 4 / 0 |
| lenticula | 3 | the lentil (as the object) | 2 / 0 |
| insulto | 3 | they were leaping | 4 / 5 |

## Entries used once or twice (third run)
Same as the 3-7 run: Haiku read with "don't know" allowed, Sonnet re-checked every fix Haiku proposed, a fix is applied only if both agree and the headword is the word in the verses. These entries have one or two verses each, so the evidence is thin; that is why 536 are "don't know".

- Read by Haiku: 1,915 entries (2,463 uses). Fine: 1004. Don't know: 536. Haiku proposed a fix: 446.
- After Sonnet: agreed a listed meaning should come first 228; agreed no listed meaning fits 56 (not applied); headword is a different word than the verses 64; disagree 27.
- Applied: 216 entries. Before/after (`before-after-once-twice.txt`): 790 of 92,366 distinct words change (5,178 uses). 12 agreed fixes were left out on a second look or because a twin entry made the match ambiguous.

### Headword is a different word than the verses use (first 40 of 64)
| Entry | Popup shows | Verses show |
|---|---|---|
| Germanus | Germans (as the subject) | germanus (brother, companion) |
| Spurius | Spurius (as the subject) | spurius (baseborn) |
| adolor | he/she/it may fawn upon | adoleo (burn incense) |
| apsum | you are away | apis (bee) |
| callus | O hard skin! (speaking to) | callis |
| catus | knowing | cata (Greek: by, each) |
| cenchris | the kind of snake (as the subject) | Cenchrae (place) |
| cupa | to/for the barrels | cupio (desire) |
| faedus | O kid! (speaking to) | foedus (shameful) |
| icon | of the givings an exact image | Iconium (place) |
| lacrymatus | tear | lacrimor |
| lento | I may bend under strain | lens (lentil) |
| messia | the harvest (as the object) | Messias |
| ostiarium | the door taxes (as the subject) | ostiarius (doorkeeper) |
| sepia | the cuttlefish (as the object) | sepio (hedge up) |
| suavium | of the kiss | suavis (sweet) |
| tribulis | and the fellow tribesman (as the subject) | tribulus (thistle, thorn) |
| Celtus | Celts | chisel |
| Coum | Coan wine (as the subject) | Cos |
| Pertinax | Pertinax (as the subject) | stubborn (adj. pertinax) |
| Surus | Syrian | sura (calf of leg) |
| Tyria | at/in Tyre | Tyrians |
| accano | (you) sing to! | Acan (name) |
| acer | sharp | acervus (heap) |
| agonium | the victims (as the subject) | agony |
| atta | by/with/from the father | Atad (name) |
| attritus | the action of rubbing (as the subject) | bruised |
| bacula | to/for the small berries | staff (baculum) |
| basium | the kiss (as the subject) | basis (base) |
| caeptus | onion | coeptus (begun) |
| camum | the kind of beer (as the subject) | camus (bit) |
| cassis | the hunting net (as the subject) | helmet |
| celum | the chisel (as the subject) | heaven |
| chium | the small single seed of Alpine Raetic grape (as the subject) | Chios |
| contor | having delayed | ask |
| detracto | I am (being) refused | detractor |
| districtus | busy | drawn |
| evocatus | of the veteran | called |
| extalis | bowels | extum (bowels) |
| fundibularia | at/in catapults | fundibularius (slinger) |

### No listed meaning fits (both readers; first 40 of 56)
| Entry | Popup shows | English in the verses |
|---|---|---|
| argentarius | the banker (as the subject) | silversmith |
| cholera | the European cholera (as the subject) | choler |
| clusor | the one who encloses (as the object) | smith |
| fractio | by/with/from the fraction | breaking |
| fundibularium | at/in catapult | slingers |
| hamula | the small hooks (as the object) | basins |
| insulsus | boring | unsavoury |
| lapicidinus | stone-cutter | quarries |
| lunaticus | moon | lunatic |
| lustration | of the reviewing | purification |
| natatorius | swimming | pool |
| nominatissimus | most naming / very naming | renowned |
| petisso | they will long for | ask/demand |
| rusticatio | the living in the country (as the object) | husbandry |
| scrutum | the trashes (as the subject) | small wares |
| susceptio | by/with/from the undertaking | protection |
| sustentation | the upholdings (as the subject) | forbearance |
| tonsion | at/in thundering | shearing |
| vinarius | the vintners (as the object) | of wine |
| antiquo | he/she/it is (being) rejected | decay, grow old |
| appositio | the comparisons (as the subject) | dishes set out |
| bolis | the kind of meteor (as the object) | sounding lead |
| coemptio | the fictitious marriage to free heiress (as the object) | buying up |
| commolior | having set in motion | grind |
| conquisitio | the levy (as the subject) | disputing |
| declinabilis | declinable | without wavering |
| distentio | the spasm (as the object) | distraction |
| exanimo | (having been) killed | swoon |
| experiens | most active / very active | experienced |
| gemmaria | the bud (as the subject) | lapidary's |
| importabilis | bringing in | insupportable |
| insimulo | to accuse | unfeigned |
| laicus | the layman (as the subject) | common (not holy) |
| modiolus | of the peck | hub, nave |
| obloquor | interposing remarks | detract |
| opinatus | most supposed / very supposed | renowned |
| pellicanus | mistress | pelican |
| pertraho | (having been) drawn or drag through or to | consider thoroughly |
| phalanga | the rollers to move ships engines (as the object) | bands (of troops) |
| pigrit | you may be hesitated | be slack |

## Function words (prepositions, conjunctions, pronouns, numerals, interjections)
The Douay-Rheims word-match test cannot judge these, so Haiku read each of the 169 entries (202,195 uses, all of them) with five verses and the Douay-Rheims, "don't know" allowed (`/tmp` items built by `items.js`, answers not kept in the repo).

- **Bug found and fixed in `english.js`:** Whitaker gives one cardinal meaning to every form of a number, so ordinals, distributives and adverbs were shown as cardinals: tertius "three", quartus "four", decimus "ten", semel/bis/ter "one/two/three". Now "the third", "the fourth", "the tenth", "once", "twice", "three times", "two each". About 60 ordinal forms change, 225 distinct words in all (`before-after-function-words.txt`). Tests added.
- **Meaning order fixed (12 entries, `tools/corrections.json`):** propter "because of" (was "near", 673 uses), enim "for" (was "namely", 2,432), de "from, out of" (was "down from", 4,832), nisi "unless" (was "if not"), donec "until" (was "while"), etenim "for", insuper "moreover" (adverb and preposition), siquidem "since, for", trans "beyond", vae "woe", an "or" (was "can it be that"), quamobrem "therefore".
- **Left for Cody (both senses are common or my fix did not display well; settled later, see "Function words, counted"):**

| Entry | Uses | Popup shows | Haiku's reading |
|---|---|---|---|
| a, ab, abs | 3,850 | by | verses say "from" (but "by" is right for the agent, a Deo) |
| iste | 876 | that | English says "this/these" |
| quidam | 281 | certain | English says "some" |
| qui/quis/quod | 18,548 | who | English often "that" |
| sive | 198 | or if | English "whether" |
| aliqui/aliquis | 210 | something | English "any" |
| quilibet/quaelibet | 1,100 | whoever you please | English "any"; I tried "anyone/anything" but the neuter read "anyone", so left alone |
| prae | 90 | before | English "above, more than" |
| e | 78 | out of | Haiku saw "over against" in the idiom e regione |
| o | 79 | Oh! | mostly a plain vocative "O" |
| Eli | 19 | My God | verses are the name Eliab |
| quidnam, quaecumque | 27 | what? / whoever | worded differently in the verses |

## Two common senses shown together (Dec 2026)

Cody asked that words with two common senses show both. A correction can now carry `set.also`
(a second gloss, stored as the 6th element of the entry); `english.js` `describe` renders the entry
twice and joins the words that differ with a slash ("by / from", "he orders / rules over").
Applied to 17 entries (a, ab, abs, ante, circa x2, usque, vanitas, impero, permaneo, disciplina,
tabula, aequus, signo, induco, caedo, decerno, comprehendo). 355 of 92,323 distinct words change

`two-common-senses.md` and can be added the same way.

Second batch (18 more entries: virga, animal, perficio, committo, aetas/etas, retro, fingo, inanis, demonstro,
mitigo, census, graviter, annuo, insto, invado, vaco, immunditia): 321 of 92,323 distinct words change
(5,186 uses); see `before-after-two-senses-2.txt`. Skipped from the candidate list: words whose second sense
is not clearly common (se, sextus, semetipse, praesto, thalamus, colonus, etc.).

Third batch: anima now reads "the soul / life" (Douay: soul 694, life 141 of 922 uses; the Greek psyche and
Hebrew nephesh are ambiguous the same way). 7 words, 7,871 uses; `before-after-anima.txt`. Checked and left
alone: spiritus (spirit 572, Holy Ghost 93, wind/breath 42 of 716), caro (flesh 375 of 382), cor (heart 1,007 of 1,031).

## Recount of the two-sense words (Dec 2026)

The second words above were chosen from five sampled verses each. `recount.py` counts every Vulgate verse against
the Douay-Rheims. 23 entries changed, each with its count in the `why` of its correction; before/after in
`before-after-recount.txt`. The counts cover the Vulgate only; Aquinas and the Confessions have no aligned English.

- One sense is enough: virga "rod", ante "before", aetas "age", vanitas "vanity", immunditia "uncleanness",
  demonstro "show", graviter "grievously".
- Both kept, better words or order: a/ab/abs "from / by", aequus "equal / just", annuo "beckon / consent",
  caedo "cut down / strike", committo "commit / join", decerno "decree / decide", inanis "vain / empty",
  insto "be at hand / press on", invado "fall upon / seize", perficio "complete / perfect",
  permaneo "continue / remain", tabula "tablet / board", vaco "be free / attend to".
- Unchanged: usque, circa, impero, disciplina, signo, induco, comprehendo, animal, retro, fingo, mitigo, census, anima.
- Few verses, so weaker evidence: census 7, mitigo 8, annuo 11, graviter 11, demonstro 14, vaco 17.

The review also turned up English spelling faults, fixed in `english.js`: "commited", "begining", "forgeting",
"compeled" now double the consonant, and "having been been glad" / "needing to be been free" lost the extra "been".

## Words matched to the wrong entry (Dec 2026)

The reads above set aside words whose verses show a different word from the one the popup opens. 847 of 91,621
distinct words change (9,259 uses in the four texts); `before-after-wrong-word.txt`.

- About 90 `yields` step a rare word back where a common one has the same form: genere is genus (not geno), instanti
  is the noun instans "instant", passus is patior, merces is "reward", libris is liber, facis is facio.
- 392 Bible names are added or marked (`names` in `tools/corrections.json`), found with `names.js`: a capitalized
  Latin word whose verses have a like-spelled English name. Edom was "kid", Abner "I may be swum". The dictionary
  names (`n` in `data.json`) come first for a capitalized word, and a lower-case word prefers a common noun
  (`Engine.prototype.capitals`). A Bible name is never offered as the root of a misspelled or derived word.
- Context tags in scg/tags and summa/tags that named a stepped-back reading were moved with `tools/tags/refresh.js`
  (499 moved to the right word, 162 dropped).
- Left as they are: words where both readings are real and the case of the first letter can't tell
  (Paulo, Festus, Felix, Aquila at the start of a sentence), and names broken in two in the Bible text itself
  ("Id umaeam" Ps 59:2, "Is maelitis", "Salpha ad"): these are faults of the text, not of the dictionary.

## Words where no listed meaning fits (Dec 2026)

Both readers had found that none of the listed meanings fits 84 entries (28 and 56, listed above); 82 of them change and
2 stay. The 14 where a reader was unsure and the frequent ones left from the first pass are done with them. Each was checked against all its verses in the Douay-Rheims, against the Lewis & Short entry
(Perseus text, for the sense only) and against its uses in Aquinas and Augustine, which outnumber the Vulgate for many.
635 of 91,495 distinct words (10,904 uses) change; `before-after-no-meaning-fits.txt`.

- New first meaning: unio "union" (was "large single pearl", 619 uses), contineo "contain", intendo "attend to / intend",
  contritio "destruction / contrition", luminare "light", exigo "require", planta "plant / sole of the foot", vitrum "glass".
- The right entry was there but came second (`yields`): maior is magnus "greater" (was "ancestors"), communis, gratis, penitus,
  maritus "husband", continuo "immediately", otiosus "idle", impendo "spend".
- 29 entries the dictionary lacked (`add`), read before as a guess from another word: lunaticus "moon", tonsio "thundering",
  pellicanus "mistress", sustentatio, praecipitium, natatoria, stabularius, jubileus.
- Left as they are, because the sources disagree or one verse is too little to go on: onocrotalus (Douay bittern, Lewis &
  Short pelican, as now), bubalus (beef or gazelle), sponsalia, laicus, explico (Sir 32:2), offuscatio, insidiator, aemulator.

## Function words, counted (Dec 2026)

The leftover function words above, settled by looking at every Vulgate use against the Douay-Rheims. For prae all 86
verses were read. For the rest a script looked for each English word near the same place in the verse, so a verse
can count for two words and common ones ("a", "that", "or") are overcounted: read the counts as shares, not exact.
102 of 91,495 distinct words change (88,145 uses in the four texts); see `before-after-function-words-counted.txt`.

| Word | Vulgate uses | Showed | Douay-Rheims | Shows now |
|---|---|---|---|---|
| iste | 876 | that | this/these 785, that/those at most 223 | this; plural these |
| hic, ille (plural forms) | - | this, that | - | these, those |
| quidam | 297 | certain | quidam: some 92, a certain 59; quosdam: some 19 of 21 | some / a certain; singular a certain, plural some |
| qui | 6,669 | who | who 1,815, which 285 (often "he that") | who (unchanged) |
| quae, quam, quas, qua | 4,763 | who, whom | quae: which 1,020, who 138; quam: which 511, whom 35 | which / who, which / whom |
| quem, quos, quo, quibus, cui | 2,425 | whom | whom 801, which 573 | whom / which |
| cuius, quorum, quarum | 376 | of whom | whose 223, which 45, whom 29 | whose / of which |
| sive | 198 | or if | or 171, whether 90, or if 2 | or / whether |
| seu | 0 (Aquinas 362) | or if | - | or |
| aliquis | 198 | someone | any 111, some 63 | someone / anyone |
| quilibet | 17 (Aquinas about 1,800) | whoever you please | any 16 | any |
| quaecumque | 100 | whoever | what-, all or things in 96 | whatever |
| prae | 86 (87 with one split word) | before | because of, for 70; above, more than 16; before 0 | because of / above |
| o | 79 | Oh! | O 69 | O |

Left as they are: e "out of" (22 of 78 uses are the idiom e regione, "over against", which one gloss for e can't show);
quidnam "what?" (right in 16 of 22). Eli "My God" is right in Mt 27:46, its only real verse: the other 17 uses are the name
Eliab, printed as two words ("Eli ab") in the site's Bible text, so the text needs the fix, not the dictionary. Heli
(31 uses) read "My God" too, but is the priest Heli: added to the Bible names, with Eliab.

## Bible names the dictionary did not know (Dec 2026)

3,395 capitalized Vulgate forms (16,635 uses) had no reading, so the popup said only "Probably a proper name". Each was
matched to the capitalized word most like it in the Douay-Rheims English of its verses. About 1,400 names used twice or
more are now in `tools/corrections.json` ("names"), with their endings where they take them (Ieremiæ "of Jeremias").
English spellings are the Douay's. 1919 of 91514 distinct words changed (17062 uses); see `before-after-names.txt`. About 1,500 forms, nearly all used once, are left.
Marked names stay out of the 500-word list (`tools/wordlist.js`), apart from the four already on it.
