// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The scan maps (<text>/scan/<scan>/<book>.json: each word's place on the printed page) as the
// published site keeps them: packed and gzipped, about a sixth of their size in the repository.
// tools/site/build.js packs them; the page unpacks the one it needs. In the repository they stay
// plain, and a site served straight from it reads those.
//
// A word's place is [leaf, x1, y1, x2, y2, ...more], or 0 where the scan doesn't have it. Packed, a
// paragraph is five columns and the "more" by word number: the leaf and the left and top edges as
// steps from the word before, then widths and heights. Neighbors are alike, so the columns gzip well.
(function (root) {
  "use strict";
  function packWords(words) {
    const cols = [[], [], [], [], []], more = {};
    let p = [0, 0, 0, 0, 0];
    words.forEach((w, i) => {
      if (!w) { cols[0].push(null); return; } // the other columns skip it
      [w[0] - p[0], w[1] - p[3], w[2] - p[2], w[3] - w[1], w[4] - w[2]].forEach((v, c) => cols[c].push(v));
      if (w.length > 5) more[i] = w.slice(5);
      p = w;
    });
    return Object.keys(more).length ? [...cols, more] : cols;
  }
  function unpackWords([leaf, left, top, width, height, more]) {
    let p = [0, 0, 0, 0, 0], n = 0;
    return leaf.map((d, i) => {
      if (d === null) return 0;
      const x = p[3] + left[n], y = p[2] + top[n];
      p = [p[0] + d, x, y, x + width[n], y + height[n]];
      n++;
      return more && more[i] ? p.concat(more[i]) : p;
    });
  }
  const each = (words, f) => Object.fromEntries(Object.entries(words).map(([k, v]) => [k, f(v)]));
  const pack = (map) => ({ ...map, words: each(map.words, packWords) });
  const unpack = (map) => ({ ...map, words: each(map.words, unpackWords) });

  // a packed map from the site (the page only)
  async function load(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const data = await r.arrayBuffer(), head = new Uint8Array(data, 0, 2);
    // a server may already have undone the gzip on the way
    const text = head[0] === 0x1f && head[1] === 0x8b
      ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).text()
      : new TextDecoder().decode(data);
    return unpack(JSON.parse(text));
  }

  // A leaf of a scan at the library: its volume (for a scan of several), the address that opens it
  // there, and what to call it. That is the number printed on the page, where it is known
  // (sources/page-numbers.json), otherwise the number of the page image.
  function page(scan, leaf) {
    const vol = scan.volumes ? scan.volumes[Math.floor(leaf / scan.leaf_base)] : null, src = vol || scan;
    const n = vol ? leaf % scan.leaf_base : leaf;
    const run = (src.page_numbers || []).find(([first, last]) => n >= first && n <= last);
    return {
      vol,
      url: scan.page_url.replace("{item}", src.item).replace("{leaf}", n),
      label: (vol ? "tome " + vol.tomus + ", " : "") + (run ? "page " + (run[2] + n - run[0]) : "page image " + n),
    };
  }

  root.VerbaScanMap = { pack, unpack, load, page };
  if (typeof module !== "undefined") module.exports = root.VerbaScanMap;
})(typeof window !== "undefined" ? window : globalThis);
