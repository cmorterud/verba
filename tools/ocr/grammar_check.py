#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Grammar check for OCR text: parse each sentence and flag words that don't fit.

The Verba engine checks that each word is a Latin form, but an OCR slip can turn one
real word into another ("cum" read as "eum", "dic" as "die"). Those only show up in
context. This step parses the OCR text with Stanza, a neural parser trained on Latin
treebanks (default: ITTB, Thomas Aquinas; or PROIEL, the Vulgate and others), and
flags places where the parse breaks down:

  - agreement: an adjective or determiner whose case or number differs from its noun,
    or a subject whose number differs from its verb;
  - unplaceable: a word the parser could not attach sensibly (relation "dep",
    "orphan" or part of speech "X").

These are hints for review, never automatic changes. Output: <ocr-dir>/grammar.json
with one entry per flagged word (leaf, bbox, text, reason, the parse around it), and a
summary.

usage: python3 tools/ocr/grammar_check.py <ocr-dir> [--words words.json] [--package ittb]
       [--out grammar.json]
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bulk import ensure_local  # noqa: E402

PUNCT_END = re.compile(r"[.?!;:]+[\"'’”»)]*$")


def tokens_from_words(words):
    """Split the word list into sentences of tokens, keeping each token's word index."""
    sents, cur = [], []
    for i, w in enumerate(words):
        if w.get("heading"):
            continue
        text = w.get("text", w["ocr"])
        if not text:
            continue
        for part in text.split():
            m = re.match(r"^([^\w]*)(.*?)([^\w]*)$", part, re.U)
            lead, core, trail = m.groups()
            for p in lead:
                if p.strip():
                    cur.append((p, i, True))
            if core:
                cur.append((core, i, False))
            for p in trail:
                if p.strip():
                    cur.append((p, i, True))
            if PUNCT_END.search(part) and cur:
                sents.append(cur)
                cur = []
    if cur:
        sents.append(cur)
    # very long runs (missed punctuation) are split, so the parser stays sane
    out = []
    for s in sents:
        while len(s) > 80:
            out.append(s[:80])
            s = s[80:]
        out.append(s)
    return out


def feats(word):
    return dict(f.split("=", 1) for f in word.feats.split("|")) if word.feats else {}


def check_sentence(sent):
    """Yield (word, reason) for words that don't fit the parse."""
    words = sent.words
    for w in words:
        if w.upos == "PUNCT":
            continue
        f = feats(w)
        head = words[w.head - 1] if w.head > 0 else None
        hf = feats(head) if head is not None else {}
        rel = w.deprel.split(":")[0]
        if rel in ("amod", "det") and head is not None and head.upos in ("NOUN", "PROPN", "PRON"):
            for k in ("Case", "Number"):
                if k in f and k in hf and f[k] != hf[k]:
                    yield w, f"{k.lower()} doesn't agree with '{head.text}' ({f[k]} vs {hf[k]})"
                    break
        elif rel == "nsubj" and head is not None and head.upos in ("VERB", "AUX") and hf.get("VerbForm") == "Fin":
            if "Number" in f and "Number" in hf and f["Number"] != hf["Number"] and f.get("PronType") != "Rel":
                yield w, f"subject number doesn't agree with verb '{head.text}' ({f['Number']} vs {hf['Number']})"
        if rel in ("dep", "orphan") or w.upos == "X":
            yield w, f"parser can't place it ({w.upos}, {w.deprel})"


def resave_legacy_models(model_dir):
    """Some of Stanza's Latin models are saved in PyTorch's pre-1.6 file format, which Stanza
    loads with weights_only=True and newer PyTorch refuses. Re-save those files (downloaded
    from Stanza's own model repository) in the current format, once."""
    import pickle
    import torch
    for root, _, files in os.walk(model_dir):
        for name in files:
            if not name.endswith(".pt"):
                continue
            path = os.path.join(root, name)
            try:
                torch.load(path, map_location="cpu", weights_only=True)
            except pickle.UnpicklingError:
                # the downloaded file can be a read-only link into the download cache:
                # write a new file beside it and put that in its place
                tmp = path + ".resaved"
                torch.save(torch.load(path, map_location="cpu", weights_only=False), tmp)
                os.replace(tmp, path)
                print(f"re-saved {os.path.relpath(path, model_dir)} in the current PyTorch format")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ocr_dir")
    ap.add_argument("--words", default="words.json")
    ap.add_argument("--package", default="ittb")
    ap.add_argument("--out", default="grammar.json")
    a = ap.parse_args()

    import stanza  # noqa: E402  (heavy; imported only when run)

    words = json.load(open(ensure_local(os.path.join(a.ocr_dir, a.words)), encoding="utf-8"))["words"]
    sents = tokens_from_words(words)
    # models are downloaded once (from the Hugging Face Hub) and kept in the workflow's
    # cache; later runs use them without asking the Hub again
    procs = "tokenize,pos,lemma,depparse"
    try:
        nlp = stanza.Pipeline("la", package=a.package, processors=procs, tokenize_pretokenized=True,
                              verbose=False, download_method=None)
    except Exception:
        if not os.path.exists(os.path.join(stanza.resources.common.DEFAULT_MODEL_DIR, "resources.json")):
            stanza.download("la", package=a.package, processors=procs, verbose=False)
        resave_legacy_models(stanza.resources.common.DEFAULT_MODEL_DIR)
        nlp = stanza.Pipeline("la", package=a.package, processors=procs, tokenize_pretokenized=True,
                              verbose=False, download_method=None)
    doc = nlp([[t for t, _, _ in s] for s in sents])

    flagged = {}
    for s, parsed in zip(sents, doc.sentences):
        for w, reason in check_sentence(parsed):
            tok_i = w.id - 1 if isinstance(w.id, int) else w.id[0] - 1
            if tok_i >= len(s):
                continue
            wi = s[tok_i][1]
            ww = words[wi]
            e = flagged.setdefault(wi, {
                "leaf": ww["leaf"], "bbox": ww["bbox"], "text": ww.get("text", ww["ocr"]),
                "ocr": ww["ocr"], "reasons": [],
                "context": " ".join(t.text for t in parsed.words),
                "parse": f"{w.upos} {w.feats or ''} -> {w.deprel}",
            })
            if reason not in e["reasons"]:
                e["reasons"].append(reason)

    out = {
        "parser": {"stanza": stanza.__version__, "language": "la", "package": a.package},
        "source": a.words,
        "sentences": len(sents),
        "tokens": sum(len(s) for s in sents),
        "flagged_words": len(flagged),
        "by_reason": {},
        "flags": [flagged[k] for k in sorted(flagged)],
    }
    for e in out["flags"]:
        kind = e["reasons"][0].split(" ")[0]
        out["by_reason"][kind] = out["by_reason"].get(kind, 0) + 1
    with open(os.path.join(a.ocr_dir, a.out), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: out[k] for k in ("sentences", "tokens", "flagged_words", "by_reason")}))


if __name__ == "__main__":
    sys.exit(main())
