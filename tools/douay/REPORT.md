# Douay-Rheims check of Verba's first meanings (Dec 2026)

**Source of the English:** *The Bible, Douay-Rheims, Old and New Testaments, Complete (The Challoner Revision)*, Project Gutenberg EBook #8300 (public domain), read from the Internet Archive copy `thebibledouayrhe08300gut` (`8300.txt`). Its Psalm and verse numbers follow the Vulgate. It is a guide only: not shown on the site, and the text has a few typos.

**Alignment:** 35,486 of 35,809 Vulgate verses matched by book, chapter and verse (323 unmatched, mostly Psalm titles and chapters numbered differently).

**Method** (`tools/douay/`): `parse_dr.py` splits the English by verse; `extract.js` reads each Vulgate word as the popup would alone; `analyze.py` asks, for each dictionary entry used 8+ times, how often words of each sense appear in the English of the verse, compared with a random verse. 160 entries whose first sense scored low and a later one scored much higher went to Haiku (first read, five example verses each). Sonnet read the results again and dropped 12 (metric did not improve, or ambiguous), and 84 were applied by moving the supported sense to the front. No new English text was written.

**Measured:** the first sense appears in the English for 50.2% of word uses (entries weighted by use) before and 51.7% after. For the 84 changed entries (8,778 uses) the first sense's lift over chance went from 0.02 to 0.64.

## Applied (tools/corrections.json, sorted by uses)
| Entry | Uses | Was first | Now first | Lift |
|---|---|---|---|---|
| tollo | 349 | lift, raise | take/lift up/away | 0.03 → 0.71 |
| reddo | 274 | return | hand over, pay back, render, give back | 0.06 → 0.45 |
| adhuc | 273 | thus far, till now, to this point | yet, as yet | 0.10 → 0.68 |
| castrum | 273 | fort/fortress | camp (pl.), military camp/field | 0.00 → 0.78 |
| consilium | 236 | debate/discussion/deliberation/consultation | advice/counsel/suggestion | 0.08 → 0.82 |
| signum | 230 | battle standard | sign, proof | 0.03 → 0.75 |
| arca | 227 | box, chest | ark | 0.04 → 0.97 |
| fructus | 226 | produce, crops | fruit | 0.00 → 0.97 |
| familia | 208 | household | family | 0.05 → 0.49 |
| turba | 204 | commotion, uproar, turmoil, tumult, disturbance | crowd, mob, multitude | 0.02 → 0.80 |
| forte | 199 | by chance | perhaps, perchance | 0.00 → 0.37 |
| salus | 191 | health | salvation, safety | 0.07 → 0.61 |
| salvus | 181 | well, unharmed, sound | safe, saved | 0.00 → 0.84 |
| manduco | 177 | chew, masticate, gnaw | eat, devour | 0.00 → 0.76 |
| oratio | 165 | speech, oration | prayer | 0.00 → 0.95 |
| debeo | 162 | owe | ought, must, should | 0.03 → 0.49 |
| fleo | 161 | cry for | cry, weep | 0.02 → 0.62 |
| deleo | 155 | erase, wipe/scratch/remove (letters/marks), wipe/blot out, expunge, delete | destroy completely, demolish/obliterate/crush | 0.08 → 0.70 |
| idolum | 147 | specter, apparition | E:idol, image of pagan god | 0.00 → 0.86 |
| cogitatio | 146 | thinking, meditation, reflection | thought | 0.05 → 0.74 |
| immundus | 142 | dirty, filthy, foul | unclean, impure | 0.01 → 0.96 |
| jumentum | 129 | mule | beast of burden | 0.02 → 0.75 |
| munus | 121 | service | gift | 0.00 → 0.53 |
| destruo | 119 | demolish, pull/tear down | destroy, ruin | 0.11 → 0.61 |
| virga | 117 | twig, sprout, stalk | switch, rod | 0.00 → 0.76 |
| rursum | 116 | turned back, backward | on the contrary/other hand, in return, in turn, again | 0.05 → 0.84 |
| maledico | 115 | speak ill/evil of, revile, slander | abuse, curse | 0.07 → 0.36 |
| grandis | 113 | full-grown, grown up | large, great, grand, tall, lofty | 0.02 → 0.87 |
| cesso | 112 | be remiss/inactive | hold back, leave off, delay, cease from | 0.01 → 0.41 |
| doctrina | 112 | education | doctrine | 0.00 → 0.65 |
| redimo | 101 | buy back, recover, replace by purchase | redeem | 0.01 → 0.98 |
| substantia | 97 | nature | substance, resources, wealth | -0.01 → 0.81 |
| tribus | 96 | third part of the people | tribe, hereditary division (Ramnes, Tities, Luceres) | 0.03 → 0.35 |
| robustus | 86 | of oak | strong/powerful in arms | 0.00 → 0.52 |
| daemonium | 86 | spirit | demon/devil | 0.08 → 0.95 |
| pariter | 84 | equally | together | 0.01 → 0.73 |
| poenitentia | 81 | regret (for act) | repentance/contrition (Def) | 0.00 → 0.23 |
| opprimo | 80 | press down | crush, overwhelm, fall upon, oppress | 0.00 → 0.79 |
| confusio | 80 | mingling/mixture/union | blushing/shame | -0.01 → 0.40 |
| despicio | 79 | look down on/over | disdain, despise | 0.13 → 0.80 |
| pulcher | 78 | pretty | beautiful | 0.00 → 0.61 |
| tabula | 77 | writing tablet (wax covered board) | metal/stone tablet/panel w/text | 0.03 → 0.25 |
| aes | 74 | money, pay, fee, fare | copper/bronze/brass, base metal | 0.07 → 0.80 |
| parabola | 74 | comparison | parable (L+S), allegory | 0.00 → 0.96 |
| postulo | 73 | demand, claim | ask/pray for | 0.08 → 0.30 |
| inferus | 73 | below, beneath, underneath | of hell | 0.07 → 0.49 |
| perpetuus | 70 | continuous, uninterpreted | perpetual, lasting | 0.07 → 0.30 |
| fornicatio | 70 | vaulting | fornication, (unmarried) sex | 0.00 → 0.99 |
| angulus | 69 | angle, apex | corner, nook, niche, recess, out-of-the-way spot | 0.00 → 0.88 |
| circueo | 68 | encircle, surround | go/measure round | 0.01 → 0.35 |
| provoco | 68 | call forth | provoke | 0.03 → 0.81 |
| lacus | 67 | basin/tank/tub | pit | 0.00 → 0.43 |
| cubitus | 67 | elbow | cubit (length - 17.4 inches) | 0.00 → 1.00 |
| prudentia | 65 | discretion | prudence | 0.00 → 0.57 |
| infernus | 64 | lower, under | of hell | 0.03 → 0.94 |
| militia | 64 | military service/organization | soldiers (collectively), army | 0.00 → 0.48 |
| prudens | 60 | aware, skilled | sensible, prudent | 0.00 → 0.37 |
| vigilo | 59 | remain awake, be awake | watch | 0.03 → 0.90 |
| vehementer | 58 | vehemently, vigorously | exceedingly, very much | 0.02 → 0.50 |
| orno | 57 | equip | furnish, adorn, garnish, trim | 0.00 → 0.65 |
| iracundia | 56 | irascibility, hot temper | anger | 0.00 → 0.34 |
| eloquium | 55 | eloquence | speech, utterance/word | 0.02 → 0.94 |
| summitas | 53 | culminating state (philosophy) | summit/top/highest part | 0.00 → 0.66 |
| monumentum | 53 | reminder | memorial, monument, tomb | 0.00 → 0.23 |
| magnitudo | 52 | size, magnitude, bulk | greatness. importance, intensity | 0.00 → 0.81 |
| corripio | 52 | seize/grasp/snatch up, lay hold of | censure/reproach/rebuke/chastise | 0.00 → 0.73 |
| circumcido | 51 | cut/make incision around, ring | circumcise | 0.00 → 0.94 |
| maledictio | 51 | slander/abuse | curse/punishment/condemnation (Souter) | 0.00 → 0.57 |
| propono | 51 | display | propose | 0.00 → 0.20 |
| subicio | 50 | throw under, place under | make subject | -0.08 → 0.56 |
| praesidium | 49 | protection | garrison, detachment | 0.00 → 0.22 |
| interitus | 49 | ruin | destruction, dissolution | 0.00 → 0.73 |
| extruo | 49 | pile up | build up, raise | 0.00 → 0.14 |
| psallo | 49 | play on the cithara (by plucking with fingers) | sing the Psalms (eccl.) (L+S) | 0.12 → 0.76 |
| audeo | 48 | intend, be prepared | dare/have courage (to go/do), act boldly, venture, risk | 0.02 → 0.40 |
| transmigratio | 47 | removal to another country | captive (Plater) | 0.06 → 0.83 |
| emitto | 46 | hurl | send out | 0.00 → 0.30 |
| vertex | 46 | whirlpool, eddy, vortex | peak, top, summit | 0.00 → 0.72 |
| area | 46 | open space | threshing floor | 0.02 → 0.39 |
| parco | 45 | forbear, refrain from | spare | 0.02 → 0.73 |
| robur | 45 | oak (tree/timber/trunk/club/post/cell) | strength/firmness/solidity | 0.00 → 0.80 |
| seduco | 44 | lead away, lead apart | lead astray, seduce | -0.07 → 0.55 |
| negotium | 43 | pain, trouble, annoyance, distress | work, business, activity, job | 0.05 → 0.33 |
| vindicta | 43 | ceremonial act claiming as free one contending wrongly enslaved | vengeance | 0.02 → 0.56 |

## Left for Cody
secundus (next vs second), solitudo, meridies (noon vs south), curo (heal vs care for), excipio, reus, cedo, sententia; contra, propter, fio, prior, projicio, aestimo, nutrio, pertranseo, consummatio (Haiku wanted a reorder but the English wording gave no measurable check). Parse problems, not gloss order: sponsus/sponsa read as spondeo, summum "high priest", hinc.

## Example verses (examples.json)
139 of 473 examples had no word of the card gloss in the English. Haiku read them: 133 match with different wording, 2 mismatch (ipse is plain "he" in the verse; usque is "unto this day"), 4 unclear (se, annus, itaque, forte).
