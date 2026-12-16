#!/usr/bin/env python3
"""Score OCR models on held-out lines: character and word error rates.

Each model reads every line image in <lines-dir> (made by training_lines.py, from pages
that were left out of training), and its text is compared with the checked text in the
matching .gt.txt file.

usage: python3 tools/ocr/eval_model.py <lines-dir> <out.json> NAME=TESSDATA_DIR:LANG [...]
"""
import glob
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor


def distance(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def read(img, tessdata, lang):
    env = dict(os.environ, OMP_THREAD_LIMIT="1")
    r = subprocess.run(["tesseract", img, "stdout", "--tessdata-dir", tessdata, "-l", lang, "--psm", "7"],
                       capture_output=True, text=True, env=env)
    return " ".join(r.stdout.split())


def main(lines_dir, out_path, specs):
    imgs = sorted(glob.glob(os.path.join(lines_dir, "*.png")))
    truth = {i: " ".join(open(i[:-4] + ".gt.txt", encoding="utf-8").read().split()) for i in imgs}
    result = {"lines": len(imgs), "models": {}}
    for spec in specs:
        name, rest = spec.split("=", 1)
        tessdata, lang = rest.rsplit(":", 1)
        with ThreadPoolExecutor(os.cpu_count() or 2) as ex:
            got = dict(zip(imgs, ex.map(lambda i: read(i, tessdata, lang), imgs)))
        chars = sum(len(truth[i]) for i in imgs)
        cerr = sum(distance(got[i], truth[i]) for i in imgs)
        words = sum(len(truth[i].split()) for i in imgs)
        ns = lambda t: t.replace(" ", "")
        nerr = sum(distance(ns(got[i]), ns(truth[i])) for i in imgs)
        nchars = sum(len(ns(truth[i])) for i in imgs)
        werr = sum(distance(got[i].split(), truth[i].split()) for i in imgs)
        worst = sorted(imgs, key=lambda i: -distance(got[i], truth[i]))[:15]
        result["models"][name] = {
            "tessdata": tessdata, "lang": lang,
            "char_error_rate": round(cerr / chars, 4),
            # the print spaces letters widely in justified lines; spaces aside, did it read the letters?
            "char_error_rate_ignoring_spaces": round(nerr / nchars, 4), "word_error_rate": round(werr / words, 4),
            "chars": chars, "words": words,
            "worst_lines": [{"line": os.path.basename(i)[:-4], "truth": truth[i], "read": got[i]} for i in worst],
        }
        print(f"{name}: CER {100 * cerr / chars:.2f}%  CER without spaces {100 * nerr / nchars:.2f}%  WER {100 * werr / words:.2f}%")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
