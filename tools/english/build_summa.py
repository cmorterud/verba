#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""The English beside the Summa Theologiae: summa/en/<part>-<question>.json, the translation of the Fathers of the
English Dominican Province in its printings of 1913-1929.

  python3 -I tools/english/build_summa.py [DIR]     (DIR holds the downloaded files; they are fetched when missing)

The text is a public-domain digital transcription (TEXTS in summa_source.py; README.md here says where it comes from),
corrected to the old printings by summa-corrections.json (made by compare_summa.py), summa-by-hand.json and
summa-references.json.

Output: { "a<article>.<section>": "English", ... } with the keys the reader gives the Latin's paragraphs, and summa/en/index.json
with the counts and the paragraphs that have no English of their own. Where the English divides an article
otherwise than the Latin on the site does, fit() puts the pieces beside the Latin they translate.
"""
import glob, json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from summa_source import TEXTS, corrections, put_all_right, transcription

# Four passages that the old printings have and the transcription lacks, read from the scans' text beside the page.
ADDED = {
    # https://archive.org/details/summatheologicao0004thom (Burns Oates & Washbourne, 1922), Question 76, third article
    ("ia", 76, 3): ("o3", "Obj. 3: Further, the Philosopher says (De Gener. Animal. ii, 3) that the embryo is an animal before it is a man. But this would be impossible if the essence of the sensitive soul were the same as that of the intellectual soul; for an animal is such by its sensitive soul, while a man is a man by the intellectual soul. Therefore in man the essence of the sensitive soul is not the same as the essence of the intellectual soul."),
    # https://archive.org/details/summatheologicao0004thom (1922), Question 89, third article: the second "On the contrary"
    ("ia", 89, 3): ("sc2", "Further, if the soul as soon as separated gained knowledge of all natural things, the efforts of men to know would be vain and profitless. But this would be unreasonable. Therefore the separated soul does not know all natural things."),
    # https://archive.org/details/summatheologicao0007thom (1927), Question 88, fourth article
    ("iaiiae", 88, 4): ("sc", "On the contrary, Things that differ infinitely are not changed into one another. Now venial and mortal sin differ infinitely, as is evident from what has been said above (Q. 72, A. 5, ad 1; Q. 87, A. 5, ad 1). Therefore a venial sin cannot become mortal."),
    # pages 1 and 2 of https://archive.org/details/summatheologi09thom (R. & T. Washbourne, 1917), which misprints "virture"
    ("iiaiiae", 0, 0): ("i", "After the general treatise of virtues and vices, and other matters connected with the matter of morals, we must now consider each of these things in particular: for there is little use in speaking about moral matters in general, since actions are about particular things. Now moral matters can be considered in particular from two points of view: first, from the point of view of the moral matter itself, for instance by considering a particular virtue or a particular vice; secondly, from the point of view of the various states of man, for instance by considering subjects and superiors, active life and contemplative life, or any other differences among men. Accordingly, we shall treat first in a special way of those matters which regard all the states of man, secondly in a special way, of those matters which regard particular states.\nAs to the first, we must observe that if we were to treat of each virtue, gift, vice and precept separately, we should have to say the same thing over and over again. For if one wished to treat adequately of this precept: Thou shalt not commit adultery, he would have to inquire about adultery which is a sin, the knowledge about which depends on his knowledge of the opposite virtue. The shorter and quicker method, therefore, will be if we include the consideration of each virtue, together with its corresponding gift, opposite vice, and affirmative and negative precepts, in the same treatise. Moreover this method will be suitable to the vices according to their proper species. For it has been shown above (I-II, QQ. 18, 72, 73) that vices and sins differ in species according to the matter or object, and not according to other differences of sins, for instance, in respect of being sins of thought, word and deed, or committed through weakness, ignorance or malice, and other like differences. Now the matter about which a virtue does right, and the opposite vice deviates from the right, is the same.\nAccordingly we may reduce the whole of moral matters to the consideration of the virtues, which virtues themselves may be reduced to seven in number, three of which are theological, and of these we must treat first: while the other four are the cardinal virtues, of which we shall treat afterwards. Of the intellectual virtues there is one, prudence, which is included and reckoned among the cardinal virtues: whereas art does not pertain to moral science which is concerned with things to be done, for art is right reason about things to be made, as stated above (I-II, Q. 57, AA. 3, 4). The other three intellectual virtues, namely, wisdom, understanding and knowledge agree, even in name, with some of the gifts of the Holy Ghost. Wherefore we shall consider them while considering the gifts corresponding to those virtues. The other moral virtues are all in some way reducible to the cardinal virtues, as was explained above (I-II, Q. 61, A. 3). Hence in treating about each cardinal virtue we shall treat also of all the virtues which, in any way whatever, belong to that virtue, as also of the opposite vices. In this way no matter pertaining to morals will be overlooked."),
}
# Two replies that the printings of 1913 and 1922 don't have (a later edition added them): left out from these words on.
LEFT_OUT = {("iiia", 22, 2, "ad2"): "\n[*Some editions", ("iiaiiae", 184, 5, "ad3"): "Reply Obj. 3"}
ORDINALS = "first second third fourth fifth sixth seventh eighth ninth tenth".split()


def clean(t):
    t = re.sub(r" ?\[\*[^\]]*(\]|$)", "", t)    # footnotes: left out
    t = re.sub(r"\*\]|\]\*|\*", "", t)    # and the marks of those already gone
    t = re.sub(r" ?(--|\u2014) ?", "\u2014", t.replace("_", "").replace("[(", "("))
    t = re.sub(r"(?<![. ])\.\.(?!\.)|(?<=\.\")\.(?!\.)", lambda m: "." if len(m[0]) == 2 else "", re.sub(r" +([,;])", r"\1", t))    # doubled full stops
    return re.sub(r" +", " ", t).strip()


def numbered(secs):
    """the sections with their numbers put right where the transcription misprints one, and one name each"""
    out, seen_r = [], False
    for k, t in secs:
        if k == "r": seen_r = True
        if seen_r and k[0] == "o": k = "ad" + k[1:]
        ks = [k]
        if "+" in k: a, b = k[2:].split("+"); ks = ["ad" + a, "ad" + b]
        for x in ks: out.append([x, t])
    for i in range(1, len(out)):
        a, b = out[i - 1][0], out[i][0]
        if a == b and a[-1].isdigit():
            pre, n = re.match(r"(\D+)(\d+)", a).groups(); n = int(n)
            names = [k for k, _ in out]
            if n > 1 and f"{pre}{n - 1}" not in names: out[i - 1][0] = f"{pre}{n - 1}"
            elif f"{pre}{n + 1}" not in names: out[i][0] = f"{pre}{n + 1}"
    done = []
    for k, t in out:
        same = next((d for d in done if d[0] == k), None)
        if same: same[1] += "\n" + t
        else: done.append([k, t])
    return done


def with_added(secs, at):
    """the article's sections with the passage of ADDED in its place: an objection moves those after it one number on"""
    if at not in ADDED: return secs
    new, t = ADDED[at]
    if new[0] != "o":
        i = [k for k, _ in secs].index("r")
        return secs[:i] + [[new, t]] + secs[i:]
    i = [k for k, _ in secs].index(new)
    after = [[f"o{int(k[1:]) + 1}", re.sub(r"^Obj\. \d+", f"Obj. {int(k[1:]) + 1}", x)] if k[0] == "o" else [k, x] for k, x in secs[i:]]
    return secs[:i] + [[new, t]] + after


def split_up(want, secs):
    """the pieces of the English that hold two of the Latin's paragraphs, divided where they do: a second "Sed contra"
    (a paragraph of its own), or a reply that is only a closing sentence ("Hence the reply to the second objection")"""
    more = [k for k in want if re.fullmatch(r"sc\d", k)]
    s = next((s for s in secs if s[0] == "sc"), None)
    if more and s and s[1].count("\n") == len(more):
        paras = s[1].split("\n")
        i = secs.index(s)
        secs[i:i + 1] = [[k, p] for k, p in zip(["sc"] + more, paras)]
    for k in [k for k in want if re.fullmatch(r"ad\d+", k) and k not in [x for x, _ in secs]]:
        n = int(k[2:])
        if n > 10: continue
        said = lambda p: re.search(ORDINALS[n - 1] + r"\b", p, re.I) and re.search(r"(?i)repl|answer|solution|objection", p)
        for s in secs:
            if s[0][0] not in "ar": continue
            paras = s[1].split("\n")
            hit = next((i for i, p in enumerate(paras) if i and said(p) and len(p) < 700), 0)
            last = re.split(r"(?<=[.?!]) (?=[A-Z])", paras[-1])
            if not hit and len(last) > 1 and said(last[-1]):
                paras[-1:] = [" ".join(last[:-1]), last[-1]]; hit = len(paras) - 1
            if hit:
                s[1] = "\n".join(paras[:hit])
                secs.insert(secs.index(s) + 1, [k, "\n".join(paras[hit:])])
                break


def fit(latin, secs):
    """{ the Latin's section: its English }, the Latin's sections without any, and how many pieces were joined.
    latin is { section: text }. Where both have the same sections, that is all. Where not (the Latin on the site runs
    two paragraphs into one, or numbers an argument otherwise), the pieces are put in the Latin's order by their
    kind and length."""
    keys = list(latin)
    split_up([k for k in keys if k not in [x for x, _ in secs]], secs)
    if keys == [k for k, _ in secs]: return dict(map(tuple, secs)), [], 0
    kind = lambda k: re.match(r"[a-z]+", k)[0]
    n, m = len(keys), len(secs)
    def cost(i, js):
        t = " ".join(secs[j][1] for j in js)
        c = 2 * abs(math.log(len(t) / 1.13 / len(latin[keys[i]]))) + 0.7 * (len(js) - 1)
        for j in js:
            a, b = kind(keys[i]), kind(secs[j][0])
            if a != b: c += 0.6 if {a, b} == {"o", "sc"} else 1.5 if j != js[0] else 5
        a, b = keys[i], secs[js[0]][0]
        if "~" in a and a != b: c += 8    # (the Latin's second run of replies, to the arguments after the Sed contra)
        return c + (0 if a == b else 3 if a[:2] == b[:2] == "ad" else 1.5 if a[:2] == "sc" else 0.2)    # a reply says which it is in both
    best = {(0, 0): (0, None)}
    for i in range(n + 1):
        for j in range(m + 1):
            if (i, j) not in best: continue
            c = best[i, j][0]
            if i < n:
                steps = [(c + 4, (i + 1, j))] + [(c + cost(i, range(j, j + k)), (i + 1, j + k)) for k in range(1, 5) if j + k <= m]
                for v, to in steps:
                    if to not in best or v < best[to][0]: best[to] = (v, (i, j))
    out, at = {}, (n, m)
    while at != (0, 0):
        i, j = best[at][1]
        if at[1] > j: out[keys[i]] = "\n".join(t for _, t in secs[j:at[1]])
        at = i, j
    return out, [k for k in keys if k not in out], m - len(out)


def main():
    d = sys.argv[1] if len(sys.argv) > 1 else "/tmp/summa-scans"
    fixes = corrections()
    out_dir = os.path.join(ROOT, "summa", "en")
    os.makedirs(out_dir, exist_ok=True)
    have = total = joined = 0
    missing, uneven = {}, []
    for part in TEXTS:
        english = transcription(d, part)
        for (p, q, n, k), start in LEFT_OUT.items():
            if p == part: english[q, n] = [(x, t[:t.index(start)] if x == k else t) for x, t in english[q, n] if x != k or t.index(start)]
        for at, (k, t) in ADDED.items():
            if at[0] == part and k == "i": english[at[1:]] = [(k, t)]
        for (q, n), secs in english.items():
            for i, (k, t) in enumerate(secs):
                t = re.sub(r" ?\[\*[^\]]*\]", "", t)
                at = f"{part}-{q}-{n}-{k}"
                secs[i] = (k, clean(put_all_right(t, fixes, at)))
        for f in sorted(glob.glob(os.path.join(ROOT, "summa", part, "*.json"))):
            with open(f, encoding="utf8") as h: la = json.load(h)
            q, out = la["q"], {}
            if la.get("intro"):
                total += 1
                if (q, 0) in english: out["i"] = english[q, 0][0][1]; have += 1
                else: missing[f"{part}-{q}"] = ["i"]
            for a in la["arts"]:
                text = dict(a["secs"])
                keys = list(text)
                total += len(keys)
                if (q, a["n"]) not in english: missing[f"{part}-{q}-{a['n']}"] = keys; continue
                en, want, ran_on = fit(text, with_added(numbered(english[q, a["n"]]), (part, q, a["n"])))
                joined += ran_on
                if want: missing[f"{part}-{q}-{a['n']}"] = want
                for k in keys:
                    if k in en:
                        out[f"a{a['n']}.{k}"] = en[k]; have += 1
                        uneven.append((len(en[k]) / len(text[k]), f"{part}-{q}-{a['n']}-{k}", ran_on, want))
            if out:
                with open(os.path.join(out_dir, f"{part}-{q}.json"), "w", encoding="utf8") as h: json.dump(out, h, ensure_ascii=False, separators=(",", ":"))
    if any(fixes): sys.exit(f"corrections for no section: {[at for f in fixes for at in f]}")
    with open(os.path.join(out_dir, "index.json"), "w", encoding="utf8") as h: json.dump({"sections": have, "latin": total, "missing": missing}, h, separators=(",", ":"))
    print(f"{have:,} of {total:,} paragraphs have their English; {joined} pieces of the English share a paragraph with another, as in the Latin; {sum(map(len, missing.values()))} have none of their own")
    if "--uneven" in sys.argv:
        uneven.sort()
        for r in uneven[:120] + uneven[-120:]: print(f"{r[0]:.2f}", *r[1:])
        print(json.dumps(missing))


if __name__ == "__main__": main()
