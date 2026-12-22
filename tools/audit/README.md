Meaning audit of the Vulgate against the Douay-Rheims (Dec 2026). Report: REPORT.md.

    sh tools/douay/build.sh /tmp/douay-work           # gets the Douay-Rheims, builds dr.json
    node tools/audit/extract.js /tmp/douay-work       # the popup's first reading of every Vulgate word
    python3 tools/audit/score.py /tmp/douay-work      # which entries' shown English is not in the verses
    python3 tools/audit/select.py /tmp/douay-work 8   # entries to read (8+ uses, not read by tools/douay)
    node tools/audit/items.js /tmp/douay-work /tmp/audit --per-file 40
    # Haiku reads each items-NN.txt, Sonnet re-reads those with a problem; merged answers -> apply.py
    node tools/audit/snapshot.js snap before.json     # before and after a change to corrections:
    node tools/audit/snapshot.js diff before.json after.json diff.txt
    node tools/audit/names.js                         # Bible names the popup reads as another word

The reads in this run were done by Haiku and Sonnet subagents (the cloud session cannot reach api.anthropic.com); tools/batch can run the same items with the Batches API.
