# Scan mirror

A compact copy of the scan pages the OCR pipeline reads, kept in Cloudflare R2 in case
the source library moves or goes down. `mirror_scans.py` explains the format; in short:

- Only the files the manifest's pages name are mirrored (each page image and, where
  listed, the camera's original). Never the Archive's whole zip, tar or PDF.
- JPEGs are repacked with JPEG XL lossless transcoding; JPEG 2000 and other formats get
  zstd when it saves 3% or more, else a plain copy. Every object rebuilds the original
  file byte for byte, so the manifest's sha256 still verifies.
- `sources/<source>/mirror.json` records, per file, the original's sha256 and size and the
  stored object's name, codec, sha256 and size.

`.github/workflows/mirror.yml` packs, proves every object restores to its original hash,
and uploads when the R2 secrets are set (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET`). Without them it only packs, checks and reports.

## Still to wire in (after the page-preparation work on the OCR pipeline merges)

- `tools/ocr/fetch_scans.py`, in `main()` where a page's download is tried from
  `page["url"]` and then `mirror_base + file`: the second source should instead call
  `mirror_scans.restore(index, base, scan_dir, only={file})`, since mirror objects are
  `.jxl`/`.zst`, not the plain file. Same for the originals' tar in `fetch_originals()`:
  on failure, restore the needed originals from the mirror. `base` is either a public R2
  URL or a folder filled first with `aws s3 sync` using the secrets.
- `.github/workflows/ocr.yml`, step "Mirror scans to Cloudflare R2": it syncs the whole
  `scans/<source>` folder, which can include downloaded bundles. Replace it with the pack
  and upload steps from `mirror.yml`, or drop it and run `mirror.yml` after OCR runs.
