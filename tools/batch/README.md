# Model review through the Message Batches API

Reviews that the subagent workflows did one batch at a time (tagger readings, example verses,
first-meaning order against the Douay-Rheims) can run here as Anthropic **batches**: asynchronous,
half price, up to 100,000 requests each. Built so a key is the only thing missing.

Two passes, as in the earlier rounds:

1. **Pass 1, Haiku 5.5** (`claude-haiku-5-5`) reads every item.
2. **Pass 2, Sonnet 5.5** (`claude-sonnet-5-5`) reads, independently (it is not shown the first answer or the
   baseline), every item where pass 1 failed, was unsure, said "none", or chose differently from the
   baseline (the tagger's reading; the card's current first meaning), **plus a random audit sample (5%)**
   of the items pass 1 was sure about and agreed with the baseline. The audit measures how often the cheap
   pass is wrong where it was confident; if that is over 10% the tool warns you to run `select --all`.
3. **Cody's list.** If the second read is unsure, says none fits, or fails, the item is not written; it goes
   to `for-cody.txt` with both reads.

## Giving it the key

The key is read **only** from the environment variable `ANTHROPIC_API_KEY`. It is never written to a file,
the run directory, a log or an error message (tests check this). Nothing in the repository holds it.

Run it on your own computer, where the key stays yours:

```sh
cd tools/batch && npm install        # once; only live runs need the SDK
export ANTHROPIC_API_KEY=...         # your Console API key, in your shell only
```

Cloud sessions are a poor place for it: the key would sit in the environment's variables where every session
and command can read it (Network secrets cannot be used for Anthropic's own API), and the sessions' network
allowlist does not include `api.anthropic.com`. If you still want threads to run it, add the variable in
Project settings, Cloud environment, and allow `api.anthropic.com`.

## Steps

Try everything first with `--mock` (a fake API: no key, no network, no cost, never touches the review files):

```sh
node tools/batch/batch.js run tags items.json --run /tmp/run1 --mock
```

A real run, one step at a time, so you read each estimate before paying:

```sh
node tools/batch/batch.js plan    examples /tmp/ex-candidates.json --run /tmp/run1   # writes pass1-requests.jsonl, prints the estimate
node tools/batch/batch.js submit  /tmp/run1 --pass 1 --yes [--max-cost 5]            # without --yes it only prints the estimate
node tools/batch/batch.js collect /tmp/run1 --pass 1 --wait                           # polls each minute; most batches end within an hour
node tools/batch/batch.js select  /tmp/run1 [--audit 0.05] [--all] [--seed S]         # picks pass 2 items, prints its estimate
node tools/batch/batch.js submit  /tmp/run1 --pass 2 --yes
node tools/batch/batch.js collect /tmp/run1 --pass 2 --wait
node tools/batch/batch.js finish  /tmp/run1 [--out FILE] [--dry]                      # writes the review file, for-cody.txt, audit result
```

Everything in the run directory is plain JSON/JSONL, so you can read or edit the request files before
submitting. A batch is submitted once per pass (`--again` to override). Results are keyed by `custom_id`,
never by position. Estimates are from character counts (about 3.2 per token) and the typical output
size; `collect` prints the cost from the real token counts.

## Jobs (input -> review file the existing workflow already uses)

| Job | Items file | Writes |
|---|---|---|
| `tags` | `items-NNN.json` from `tools/tags/review_items.js` (comma-separate several) | `sources/tags/review.json` (pass `--out sources/tags/scg-review.json`); `{ "<book> <k> <i>": {w, sig, by} }`, the form `write_tags.js --review` reads |
| `examples` | `node tools/examples.js candidates out.json` | `tools/examples-review.json`: `{haiku, sonnet, final}` per headword |
| `senses` | `[{id, h, pos, senses:[...], verses:[{ref, la, en}], baseline: 1}]` (the Douay-Rheims check) | `tools/douay/review.json`: the sense number chosen and a proposed reordering. It does not edit `tools/corrections.json`: read it, then apply as in `tools/douay/REPORT.md` |

`senses` input is not yet built by a script in the repository: `tools/douay/analyze.py` and `extract.js`
still read their work files from `/tmp`. Making a `senses` items file from them (an entry's first
meaning, up to five verses with their Douay English) is the next step before a real Douay run.
Existing entries in a review file are kept; the same item id is overwritten.

## Notes for changing it

- One answer shape for all jobs: `{pick, sure, why}`, `pick` 0 = none of the options; validated against the
  number of options, otherwise the item counts as failed and goes to pass 2.
- Requests use structured output (`output_config.format`), effort `low` (Haiku) and `medium` (Sonnet), no
  sampling parameters, no forced `tool_choice`, no `thinking` setting (Sonnet 5.5 rejects `disabled`).
  Server-side fallbacks cannot be used in batches, so a refusal is recorded as failed and re-read in pass 2.
- Prices and model ids are in `lib.js` (`MODELS`); update them there.
- To add a job, add `{system, load, prompt, nOptions, write}` to `jobs/index.js` and a test in `tests/batch.test.js`.
