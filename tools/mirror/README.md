# Scan mirror

A compact copy of the scan pages the OCR pipeline reads, kept in Cloudflare R2 in case
the source library moves or goes down. `mirror_scans.py` explains the format; in short:

- Only the files the manifest's pages name are mirrored (each page image and, where
  listed, the camera's original). Never the Archive's whole zip, tar or PDF.
- JPEGs are repacked with JPEG XL lossless transcoding; JPEG 2000 and other formats get
  zstd when it saves 3% or more, else a plain copy. Every object rebuilds the original
  file byte for byte, so the manifest's sha256 still verifies.
- `mirror.json` records, per file, the original's sha256 and size and the stored object's
  name, codec, sha256 and size. It is uploaded beside the objects (`<source>/mirror.json`
  in the bucket) and kept as a run artifact.

`.github/workflows/mirror.yml` packs and proves every object restores to its original
hash on every branch. Only on main does a second job upload, inside the GitHub
environment `r2-mirror`, which holds the secrets and which only main may use.

## Setting up R2

Run `tools/mirror/setup-r2.sh [account-id] [bucket]` once on your own computer, with a
temporary Cloudflare token that has Workers R2 Storage Edit and Account API Tokens Edit.
It creates the bucket (default `verba-scans`), a token that can read and write objects in
that bucket only, the `r2-mirror` environment limited to main, and the four secrets
(`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` = the token's id, `R2_SECRET_ACCESS_KEY` = sha256 of
the token's value, `R2_BUCKET`). It never prints the secret. Delete the temporary token
afterwards. Re-running it rotates the key and offers to revoke the old one.

## Still to wire in (after the page-preparation work on the OCR pipeline merges)

- `tools/ocr/fetch_scans.py`, in `main()` where a page's download is tried from
  `page["url"]` and then `mirror_base + file`: the second source should instead call
  `mirror_scans.restore(index, base, scan_dir, only={file})`, since mirror objects are
  `.jxl`/`.zst`, not the plain file. Same for the originals' tar in `fetch_originals()`:
  on failure, restore the needed originals from the mirror. `base` is either a public R2
  URL or a folder filled first with `aws s3 sync` using the secrets.

## How OCR runs fill the mirror

The bucket's keys are only in the `r2-mirror` environment, which only main may use. Keep
them out of the repository's own secrets, which any branch can read. OCR runs on a branch
read pages without mirroring them. After merging, run `ocr.yml` on main with `mirror_only`
and `missing`.

In such a run, each parallel job packs the pages it
just downloaded (`mirror_scans.py pack` on its own shard), proves they restore, and syncs
the objects to `<source>/` in the bucket; the collect job merges the jobs' indexes with
the one already in the bucket (`mirror_scans.py merge`) and uploads `<source>/mirror.json`.
This works for any source (the Vulgate scans included). `mirror.yml` is still there for a one-off
mirror of a small source (it downloads every page in one job, too slow for the Vulgate),
and accepts `scan-manifest.json` as well as `manifest.json`.

In a `mirror_only` run, `missing` skips pages the mirror has, and `shown` keeps only the pages the site's word popup shows.

## Web copies for the reader

The word popup loads grayscale AVIF copies of the pages from `<bucket>/web/<source>/`
(`web_pages.py`). `mirror.yml` makes them for a whole manifest in one job, which is fine
for one small book. For large sources run `.github/workflows/web-pages.yml` on main: it
splits the pages into parallel shards, makes only the pages a text's popup uses when given
`text` (from `<text>/scan/index.json`, planned by `web_plan.py`), and skips pages already
in the bucket, so a rerun fills only the gaps.

The copies are AVIF at quality 25, about a third of the size of the WebP copies the site
used until December 2026 (`format` can still make WebP). The mirrored originals are never
recompressed: only these display copies are.

`web-clean.yml` deletes the WebP copies the AVIF ones replaced. It first checks (with
`web_clean.py`) that every page shown has an AVIF copy and that every original is in the
mirror, and deletes only when `delete` is ticked.
