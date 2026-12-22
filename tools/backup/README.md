# The backup

Every Sunday `backup.yml` copies to Cloudflare R2 what only GitHub holds: git, with every branch and its history, and the OCR data of every word, which is in GitHub Releases. The bucket already holds the scans (`tools/mirror/`), so with this it holds everything Verba is made from.

It is in the scans' bucket under `backup/`, about 1.4 GB, and can be read by anyone, as the repository can:

| | |
| --- | --- |
| `backup/manifest.json` | what the backup holds, with every size and sha256 |
| `backup/git/verba-<date>.bundle` | the whole repository in one file; the newest 8 are kept |
| `backup/releases/<tag>/<file>` | each release's files, never deleted |

Each run reads all of it back, clones the bundle and compares the hashes before it calls itself done. If a run fails, an issue is opened. GitHub stops scheduled jobs in a repository with no commits for 60 days; it sends an email first, and a button on the Actions page starts them again.

## To restore

The repository, from the newest bundle named in the manifest:

```sh
curl -O https://scans.verbalatin.org/backup/manifest.json
curl -O https://scans.verbalatin.org/backup/git/verba-<date>.bundle
shasum -a 256 verba-<date>.bundle         # as in manifest.json
git clone --mirror verba-<date>.bundle verba.git
cd verba.git && git push --mirror https://github.com/<owner>/<new repository>.git
```

Then the release files: for each entry under `releases` in the manifest, make the release with that tag and upload the file under the same name (`gh release create <tag> <files>`). Git's pointers (`ocr/*/*.ref.json`) name them by address, so if the repository's address changes, change it there too; the hashes stay the same.

To publish the site from the new repository: Settings > Pages > Source: "GitHub Actions", then the custom domain.
