#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Write the manifest for one shard (its pages only), or merge shards' pinned hashes back.

usage: python3 tools/vulgate/shard.py split <manifest.json> <shards.json> <i> <out.json>
       python3 tools/vulgate/shard.py merge <manifest.json> <shard-manifest.json>...
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "ocr"))
from common import load_manifest, save_json  # noqa: E402


def main(cmd, manifest_path, *rest):
    manifest = load_manifest(manifest_path)
    if cmd == "split":
        shards_path, i, out = rest
        leaves = set(load_manifest(shards_path)[int(i)])
        manifest["pages"] = [p for p in manifest["pages"] if p["leaf"] in leaves]
        save_json(out, manifest)
    elif cmd == "merge":
        pinned = {}
        for path in rest:
            for p in load_manifest(path)["pages"]:
                if p.get("sha256"):
                    pinned[p["leaf"]] = p["sha256"]
        missing = 0
        for p in manifest["pages"]:
            p["sha256"] = p.get("sha256") or pinned.get(p["leaf"])
            missing += not p["sha256"]
        save_json(manifest_path, manifest)
        print(f"merged hashes for {len(pinned)} pages; {missing} pages without a hash")


if __name__ == "__main__":
    main(*sys.argv[1:])
