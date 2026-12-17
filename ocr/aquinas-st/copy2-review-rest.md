## Second-scan review, the rest (after PR 25)

PR 25 reviewed the 1,579 places in Thomas's text where our reading isn't Latin and the second copy (`aquinas-st-copy2`) reads a common Latin word. This pass covers the rest of the disagreements.

**How the places were found.** Instead of the block-level diff in `crosscheck-copy2.json`, each page pair was aligned word by word: an affine map from one scan to the other, fitted on words printed once on both pages, places every word of Thomas's text (the reader's scan maps) on the second copy. 75,654 of Thomas's words read differently on the two copies. Left out as noise: our reading is a known Latin form and the second copy's isn't, or the second copy has nothing there (≈40,000; the second copy's errors); only punctuation or case differs; roman numerals on both sides; places already reviewed. Tomes IX and X have no second copy.

**What was reviewed: 16,866 places** — stray letters and marks in the text (5,200), neither reading a known word (4,335), second copy reads a known word (4,006), two different known words (1,917), and unknown words the second copy has nothing for (1,408).

**Method.** A crop of each place on the Toronto scan (IIIF, full resolution, the OCR box in red), ten to a montage. Claude Haiku 5.5 read every box first. Its answer was kept when it matched the second copy's reading (5,890), confirmed our reading (3,303), or called a stray letter an ornament or note mark (1,348). Everything else (6,325: other changes, other drops, "can't tell") went to Claude Opus 5.5, which read the box again with all three guesses beside it. Spot checks on the crops: 10/10 Haiku confirmations, 16/16 accepted Haiku changes and drops, 12/12 Opus changes right.

**Result:** 12,779 new entries in `sources/aquinas-st/corrections.json` (10,048 changed readings, 2,731 dropped tokens: pieces of decorated initials, variant marks α β γ, margin notes and running heads that had leaked into the text, editors' sigla, and on leaf 20037 (Ia-IIae q. 2, art. 8) the OCR of show-through on the blank lower half of the page; the 40 such words that weren't disputes were dropped too). Words the dictionary doesn't know in the reader's Summa: 41,805 → 36,372.

`summa.py` now applies a reviewed reading also when the reader's token lost a digit or changed case from the raw OCR ("De0" → "De."), and drops a token judged "not text" whatever the reader made of it.

### Left as read (680)

Opus couldn't give one reading for these: almost all are OCR boxes that run over two lines (a decorated initial with the next line, e.g. DEINDE / Circa) or hold two words ("Heb. IX"); a few crops are only a few pixels high. A word-level fix doesn't fit them; they need the line split again.

| leaf | OCR | why | scan |
|---|---|---|---|
| 24 | `phirsoni-` | box covers two lines (philosophi- / nam haberi) | [page](https://archive.org/details/operaomniaiussui04thom/page/n24/mode/1up) |
| 71 | `Aicitur` | box covers two lines (nulla c / Dicitur) plus initial ornament | [page](https://archive.org/details/operaomniaiussui04thom/page/n71/mode/1up) |
| 84 | `L)` | crop only 6px tall, nothing legible | [page](https://archive.org/details/operaomniaiussui04thom/page/n84/mode/1up) |
| 90 | `eonnee` | box covers two lines (conside / derandum) | [page](https://archive.org/details/operaomniaiussui04thom/page/n90/mode/1up) |
| 106 | `esa` | box covers two lines (esse ub / versale) plus initial ornament | [page](https://archive.org/details/operaomniaiussui04thom/page/n106/mode/1up) |
| 125 | `enm` | box covers two lines (unum / enim) | [page](https://archive.org/details/operaomniaiussui04thom/page/n125/mode/1up) |
| 137 | `b.` | box covers two lines (etc.; e / oculus) | [page](https://archive.org/details/operaomniaiussui04thom/page/n137/mode/1up) |
| 138 | `quo9patet` | box covers two words (quo patet) | [page](https://archive.org/details/operaomniaiussui04thom/page/n138/mode/1up) |
| 184 | `Po.` | box covers initial P, OST conside and next line substantiam | [page](https://archive.org/details/operaomniaiussui04thom/page/n184/mode/1up) |
| 184 | `nabitus` | box covers two lines (in Deo / habitus) plus initial ornament | [page](https://archive.org/details/operaomniaiussui04thom/page/n184/mode/1up) |
| 186 | `III-ge` | box covers two words (III de) | [page](https://archive.org/details/operaomniaiussui04thom/page/n186/mode/1up) |
| 188 | `M.` | box covers two lines (Deus / enim) | [page](https://archive.org/details/operaomniaiussui04thom/page/n188/mode/1up) |
| 217 | `fiendac'secundum` | box covers two words (fiendae secundum) | [page](https://archive.org/details/operaomniaiussui04thom/page/n217/mode/1up) |
| 234 | `t` | box between lines; only a dot/ascender tip visible, no legible letters | [page](https://archive.org/details/operaomniaiussui04thom/page/n234/mode/1up) |
| 234 | `s` | box between lines; only tops of letters visible, unreadable | [page](https://archive.org/details/operaomniaiussui04thom/page/n234/mode/1up) |
| 249 | `om.xri*:` | box covers two words (Rom. XII *) | [page](https://archive.org/details/operaomniaiussui04thom/page/n249/mode/1up) |
| 249 | `per.suam` | box covers two lines (per suam / per suam) | [page](https://archive.org/details/operaomniaiussui04thom/page/n249/mode/1up) |
| 251 | `Zhess.v*:` | box covers two words: Thess IV | [page](https://archive.org/details/operaomniaiussui04thom/page/n251/mode/1up) |
| 258 | `7im.n*,` | box covers two words: Tim II | [page](https://archive.org/details/operaomniaiussui04thom/page/n258/mode/1up) |
| 271 | `th` | box covers two lines (Deus non o / Dionysium) | [page](https://archive.org/details/operaomniaiussui04thom/page/n271/mode/1up) |
| 280 | `Luc.vir` | box covers two words: Luc VII | [page](https://archive.org/details/operaomniaiussui04thom/page/n280/mode/1up) |
| 281 | `Crhan` | box covers two lines incl. initial C (ONSIDERATIS / absolute) | [page](https://archive.org/details/operaomniaiussui04thom/page/n281/mode/1up) |
| 289 | `Di` | box covers two lines (Dici / Op) | [page](https://archive.org/details/operaomniaiussui04thom/page/n289/mode/1up) |
| 289 | `Pt` | box covers two lines (Oportet / praecognoscit) | [page](https://archive.org/details/operaomniaiussui04thom/page/n289/mode/1up) |
| 294 | `r)Praescientia` | box covers two lines (praescientia / stinationis) | [page](https://archive.org/details/operaomniaiussui04thom/page/n294/mode/1up) |
| 296 | `Tm.n` | box covers two words: Tim II | [page](https://archive.org/details/operaomniaiussui04thom/page/n296/mode/1up) |
| 304 | `D-` | box covers two lines incl. initial D (DEINDE / Et ci) | [page](https://archive.org/details/operaomniaiussui04thom/page/n304/mode/1up) |
| 304 | `ibe.` | box covers two lines (liber / natio) | [page](https://archive.org/details/operaomniaiussui04thom/page/n304/mode/1up) |
| 308 | `PRAEI` | box covers two lines (PRAETE / Metaph) | [page](https://archive.org/details/operaomniaiussui04thom/page/n308/mode/1up) |
| 316 | `tacit.` | box covers two lines (Deus / facit) | [page](https://archive.org/details/operaomniaiussui04thom/page/n316/mode/1up) |
| 322 | `beatitudine,` | box covers two lines (nes beatitu / beatitudines) | [page](https://archive.org/details/operaomniaiussui04thom/page/n322/mode/1up) |
| 328 | `Proverb.vm` | box covers two words: Proverb VIII | [page](https://archive.org/details/operaomniaiussui04thom/page/n328/mode/1up) |
| 336 | `D` | box covers two lines incl. initial D (DEINDE / vinis) | [page](https://archive.org/details/operaomniaiussui04thom/page/n336/mode/1up) |
| 336 | `D` | box covers two lines (in De / Dicit) | [page](https://archive.org/details/operaomniaiussui04thom/page/n336/mode/1up) |
| 355 | `hi` | box covers two lines (in Deo si / Pluralitas) | [page](https://archive.org/details/operaomniaiussui04thom/page/n355/mode/1up) |
| 367 | `Ner` | box covers two lines (per / losoph) | [page](https://archive.org/details/operaomniaiussui04thom/page/n367/mode/1up) |
| 369 | `n.` | box covers two lines (non / Dicit) plus ornament | [page](https://archive.org/details/operaomniaiussui04thom/page/n369/mode/1up) |
| 376 | `C.` | box covers two lines incl. initial C (ONSEQUENTER / in) | [page](https://archive.org/details/operaomniaiussui04thom/page/n376/mode/1up) |
| 380 | `go` | box spans initial A edge plus O and in on two lines | [page](https://archive.org/details/operaomniaiussui04thom/page/n380/mode/1up) |
| 416 | `nonest` | box covers two words: non est | [page](https://archive.org/details/operaomniaiussui04thom/page/n416/mode/1up) |
| 426 | `n.` | box spans several words on two lines | [page](https://archive.org/details/operaomniaiussui04thom/page/n426/mode/1up) |
| 434 | `s` | box spans two lines (abs / seu) plus initial ornament | [page](https://archive.org/details/operaomniaiussui04thom/page/n434/mode/1up) |
| 463 | `QD.PRIMUM` | box covers two words: (A)D PRIMUM, plus initial ornament edge | [page](https://archive.org/details/operaomniaiussui04thom/page/n463/mode/1up) |
| 467 | `GoNTR.` | box spans two lines: CONTRA / Trin. * | [page](https://archive.org/details/operaomniaiussui04thom/page/n467/mode/1up) |
| 484 | `N` | box spans two lines (creat / enim) plus initial ornament | [page](https://archive.org/details/operaomniaiussui04thom/page/n484/mode/1up) |
| 510 | `malunrinve-` | box covers two words: malum inve(-) | [page](https://archive.org/details/operaomniaiussui04thom/page/n510/mode/1up) |
| 10018 | `t` | box spans two lines: angeli / 2. | [page](https://archive.org/details/operaomniaiussu05thom/page/n18/mode/1up) |
| 10030 | `IVISd` | box covers several words: IV Physic. * Sed | [page](https://archive.org/details/operaomniaiussu05thom/page/n30/mode/1up) |
| 10038 | `unoloco` | box covers two words: uno loco | [page](https://archive.org/details/operaomniaiussu05thom/page/n38/mode/1up) |
| 10049 | `(rer` | box spans two lines: initial C + ONSIDERAT(IS) / pertinent | [page](https://archive.org/details/operaomniaiussu05thom/page/n49/mode/1up) |
| 10079 | `L` | box spans two lines: DEINDE (decorated initial) and ab | [page](https://archive.org/details/operaomniaiussu05thom/page/n79/mode/1up) |
| 10080 | `iao.` | box spans two lines: cognoscat / Physic | [page](https://archive.org/details/operaomniaiussu05thom/page/n80/mode/1up) |
| 10080 | `Zebr.19:` | box covers Hebr. and numeral I (two words) | [page](https://archive.org/details/operaomniaiussu05thom/page/n80/mode/1up) |
| 10081 | `aco` | box spans two lines: cognoscit (part) / a Deo | [page](https://archive.org/details/operaomniaiussu05thom/page/n81/mode/1up) |
| 10088 | `d.` | box spans two lines and several words (inter omnia / mysterium) | [page](https://archive.org/details/operaomniaiussu05thom/page/n88/mode/1up) |
| 10120 | `Eronec` | box covers two words: Ergo nec | [page](https://archive.org/details/operaomniaiussu05thom/page/n120/mode/1up) |
| 10122 | `s` | crop is a thin strip a few pixels high; nothing legible | [page](https://archive.org/details/operaomniaiussu05thom/page/n122/mode/1up) |
| 10148 | `Reg.v1*:` | box covers two words: Reg. VI | [page](https://archive.org/details/operaomniaiussu05thom/page/n148/mode/1up) |
| 10166 | `u` | box spans two lines: n of Gen. / ha | [page](https://archive.org/details/operaomniaiussu05thom/page/n166/mode/1up) |
| 10187 | `d` | box spans two lines: CONSEQUENTER (decorated initial C) and ornatus | [page](https://archive.org/details/operaomniaiussu05thom/page/n187/mode/1up) |
| 10194 | `n-onPERE` | box covers two words: DE OPERE | [page](https://archive.org/details/operaomniaiussu05thom/page/n194/mode/1up) |
| 10194 | `SEXTALDII` | box covers two words: SEXTAE DIEI (S partly cut) | [page](https://archive.org/details/operaomniaiussu05thom/page/n194/mode/1up) |
| 10197 | `Dp.*,` | box covers two words: Philip. II | [page](https://archive.org/details/operaomniaiussu05thom/page/n197/mode/1up) |
| 10199 | `I` | box spans two lines: DEINDE (decorated initial D) and in co(mmuni) | [page](https://archive.org/details/operaomniaiussu05thom/page/n199/mode/1up) |
| 10243 | `uie-` | only tops/dots of a cut-off line visible | [page](https://archive.org/details/operaomniaiussu05thom/page/n243/mode/1up) |
| 10289 | `Ln` | box spans two lines plus initial: cad / s generis | [page](https://archive.org/details/operaomniaiussu05thom/page/n289/mode/1up) |
| 10289 | `urta.` | only dots of a cut-off line visible | [page](https://archive.org/details/operaomniaiussu05thom/page/n289/mode/1up) |
| 10290 | `77t..1` | covers two words: Tit. and numeral I | [page](https://archive.org/details/operaomniaiussu05thom/page/n290/mode/1up) |
| 10303 | `D6` | box spans two lines: initial D + EINDE and Circa | [page](https://archive.org/details/operaomniaiussu05thom/page/n303/mode/1up) |
| 10317 | `Dz` | box spans two lines: initial D + EIN and Et | [page](https://archive.org/details/operaomniaiussu05thom/page/n317/mode/1up) |
| 10319 | `c` | only tops of a cut-off line visible | [page](https://archive.org/details/operaomniaiussu05thom/page/n319/mode/1up) |
| 10323 | `r` | box spans two lines: initial C + ONSEQU and animae | [page](https://archive.org/details/operaomniaiussu05thom/page/n323/mode/1up) |
| 10346 | `t` | sliver at cut-off edge, nothing legible | [page](https://archive.org/details/operaomniaiussu05thom/page/n346/mode/1up) |
| 10388 | `sensam.` | box covers two lines: sensum / ret | [page](https://archive.org/details/operaomniaiussu05thom/page/n388/mode/1up) |
| 10402 | `ino.` | two words: in eo | [page](https://archive.org/details/operaomniaiussu05thom/page/n402/mode/1up) |
| 10424 | `ee` | box covers two lines: esse / de | [page](https://archive.org/details/operaomniaiussu05thom/page/n424/mode/1up) |
| 10424 | `t` | box covers two lines: de / Dei | [page](https://archive.org/details/operaomniaiussu05thom/page/n424/mode/1up) |
| 10456 | `Diit` | box straddles two lines: Dicit / top of super | [page](https://archive.org/details/operaomniaiussu05thom/page/n456/mode/1up) |
| 10456 | `bin` | box straddles two lines: in / top of rius; also clips initial | [page](https://archive.org/details/operaomniaiussu05thom/page/n456/mode/1up) |
| 10456 | `Grego-` | box straddles two lines: Grego / top of Iob | [page](https://archive.org/details/operaomniaiussu05thom/page/n456/mode/1up) |
| 10460 | `L` | box covers initial D + EIN (of DEINDE) and also qui on next line | [page](https://archive.org/details/operaomniaiussu05thom/page/n460/mode/1up) |
| 10545 | `wbon` | box spans two lines (hom / bus) plus part of initial | [page](https://archive.org/details/operaomniaiussu05thom/page/n545/mode/1up) |
| 10545 | `er` | box spans two lines (VI above, timere below) | [page](https://archive.org/details/operaomniaiussu05thom/page/n545/mode/1up) |
| 10581 | `r` | box spans two lines (posuit / ati of peccati) | [page](https://archive.org/details/operaomniaiussu05thom/page/n581/mode/1up) |
| 20029 | `sV` | box covers two-line marginal note plus V of text | [page](https://archive.org/details/operaomniaiussui06thom/page/n29/mode/1up) |
| 20034 | `oa` | box spans two lines (beat / stat) plus part of initial | [page](https://archive.org/details/operaomniaiussui06thom/page/n34/mode/1up) |
| 20037 | `bs` | box spans two lines (quod / patur) | [page](https://archive.org/details/operaomniaiussui06thom/page/n37/mode/1up) |
| 20037 | `s` | box spans two lines (ipse / num of bonum) | [page](https://archive.org/details/operaomniaiussui06thom/page/n37/mode/1up) |
| 20038 | `Ds` | box covers decorated initial D with DEINDE and et on two lines | [page](https://archive.org/details/operaomniaiussui06thom/page/n38/mode/1up) |
| 20074 | `S.` | box covers decorated initial A plus fragments of three lines (co/Si/ita) | [page](https://archive.org/details/operaomniaiussui06thom/page/n74/mode/1up) |
| 20080 | `D` | box covers DEINDE (decorated initial D) and luntar of next line | [page](https://archive.org/details/operaomniaiussui06thom/page/n80/mode/1up) |
| 20095 | `D` | box covers DEINDE (decorated initial D) and luntas of next line | [page](https://archive.org/details/operaomniaiussui06thom/page/n95/mode/1up) |
| 20110 | `C.` | box covers CONSEQUENTER (initial C) and voluntatis on two lines | [page](https://archive.org/details/operaomniaiussui06thom/page/n110/mode/1up) |
| 20113 | `jipsa.contem-.` | box covers two words: ipsa contem- | [page](https://archive.org/details/operaomniaiussui06thom/page/n113/mode/1up) |
| 20117 | `D-` | box covers DEINDE (initial D) and Et ci of next line | [page](https://archive.org/details/operaomniaiussui06thom/page/n117/mode/1up) |
| 20143 | `ih` | box spans two lines (et / r rebus) plus ornament | [page](https://archive.org/details/operaomniaiussui06thom/page/n143/mode/1up) |
| 20150 | `P` | box covers prout plus part of supradictis * on next line | [page](https://archive.org/details/operaomniaiussui06thom/page/n150/mode/1up) |
| 20180 | `Sed'et` | box covers two words: Sed et | [page](https://archive.org/details/operaomniaiussui06thom/page/n180/mode/1up) |
| 20180 | `ranstue,` | box covers transmutatio plus part of et rationem on next line | [page](https://archive.org/details/operaomniaiussui06thom/page/n180/mode/1up) |
| 20187 | `eonirp` | box covers decorated initial and parts of three lines | [page](https://archive.org/details/operaomniaiussui06thom/page/n187/mode/1up) |
| 20200 | `ree` | box covers two lines (CONSEQUENTER / omnibus) incl. decorated initial | [page](https://archive.org/details/operaomniaiussui06thom/page/n200/mode/1up) |
| 20201 | `ro` | box covers two lines (amor/passio) plus decorated initial | [page](https://archive.org/details/operaomniaiussui06thom/page/n201/mode/1up) |
| 20201 | `eepesi.` | box covers two lines (passio/quaedam) plus decorated initial | [page](https://archive.org/details/operaomniaiussui06thom/page/n201/mode/1up) |
| 20204 | `D` | box covers two lines (DEINDE / Et) incl. initial D | [page](https://archive.org/details/operaomniaiussui06thom/page/n204/mode/1up) |
| 20205 | `eenoNiEA` | box covers two lines (gnitum / RESPONDEO) | [page](https://archive.org/details/operaomniaiussui06thom/page/n205/mode/1up) |
| 20206 | `sii-` | box covers two lines (quia / simili) | [page](https://archive.org/details/operaomniaiussui06thom/page/n206/mode/1up) |
| 20211 | `IXEic.` | box covers two words (IX Ethic) | [page](https://archive.org/details/operaomniaiussui06thom/page/n211/mode/1up) |
| 20211 | `converso-Nult` | box covers two words (converso vult) | [page](https://archive.org/details/operaomniaiussui06thom/page/n211/mode/1up) |
| 20211 | `ettértio-modo` | box covers three words (et tertio modo) | [page](https://archive.org/details/operaomniaiussui06thom/page/n211/mode/1up) |
| 20223 | `dgencupiscentiae` | box covers two lines (concupiscentiae / SED CONTRA) | [page](https://archive.org/details/operaomniaiussui06thom/page/n223/mode/1up) |
| 20274 | `brisi` | box covers two lines (tristitia / nesti) plus decorated initial | [page](https://archive.org/details/operaomniaiussui06thom/page/n274/mode/1up) |
| 20277 | `C.` | box covers two lines (CONSEQUENTER / nibus irascibilis) incl. initial C | [page](https://archive.org/details/operaomniaiussui06thom/page/n277/mode/1up) |
| 20288 | `sC-in` | box covers two-line marginal note plus text word in | [page](https://archive.org/details/operaomniaiussui06thom/page/n288/mode/1up) |
| 20300 | `sunt-au-` | two words: sunt au- | [page](https://archive.org/details/operaomniaiussui06thom/page/n300/mode/1up) |
| 20310 | `Da` | box covers ornament plus parts of two lines (Da / tres) | [page](https://archive.org/details/operaomniaiussui06thom/page/n310/mode/1up) |
| 20316 | `SuVI` | box covers margin note plus VII of text | [page](https://archive.org/details/operaomniaiussui06thom/page/n316/mode/1up) |
| 20343 | `uX` | box covers margin note plus X of text | [page](https://archive.org/details/operaomniaiussui06thom/page/n343/mode/1up) |
| 20349 | `d` | box covers ornament and two lines (enim inest / operationes) | [page](https://archive.org/details/operaomniaiussui06thom/page/n349/mode/1up) |
| 20353 | `OD-PRIMUM` | two words: (A)D PRIMUM with decorated initial | [page](https://archive.org/details/operaomniaiussui06thom/page/n353/mode/1up) |
| 20380 | `d` | box covers ornament and two lines (prud / bene) | [page](https://archive.org/details/operaomniaiussui06thom/page/n380/mode/1up) |
| 20386 | `humana.est` | two words: humana est | [page](https://archive.org/details/operaomniaiussui06thom/page/n386/mode/1up) |
| 20386 | `et.cd-` | two words: et ca- (plus margin note edge) | [page](https://archive.org/details/operaomniaiussui06thom/page/n386/mode/1up) |
| 20392 | `w` | box covers ornament and two lines (vir / est) | [page](https://archive.org/details/operaomniaiussui06thom/page/n392/mode/1up) |
| 20402 | `dictumest.` | two words: dictum est (box also touches line above) | [page](https://archive.org/details/operaomniaiussui06thom/page/n402/mode/1up) |
| 20407 | `Moral.4:.In` | two words: Moral. In | [page](https://archive.org/details/operaomniaiussui06thom/page/n407/mode/1up) |
| 20408 | `h` | box covers two lines (gnum / Ergo) | [page](https://archive.org/details/operaomniaiussui06thom/page/n408/mode/1up) |
| 20428 | `libro'd?` | two words: libro de | [page](https://archive.org/details/operaomniaiussui06thom/page/n428/mode/1up) |
| 20446 | `emoi.` | box covers ornament and two lines (morales / proprio) | [page](https://archive.org/details/operaomniaiussui06thom/page/n446/mode/1up) |
| 20463 | `XIVde` | box covers two words: XIV de | [page](https://archive.org/details/operaomniaiussui06thom/page/n463/mode/1up) |
| 20465 | `quantam.ad` | box covers two words: quantum ad | [page](https://archive.org/details/operaomniaiussui06thom/page/n465/mode/1up) |
| 20465 | `tuus..pelit.a.` | box covers three words: tuus petit a | [page](https://archive.org/details/operaomniaiussui06thom/page/n465/mode/1up) |
| 20466 | `piadinn.` | box covers two lines (contra igno- / pietatem; con-) | [page](https://archive.org/details/operaomniaiussui06thom/page/n466/mode/1up) |
| 20466 | `r.` | box covers two lines: potest / aliquis | [page](https://archive.org/details/operaomniaiussui06thom/page/n466/mode/1up) |
| 20466 | `Moral.S` | box covers two lines: potest / Moral. | [page](https://archive.org/details/operaomniaiussui06thom/page/n466/mode/1up) |
| 20466 | `immolamus` | box covers two words: immolamus ne | [page](https://archive.org/details/operaomniaiussui06thom/page/n466/mode/1up) |
| 20470 | `sapientia4et` | box covers two words: sapientia et | [page](https://archive.org/details/operaomniaiussui06thom/page/n470/mode/1up) |
| 30041 | `Mich.vir` | box covers two words: Mich. VII | [page](https://archive.org/details/operaomniaiussui07thom/page/n41/mode/1up) |
| 30046 | `Nins.` | box covers parts of two lines (in se- / tale) plus decorated initial | [page](https://archive.org/details/operaomniaiussui07thom/page/n46/mode/1up) |
| 30048 | `à` | crop only 6px tall; only a sliver of what looks like an ornament visible | [page](https://archive.org/details/operaomniaiussui07thom/page/n48/mode/1up) |
| 30049 | `p.` | box covers two lines (pe / in) plus part of decorated initial | [page](https://archive.org/details/operaomniaiussui07thom/page/n49/mode/1up) |
| 30070 | `20m.vi:` | box covers two words: Rom. VII | [page](https://archive.org/details/operaomniaiussui07thom/page/n70/mode/1up) |
| 30073 | `Gen.iv` | box covers two words: Gen. IV | [page](https://archive.org/details/operaomniaiussui07thom/page/n73/mode/1up) |
| 30074 | `rdm` | box covers two lines: cupisc(entia) / secundum | [page](https://archive.org/details/operaomniaiussui07thom/page/n74/mode/1up) |
| 30079 | `D` | box covers two lines: decorated D+EINDE / quae | [page](https://archive.org/details/operaomniaiussui07thom/page/n79/mode/1up) |
| 30084 | `D` | box covers two lines: decorated D+EINDE / bus | [page](https://archive.org/details/operaomniaiussui07thom/page/n84/mode/1up) |
| 30084 | `7)Deussit` | box covers two words: Deus sit | [page](https://archive.org/details/operaomniaiussui07thom/page/n84/mode/1up) |
| 30095 | `ducntui` | box covers two lines: primum p / traducatur | [page](https://archive.org/details/operaomniaiussui07thom/page/n95/mode/1up) |
| 30100 | `est.a` | box covers two words (est a) and parts of adjacent lines | [page](https://archive.org/details/operaomniaiussui07thom/page/n100/mode/1up) |
| 30102 | `t` | box covers two lines (ginalis / de Concepto) plus initial edge | [page](https://archive.org/details/operaomniaiussui07thom/page/n102/mode/1up) |
| 30105 | `t` | box covers two lines: praeter / Ergo p | [page](https://archive.org/details/operaomniaiussui07thom/page/n105/mode/1up) |
| 30108 | `D` | box covers two lines: decorated D+EINDE / nalis | [page](https://archive.org/details/operaomniaiussui07thom/page/n108/mode/1up) |
| 30109 | `dex.` | box covers decorated initial A plus parts of lines (ti, quantu) | [page](https://archive.org/details/operaomniaiussui07thom/page/n109/mode/1up) |
| 30134 | `p` | box covers two lines: RESPONDEO / est, peccatu | [page](https://archive.org/details/operaomniaiussui07thom/page/n134/mode/1up) |
| 30134 | `n.` | box covers two lines: est, peccat / inquantum | [page](https://archive.org/details/operaomniaiussui07thom/page/n134/mode/1up) |
| 30137 | `Psalmotxxm:` | box covers two words: Psalmo LXXII | [page](https://archive.org/details/operaomniaiussui07thom/page/n137/mode/1up) |
| 30157 | `Ce` | box covers two lines: decorated C+ONSEQUENTER / exterioribus | [page](https://archive.org/details/operaomniaiussui07thom/page/n157/mode/1up) |
| 30159 | `Jenim` | box covers two lines: cuius / enim, plus initial edge | [page](https://archive.org/details/operaomniaiussui07thom/page/n159/mode/1up) |
| 30159 | `Rom.u` | box covers two words: Rom. II | [page](https://archive.org/details/operaomniaiussui07thom/page/n159/mode/1up) |
| 30160 | `Ro` | box spans two lines: hoc / pro | [page](https://archive.org/details/operaomniaiussui07thom/page/n160/mode/1up) |
| 30164 | `t` | box spans two lines: tio / uam | [page](https://archive.org/details/operaomniaiussui07thom/page/n164/mode/1up) |
| 30165 | `intrabilis` | box covers two words: intrabitis in | [page](https://archive.org/details/operaomniaiussui07thom/page/n165/mode/1up) |
| 30167 | `Di` | box covers decorated initial D plus EIN/Et on two lines (DEINDE / Et) | [page](https://archive.org/details/operaomniaiussui07thom/page/n167/mode/1up) |
| 30170 | `bies` | box covers part of decorated initial and parts of two lines (lex / exi) | [page](https://archive.org/details/operaomniaiussui07thom/page/n170/mode/1up) |
| 30176 | `Dz` | box covers decorated initial D plus EIN/Et on two lines (DEINDE / Et) | [page](https://archive.org/details/operaomniaiussui07thom/page/n176/mode/1up) |
| 30181 | `w` | box covers part of decorated initial and two lines (lex / leri) | [page](https://archive.org/details/operaomniaiussui07thom/page/n181/mode/1up) |
| 30182 | `nominibus.` | box covers several words on two lines (non fuerit / hominibus) | [page](https://archive.org/details/operaomniaiussui07thom/page/n182/mode/1up) |
| 30182 | `ddeo` | box spans two lines (ideo / quam) | [page](https://archive.org/details/operaomniaiussui07thom/page/n182/mode/1up) |
| 30182 | `Ehic.9,` | box covers two words (Ethic ad) | [page](https://archive.org/details/operaomniaiussui07thom/page/n182/mode/1up) |
| 30192 | `7im.15,` | box covers two words (Tim. I) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30192 | `D` | box spans two lines (superi / contin) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30192 | `D` | box spans two lines (m / do) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30192 | `sunt.dex,` | box covers two words (sunt lex) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30192 | `Idicit.` | box covers two words (II dicit) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30192 | `&l` | box covers two words (et a) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30192 | `simpliciteabsolutus..—` | box covers two words (simpliciter absolutus) | [page](https://archive.org/details/operaomniaiussui07thom/page/n192/mode/1up) |
| 30203 | `Ga/.u:` | box covers two words (Gal. III) | [page](https://archive.org/details/operaomniaiussui07thom/page/n203/mode/1up) |
| 30208 | `aere-` | box spans two lines (caere- / tinere) | [page](https://archive.org/details/operaomniaiussui07thom/page/n208/mode/1up) |
| 30210 | `Nreete` | box covers part of decorated initial and two lines (praeter / nialia) | [page](https://archive.org/details/operaomniaiussui07thom/page/n210/mode/1up) |
| 30211 | `ia` | box covers part of decorated initial and two lines (aliqu / lege) | [page](https://archive.org/details/operaomniaiussui07thom/page/n211/mode/1up) |
| 30212 | `raieun` | box covers part of decorated initial and several words on multiple lines | [page](https://archive.org/details/operaomniaiussui07thom/page/n212/mode/1up) |
| 30216 | `rnam` | box spans two lines (prima / beta mark + edit) | [page](https://archive.org/details/operaomniaiussui07thom/page/n216/mode/1up) |
| 30216 | `Deóad` | box covers two words (Deo ad) | [page](https://archive.org/details/operaomniaiussui07thom/page/n216/mode/1up) |
| 30218 | `Zim.1` | box covers two words (Tim. I) | [page](https://archive.org/details/operaomniaiussui07thom/page/n218/mode/1up) |
| 30221 | `Eepra` | box spans two lines (repugnans / am corde) | [page](https://archive.org/details/operaomniaiussui07thom/page/n221/mode/1up) |
| 30230 | `pergius` | box covers two words per eius | [page](https://archive.org/details/operaomniaiussui07thom/page/n230/mode/1up) |
| 30231 | `r` | box spans two lines (tum / quaedam) | [page](https://archive.org/details/operaomniaiussui07thom/page/n231/mode/1up) |
| 30233 | `vel.ex` | box covers two words vel ex | [page](https://archive.org/details/operaomniaiussui07thom/page/n233/mode/1up) |
| 30236 | `IX` | box covers decorated initial D with EINDE and part of next line nialium (two lines) | [page](https://archive.org/details/operaomniaiussui07thom/page/n236/mode/1up) |
| 30247 | `I.ad` | box covers two words I ad | [page](https://archive.org/details/operaomniaiussui07thom/page/n247/mode/1up) |
| 30247 | `Zim.1v` | box covers two words Tim. IV | [page](https://archive.org/details/operaomniaiussui07thom/page/n247/mode/1up) |
| 30252 | `b.vn,` | box covers two words Heb. VII | [page](https://archive.org/details/operaomniaiussui07thom/page/n252/mode/1up) |
| 30254 | `vero.wi-` | box covers two words vero vi- | [page](https://archive.org/details/operaomniaiussui07thom/page/n254/mode/1up) |
| 30255 | `Gen.ix` | box covers two words Gen. IX | [page](https://archive.org/details/operaomniaiussui07thom/page/n255/mode/1up) |
| 30266 | `No` | box covers part of decorated initial A and two lines (ratio / sistat) | [page](https://archive.org/details/operaomniaiussui07thom/page/n266/mode/1up) |
| 30268 | `Heb.ix` | box covers two words Heb. IX | [page](https://archive.org/details/operaomniaiussui07thom/page/n268/mode/1up) |
| 30268 | `Mdi` | box covers two words in footnote (Iudaei, iam) | [page](https://archive.org/details/operaomniaiussui07thom/page/n268/mode/1up) |
| 30271 | `ded` | box spans two lines (opti- / Sed) | [page](https://archive.org/details/operaomniaiussui07thom/page/n271/mode/1up) |
| 30273 | `cum.0..Sic` | box covers three words cum eo. Sic | [page](https://archive.org/details/operaomniaiussui07thom/page/n273/mode/1up) |
| 30277 | `pp.` | box spans two footnote lines (proposuit / nisi... ex) | [page](https://archive.org/details/operaomniaiussui07thom/page/n277/mode/1up) |
| 30282 | `R07m.15:` | box covers two words Rom. I | [page](https://archive.org/details/operaomniaiussui07thom/page/n282/mode/1up) |
| 30283 | `Rom.u` | box covers two words Rom. II | [page](https://archive.org/details/operaomniaiussui07thom/page/n283/mode/1up) |
| 30283 | `N` | crop only 6 px high, nothing readable | [page](https://archive.org/details/operaomniaiussui07thom/page/n283/mode/1up) |
| 30287 | `.abstinet...non` | box covers two words abstinet, non and edge of line above | [page](https://archive.org/details/operaomniaiussui07thom/page/n287/mode/1up) |
| 30287 | `dicitar.animum` | box covers two words dicitur animum | [page](https://archive.org/details/operaomniaiussui07thom/page/n287/mode/1up) |
| 30287 | `Gal.N` | box covers two words Gal. V | [page](https://archive.org/details/operaomniaiussui07thom/page/n287/mode/1up) |
| 30288 | `intrat.án.` | box covers two words intrat in | [page](https://archive.org/details/operaomniaiussui07thom/page/n288/mode/1up) |
| 30289 | `Rom.m` | box covers two words Rom. III | [page](https://archive.org/details/operaomniaiussui07thom/page/n289/mode/1up) |
| 30290 | `d` | box spans two lines (veri / Chrysosto) plus decorated initial | [page](https://archive.org/details/operaomniaiussui07thom/page/n290/mode/1up) |
| 30291 | `ANex` | box covers decorated initial A, D and lex on two lines | [page](https://archive.org/details/operaomniaiussui07thom/page/n291/mode/1up) |
| 30292 | `Matth.yus` | box covers two words Matth. VII | [page](https://archive.org/details/operaomniaiussui07thom/page/n292/mode/1up) |
| 30295 | `quod.407o` | box covers two words quod homo | [page](https://archive.org/details/operaomniaiussui07thom/page/n295/mode/1up) |
| 30317 | `DEGIMUM.` | box covers two words DECIMUM SIC | [page](https://archive.org/details/operaomniaiussui07thom/page/n317/mode/1up) |
| 30317 | `Rom.v,` | box covers two words Rom v | [page](https://archive.org/details/operaomniaiussui07thom/page/n317/mode/1up) |
| 30325 | `Rom.v` | box covers two words Rom IV | [page](https://archive.org/details/operaomniaiussui07thom/page/n325/mode/1up) |
| 30328 | `Dan.1` | box covers two words Dan I | [page](https://archive.org/details/operaomniaiussui07thom/page/n328/mode/1up) |
| 30330 | `Nd` | box covers two lines (gratia / gratum) and part of initial | [page](https://archive.org/details/operaomniaiussui07thom/page/n330/mode/1up) |
| 30333 | `QD.TERTIUM` | box covers D (of AD) and TERTIUM, two words | [page](https://archive.org/details/operaomniaiussui07thom/page/n333/mode/1up) |
| 30336 | `motus.lIi-` | box covers two words motus li- | [page](https://archive.org/details/operaomniaiussui07thom/page/n336/mode/1up) |
| 30352 | `Déses` | box covers two lines (DEINDE / effectus) incl. decorated initial D | [page](https://archive.org/details/operaomniaiussui07thom/page/n352/mode/1up) |
| 40053 | `pe` | box spans two lines: particularibus plus lower half of sunt line above | [page](https://archive.org/details/operaomniaiussui08thom/page/n53/mode/1up) |
| 40055 | `eidonndum` | box covers two lines (IRCA virtutes / Circa considerandum) incl. initial C | [page](https://archive.org/details/operaomniaiussui08thom/page/n55/mode/1up) |
| 40060 | `epotest` | box spans two lines: potest plus lower half of condividitur line | [page](https://archive.org/details/operaomniaiussui08thom/page/n60/mode/1up) |
| 40068 | `Gal.i*.` | box covers two words Gal IV | [page](https://archive.org/details/operaomniaiussui08thom/page/n68/mode/1up) |
| 40074 | `Hanc.munc` | box covers two words Hanc nunc | [page](https://archive.org/details/operaomniaiussui08thom/page/n74/mode/1up) |
| 40086 | `brato` | box covers two lines (ratio / diminuat) and part of initial | [page](https://archive.org/details/operaomniaiussui08thom/page/n86/mode/1up) |
| 40092 | `s` | box covers two lines (imperatur / ut ad finem) | [page](https://archive.org/details/operaomniaiussui08thom/page/n92/mode/1up) |
| 40092 | `p` | box spans two lines: voluntate plus lower half of Praed line | [page](https://archive.org/details/operaomniaiussui08thom/page/n92/mode/1up) |
| 40094 | `w` | box covers two lines (caritas / que) and part of initial | [page](https://archive.org/details/operaomniaiussui08thom/page/n94/mode/1up) |
| 40100 | `intellectuales:a` | box covers two words (intellectuales a) and part of line above | [page](https://archive.org/details/operaomniaiussui08thom/page/n100/mode/1up) |
| 40109 | `D` | box covers two lines (DEINDE / Et circa) incl. decorated initial D | [page](https://archive.org/details/operaomniaiussui08thom/page/n109/mode/1up) |
| 40113 | `m` | box covers two lines (impurum / redditur) | [page](https://archive.org/details/operaomniaiussui08thom/page/n113/mode/1up) |
| 40117 | `emnt.` | box covers two lines (omnibus / 2. PRAETEREA) | [page](https://archive.org/details/operaomniaiussui08thom/page/n117/mode/1up) |
| 40117 | `b.` | box covers two lines (PRAETEREA part / pertinent) | [page](https://archive.org/details/operaomniaiussui08thom/page/n117/mode/1up) |
| 40118 | `on` | box covers two lines (non / tem) | [page](https://archive.org/details/operaomniaiussui08thom/page/n118/mode/1up) |
| 40118 | `c` | box covers two lines (iam / im *) | [page](https://archive.org/details/operaomniaiussui08thom/page/n118/mode/1up) |
| 40122 | `DZzw` | box covers two lines (DEINDE / Et circa) incl. decorated initial D | [page](https://archive.org/details/operaomniaiussui08thom/page/n122/mode/1up) |
| 40128 | `Zm.15:` | box covers two words Tim I | [page](https://archive.org/details/operaomniaiussui08thom/page/n128/mode/1up) |
| 40139 | `Zim.v:` | box covers Tim. VI * (more than one word) | [page](https://archive.org/details/operaomniaiussui08thom/page/n139/mode/1up) |
| 40145 | `Do` | box covers two lines (DEINDE / Circa) incl. initial D | [page](https://archive.org/details/operaomniaiussui08thom/page/n145/mode/1up) |
| 40146 | `nr` | box spans two lines (emendare / sunt) | [page](https://archive.org/details/operaomniaiussui08thom/page/n146/mode/1up) |
| 40151 | `QD.PRIMUM` | box covers two words (A)D PRIMUM with initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n151/mode/1up) |
| 40151 | `ss` | box spans two lines plus initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n151/mode/1up) |
| 40165 | `—SEP.coNTRA` | box covers two words SED CONTRA | [page](https://archive.org/details/operaomniaiussui08thom/page/n165/mode/1up) |
| 40173 | `r` | box spans two lines (animi / quidam) | [page](https://archive.org/details/operaomniaiussui08thom/page/n173/mode/1up) |
| 40175 | `pbes` | box spans two lines (spes / enim) plus initial | [page](https://archive.org/details/operaomniaiussui08thom/page/n175/mode/1up) |
| 40181 | `dhctis` | box spans two lines (aliquis / vult) | [page](https://archive.org/details/operaomniaiussui08thom/page/n181/mode/1up) |
| 40182 | `D` | box spans two lines (DEINDE / Et ci) with initial D | [page](https://archive.org/details/operaomniaiussui08thom/page/n182/mode/1up) |
| 40191 | `Aom.` | box covers Rom. V (two words) | [page](https://archive.org/details/operaomniaiussui08thom/page/n191/mode/1up) |
| 40191 | `en.` | box spans two lines (m. V * / habetur) | [page](https://archive.org/details/operaomniaiussui08thom/page/n191/mode/1up) |
| 40197 | `faquod` | box spans two lines (D DU / quod) plus initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n197/mode/1up) |
| 40199 | `D-` | box spans two lines (DEINDE / Et pr) with initial D | [page](https://archive.org/details/operaomniaiussui08thom/page/n199/mode/1up) |
| 40202 | `Cor.u` | box covers Cor. II (two words) | [page](https://archive.org/details/operaomniaiussui08thom/page/n202/mode/1up) |
| 40204 | `Dg` | box spans two lines (DEINDE / Et) with initial D | [page](https://archive.org/details/operaomniaiussui08thom/page/n204/mode/1up) |
| 40211 | `(pu` | box spans two lines (CONSEQUENTER / Et primo) with initial C | [page](https://archive.org/details/operaomniaiussui08thom/page/n211/mode/1up) |
| 40211 | `Dpp.m*:` | box covers Philipp. III (two words) | [page](https://archive.org/details/operaomniaiussui08thom/page/n211/mode/1up) |
| 40212 | `ditiin` | box spans two lines (nesti, se / diligimus) | [page](https://archive.org/details/operaomniaiussui08thom/page/n212/mode/1up) |
| 40216 | `virtaden` | box spans two lines (virtuosa / tes) | [page](https://archive.org/details/operaomniaiussui08thom/page/n216/mode/1up) |
| 40244 | `quo.non.` | two words: quo non | [page](https://archive.org/details/operaomniaiussui08thom/page/n244/mode/1up) |
| 40244 | `remariste` | box spans two lines: remanere / tum | [page](https://archive.org/details/operaomniaiussui08thom/page/n244/mode/1up) |
| 40245 | `D` | two lines: DEINDE (decorated initial D) / tis | [page](https://archive.org/details/operaomniaiussui08thom/page/n245/mode/1up) |
| 40250 | `dor.` | two lines: non / con | [page](https://archive.org/details/operaomniaiussui08thom/page/n250/mode/1up) |
| 40253 | `L` | crop only 6px tall, unreadable | [page](https://archive.org/details/operaomniaiussui08thom/page/n253/mode/1up) |
| 40254 | `commintcm` | two words (communicant cum) and part of next line | [page](https://archive.org/details/operaomniaiussui08thom/page/n254/mode/1up) |
| 40254 | `x` | two lines: caritate / 2. PRAE | [page](https://archive.org/details/operaomniaiussui08thom/page/n254/mode/1up) |
| 40258 | `Deu` | two lines (Deus / proxim) plus initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n258/mode/1up) |
| 40262 | `reini` | box spans two lines (I de / aeque diligendi) plus initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n262/mode/1up) |
| 40263 | `iliesthenitudinem` | two words: scilicet beatitudinem | [page](https://archive.org/details/operaomniaiussui08thom/page/n263/mode/1up) |
| 40263 | `sieies.` | two lines of variant apparatus: aliquos / alii non | [page](https://archive.org/details/operaomniaiussui08thom/page/n263/mode/1up) |
| 40266 | `m` | two lines (homo / filium) plus initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n266/mode/1up) |
| 40273 | `quod.ei` | two words: quod ei | [page](https://archive.org/details/operaomniaiussui08thom/page/n273/mode/1up) |
| 40275 | `pecca` | two lines: peccatum / lectu. Er | [page](https://archive.org/details/operaomniaiussui08thom/page/n275/mode/1up) |
| 40279 | `207.1x:` | two words: Rom. IX | [page](https://archive.org/details/operaomniaiussui08thom/page/n279/mode/1up) |
| 40284 | `ue` | two lines: DEINDE (decorated initial D) / Et ci | [page](https://archive.org/details/operaomniaiussui08thom/page/n284/mode/1up) |
| 40297 | `DZ` | two lines: DEINDE (decorated initial D) / Et | [page](https://archive.org/details/operaomniaiussui08thom/page/n297/mode/1up) |
| 40308 | `iua` | two lines: eleemosyna / Eleemosyna plus initial ornament | [page](https://archive.org/details/operaomniaiussui08thom/page/n308/mode/1up) |
| 40316 | `Ao7m.,` | two words: Rom. III | [page](https://archive.org/details/operaomniaiussui08thom/page/n316/mode/1up) |
| 40325 | `Nullam` | two lines: non om / Nullum | [page](https://archive.org/details/operaomniaiussui08thom/page/n325/mode/1up) |
| 40338 | `D` | box covers decorated initial D of DEINDE and Et on next line; two lines | [page](https://archive.org/details/operaomniaiussui08thom/page/n338/mode/1up) |
| 40338 | `II.RAet.` | two words: II Rhet | [page](https://archive.org/details/operaomniaiussui08thom/page/n338/mode/1up) |
| 40342 | `bAvyt` | crop is a 9px strip, nothing legible | [page](https://archive.org/details/operaomniaiussui08thom/page/n342/mode/1up) |
| 40348 | `D` | decorated initial D plus oppo on next line; two lines | [page](https://archive.org/details/operaomniaiussui08thom/page/n348/mode/1up) |
| 40360 | `D` | decorated initial D plus Et on next line; two lines | [page](https://archive.org/details/operaomniaiussui08thom/page/n360/mode/1up) |
| 40368 | `D` | decorated initial D plus Et on next line; two lines | [page](https://archive.org/details/operaomniaiussui08thom/page/n368/mode/1up) |
| 40375 | `axa` | 9px strip, box on edge of what looks like ornament; illegible | [page](https://archive.org/details/operaomniaiussui08thom/page/n375/mode/1up) |
| 40379 | `IqREsPoNDEO` | box covers margin note plus RESPONDEO; more than one word | [page](https://archive.org/details/operaomniaiussui08thom/page/n379/mode/1up) |
| 40389 | `Tad` | two words: I ad | [page](https://archive.org/details/operaomniaiussui08thom/page/n389/mode/1up) |
| 40390 | `r` | box spans decorated initial and three lines of text | [page](https://archive.org/details/operaomniaiussui08thom/page/n390/mode/1up) |
| 40390 | `r5.7n` | box covers I * In; more than one word | [page](https://archive.org/details/operaomniaiussui08thom/page/n390/mode/1up) |
| 40393 | `idem..quod` | two words: idem quod (box also touches initial) | [page](https://archive.org/details/operaomniaiussui08thom/page/n393/mode/1up) |
| 40393 | `perveniena` | box spans two lines: PRAETEREA line and perveniendi | [page](https://archive.org/details/operaomniaiussui08thom/page/n393/mode/1up) |
| 40400 | `T` | box spans comma of ratione and left stroke of v of virtutibus; two lines, fragment only | [page](https://archive.org/details/operaomniaiussui08thom/page/n400/mode/1up) |
| 40402 | `praestitutum...Ad` | two words: praestitutum Ad | [page](https://archive.org/details/operaomniaiussui08thom/page/n402/mode/1up) |
| 40415 | `mez!figuras.` | box spans two words in two columns: me- and figuras | [page](https://archive.org/details/operaomniaiussui08thom/page/n415/mode/1up) |
| 40418 | `M` | box spans two lines (Subiectum, eius) plus decorated initial | [page](https://archive.org/details/operaomniaiussui08thom/page/n418/mode/1up) |
| 40419 | `z,et.ex` | two words: et ex (plus variant mark alpha) | [page](https://archive.org/details/operaomniaiussui08thom/page/n419/mode/1up) |
| 40426 | `1DSi` | 18px strip, only tops of letters visible | [page](https://archive.org/details/operaomniaiussui08thom/page/n426/mode/1up) |
| 40431 | `ee` | thin strip, only tops/dots of letters visible | [page](https://archive.org/details/operaomniaiussui08thom/page/n431/mode/1up) |
| 40435 | `Da` | box spans two lines (DEINDE / prudentiae, decorated initial D) | [page](https://archive.org/details/operaomniaiussui08thom/page/n435/mode/1up) |
| 40440 | `etin` | two words: et in | [page](https://archive.org/details/operaomniaiussui08thom/page/n440/mode/1up) |
| 40443 | `D` | two lines: DEINDE / Et (decorated initial D) | [page](https://archive.org/details/operaomniaiussui08thom/page/n443/mode/1up) |
| 40446 | `m` | two lines: DEINDE / prudentiae (decorated initial D) | [page](https://archive.org/details/operaomniaiussui08thom/page/n446/mode/1up) |
| 40447 | `da` | two lines: prudentia / Rebellare | [page](https://archive.org/details/operaomniaiussui08thom/page/n447/mode/1up) |
| 40450 | `hons` | two lines: bona / sita | [page](https://archive.org/details/operaomniaiussui08thom/page/n450/mode/1up) |
| 70092 | `Phpp.1,` | two words: Philipp II (plus ornament edge) | [page](https://archive.org/details/operaomniaiussui11thom/page/n92/mode/1up) |
| 70104 | `granem.` | two lines: gratiam / m: ut in | [page](https://archive.org/details/operaomniaiussui11thom/page/n104/mode/1up) |
| 70109 | `pesenca` | several words over two lines: est ad se sumere / persona constituitur | [page](https://archive.org/details/operaomniaiussui11thom/page/n109/mode/1up) |
| 70126 | `seen` | two lines: serpen / mali | [page](https://archive.org/details/operaomniaiussui11thom/page/n126/mode/1up) |
| 70127 | `ptibilis.a` | two words: ptibilis a (plus edge of decorated initial) | [page](https://archive.org/details/operaomniaiussui11thom/page/n127/mode/1up) |
| 70143 | `werum` | two lines: verum / missis | [page](https://archive.org/details/operaomniaiussui11thom/page/n143/mode/1up) |
| 70144 | `nies` | two lines: pos(tolus) / rrenus, plus ornament edge | [page](https://archive.org/details/operaomniaiussui11thom/page/n144/mode/1up) |
| 70162 | `Tim.u9.` | two words: Tim II | [page](https://archive.org/details/operaomniaiussui11thom/page/n162/mode/1up) |
| 70187 | `Suod` | box covers quod and part of Caput on next line | [page](https://archive.org/details/operaomniaiussui11thom/page/n187/mode/1up) |
| 70194 | `D6` | box covers decorated D with EINDE and Circa on two lines (DEINDE / Circa) | [page](https://archive.org/details/operaomniaiussui11thom/page/n194/mode/1up) |
| 70198 | `Coloss.i1i` | box covers two words: Coloss and II | [page](https://archive.org/details/operaomniaiussui11thom/page/n198/mode/1up) |
| 70210 | `m` | box covers parts of two lines (itionis est / perfectior) | [page](https://archive.org/details/operaomniaiussui11thom/page/n210/mode/1up) |
| 70210 | `n` | box covers parts of two lines (enim / endi) | [page](https://archive.org/details/operaomniaiussui11thom/page/n210/mode/1up) |
| 70247 | `r` | box covers usque and part of next line (Trin. *) | [page](https://archive.org/details/operaomniaiussui11thom/page/n247/mode/1up) |
| 70249 | `oe.` | box covers parts of two lines (in Christo / Proverb) plus ornament | [page](https://archive.org/details/operaomniaiussui11thom/page/n249/mode/1up) |
| 70287 | `Dpp.u*.` | box covers two words: Philipp and II | [page](https://archive.org/details/operaomniaiussui11thom/page/n287/mode/1up) |
| 70322 | `queite` | box covers two lines: quaelibet / Secundo | [page](https://archive.org/details/operaomniaiussui11thom/page/n322/mode/1up) |
| 70322 | `t` | box covers two lines: adopt / quod | [page](https://archive.org/details/operaomniaiussui11thom/page/n322/mode/1up) |
| 70331 | `DI` | box covers two lines: DEINDE (decorated initial D) / tinent | [page](https://archive.org/details/operaomniaiussui11thom/page/n331/mode/1up) |
| 70333 | `20m.15.` | box covers two words: Rom. I | [page](https://archive.org/details/operaomniaiussui11thom/page/n333/mode/1up) |
| 70334 | `g` | box covers two lines: quod / Deus | [page](https://archive.org/details/operaomniaiussui11thom/page/n334/mode/1up) |
| 70355 | `rium` | box covers two lines: sanctifi / prium | [page](https://archive.org/details/operaomniaiussui11thom/page/n355/mode/1up) |
| 70358 | `Dpp.nu9:` | box covers two words: Philipp. II | [page](https://archive.org/details/operaomniaiussui11thom/page/n358/mode/1up) |
| 70360 | `P` | row crop cut off; box on lower part of one letter (likely P of Primo) | [page](https://archive.org/details/operaomniaiussui11thom/page/n360/mode/1up) |
| 70364 | `oendes` | box covers two lines: a Christo / Apostolus | [page](https://archive.org/details/operaomniaiussui11thom/page/n364/mode/1up) |
| 70371 | `D.` | box covers two lines: DEINDE (initial D) / Beatae | [page](https://archive.org/details/operaomniaiussui11thom/page/n371/mode/1up) |
| 70371 | `D` | box covers two lines: DEINDE (initial D) / Beata | [page](https://archive.org/details/operaomniaiussui11thom/page/n371/mode/1up) |
| 70371 | `d` | box covers two lines: enim ad / Virginis | [page](https://archive.org/details/operaomniaiussui11thom/page/n371/mode/1up) |
| 70372 | `Edom?` | row crop cut off; box below the word, letters not visible | [page](https://archive.org/details/operaomniaiussui11thom/page/n372/mode/1up) |
| 70373 | `s` | box covers two lines: perditionis / bolo mitte | [page](https://archive.org/details/operaomniaiussui11thom/page/n373/mode/1up) |
| 70376 | `r.` | box covers two lines: ptu / du | [page](https://archive.org/details/operaomniaiussui11thom/page/n376/mode/1up) |
| 70377 | `Heb.u.` | box covers two words: Heb. II | [page](https://archive.org/details/operaomniaiussui11thom/page/n377/mode/1up) |
| 70378 | `Gen.xv` | box covers two words: Gen. XV | [page](https://archive.org/details/operaomniaiussui11thom/page/n378/mode/1up) |
| 70386 | `car` | box covers two lines: caro / cato | [page](https://archive.org/details/operaomniaiussui11thom/page/n386/mode/1up) |
| 70387 | `Nvit,quod` | box covers ornament plus two words: VII quod | [page](https://archive.org/details/operaomniaiussui11thom/page/n387/mode/1up) |
| 70389 | `R07.18,` | box covers two words: Rom. I | [page](https://archive.org/details/operaomniaiussui11thom/page/n389/mode/1up) |
| 70389 | `dusomderaur` | box covers two lines: quae consideratur / Sanctus est amor | [page](https://archive.org/details/operaomniaiussui11thom/page/n389/mode/1up) |
| 70391 | `pm` | box covers Spiritu and much of RE of RESPONDEO on next line | [page](https://archive.org/details/operaomniaiussui11thom/page/n391/mode/1up) |
| 70401 | `D` | box covers two lines: DEINDE (decorated initial D) / conc | [page](https://archive.org/details/operaomniaiussui11thom/page/n401/mode/1up) |
| 70401 | `Ee.n5:` | box covers two words: Heb. II | [page](https://archive.org/details/operaomniaiussui11thom/page/n401/mode/1up) |
| 70402 | `Tafs` | box covers two lines: Talis / in | [page](https://archive.org/details/operaomniaiussui11thom/page/n402/mode/1up) |
| 70404 | `p.` | box covers two lines: hoc / it in | [page](https://archive.org/details/operaomniaiussui11thom/page/n404/mode/1up) |
| 70405 | `d` | box covers two lines: 2. PR / portuit | [page](https://archive.org/details/operaomniaiussui11thom/page/n405/mode/1up) |
| 70407 | `CN` | box covers two lines: CONSEQUEN / agendum (decorated initial C) | [page](https://archive.org/details/operaomniaiussui11thom/page/n407/mode/1up) |
| 70410 | `n` | box covers two lines: qua Chri / est quo | [page](https://archive.org/details/operaomniaiussui11thom/page/n410/mode/1up) |
| 70417 | `n` | box spans two lines (sal / de) | [page](https://archive.org/details/operaomniaiussui11thom/page/n417/mode/1up) |
| 70418 | `E` | box spans three lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n418/mode/1up) |
| 70420 | `obChrisd` | box spans two lines plus initial | [page](https://archive.org/details/operaomniaiussui11thom/page/n420/mode/1up) |
| 70420 | `Éi` | box spans two lines (rvulo / nullos) | [page](https://archive.org/details/operaomniaiussui11thom/page/n420/mode/1up) |
| 70421 | `777.tv5:` | box covers two words Tim. IV | [page](https://archive.org/details/operaomniaiussui11thom/page/n421/mode/1up) |
| 70428 | `Matth.r` | box covers two words Matth. II | [page](https://archive.org/details/operaomniaiussui11thom/page/n428/mode/1up) |
| 70428 | `i.` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n428/mode/1up) |
| 70431 | `Galat.v` | box covers two words Galat. V | [page](https://archive.org/details/operaomniaiussui11thom/page/n431/mode/1up) |
| 70433 | `Luc.nr.` | box covers two words Luc. III | [page](https://archive.org/details/operaomniaiussui11thom/page/n433/mode/1up) |
| 70433 | `Lii` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n433/mode/1up) |
| 70433 | `n` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n433/mode/1up) |
| 70433 | `s` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n433/mode/1up) |
| 70436 | `ditament.` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n436/mode/1up) |
| 70436 | `ias` | box spans three lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n436/mode/1up) |
| 70436 | `n` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n436/mode/1up) |
| 70439 | `pne` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n439/mode/1up) |
| 70441 | `Iesus` | box covers two words Iesus i(n) | [page](https://archive.org/details/operaomniaiussui11thom/page/n441/mode/1up) |
| 70441 | `m` | box covers parts of two words (d)e eo | [page](https://archive.org/details/operaomniaiussui11thom/page/n441/mode/1up) |
| 70441 | `ntu` | only tops of letters in box | [page](https://archive.org/details/operaomniaiussui11thom/page/n441/mode/1up) |
| 70444 | `p.` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n444/mode/1up) |
| 70444 | `aum.` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n444/mode/1up) |
| 70445 | `ic` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n445/mode/1up) |
| 70446 | `NS.` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n446/mode/1up) |
| 70447 | `decim` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n447/mode/1up) |
| 70447 | `Xa` | box is a sliver of letter bottoms, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n447/mode/1up) |
| 70450 | `iap` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n450/mode/1up) |
| 70450 | `demonstatuse` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n450/mode/1up) |
| 70450 | `bapti` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n450/mode/1up) |
| 70450 | `ratim` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n450/mode/1up) |
| 70452 | `Chrisi` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n452/mode/1up) |
| 70455 | `ta` | only cut-off letter fragments in box | [page](https://archive.org/details/operaomniaiussui11thom/page/n455/mode/1up) |
| 70456 | `Proverb.xxx` | box covers two words Proverb. XXX | [page](https://archive.org/details/operaomniaiussui11thom/page/n456/mode/1up) |
| 70458 | `h` | box spans two lines (mundus/editiones) | [page](https://archive.org/details/operaomniaiussui11thom/page/n458/mode/1up) |
| 70458 | `n` | box spans two lines (et/dicemus) | [page](https://archive.org/details/operaomniaiussui11thom/page/n458/mode/1up) |
| 70462 | `b` | crop too thin, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n462/mode/1up) |
| 70462 | `od` | box spans two lines (quod/Christus) | [page](https://archive.org/details/operaomniaiussui11thom/page/n462/mode/1up) |
| 70462 | `r` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n462/mode/1up) |
| 70462 | `s` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n462/mode/1up) |
| 70463 | `inaais` | box spans two lines (inanis/ordine) | [page](https://archive.org/details/operaomniaiussui11thom/page/n463/mode/1up) |
| 70463 | `t` | box spans two lines in footnote | [page](https://archive.org/details/operaomniaiussui11thom/page/n463/mode/1up) |
| 70464 | `ners` | box spans two lines (peccatum/cibi) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `on` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `sieutdi` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `d` | box spans two lines (praemissis/causae) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `ee.` | box spans two lines (scilicet/potentiae) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `fact` | box spans two lines (et/facta) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `dive` | box only catches tops of letters of diversum | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `uéex` | box covers two words (quandoque ex) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `R` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `s` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `rhi` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `man-in` | box covers two words (non in) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `zeba.` | box between lines, only show-through visible | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `n` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `ss.` | box covers two words (ei GHbc) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `L` | crop too thin, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `PIsunti` | box covers two words (PI sunt ei) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `m.P.` | box covers two words (Om P) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `L` | box spans two lines (pinnaculum/pinnacula) | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70464 | `s` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n464/mode/1up) |
| 70466 | `ti` | box spans two lines (salvati fuerint/annuntiabunt) | [page](https://archive.org/details/operaomniaiussui11thom/page/n466/mode/1up) |
| 70467 | `achm.` | box spans two lines (fructum/se dicebat) | [page](https://archive.org/details/operaomniaiussui11thom/page/n467/mode/1up) |
| 70467 | `Luc.xi*,` | box covers two words (Luc XI) | [page](https://archive.org/details/operaomniaiussui11thom/page/n467/mode/1up) |
| 70469 | `AD.sSECUNDUM` | box covers two words (AD SECUNDUM) | [page](https://archive.org/details/operaomniaiussui11thom/page/n469/mode/1up) |
| 70469 | `docit` | box spans two lines (paucis/docuit) | [page](https://archive.org/details/operaomniaiussui11thom/page/n469/mode/1up) |
| 70469 | `icit,` | box spans two lines (dicit/coram) | [page](https://archive.org/details/operaomniaiussui11thom/page/n469/mode/1up) |
| 70469 | `p.` | box spans two lines (paucis/Tertio) | [page](https://archive.org/details/operaomniaiussui11thom/page/n469/mode/1up) |
| 70470 | `mt.e` | box covers two words (Sunt et) | [page](https://archive.org/details/operaomniaiussui11thom/page/n470/mode/1up) |
| 70470 | `epeni` | box spans two lines (per/eos) | [page](https://archive.org/details/operaomniaiussui11thom/page/n470/mode/1up) |
| 70470 | `arbitror.mundum` | box covers two words (arbitror mundum) | [page](https://archive.org/details/operaomniaiussui11thom/page/n470/mode/1up) |
| 70472 | `ut.m` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n472/mode/1up) |
| 70472 | `Ioan.v` | box covers two words (Ioan v) | [page](https://archive.org/details/operaomniaiussui11thom/page/n472/mode/1up) |
| 70472 | `p` | box spans two lines (petebant/signum) | [page](https://archive.org/details/operaomniaiussui11thom/page/n472/mode/1up) |
| 70472 | `Cor.xi` | box covers two words (Cor XI) | [page](https://archive.org/details/operaomniaiussui11thom/page/n472/mode/1up) |
| 70474 | `c` | crop too thin, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n474/mode/1up) |
| 70475 | `l.` | box spans two lines (Christus/videtur) | [page](https://archive.org/details/operaomniaiussui11thom/page/n475/mode/1up) |
| 70478 | `prepen.` | box spans two lines (propter/ad animae) | [page](https://archive.org/details/operaomniaiussui11thom/page/n478/mode/1up) |
| 70478 | `p..` | box spans two lines (operati essent/providentia) | [page](https://archive.org/details/operaomniaiussui11thom/page/n478/mode/1up) |
| 70478 | `p` | crop too thin, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n478/mode/1up) |
| 70479 | `incorruilid` | box spans two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n479/mode/1up) |
| 70479 | `ieiperen` | box spans two lines (PRAETEREA/corporum) | [page](https://archive.org/details/operaomniaiussui11thom/page/n479/mode/1up) |
| 70482 | `Z&.:` | box covers two words (Heb II) | [page](https://archive.org/details/operaomniaiussui11thom/page/n482/mode/1up) |
| 70482 | `berinumm` | box covers two words (hominum ma) | [page](https://archive.org/details/operaomniaiussui11thom/page/n482/mode/1up) |
| 70482 | `Ioan.xv` | box covers two words (Ioan XVIII) | [page](https://archive.org/details/operaomniaiussui11thom/page/n482/mode/1up) |
| 70483 | `;nguiis.` | box spans two lines (Singulis/rillus) | [page](https://archive.org/details/operaomniaiussui11thom/page/n483/mode/1up) |
| 70483 | `ota` | crop too thin, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n483/mode/1up) |
| 70483 | `Éa` | box spans two lines (propter/dicit) | [page](https://archive.org/details/operaomniaiussui11thom/page/n483/mode/1up) |
| 70484 | `tranqu` | box spans two lines (tranqu/qui omnia) | [page](https://archive.org/details/operaomniaiussui11thom/page/n484/mode/1up) |
| 70484 | `Eeb.` | box covers Heb. XII (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n484/mode/1up) |
| 70484 | `velum` | crop too thin, unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n484/mode/1up) |
| 70484 | `ttico` | covers multiplicatio plus part of next line | [page](https://archive.org/details/operaomniaiussui11thom/page/n484/mode/1up) |
| 70485 | `D` | decorated initial DEINDE plus Christi on second line | [page](https://archive.org/details/operaomniaiussui11thom/page/n485/mode/1up) |
| 70485 | `Ppp.m:` | covers Philipp. III (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n485/mode/1up) |
| 70488 | `renipere.` | covers parts of two lines (non convenienter / transfigurationis) | [page](https://archive.org/details/operaomniaiussui11thom/page/n488/mode/1up) |
| 70489 | `smeus` | covers Filius meus (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n489/mode/1up) |
| 70490 | `etet.` | covers et vivet (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n490/mode/1up) |
| 70492 | `Rom.m5:` | covers Rom. III (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n492/mode/1up) |
| 70492 | `L` | covers parts of two lines (hominis / patet) | [page](https://archive.org/details/operaomniaiussui11thom/page/n492/mode/1up) |
| 70493 | `t` | covers aequaliter and RESPON on two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n493/mode/1up) |
| 70494 | `ICor.` | covers I Cor. (two words) and part of line above | [page](https://archive.org/details/operaomniaiussui11thom/page/n494/mode/1up) |
| 70496 | `rs` | covers parts of two lines (plu / dic) | [page](https://archive.org/details/operaomniaiussui11thom/page/n496/mode/1up) |
| 70496 | `erie` | covers detracti and pertine on two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n496/mode/1up) |
| 70499 | `Zren.15*` | covers Thren. I (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n499/mode/1up) |
| 70500 | `nn` | covers parts of two lines (e digni / unitam) | [page](https://archive.org/details/operaomniaiussui11thom/page/n500/mode/1up) |
| 70501 | `uae` | covers Quae and part of next line (asterisk, sed) | [page](https://archive.org/details/operaomniaiussui11thom/page/n501/mode/1up) |
| 70503 | `del.` | crop too thin to read | [page](https://archive.org/details/operaomniaiussui11thom/page/n503/mode/1up) |
| 70504 | `qu` | covers quasi plus part of next line (de sexta) | [page](https://archive.org/details/operaomniaiussui11thom/page/n504/mode/1up) |
| 70504 | `rse` | covers parts of three lines (nte in c / fuisse / Do) | [page](https://archive.org/details/operaomniaiussui11thom/page/n504/mode/1up) |
| 70504 | `teligitu-` | covers parts of two lines (a Christo / Intelligitur) | [page](https://archive.org/details/operaomniaiussui11thom/page/n504/mode/1up) |
| 70506 | `infertur.sc` | covers infertur sa (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n506/mode/1up) |
| 70506 | `excundic` | covers exeundi a and subditur on two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n506/mode/1up) |
| 70506 | `Sermo` | covers parts of two lines (Sermo / ecto, n) | [page](https://archive.org/details/operaomniaiussui11thom/page/n506/mode/1up) |
| 70506 | `c` | crop too thin to read | [page](https://archive.org/details/operaomniaiussui11thom/page/n506/mode/1up) |
| 70507 | `leeim.` | covers legimus and Magis on two lines | [page](https://archive.org/details/operaomniaiussui11thom/page/n507/mode/1up) |
| 70507 | `ifixi` | covers ifixi and part of super above | [page](https://archive.org/details/operaomniaiussui11thom/page/n507/mode/1up) |
| 70508 | `Augusinus.` | covers parts of two lines (Augustinus / possumus) | [page](https://archive.org/details/operaomniaiussui11thom/page/n508/mode/1up) |
| 70510 | `D` | decorated initial DEINDE plus passio on second line | [page](https://archive.org/details/operaomniaiussui11thom/page/n510/mode/1up) |
| 70510 | `r` | covers Vere h (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n510/mode/1up) |
| 70512 | `pi` | covers parts of two lines (e of potest / p of praecepta) | [page](https://archive.org/details/operaomniaiussui11thom/page/n512/mode/1up) |
| 70513 | `dit` | crop too thin to read | [page](https://archive.org/details/operaomniaiussui11thom/page/n513/mode/1up) |
| 70513 | `eUn` | covers parts of two lines (tris. Und / Christum) | [page](https://archive.org/details/operaomniaiussui11thom/page/n513/mode/1up) |
| 70515 | `f` | covers parts of three lines (quem / Verbu / esset) | [page](https://archive.org/details/operaomniaiussui11thom/page/n515/mode/1up) |
| 70517 | `Seí` | covers Sed i plus vis of line above and initial | [page](https://archive.org/details/operaomniaiussui11thom/page/n517/mode/1up) |
| 70519 | `n` | decorated initial DEINDE plus nis C on second line | [page](https://archive.org/details/operaomniaiussui11thom/page/n519/mode/1up) |
| 70519 | `Ppp.n5,` | covers Philipp. II (two words) | [page](https://archive.org/details/operaomniaiussui11thom/page/n519/mode/1up) |
| 70520 | `x.` | covers Ipse plus lower part of tis h on line above | [page](https://archive.org/details/operaomniaiussui11thom/page/n520/mode/1up) |
| 70520 | `demscarnis` | covers parts of two lines (ndum carnis / assumentem) | [page](https://archive.org/details/operaomniaiussui11thom/page/n520/mode/1up) |
| 70520 | `hdbe.` | covers parts of two lines (ntem / habe) | [page](https://archive.org/details/operaomniaiussui11thom/page/n520/mode/1up) |
| 70523 | `DeL5:.4` | covers several words: Pet. II **: A | [page](https://archive.org/details/operaomniaiussui11thom/page/n523/mode/1up) |
| 70527 | `D` | covers two lines: DEINDE co / passionis (decorated initial D) | [page](https://archive.org/details/operaomniaiussui11thom/page/n527/mode/1up) |
| 70528 | `diam` | covers three lines: sed/etiam/pas | [page](https://archive.org/details/operaomniaiussui11thom/page/n528/mode/1up) |
| 70528 | `r` | thin box spans three lines (etiam/mo/passionis) | [page](https://archive.org/details/operaomniaiussui11thom/page/n528/mode/1up) |
| 70531 | `Reg.i` | covers two words: Reg. II | [page](https://archive.org/details/operaomniaiussui11thom/page/n531/mode/1up) |
| 70532 | `babet.effica-` | covers two words: habet effica- | [page](https://archive.org/details/operaomniaiussui11thom/page/n532/mode/1up) |
| 70537 | `B` | covers two lines: Verb / Hoc | [page](https://archive.org/details/operaomniaiussui11thom/page/n537/mode/1up) |
| 70540 | `n` | covers two lines: quia / nec | [page](https://archive.org/details/operaomniaiussui11thom/page/n540/mode/1up) |
| 70543 | `D` | covers two lines: DEINDE / sti (decorated initial D) | [page](https://archive.org/details/operaomniaiussui11thom/page/n543/mode/1up) |
| 70543 | `pt` | covers two lines: pulcro / his qui | [page](https://archive.org/details/operaomniaiussui11thom/page/n543/mode/1up) |
| 70544 | `ra` | covers two lines: ona / im | [page](https://archive.org/details/operaomniaiussui11thom/page/n544/mode/1up) |
| 70544 | `p` | covers two lines: qui / dicit | [page](https://archive.org/details/operaomniaiussui11thom/page/n544/mode/1up) |
| 70545 | `irgi` | crop shows only the tops of letters; unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n545/mode/1up) |
| 70546 | `isque` | covers two words: usque ad | [page](https://archive.org/details/operaomniaiussui11thom/page/n546/mode/1up) |
| 70548 | `ih` | covers two lines: fu / m | [page](https://archive.org/details/operaomniaiussui11thom/page/n548/mode/1up) |
| 70548 | `bnon` | covers decorated initial and two lines: non / fern | [page](https://archive.org/details/operaomniaiussui11thom/page/n548/mode/1up) |
| 70548 | `p` | covers two lines and several words: Isaiae LIII / dolores no- | [page](https://archive.org/details/operaomniaiussui11thom/page/n548/mode/1up) |
| 70548 | `füit/convé.` | covers two words: fuit conve- | [page](https://archive.org/details/operaomniaiussui11thom/page/n548/mode/1up) |
| 70554 | `Underd.` | covers two lines: Unde, pa / icens: Ad | [page](https://archive.org/details/operaomniaiussui11thom/page/n554/mode/1up) |
| 70554 | `intel` | crop shows only tops/bottoms of letters; unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n554/mode/1up) |
| 70554 | `dm` | covers two lines: quantum / ns solvit | [page](https://archive.org/details/operaomniaiussui11thom/page/n554/mode/1up) |
| 70554 | `o.` | covers two lines: eo- / glo- | [page](https://archive.org/details/operaomniaiussui11thom/page/n554/mode/1up) |
| 70556 | `£om.m,` | covers two tokens: Rom. III | [page](https://archive.org/details/operaomniaiussui11thom/page/n556/mode/1up) |
| 70559 | `fo.` | covers two lines: CONSEQUENTER / pertinent ad (decorated initial C) | [page](https://archive.org/details/operaomniaiussui11thom/page/n559/mode/1up) |
| 70560 | `nosriets` | covers two words: nostra et | [page](https://archive.org/details/operaomniaiussui11thom/page/n560/mode/1up) |
| 70560 | `m` | covers two lines: enim / prae- | [page](https://archive.org/details/operaomniaiussui11thom/page/n560/mode/1up) |
| 70562 | `sidam` | covers two words: si iam | [page](https://archive.org/details/operaomniaiussui11thom/page/n562/mode/1up) |
| 70562 | `sice` | covers two words: sic et | [page](https://archive.org/details/operaomniaiussui11thom/page/n562/mode/1up) |
| 70562 | `hocin` | covers two words: hoc in | [page](https://archive.org/details/operaomniaiussui11thom/page/n562/mode/1up) |
| 70569 | `n` | covers two lines in footnote: variant mark alpha) / E | [page](https://archive.org/details/operaomniaiussui11thom/page/n569/mode/1up) |
| 70571 | `D` | covers two lines: DEINDE / resur (decorated initial D) | [page](https://archive.org/details/operaomniaiussui11thom/page/n571/mode/1up) |
| 70574 | `nten` | crop shows only bottoms of letters; unreadable | [page](https://archive.org/details/operaomniaiussui11thom/page/n574/mode/1up) |
| 70576 | `pi` | covers two lines: adstruen- / oportet | [page](https://archive.org/details/operaomniaiussui11thom/page/n576/mode/1up) |
| 70576 | `ee` | covers two lines: oportet / ut dicitur | [page](https://archive.org/details/operaomniaiussui11thom/page/n576/mode/1up) |
| 70580 | `D` | box spans two lines: DEINDE (decorated initial D) and surre | [page](https://archive.org/details/operaomniaiussui11thom/page/n580/mode/1up) |
| 70580 | `p` | box spans two lines: ctionis / dictis | [page](https://archive.org/details/operaomniaiussui11thom/page/n580/mode/1up) |
| 70580 | `quod.est.` | two words: quod est | [page](https://archive.org/details/operaomniaiussui11thom/page/n580/mode/1up) |
| 70580 | `qui.e` | two words: qui re | [page](https://archive.org/details/operaomniaiussui11thom/page/n580/mode/1up) |
| 70581 | `Phpp.m` | two words: Philipp. III | [page](https://archive.org/details/operaomniaiussui11thom/page/n581/mode/1up) |
| 70582 | `mann.` | two lines: moritur / peccato | [page](https://archive.org/details/operaomniaiussui11thom/page/n582/mode/1up) |
| 70584 | `mtota` | two words: (Qu)into: ut(rum) | [page](https://archive.org/details/operaomniaiussui11thom/page/n584/mode/1up) |
| 70584 | `nihileni` | two words: nihil enim | [page](https://archive.org/details/operaomniaiussui11thom/page/n584/mode/1up) |
| 70592 | `Is` | two lines: D(EIN) / (D)ad with initial | [page](https://archive.org/details/operaomniaiussui11thom/page/n592/mode/1up) |
| 70594 | `enin.` | two lines: (i)ta tamen / conditio | [page](https://archive.org/details/operaomniaiussui11thom/page/n594/mode/1up) |
| 70594 | `q.` | two lines, several words: unitatem sup- / homo, sedet | [page](https://archive.org/details/operaomniaiussui11thom/page/n594/mode/1up) |
| 70595 | `He.15:` | two words: Heb. I | [page](https://archive.org/details/operaomniaiussui11thom/page/n595/mode/1up) |
| 70596 | `et.pos` | two words: et vos | [page](https://archive.org/details/operaomniaiussui11thom/page/n596/mode/1up) |
| 70598 | `ps` | two lines: Pote- / Homi- | [page](https://archive.org/details/operaomniaiussui11thom/page/n598/mode/1up) |
| 70599 | `Zeb.1v` | two words: Heb. IV | [page](https://archive.org/details/operaomniaiussui11thom/page/n599/mode/1up) |
| 70599 | `Z.n5:` | two words: Heb. II | [page](https://archive.org/details/operaomniaiussui11thom/page/n599/mode/1up) |
| 80027 | `P` | two lines with decorated initial: P(OST) / ad | [page](https://archive.org/details/operaomniaiussui12thom/page/n27/mode/1up) |
| 80040 | `ent` | two lines: post p(eccatum) / menta, plus ornament | [page](https://archive.org/details/operaomniaiussui12thom/page/n40/mode/1up) |
| 80065 | `crius` | two lines: (n)on s(olus) / terius | [page](https://archive.org/details/operaomniaiussui12thom/page/n65/mode/1up) |
| 80069 | `nistris` | two lines: buit i(n) / nistris | [page](https://archive.org/details/operaomniaiussui12thom/page/n69/mode/1up) |
| 80070 | `da` | two lines: per / ferri, plus ornament | [page](https://archive.org/details/operaomniaiussui12thom/page/n70/mode/1up) |
| 80074 | `Heb.u4,` | two words: Heb. II | [page](https://archive.org/details/operaomniaiussui12thom/page/n74/mode/1up) |
| 80086 | `ep` | two lines: (bapti)s / enim, plus ornament of initial A | [page](https://archive.org/details/operaomniaiussui12thom/page/n86/mode/1up) |
| 80103 | `E.x` | two words: Heb. IX | [page](https://archive.org/details/operaomniaiussui12thom/page/n103/mode/1up) |
| 80118 | `Eccl.v` | box covers two words: Eccli. V | [page](https://archive.org/details/operaomniaiussui12thom/page/n118/mode/1up) |
| 80119 | `Ioan.u` | box covers two words: Ioan. II | [page](https://archive.org/details/operaomniaiussui12thom/page/n119/mode/1up) |
| 80120 | `Ephes.v:` | box covers two words: Ephes. V | [page](https://archive.org/details/operaomniaiussui12thom/page/n120/mode/1up) |
| 80147 | `hee` | box covers 'hoc' plus parts of next line and margin note; more than one line | [page](https://archive.org/details/operaomniaiussui12thom/page/n147/mode/1up) |
| 80153 | `f` | box spans two lines (pr / fit) | [page](https://archive.org/details/operaomniaiussui12thom/page/n153/mode/1up) |
| 80159 | `Z.xm,` | box covers two words: Heb. XII | [page](https://archive.org/details/operaomniaiussui12thom/page/n159/mode/1up) |
| 80166 | `Rom.m:` | box covers two words: Rom. III | [page](https://archive.org/details/operaomniaiussui12thom/page/n166/mode/1up) |
| 80167 | `ZZeb.rx.` | box covers two words: Heb. IX | [page](https://archive.org/details/operaomniaiussui12thom/page/n167/mode/1up) |
| 80197 | `bstantia.` | box spans two lines (bstantia / cta * In) | [page](https://archive.org/details/operaomniaiussui12thom/page/n197/mode/1up) |
| 80200 | `haec.est` | box covers two words (haec est) and part of line above | [page](https://archive.org/details/operaomniaiussui12thom/page/n200/mode/1up) |
| 80200 | `p.` | box spans two lines (in / sunt) | [page](https://archive.org/details/operaomniaiussui12thom/page/n200/mode/1up) |
| 80210 | `Nbcorpus` | box spans two lines (corpus / sacram) plus part of decorated initial | [page](https://archive.org/details/operaomniaiussui12thom/page/n210/mode/1up) |
| 80217 | `D—` | box covers DEINDE consid- and remanentibus on next line (initial D); several words, two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n217/mode/1up) |
| 80229 | `M` | box spans several words (dicit in libro), only tops of letters visible | [page](https://archive.org/details/operaomniaiussui12thom/page/n229/mode/1up) |
| 80234 | `Ieb.1x` | box covers two words: Heb. IX | [page](https://archive.org/details/operaomniaiussui12thom/page/n234/mode/1up) |
| 80246 | `A0m.m` | box covers two words: Rom. III | [page](https://archive.org/details/operaomniaiussui12thom/page/n246/mode/1up) |
| 80280 | `D` | box covers initial D with EINDE (line 1) and cramen (line 2): two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n280/mode/1up) |
| 80289 | `mis` | box covers two lines: missa / quam (plus initial edge) | [page](https://archive.org/details/operaomniaiussui12thom/page/n289/mode/1up) |
| 80296 | `di` | box covers two words: dist. I | [page](https://archive.org/details/operaomniaiussui12thom/page/n296/mode/1up) |
| 80317 | `eragium.` | box covers two lines: poenitentia / naufragium | [page](https://archive.org/details/operaomniaiussui12thom/page/n317/mode/1up) |
| 80323 | `D` | box covers initial D with EINDE (line 1) and cund (line 2): two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n323/mode/1up) |
| 80335 | `A07.v` | box covers two words: Rom. V | [page](https://archive.org/details/operaomniaiussui12thom/page/n335/mode/1up) |
| 80336 | `enins` | box covers two lines: nus, in / Dominus | [page](https://archive.org/details/operaomniaiussui12thom/page/n336/mode/1up) |
| 80337 | `Ze5.ix*:` | box covers two words: Heb. IX | [page](https://archive.org/details/operaomniaiussui12thom/page/n337/mode/1up) |
| 80345 | `n` | box spans two lines: parts of peccata / Dominus | [page](https://archive.org/details/operaomniaiussui12thom/page/n345/mode/1up) |
| 80351 | `D` | decorated initial D + EINDE plus part of 'virtut' on next line (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n351/mode/1up) |
| 80358 | `Npoenitenia` | two lines: poenitentia / Sacramenta plus part of initial A | [page](https://archive.org/details/operaomniaiussui12thom/page/n358/mode/1up) |
| 80358 | `D` | not seen (crop is 3px high, empty) | [page](https://archive.org/details/operaomniaiussui12thom/page/n358/mode/1up) |
| 80464 | `D6` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n464/mode/1up) |
| 80465 | `Ae` | initial A with D S(ECUNDUM) and esse (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n465/mode/1up) |
| 80465 | `ART7III.` | two words: ART. III | [page](https://archive.org/details/operaomniaiussui12thom/page/n465/mode/1up) |
| 80465 | `Acuai` | initial A with D TERT(IUM) and actuali (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n465/mode/1up) |
| 80466 | `D6` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n466/mode/1up) |
| 80469 | `AL` | initial A with D (TERTIUM) and h(anc) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n469/mode/1up) |
| 80469 | `AL` | initial A with D and d(iat) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n469/mode/1up) |
| 80470 | `DGi` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n470/mode/1up) |
| 80473 | `AL` | initial A with D and n(eatur) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n473/mode/1up) |
| 80475 | `ASs` | initial A with D T(ERTIUM) and sit (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n475/mode/1up) |
| 80477 | `.sichomo` | two words: si homo | [page](https://archive.org/details/operaomniaiussui12thom/page/n477/mode/1up) |
| 80479 | `poratis,` | two lines: D SEPTI(MUM) and poralis | [page](https://archive.org/details/operaomniaiussui12thom/page/n479/mode/1up) |
| 80479 | `Dó` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n479/mode/1up) |
| 80481 | `D-` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n481/mode/1up) |
| 80483 | `AÁn-sECUNDUM` | two words: AD SECUNDUM | [page](https://archive.org/details/operaomniaiussui12thom/page/n483/mode/1up) |
| 80483 | `AL` | initial A with D and li(bet) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n483/mode/1up) |
| 80484 | `tessionis` | two lines: D SECUND(UM) and fessionis | [page](https://archive.org/details/operaomniaiussui12thom/page/n484/mode/1up) |
| 80485 | `AP` | initial A with D and q(uis) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n485/mode/1up) |
| 80487 | `D` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n487/mode/1up) |
| 80488 | `sfactoriam` | two lines: D SECUNDUM and tisfactoriam | [page](https://archive.org/details/operaomniaiussui12thom/page/n488/mode/1up) |
| 80488 | `Dg` | initial D with E(INDE) and Et (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n488/mode/1up) |
| 80491 | `ratio-est` | three words: ratio est de | [page](https://archive.org/details/operaomniaiussui12thom/page/n491/mode/1up) |
| 80492 | `D` | initial D with EINDE and mentu(m) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n492/mode/1up) |
| 80495 | `DG6i` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n495/mode/1up) |
| 80496 | `AL` | initial A with D and n(on) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n496/mode/1up) |
| 80500 | `D` | initial D with EINDE c(onsiderandum) and exerceri (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n500/mode/1up) |
| 80503 | `enpordi` | initial A with D TERTIU(M) and temporali (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n503/mode/1up) |
| 80506 | `Acommunicito` | initial A with D SECUNDUM SIC and excommunicato (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n506/mode/1up) |
| 80512 | `n` | initial A with D and al(iqua) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n512/mode/1up) |
| 80515 | `Aee` | initial A with D Q(UINTUM) and esse (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n515/mode/1up) |
| 80516 | `ecramcan` | initial A with D OCTAVUM and sacramenti (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n516/mode/1up) |
| 80517 | `D6` | initial D with EINDE and Circa (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n517/mode/1up) |
| 80518 | `D` | initial D with EINDE and cramenti (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n518/mode/1up) |
| 80519 | `AL` | initial A with D and si(nt) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n519/mode/1up) |
| 80520 | `nectibus` | two lines: TERTIUM and (a)mentibus | [page](https://archive.org/details/operaomniaiussui12thom/page/n520/mode/1up) |
| 80520 | `AD` | initial A with D and p(ueris) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n520/mode/1up) |
| 80521 | `AP` | initial A with D and in(firmitate) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n521/mode/1up) |
| 80521 | `IA^` | initial A with D and su(nt) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n521/mode/1up) |
| 80522 | `acrmenam.` | initial A with D TERTIUM SIC and sacramentum (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n522/mode/1up) |
| 80525 | `D2` | initial D with EINDE and hoc s(acramentum) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n525/mode/1up) |
| 80527 | `p` | initial C with ONSEQU(ENTER) and eorum (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n527/mode/1up) |
| 80527 | `pereto` | initial A with D QUINT(UM) and peccato (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n527/mode/1up) |
| 80532 | `Dtz` | initial D with EINDE and cram(enti) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n532/mode/1up) |
| 80536 | `As` | initial A with D and sit (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n536/mode/1up) |
| 80539 | `AP` | initial A with D and n(ium) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n539/mode/1up) |
| 80540 | `D` | initial D with DINDE (so printed) and est (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n540/mode/1up) |
| 80541 | `nium` | two lines: D SECUNDUM and nium | [page](https://archive.org/details/operaomniaiussui12thom/page/n541/mode/1up) |
| 80542 | `Acomeaiente:` | initial A with D PRIMUM SIC and convenienter (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n542/mode/1up) |
| 80543 | `AD` | initial A with D and s(eptennii) (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n543/mode/1up) |
| 80547 | `Depresus` | box covers initial A, D TERTIUM and expressus: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n547/mode/1up) |
| 80548 | `Ain` | box covers initial A, D and in: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n548/mode/1up) |
| 80549 | `puls,` | box covers D SE (prev line) and pula: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n549/mode/1up) |
| 80551 | `D6` | box covers DEINDE and Circa: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n551/mode/1up) |
| 80554 | `An` | box covers initial A, D TE and non: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n554/mode/1up) |
| 80554 | `imonii` | box covers D QUAR and trimonii: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n554/mode/1up) |
| 80556 | `D` | box covers DEINDE and Et pr: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n556/mode/1up) |
| 80559 | `D6a` | box covers DEINDE and Circa: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n559/mode/1up) |
| 80561 | `AP` | box covers initial A, D and sequi: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n561/mode/1up) |
| 80562 | `Aotum` | box covers initial A, D and votum: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n562/mode/1up) |
| 80567 | `D` | box covers DEINDE and Circa: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n567/mode/1up) |
| 80572 | `D` | box covers DEINDE and spiritualis: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n572/mode/1up) |
| 80572 | `Aon` | box covers initial A, D UN and non: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n572/mode/1up) |
| 80574 | `rituatis` | box covers D QUAR and ritualis: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n574/mode/1up) |
| 80576 | `AE` | box covers initial A, D and no: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n576/mode/1up) |
| 80576 | `D` | box covers DEINDE and matri: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n576/mode/1up) |
| 80577 | `AL` | box covers initial A, D and n: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n577/mode/1up) |
| 80579 | `Ietrimenin` | box covers DEINDE consid and matrimonium: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n579/mode/1up) |
| 80587 | `w` | box covers initial A, D and tium: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n587/mode/1up) |
| 80589 | `AL` | box covers initial A, D and m: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n589/mode/1up) |
| 80591 | `probabile-st` | box covers two words: probabile est | [page](https://archive.org/details/operaomniaiussui12thom/page/n591/mode/1up) |
| 80592 | `D6ica` | box covers DEINDE and Circa: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n592/mode/1up) |
| 80596 | `AP` | box covers initial A, D and n: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n596/mode/1up) |
| 80598 | `AL` | box covers initial A, D and n: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n598/mode/1up) |
| 80601 | `n` | box covers initial A, D and p: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n601/mode/1up) |
| 80601 | `D25` | box covers DEINDE and Et cir: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n601/mode/1up) |
| 80602 | `Aa` | box covers initial A, D S and filii: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n602/mode/1up) |
| 80603 | `AD` | box covers initial A, D and m: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n603/mode/1up) |
| 80606 | `meritisibonum` | box covers two words: meritis bonum | [page](https://archive.org/details/operaomniaiussui12thom/page/n606/mode/1up) |
| 80607 | `D;` | box covers DE of DEINDE and a: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n607/mode/1up) |
| 80615 | `AD` | box covers initial A, D and st: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n615/mode/1up) |
| 80619 | `ralennt` | box covers initial A, D DECIM and valeant: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n619/mode/1up) |
| 80622 | `Inecedun` | box covers DEINDE cons and praecedunt: two lines | [page](https://archive.org/details/operaomniaiussui12thom/page/n622/mode/1up) |
| 80628 | `Avolvet` | box spans initial A, D NONUM line and involvet line | [page](https://archive.org/details/operaomniaiussui12thom/page/n628/mode/1up) |
| 80630 | `As` | box spans initial A, D (line 1) and sit (line 2) | [page](https://archive.org/details/operaomniaiussui12thom/page/n630/mode/1up) |
| 80635 | `inon.fit` | box covers two words: non fiet | [page](https://archive.org/details/operaomniaiussui12thom/page/n635/mode/1up) |
| 80641 | `Aembra` | box spans initial A, D PRIMUM line and membra line | [page](https://archive.org/details/operaomniaiussui12thom/page/n641/mode/1up) |
| 80642 | `A` | box spans initial A, D (line 1) and q of quod (line 2) | [page](https://archive.org/details/operaomniaiussui12thom/page/n642/mode/1up) |
| 80647 | `Dconsdeandom` | box spans DEINDE considerandum and resurgentium (two lines) | [page](https://archive.org/details/operaomniaiussui12thom/page/n647/mode/1up) |
| 80649 | `m` | box covers parts of two words: (act)ivum i(n) | [page](https://archive.org/details/operaomniaiussui12thom/page/n649/mode/1up) |
| 80653 | `Aacuiun` | box spans initial A, D TERTIUM line and miraculum line | [page](https://archive.org/details/operaomniaiussui12thom/page/n653/mode/1up) |
| 80658 | `D` | box spans initial D, EINDE line and torum line | [page](https://archive.org/details/operaomniaiussui12thom/page/n658/mode/1up) |
| 80660 | `Co` | box spans initial C, ONSEQUENTER line and mnatorum line | [page](https://archive.org/details/operaomniaiussui12thom/page/n660/mode/1up) |
| 80664 | `D-` | box spans initial D, EINDE line and et lo line | [page](https://archive.org/details/operaomniaiussui12thom/page/n664/mode/1up) |
| 80665 | `2Pa.` | box covers two tokens: 2; Part | [page](https://archive.org/details/operaomniaiussui12thom/page/n665/mode/1up) |
| 80665 | `xxnan.` | box covers two words: LXXII, art | [page](https://archive.org/details/operaomniaiussui12thom/page/n665/mode/1up) |
| 80667 | `D` | box spans initial D, EINDE line and iudicio line | [page](https://archive.org/details/operaomniaiussui12thom/page/n667/mode/1up) |
| 80668 | `AD` | box spans initial A, D (line 1) and iu of iudicare (line 2) | [page](https://archive.org/details/operaomniaiussui12thom/page/n668/mode/1up) |
| 80670 | `iudicabuatas.` | box spans D SEPTIMUM line and iudicabuntur line | [page](https://archive.org/details/operaomniaiussui12thom/page/n670/mode/1up) |
| 80670 | `D` | box spans initial D, EINDE line and iudicium line | [page](https://archive.org/details/operaomniaiussui12thom/page/n670/mode/1up) |
| 80675 | `IlLUrRUM` | box covers two words: III. UTRUM | [page](https://archive.org/details/operaomniaiussui12thom/page/n675/mode/1up) |
| 80676 | `AD` | box spans initial A, D (line 1) and in of innovabuntur (line 2) | [page](https://archive.org/details/operaomniaiussui12thom/page/n676/mode/1up) |
| 80677 | `d` | box spans initial C, ON (line 1) and ad (line 2) | [page](https://archive.org/details/operaomniaiussui12thom/page/n677/mode/1up) |
| 80685 | `mne-illud` | box covers two words: omne illud | [page](https://archive.org/details/operaomniaiussui12thom/page/n685/mode/1up) |
| 80685 | `r` | box only on tops of letters of dicitur, line cut | [page](https://archive.org/details/operaomniaiussui12thom/page/n685/mode/1up) |
| 80687 | `D` | two lines: DEINDE / Circa | [page](https://archive.org/details/operaomniaiussui12thom/page/n687/mode/1up) |
| 80691 | `Coem.` | two lines: CONSEQUENTER / Circa quod | [page](https://archive.org/details/operaomniaiussui12thom/page/n691/mode/1up) |
| 80695 | `Corona-autem` | three words: Corona autem non | [page](https://archive.org/details/operaomniaiussui12thom/page/n695/mode/1up) |
| 80697 | `Tim.m9:` | two words: Tim. II | [page](https://archive.org/details/operaomniaiussui12thom/page/n697/mode/1up) |
| 80700 | `oeos` | two lines: CONSEQUENTER / damnatos | [page](https://archive.org/details/operaomniaiussui12thom/page/n700/mode/1up) |
| 80701 | `p` | two lines: xc / XLII | [page](https://archive.org/details/operaomniaiussui12thom/page/n701/mode/1up) |
| 80704 | `rtione` | two lines: D TERT(IUM) above / ratione | [page](https://archive.org/details/operaomniaiussui12thom/page/n704/mode/1up) |
| 80705 | `Linferno` | initial A (of AD QUARTUM) + inferno: two words | [page](https://archive.org/details/operaomniaiussui12thom/page/n705/mode/1up) |
| 80707 | `iih` | line cut off; only i-dots visible in box | [page](https://archive.org/details/operaomniaiussui12thom/page/n707/mode/1up) |
| 80708 | `neeicordiem` | two lines: D SECUNDUM SI / misericordiam | [page](https://archive.org/details/operaomniaiussui12thom/page/n708/mode/1up) |
| 80711 | `ano:` | two lines: Pu(rgatorium) / Primo | [page](https://archive.org/details/operaomniaiussui12thom/page/n711/mode/1up) |
| 80711 | `Ao` | initial A + D P(RIMUM) + non: two lines/words | [page](https://archive.org/details/operaomniaiussui12thom/page/n711/mode/1up) |
| 80713 | `x.yr` | three words: XLVII *, dicit | [page](https://archive.org/details/operaomniaiussui12thom/page/n713/mode/1up) |
| 80716 | `eptizeti` | two lines: D SECUN(DUM) / baptizati | [page](https://archive.org/details/operaomniaiussui12thom/page/n716/mode/1up) |
