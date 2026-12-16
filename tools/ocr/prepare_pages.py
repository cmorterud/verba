#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Prepare each page image for OCR: recover the margins the Archive cropped away.

The Archive's processed page images ("_jp2.zip") are cropped, sometimes through the
first letters of a line, and downscaled. Where the item also has the camera's original
images ("_orig_jp2.tar"), this step finds the processed page inside the original (by
matching image features), cuts the same page out of the original with a margin around
it, at the original's resolution. Inside the page it keeps the processed pixels, so only
the margins are new. Without an original the page is used as it is.

Every word the OCR finds is mapped back into the processed image's coordinates, so word
positions (and the readings in corrections.json, which are tied to them) mean the same
thing as before. Words recovered from the margin get coordinates just outside the
processed image.

For each page, writes <prepared-dir>/<leaf>.png and records in <ocr-dir>/prepared.json:
which image it was cut from (with sha256), the affine transform from prepared-image
pixels to processed-image coordinates, the measured tilt of the text, the area that holds real
image data ("frame", in processed coordinates), and the prepared image's sha256.

usage: python3 tools/ocr/prepare_pages.py <manifest.json> <scans-dir> <prepared-dir> <ocr-dir>
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load_manifest, save_json, sha256_file  # noqa: E402

MARGIN_X = 0.03      # margin added left and right, as a share of the processed width
MARGIN_Y = 0.0       # top and bottom (the crops cut into lines at the sides, not the ends)
MAX_SCALE = 3.0      # prepared pixels per processed pixel, at most
MIN_INLIERS = 80     # matched features needed to trust the registration


def gray(path):
    img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    if img is None:  # some JPEG 2000 files OpenCV can't read
        from PIL import Image
        img = np.array(Image.open(path).convert("L"))
    return img


def register(proc, orig):
    """2x3 similarity transform from processed to original pixels, and its inlier count."""
    k = min(1.0, 2.0 * proc.shape[1] / orig.shape[1])  # match at about the processed size
    small = cv2.resize(orig, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else orig
    orb = cv2.ORB_create(nfeatures=8000)
    kp1, d1 = orb.detectAndCompute(proc, None)
    kp2, d2 = orb.detectAndCompute(small, None)
    if d1 is None or d2 is None:
        return None, 0
    pairs = cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(d1, d2, k=2)
    good = [m for m, n in (p for p in pairs if len(p) == 2) if m.distance < 0.8 * n.distance]
    if len(good) < MIN_INLIERS:
        return None, len(good)
    src = np.float32([kp1[m.queryIdx].pt for m in good])
    dst = np.float32([kp2[m.trainIdx].pt for m in good]) / k
    M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=3.0 / k,
                                          maxIters=5000, confidence=0.999)
    return M, int(inl.sum()) if inl is not None else 0


def skew_angle(img):
    """Angle (degrees) that makes the text lines horizontal, by projection profiles."""
    small = cv2.resize(img, (1000, round(img.shape[0] * 1000 / img.shape[1])), interpolation=cv2.INTER_AREA)
    ink = (cv2.threshold(small, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1] > 0).astype(np.float32)
    h, w = ink.shape
    best, best_score = 0.0, -1.0
    for a in np.arange(-3.0, 3.01, 0.1):
        R = cv2.getRotationMatrix2D((w / 2, h / 2), a, 1.0)
        rows = cv2.warpAffine(ink, R, (w, h)).sum(axis=1)
        score = float(np.var(rows))
        if score > best_score:
            best, best_score = float(a), score
    return round(best, 2)


def match_tones(img, ref, where):
    """Map img's grey levels so that, where both have data, they match ref's (histogram matching)."""
    a, b = img[where].ravel(), ref[where].ravel()
    if a.size < 1000:
        return img
    qa = np.percentile(a, np.linspace(0, 100, 257))
    qb = np.percentile(b, np.linspace(0, 100, 257))
    lut = np.interp(np.arange(256), qa, qb).clip(0, 255).astype(np.uint8)
    return cv2.LUT(img, lut)


def as3(M):
    return np.vstack([M, [0, 0, 1]])


def prepare(page, scans_dir, out_dir):
    cv2.setRNGSeed(0)  # same inputs, same result: the training run re-makes these images
    proc_path = os.path.join(scans_dir, page["file"])
    proc = gray(proc_path)
    H, W = proc.shape
    rec = {"leaf": page["leaf"], "processed": page["file"], "processed_sha256": sha256_file(proc_path)}
    orig_info = page.get("original")
    src, M = proc, np.float32([[1, 0, 0], [0, 1, 0]])  # processed -> source pixels
    if orig_info and os.path.exists(os.path.join(scans_dir, orig_info["file"])):
        orig_path = os.path.join(scans_dir, orig_info["file"])
        orig = gray(orig_path)
        Mo, inliers = register(proc, orig)
        rec["registration_inliers"] = inliers
        if Mo is not None and inliers >= MIN_INLIERS:
            src, M = orig, Mo
            rec["source"] = orig_info["file"]
            rec["source_sha256"] = sha256_file(orig_path)
        else:
            rec["note"] = "could not place the processed page in the original; used the processed image"
    rec.setdefault("source", page["file"])
    rec.setdefault("source_sha256", rec["processed_sha256"])

    # fill outside the image with the paper's own tone: a white fill next to tan paper
    # makes Tesseract's global threshold read the whole page as ink
    paper = int(np.percentile(proc, 75))
    # output pixels -> processed coordinates: p = out / S - margin
    S = min(MAX_SCALE, max(1.0, float(np.hypot(M[0, 0], M[1, 0]))))
    # margins only where an original can fill them: an empty margin leaves a visible seam
    # at the crop's edge that the OCR reads as a letter
    mx, my = (round(MARGIN_X * W), round(MARGIN_Y * H)) if src is not proc else (0, 0)
    out_w, out_h = round((W + 2 * mx) * S), round((H + 2 * my) * S)
    out_to_proc = np.float64([[1 / S, 0, -mx], [0, 1 / S, -my], [0, 0, 1]])
    out_to_src = as3(M) @ out_to_proc
    img = cv2.warpAffine(src, np.linalg.inv(out_to_src)[:2], (out_w, out_h),
                         flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=paper)
    # where real image data lies (the rest is white fill), in processed coordinates
    valid = cv2.warpAffine(np.full(src.shape, 255, np.uint8), np.linalg.inv(out_to_src)[:2], (out_w, out_h),
                           flags=cv2.INTER_NEAREST, borderValue=0)
    if src is not proc:
        # Inside the processed page, use the processed pixels themselves, so the OCR there
        # reads exactly what it read before; the original only supplies the margins, with
        # its tones matched to the processed page (camera originals are flatter and darker).
        inner = cv2.warpAffine(proc, np.linalg.inv(out_to_proc)[:2], (out_w, out_h),
                               flags=cv2.INTER_CUBIC, borderValue=0)
        mask = cv2.warpAffine(np.full(proc.shape, 255, np.uint8), np.linalg.inv(out_to_proc)[:2], (out_w, out_h),
                              flags=cv2.INTER_NEAREST, borderValue=0) > 0
        img = match_tones(img, inner, mask & (valid > 0))
        img[mask] = inner[mask]

    # The text's tilt is measured and recorded, but the page is not rotated: tested on
    # Book 1, rotating cost more letters at the line starts than it saved, and Tesseract
    # copes with a tilt of a degree or so by itself.
    angle = skew_angle(proc)
    ys, xs = np.nonzero(valid > 0)
    # the frame: the part of the page with image data, shrunk a little at its edges
    corners = np.float64([[xs.min() + 2, ys.min() + 2, 1], [xs.max() - 2, ys.max() - 2, 1]]).T
    fx, fy = (out_to_proc @ corners)[:2]

    out_path = os.path.join(out_dir, f"{page['leaf']:04d}.png")
    cv2.imwrite(out_path, img)
    rec.update({
        "prepared": os.path.basename(out_path),
        "prepared_size": [out_w, out_h],
        "prepared_sha256": sha256_file(out_path),
        "scale": round(S, 4),
        "tilt_degrees": angle,
        "to_processed": [[round(v, 8) for v in row] for row in out_to_proc[:2].tolist()],
        "frame": [round(min(fx)), round(min(fy)), round(max(fx)), round(max(fy))],
    })
    return rec


def main(manifest_path, scans_dir, out_dir, ocr_dir):
    manifest = load_manifest(manifest_path)
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(ocr_dir, exist_ok=True)
    cv2.setNumThreads(1)
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as pool:
        recs = list(pool.map(lambda p: prepare(p, scans_dir, out_dir), manifest["pages"]))
    for r in recs:
        src = "original" if r["source"] != r["processed"] else "processed"
        print(f"leaf {r['leaf']}: from {src} image, x{r['scale']}, tilt {r['tilt_degrees']} deg,"
              f" frame {r['frame']}" + (f", {r.get('registration_inliers')} features matched" if "registration_inliers" in r else ""))
    save_json(os.path.join(ocr_dir, "prepared.json"), {
        "about": "how each page image was prepared for OCR; see tools/ocr/prepare_pages.py",
        "margin": [MARGIN_X, MARGIN_Y],
        "pages": {str(r["leaf"]): r for r in recs},
    })


if __name__ == "__main__":
    main(*sys.argv[1:5])
