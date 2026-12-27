// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The Vulgate-wide batch parse: the items builder (tools/batch/items/vulgate.js), the `vulgate` job, the overnight
// tool (tools/batch/overnight.js) and the trial scorer (tools/batch/vulgate_score.js). All against the built-in
// mock: no key, no network, no cost.
"use strict";
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), zlib = require("zlib");
const ROOT = path.resolve(__dirname, "..");
const V = require(path.join(ROOT, "tools/batch/items/vulgate.js"));
const L = require(path.join(ROOT, "tools/batch/lib.js"));
const JOBS = require(path.join(ROOT, "tools/batch/jobs/index.js"));
const S = require(path.join(ROOT, "tools/batch/vulgate_score.js"));
const OVN = path.join(ROOT, "tools/batch/overnight.js"), BATCH = path.join(ROOT, "tools/batch/batch.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "verba-vulgate-"));
const run = (script, args, env = {}) => cp.spawnSync("node", [script, ...args], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });
const ovn = (args, env) => run(OVN, args, env);
const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

const built = V.build({ books: ["jo", "gn", "ps"], trial: 60 });

test("every Vulgate book is in exactly one group", () => {
  const books = J(path.join(ROOT, "bible/books.json")).map((b) => b.id), all = Object.values(V.GROUPS).flat();
  assert.deepStrictEqual(all.slice().sort(), books.slice().sort());
  assert.strictEqual(new Set(all).size, all.length);
});

test("items: one per verse, ids map back to book, verse and word range, long verses are cut", () => {
  const it = built.items.find((x) => x.id === "bible jo 1:1 0");
  assert.ok(it);
  assert.strictEqual(it.book, "jo"); assert.strictEqual(it.k, "1:1"); assert.deepStrictEqual(it.w, [0, 12]);
  assert.strictEqual(it.words.length, 13); assert.strictEqual(it.group, "gospels"); assert.strictEqual(it.ref, "Jo 1:1");
  assert.strictEqual(it.baseline["2"], "V");                                  // erat
  for (const x of built.items) {
    assert.match(x.id, /^bible [a-z0-9]+ \d+:\d+ \d+$/);
    assert.strictEqual(x.words.length, x.w[1] - x.w[0] + 1);
    assert.ok(x.words.length <= 45, x.id);
  }
  assert.strictEqual(new Set(built.items.map((x) => x.id)).size, built.items.length);
});

test("pieces: stops first, neighbours joined while they fit, then commas, then length", () => {
  const p = (s) => s.split("").map((c) => (c === "." ? "." : c === "," ? "," : ""));
  // eleven words, stops after 3 and 7: with room for everything it is one piece
  assert.deepStrictEqual(V.pieces(["", "", ".", "", "", "", ".", "", "", "", "."], 45), [[0, 10]]);
  // with room for 8 words: the first two sentences, then the last
  assert.deepStrictEqual(V.pieces(["", "", ".", "", "", "", ".", "", "", "", "."], 8), [[0, 6], [7, 10]]);
  // one long sentence with a comma: cut at the last comma that fits
  const punct = Array(20).fill(""); punct[9] = ","; punct[19] = ".";
  assert.deepStrictEqual(V.pieces(punct, 12), [[0, 9], [10, 19]]);
  // no comma: cut by length, nothing lost or repeated
  const flat = Array(25).fill(""); flat[24] = ".";
  const cuts = V.pieces(flat, 10);
  assert.deepStrictEqual(cuts, [[0, 9], [10, 19], [20, 24]]);
});

test("trial: gold verses (John 1:1-18) always in, the rest shared among the groups, same every time", () => {
  assert.strictEqual(built.items.filter((x) => x.gold).length, 18);
  assert.ok(built.trial.filter((x) => x.gold).length === 18);
  // with only three of the eight groups present each gets its share of the 42 non-gold slots: 5 or 6
  const per = {}; for (const x of built.trial) if (!x.gold) per[x.group] = (per[x.group] || 0) + 1;
  assert.deepStrictEqual(Object.keys(per).sort(), ["pentateuch", "wisdom"].concat(["gospels"]).sort());
  for (const n of Object.values(per)) assert.ok(n === 5 || n === 6, JSON.stringify(per));
  const again = V.build({ books: ["jo", "gn", "ps"], trial: 60 });
  assert.deepStrictEqual(again.trial.map((x) => x.id), built.trial.map((x) => x.id));
  assert.ok(built.trial.every((x, i, a) => !i || built.items.findIndex((y) => y.id === a[i - 1].id) < built.items.findIndex((y) => y.id === x.id)), "book order");
});

test("vulgate job: its own wording, the parse rules otherwise, shared answer checks", () => {
  const v = JOBS.vulgate, p = JOBS.parse;
  assert.match(v.system, /Latin Vulgate Bible/);
  assert.doesNotMatch(v.system, /Aquinas|Summa/);
  assert.match(v.system, /linking verb|Linking verb/i);                          // the shared rules came along
  assert.strictEqual(v.promptVersion, p.promptVersion);
  assert.strictEqual(v.validate, p.validate);
  assert.ok(JOBS.defaultOut.vulgate);
  // the estimate grows with the words of a verse
  const short = L.buildRequests(v, [{ ...built.items[0], words: ["a", "b"], text: "a b", baseline: {} }], 1)[0];
  const long = L.buildRequests(v, [built.items.find((x) => x.words.length > 30)], 1)[0];
  assert.ok(v.outFor(long, 1) > v.outFor(short, 1));
});

test("overnight (mock): plan in chunks, submit, collect, second read over all chunks, merge keyed by verse", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), ovr = path.join(dir, "ovr");
  fs.writeFileSync(items, JSON.stringify(built.trial));
  let r = ovn(["plan", "vulgate", items, "--run", ovr, "--chunk", "20"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`${built.trial.length} items in 2 chunks`));
  assert.strictEqual(ovn(["plan", "vulgate", items, "--run", ovr]).status, 1, "never overwrites a run");
  for (const a of [["submit", ovr, "--pass", "1", "--mock"], ["collect", ovr, "--pass", "1", "--mock"]]) { r = ovn(a); assert.strictEqual(r.status, 0, r.stderr + r.stdout); }
  r = ovn(["second", ovr, "--max-read", "5", "--disagree", "1", "--audit", "0", "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  const sel = J(path.join(ovr, "second.json"));
  assert.ok(sel.selected <= 5);
  for (const a of [["submit", ovr, "--pass", "2", "--mock"], ["collect", ovr, "--pass", "2", "--mock"]]) { r = ovn(a); assert.strictEqual(r.status, 0, r.stderr + r.stdout); }
  const out = path.join(dir, "merged.json");
  r = ovn(["merge", ovr, "--out", out]);
  assert.strictEqual(r.status, 0, r.stderr);
  const f = J(out);
  assert.strictEqual(f.counts.items, built.trial.length); assert.strictEqual(f.counts.unparsed, 0);
  assert.strictEqual(f.counts.sonnet, sel.selected);
  const first = built.trial[0];
  assert.ok(f.verses[`${first.book} ${first.k}`]);
  for (const pieces of Object.values(f.verses)) for (const pc of pieces) assert.strictEqual(pc.tokens.length, pc.w[1] - pc.w[0] + 1);
  assert.deepStrictEqual(JSON.parse(zlib.gunzipSync(fs.readFileSync(out + ".gz"))).counts, f.counts);
});

test("overnight: a cap is required and enforced, --yes is required, nothing is sent from a refused one", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), ovr = path.join(dir, "ovr");
  fs.writeFileSync(items, JSON.stringify(built.trial));
  assert.strictEqual(ovn(["plan", "vulgate", items, "--run", ovr, "--chunk", "20"]).status, 0);
  let r = ovn(["submit", ovr, "--pass", "1", "--yes"]);
  assert.strictEqual(r.status, 1); assert.match(r.stderr, /--max-cost USD is required/);
  r = ovn(["submit", ovr, "--pass", "1", "--max-cost", "0.001", "--yes"]);
  assert.strictEqual(r.status, 1); assert.match(r.stderr, /over --max-cost/);
  r = ovn(["submit", ovr, "--pass", "1", "--max-cost", "50"]);                    // under the cap, no --yes
  assert.match(r.stdout, /Not submitted/);
  for (const c of ["chunk-01", "chunk-02"]) assert.deepStrictEqual(J(path.join(ovr, c, "run.json")).batches, {});
});

test("overnight: resumable (a chunk already sent is skipped), status and a partial merge", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), ovr = path.join(dir, "ovr");
  fs.writeFileSync(items, JSON.stringify(built.trial));
  ovn(["plan", "vulgate", items, "--run", ovr, "--chunk", "20"]);
  // send chunk 1 alone with batch.js, as if the overnight tool had been interrupted after it
  assert.strictEqual(run(BATCH, ["submit", path.join(ovr, "chunk-01"), "--pass", "1", "--mock"]).status, 0);
  let r = ovn(["submit", ovr, "--pass", "1", "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual((r.stdout.match(/^--- chunk/gm) || []).length, 1);          // only chunk 2 was sent
  r = ovn(["collect", ovr, "--pass", "1", "--mock"]);
  assert.match(r.stdout, /2 chunk\(s\) collected/);
  r = ovn(["collect", ovr, "--pass", "1", "--mock"]);                             // again: nothing to do, nothing breaks
  assert.match(r.stdout, /2 chunk\(s\) collected/);
  assert.match(ovn(["status", ovr]).stdout, /chunk-02\s+14 items\s+pass 1: collected/);
  assert.strictEqual(ovn(["merge", ovr, "--out", path.join(dir, "m.json")]).status, 0);
});

test("vulgate_score: a perfect parse of John 1:1 scores V, S, O all right; the rules are scored too", () => {
  const dir = tmp();
  const it = built.items.find((x) => x.id === "bible jo 1:1 0");
  // In principio erat verbum, et verbum erat apud Deum, et Deus erat Verbum.
  const T = (h, r, p) => [h, r, p];
  const tokens = [T(1, "case", "ADP"), T(2, "obl", "NOUN"), T(-1, "root", "VERB"), T(2, "nsubj", "NOUN"), T(6, "cc", "CCONJ"), T(6, "nsubj", "NOUN"), T(2, "conj", "VERB"), T(8, "case", "ADP"), T(6, "obl", "PROPN"), T(11, "cc", "CCONJ"), T(11, "xcomp", "PROPN"), T(2, "conj", "VERB"), T(11, "nsubj", "NOUN")];  // Verbum is the subject of the last clause
  assert.strictEqual(tokens.length, it.words.length);
  fs.writeFileSync(path.join(dir, "items.json"), JSON.stringify([it]));
  fs.writeFileSync(path.join(dir, "run.json"), JSON.stringify({ job: "vulgate", models: { 1: "claude-haiku-5-5", 2: "claude-sonnet-5-5" }, batches: {} }));
  fs.writeFileSync(path.join(dir, "pass1-results.json"), JSON.stringify({ i000000: { status: "ok", tokens, sure: true, why: "" } }));
  const out = S.score(dir);
  assert.match(out, /Haiku\s+V F1 100\.0%/);
  assert.match(out, /S F1 100\.0%/);
  assert.match(out, /rules\s+V F1/);
});

test("Sonnet first (--model sonnet): pass 1 is Sonnet, second read optional, merge labels, --chunks, scorer names the models", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), ovr = path.join(dir, "ovr");
  fs.writeFileSync(items, JSON.stringify(built.trial));
  let r = ovn(["plan", "vulgate", items, "--run", ovr, "--chunk", "20", "--model", "sonnet"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(J(path.join(ovr, "overnight.json")).firstModel, "sonnet");
  const run1 = J(path.join(ovr, "chunk-01", "run.json"));
  assert.strictEqual(run1.firstModel, "sonnet"); assert.strictEqual(run1.models[1], "claude-sonnet-5-5");
  const req = L.readJsonl(path.join(ovr, "chunk-01", "pass1-requests.jsonl"))[0];
  assert.strictEqual(req.params.model, "claude-sonnet-5-5");
  assert.strictEqual(req.params.output_config.effort, "medium");
  // only chunk 2
  r = ovn(["submit", ovr, "--pass", "1", "--chunks", "2", "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(J(path.join(ovr, "chunk-01", "run.json")).batches, {});
  assert.ok(J(path.join(ovr, "chunk-02", "run.json")).batches[1]);
  for (const a of [["submit", ovr, "--pass", "1", "--mock"], ["collect", ovr, "--pass", "1", "--mock"]]) { r = ovn(a); assert.strictEqual(r.status, 0, r.stderr + r.stdout); }
  // no second read at all: merge works and says who read
  const out = path.join(dir, "m.json");
  r = ovn(["merge", ovr, "--out", out]);
  assert.strictEqual(r.status, 0, r.stderr);
  const f = J(out);
  assert.strictEqual(f.counts.items, built.trial.length); assert.strictEqual(f.counts.sonnet, 0);
  assert.ok(Object.values(f.verses).flat().every((p) => p.by === "sonnet-5.5"));
  // a capped second read is a second Sonnet read, labelled as such
  r = ovn(["second", ovr, "--max-read", "6", "--disagree", "1", "--audit", "0", "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  for (const a of [["submit", ovr, "--pass", "2", "--mock"], ["collect", ovr, "--pass", "2", "--mock"]]) { r = ovn(a); assert.strictEqual(r.status, 0, r.stderr + r.stdout); }
  r = ovn(["merge", ovr, "--out", out]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(Object.values(J(out).verses).flat().some((p) => p.by === "sonnet-5.5 (after sonnet-5.5)"));
  // the scorer, on one chunk
  assert.match(S.score(path.join(ovr, "chunk-01")), /Sonnet read \d+, Sonnet \(2nd read\)/);
});

test("Sonnet's Vulgate estimate follows the calibrated numbers: about $0.005 per average verse, not $0.017", () => {
  const dir = tmp();
  const f = path.join(dir, "i.json"); fs.writeFileSync(f, JSON.stringify(built.trial));
  const r = run(BATCH, ["plan", "vulgate", f, "--run", path.join(dir, "r"), "--model", "sonnet"]);
  const m = r.stdout.match(/estimated cost at batch rates: \$([0-9.]+)/);
  const per = Number(m[1]) / built.trial.length;
  assert.ok(per > 0.003 && per < 0.008, String(per));
});

test("--model opus: pass 1 is Opus at twice Sonnet's batch price; the scorer names it", () => {
  const dir = tmp(), f = path.join(dir, "i.json"); fs.writeFileSync(f, JSON.stringify(built.trial));
  const price = (model) => { const r = run(BATCH, ["plan", "vulgate", f, "--run", path.join(dir, model), "--model", model]); return Number(r.stdout.match(/estimated cost at batch rates: \$([0-9.]+)/)[1]); };
  const s = price("sonnet"), o = price("opus");
  assert.ok(o / s > 2 && o / s < 2.6, `${o} vs ${s}`);   // twice the price, and 5.6 writes more
  const req = L.readJsonl(path.join(dir, "opus", "pass1-requests.jsonl"))[0];
  assert.strictEqual(req.params.model, "claude-opus-5-6");
  assert.strictEqual(J(path.join(dir, "opus", "run.json")).firstModel, "opus-5.6");
  assert.strictEqual(run(BATCH, ["plan", "vulgate", f, "--run", path.join(dir, "x"), "--model", "gpt"]).status, 1);
  // mock run end to end, then the scorer
  const cdir = path.join(dir, "opus");
  assert.strictEqual(run(BATCH, ["submit", cdir, "--pass", "1", "--mock"]).status, 0);
  assert.strictEqual(run(BATCH, ["collect", cdir, "--pass", "1", "--mock"]).status, 0);
  assert.match(S.score(cdir), /Opus 5\.6 read \d+/);
});

test("--model sonnet-5.6: both passes are Sonnet 5.6, estimated above 5.5 (longer answers), `sonnet` stays 5.5, a schema stop is a failure", () => {
  const dir = tmp(), f = path.join(dir, "i.json"); fs.writeFileSync(f, JSON.stringify(built.trial));
  const plan = (model) => { const r = run(BATCH, ["plan", "vulgate", f, "--run", path.join(dir, model), "--model", model]); return r.stdout.match(/estimated cost at batch rates: \$([0-9.]+)/)[1]; };
  const p56 = Number(plan("sonnet-5.6")), p55 = Number(plan("sonnet"));
  assert.ok(p56 > p55 * 1.15 && p56 < p55 * 1.3, `${p56} vs ${p55}`);
  const cdir = path.join(dir, "sonnet-5.6"), req = (d) => L.readJsonl(path.join(d, "pass1-requests.jsonl"))[0].params;
  assert.strictEqual(req(cdir).model, "claude-sonnet-5-6");
  assert.strictEqual(req(cdir).output_config.effort, "medium");
  assert.strictEqual(req(path.join(dir, "sonnet")).model, "claude-sonnet-5-5");
  assert.deepStrictEqual(J(path.join(cdir, "run.json")).models, { 1: "claude-sonnet-5-6", 2: "claude-sonnet-5-6" });
  assert.strictEqual(run(BATCH, ["submit", cdir, "--pass", "1", "--mock"]).status, 0);
  assert.strictEqual(run(BATCH, ["collect", cdir, "--pass", "1", "--mock"]).status, 0);
  assert.match(S.score(cdir), /Sonnet 5\.6 read \d+/);
  assert.strictEqual(L.parseAnswer({ stop_reason: "schema_enforcement_failed", content: [{ type: "text", text: "{}" }] }, 1).status, "failed");
});

test("retry --model opus: only the failed items go to Opus, the answer keeps who read it, the merge says so", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), ovr = path.join(dir, "ovr");
  fs.writeFileSync(items, JSON.stringify(built.trial));
  assert.strictEqual(ovn(["plan", "vulgate", items, "--run", ovr, "--chunk", "100", "--model", "sonnet"]).status, 0);
  for (const a of [["submit", ovr, "--pass", "1", "--mock"], ["collect", ovr, "--pass", "1", "--mock"]]) assert.strictEqual(ovn(a).status, 0);
  // make two answers in chunk 1 fail, as a real run's malformed trees would
  const f1 = path.join(ovr, "chunk-01", "pass1-results.json"), p1 = J(f1);
  p1.i000003 = { status: "failed", why: "root must have head -1 and rel root" }; p1.i000007 = { status: "failed", why: "head out of range" };
  fs.writeFileSync(f1, JSON.stringify(p1));
  let r = ovn(["retry", ovr, "--model", "opus", "--yes", "--wait", "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /2 of \d+ items have no usable pass-1 answer/);
  assert.match(r.stdout, /Pass 1 \(claude-opus-5-6\): 2 requests/);
  assert.match(r.stdout, /now have an answer; \d+ still have none; read by claude-opus-5-6/);
  const run = J(path.join(ovr, "chunk-01", "run.json"));
  assert.strictEqual(run.batches.retry1.model, "opus-5.6");
  assert.strictEqual(J(f1).i000003.readBy, "claude-opus-5-6");
  assert.strictEqual(J(f1).i000000.readBy, undefined);
  const out = path.join(dir, "m.json");
  assert.strictEqual(ovn(["merge", ovr, "--out", out]).status, 0);
  const by = Object.values(J(out).verses).flat().map((p) => p.by);
  assert.strictEqual(by.filter((x) => x === "opus-5.6").length, 2);
  assert.ok(by.every((x) => x === "opus-5.6" || x === "sonnet-5.5"));
});
