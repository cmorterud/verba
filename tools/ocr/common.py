# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Shared helpers for the scan-to-text pipeline in tools/ocr/."""
import hashlib
import json
import re
import time
import unicodedata
import urllib.error
import urllib.request

USER_AGENT = "ocr-pipeline/0.1 (python-urllib)"


def load_manifest(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save_json(path, data, indent=1):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=indent)
        f.write("\n")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def http_get(url, tries=5, timeout=120, headers=None):
    """GET a URL and return the response object, retrying with backoff."""
    delay = 2
    for attempt in range(1, tries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
            return urllib.request.urlopen(req, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403, 404, 410) or attempt == tries:
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if attempt == tries:
                raise
        time.sleep(delay)
        delay *= 2


def http_get_bytes(url, **kw):
    with http_get(url, **kw) as r:
        return r.read()


def norm_token(word):
    """Normalize a Latin word for comparison: case, ligatures, i/j and u/v, punctuation."""
    w = unicodedata.normalize("NFKD", word.lower())
    w = w.replace("æ", "ae").replace("œ", "oe").replace("ſ", "s")
    w = "".join(c for c in w if not unicodedata.combining(c))
    w = w.replace("j", "i").replace("v", "u")
    return re.sub(r"[^a-z]", "", w)


def norm_text(text):
    return " ".join(t for t in (norm_token(w) for w in text.split()) if t)
