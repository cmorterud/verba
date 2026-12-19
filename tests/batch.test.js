// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The batch review tool (tools/batch): request files, the two-pass rules, the review files it
// writes and the key rules, all against the built-in mock. No key, no network, no cost.
"use strict";
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const L = require(path.join(ROOT, "tools/batch/lib.js"));
const JOBS = require(path.join(ROOT, "tools/batch/jobs/index.js"));
const CLI = path.join(ROOT, "tools/batch/batch.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "verba-batch-"));
const wj = (f, o) => fs.writeFileSync(f, JSON.stringify(o));
const cli = (args, env = {}) => cp.spawnSync("node", [CLI, ...args], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });

const tagItems = (n) => Array.from({ length: n }, (_, i) => ({
  id: `1-1 p1 ${i}`, w: "res", ctx: `ante [[res]] post ${i}`, tagger: 2,
  opts: [{ n: 1, sig: "res, rei|N|NOM S C", gloss: "thing" }, { n: 2, sig: "res, rei|N|ACC P C", gloss: "things" }],
}));
const exItems = { aqua: { g: "water", p: "N", c: [{ ref: "Gn 1:2", t: "super aquas", w: "aquas" }, { ref: "Ex 2:3", t: "in aqua", w: "aqua" }] } };
const senseItems = [{ id: "arca", h: "arca", pos: "N", senses: ["box, chest", "ark"], baseline: 1, verses: [{ ref: "Gn 6:14", la: "fac arcam", en: "make an ark" }] }];

test("requests: models, structured output, no sampling parameters, safe custom ids", () => {
  const f = path.join(tmp(), "i.json"); wj(f, tagItems(3));
  const items = JOBS.tags.load(f);
  const reqs = L.buildRequests(JOBS.tags, items, 1);
  assert.strictEqual(reqs.length, 3);
  for (const r of reqs) {
    assert.match(r.custom_id, /^[a-zA-Z0-9_-]{1,64}$/);
    assert.strictEqual(r.params.model, "claude-haiku-5-5");
    assert.ok(r.params.output_config.format.schema.required.includes("pick"));
    for (const bad of ["temperature", "top_p", "top_k", "stream", "thinking", "tool_choice", "speed"]) assert.ok(!(bad in r.params), bad);
  }
  assert.strictEqual(L.buildRequests(JOBS.tags, items, 2)[0].params.model, "claude-sonnet-5-5");
});

test("estimate: batch rates, and worst case is above expected", () => {
  const reqs = L.buildRequests(JOBS.senses, JOBS.senses.load((() => { const f = path.join(tmp(), "s.json"); wj(f, senseItems); return f; })()), 1);
  const e = L.estimate(reqs, 1), e2 = L.estimate(reqs, 2);
  assert.ok(e.usd > 0 && e.worstUsd > e.usd);
  assert.ok(e2.usd > e.usd * 10, "sonnet costs far more than haiku");
});

test("second read: unsure, none, failed, baseline disagreement, and a reproducible audit sample", () => {
  const items = tagItems(400).map((x) => ({ ...x, baseline: 2 }));
  const p1 = {};
  items.forEach((_, i) => { p1[L.customId(i)] = { status: "ok", pick: 2, sure: true, why: "" }; });
  p1[L.customId(0)] = { status: "ok", pick: 2, sure: false, why: "" };
  p1[L.customId(1)] = { status: "ok", pick: 0, sure: true, why: "" };
  p1[L.customId(2)] = { status: "failed", why: "refused" };
  p1[L.customId(3)] = { status: "ok", pick: 1, sure: true, why: "" };
  const a = L.selectSecond(items, p1, { audit: 0.1, seed: "x" }), b = L.selectSecond(items, p1, { audit: 0.1, seed: "x" });
  assert.deepStrictEqual(a, b);
  assert.deepStrictEqual([0, 1, 2, 3].map((i) => a.reasons[L.customId(i)]), ["unsure", "none", "pass1-failed", "disagrees-with-baseline"]);
  assert.ok(a.auditIds.length > 15 && a.auditIds.length < 70, "about 10% of 396");
  assert.notDeepStrictEqual(a.auditIds, L.selectSecond(items, p1, { audit: 0.1, seed: "y" }).auditIds);
  assert.strictEqual(L.selectSecond(items, p1, { all: true }).indexes.length, 400);
  assert.strictEqual(L.selectSecond(items, p1, { audit: 0 }).auditIds.length, 0);
});

test("final: second read decides when sure; unsure or 'none' goes to Cody; audit misses are counted", () => {
  const items = tagItems(5).map((x) => ({ ...x, baseline: 1 }));
  const ok = (pick, sure) => ({ status: "ok", pick, sure, why: "" });
  const p1 = { i000000: ok(1, false), i000001: ok(1, false), i000002: ok(1, false), i000003: ok(1, true), i000004: ok(1, true) };
  const p2 = { i000000: ok(2, true), i000001: ok(2, false), i000002: ok(0, true), i000003: ok(2, true) };
  const reasons = { i000000: "unsure", i000001: "unsure", i000002: "unsure", i000003: "audit" };
  const r = L.finalize(items, p1, p2, reasons);
  assert.deepStrictEqual(r.final.map((f) => [f.item.id, f.pick, f.by]), [["1-1 p1 0", 2, "sonnet"], ["1-1 p1 3", 2, "sonnet"], ["1-1 p1 4", 1, "haiku"]]);
  assert.deepStrictEqual(r.forCody.map((c) => c.item.id), ["1-1 p1 1", "1-1 p1 2"]);
  assert.deepStrictEqual(r.audit, { audited: 1, misses: 1, rate: 1 });
});

test("answers outside the options are rejected, not trusted", () => {
  const msg = (o, stop = "end_turn") => ({ stop_reason: stop, content: [{ type: "text", text: JSON.stringify(o) }] });
  assert.strictEqual(L.parseAnswer(msg({ pick: 2, sure: true, why: "x" }), 3).status, "ok");
  assert.strictEqual(L.parseAnswer(msg({ pick: 4, sure: true, why: "x" }), 3).status, "failed");
  assert.strictEqual(L.parseAnswer(msg({ pick: 1, sure: "yes", why: "x" }), 3).status, "failed");
  assert.strictEqual(L.parseAnswer(msg({ pick: 1, sure: true, why: "" }, "refusal"), 3).status, "failed");
  assert.strictEqual(L.parseAnswer({ stop_reason: "end_turn", content: [{ type: "text", text: "nope" }] }, 3).status, "failed");
});

const P = require(path.join(ROOT, "tools/batch/jobs/parse.js"));
const parseItem = (id, n = 4, baseline = { 1: "S", 2: "V" }) => ({ id, src: "scg", book: "1-1", k: "p1", w: [0, n - 1], words: Array.from({ length: n }, (_, i) => "w" + i), punct: Array(n).fill(""), text: "a b c d", baseline });
const tree = (rows, sure = true) => ({ tokens: rows.map(([head, rel, pos], i) => ({ i, head, rel, pos })), sure, why: "x" });
const msg = (o) => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(o) }] });

test("parse: answers must be a real tree (one root, in range, no cycles, known labels)", () => {
  const it = parseItem("a");
  const good = tree([[1, "nsubj", "NOUN"], [-1, "root", "VERB"], [1, "obj", "NOUN"], [2, "amod", "ADJ"]]);
  assert.strictEqual(L.parseAnswer(msg(good), 0, P, it).status, "ok");
  const bad = (rows) => L.parseAnswer(msg(tree(rows)), 0, P, it);
  assert.match(bad([[1, "nsubj", "NOUN"], [-1, "root", "VERB"], [1, "obj", "NOUN"]]).why, /needs 4 tokens/);
  assert.match(bad([[1, "nsubj", "NOUN"], [-1, "root", "VERB"], [1, "obj", "NOUN"], [9, "amod", "ADJ"]]).why, /head out of range/);
  assert.match(bad([[-1, "root", "VERB"], [-1, "root", "VERB"], [0, "obj", "NOUN"], [2, "amod", "ADJ"]]).why, /exactly one root/);
  assert.match(bad([[1, "nsubj", "NOUN"], [0, "obj", "VERB"], [3, "obj", "NOUN"], [2, "amod", "ADJ"]]).why, /root|cycle/);
  assert.match(bad([[2, "nsubj", "NOUN"], [-1, "root", "VERB"], [3, "obj", "NOUN"], [2, "amod", "ADJ"]]).why, /cycle/);
  assert.match(bad([[1, "nonsense", "NOUN"], [-1, "root", "VERB"], [1, "obj", "NOUN"], [2, "amod", "ADJ"]]).why, /label/);
  assert.ok(P.REL.length > 20 && P.schema.required.includes("tokens"));
});

test("parse: subjects/verbs/objects of a parse, distance from the rules, agreement between reads", () => {
  const t = [[1, "nsubj", "NOUN"], [-1, "root", "VERB"], [1, "obj", "NOUN"], [2, "conj", "NOUN"]];
  assert.deepStrictEqual(P.derive(t), { 0: "S", 1: "V", 2: "O", 3: "O" });
  assert.strictEqual(P.roleDistance(t, { 0: "S", 1: "V", 2: "O", 3: "O" }), 0);
  assert.strictEqual(P.roleDistance(t, { 0: "S", 1: "V", 2: "S", 3: "O" }), 0.25);
  assert.ok(P.differs({ tokens: t }, { baseline: { 0: "O", 1: "V", 2: "S", 3: "S" } }, { disagree: 0.5 }));
  assert.ok(!P.differs({ tokens: t }, { baseline: { 0: "S", 1: "V", 2: "S", 3: "O" } }, { disagree: 0.5 }));
  assert.strictEqual(P.las(t, t), 1);
  assert.ok(!P.same({ tokens: t }, { tokens: t.map((x, i) => (i < 2 ? [2, "dep", "X"] : x)) }));
});

test("parse: mock run writes parses; the rules' disagreement sends items to the second read", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), out = path.join(dir, "parse.json");
  wj(items, [parseItem("scg 1-1 p1 0"), parseItem("scg 1-1 p1 4"), parseItem("scg 1-1 p1 8")]);
  const r = cli(["run", "parse", items, "--run", path.join(dir, "run"), "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(cli(["finish", path.join(dir, "run"), "--out", out]).status, 0);
  const d = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.deepStrictEqual(Object.keys(d).sort(), ["scg 1-1 p1 0", "scg 1-1 p1 4", "scg 1-1 p1 8"]);
  assert.strictEqual(d["scg 1-1 p1 0"].tokens.length, 4);
  assert.ok(d["scg 1-1 p1 0"].by.includes("batch"));
});

test("sample: submits only a few requests, as its own batch, and writes what was sent and received", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), run = path.join(dir, "run");
  wj(items, tagItems(30));
  assert.strictEqual(cli(["plan", "tags", items, "--run", run]).status, 0);
  const noYes = cli(["sample", run, "--n", "3"], { ANTHROPIC_API_KEY: "sk-ant-test-SECRETSECRET" });
  assert.strictEqual(noYes.status, 0); assert.match(noYes.stdout, /Not submitted/);
  assert.ok(!fs.existsSync(path.join(run, "sample-pass1", "report.txt")));
  const r = cli(["sample", run, "--n", "3", "--random", "--seed", "s", "--mock"], { ANTHROPIC_API_KEY: "sk-ant-test-SECRETSECRET" });
  assert.strictEqual(r.status, 0, r.stderr);
  const sd = path.join(run, "sample-pass1");
  assert.strictEqual(L.readJsonl(path.join(sd, "requests.jsonl")).length, 3);
  assert.strictEqual(L.readJsonl(path.join(sd, "raw-responses.jsonl")).length, 3);
  assert.strictEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(sd, "parsed.json"), "utf8"))).length, 3);
  const rep = fs.readFileSync(path.join(sd, "report.txt"), "utf8");
  assert.match(rep, /--- prompt ---/); assert.match(rep, /would cost about/);
  assert.ok(!rep.includes("SECRETSECRET"));
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(run, "run.json"), "utf8")).batches, {}, "the run's own batches are untouched");
  const again = cli(["sample", run, "--n", "3", "--mock", "--pass", "2"]);
  assert.strictEqual(again.status, 0, again.stderr);
  assert.ok(fs.existsSync(path.join(run, "sample-pass2", "report.txt")));
});

for (const [job, file, check] of [
  ["tags", tagItems(12), (out) => { const d = JSON.parse(fs.readFileSync(out, "utf8")); assert.ok(d["1-1 p1 0"].sig.includes("|N|")); assert.ok(d["1-1 p1 0"].by.includes("batch")); }],
  ["examples", exItems, (out) => { const d = JSON.parse(fs.readFileSync(out, "utf8")); assert.ok(d.aqua.final >= 0); assert.ok("haiku" in d.aqua); }],
  ["senses", senseItems, (out) => { const d = JSON.parse(fs.readFileSync(out, "utf8")); assert.strictEqual(d.arca.final, 1); }],
]) test(`mock run, ${job}: every step, review file written`, () => {
  const dir = tmp(), items = path.join(dir, "items.json"), out = path.join(dir, "review.json");
  wj(items, file);
  if (job === "tags") wj(out, { "old id": { w: "x", sig: "keep", by: "opus" } });
  const r = cli(["run", job, items, "--run", path.join(dir, "run"), "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  const f = cli(["finish", path.join(dir, "run"), "--out", out]);
  assert.strictEqual(f.status, 0, f.stderr);
  check(out);
  if (job === "tags") assert.strictEqual(JSON.parse(fs.readFileSync(out, "utf8"))["old id"].sig, "keep", "existing entries are kept");
  for (const n of ["pass1-requests.jsonl", "pass1-results.json", "for-cody.txt", "run.json"]) assert.ok(fs.existsSync(path.join(dir, "run", n)), n);
});

test("live steps need the key, and say how to give it; nothing is submitted without --yes", () => {
  const dir = tmp(), items = path.join(dir, "items.json");
  wj(items, tagItems(4));
  assert.strictEqual(cli(["plan", "tags", items, "--run", path.join(dir, "run")]).status, 0);
  const noYes = cli(["submit", path.join(dir, "run"), "--pass", "1"], { ANTHROPIC_API_KEY: "sk-ant-test-SECRETSECRET" });
  assert.strictEqual(noYes.status, 0);
  assert.match(noYes.stdout, /Not submitted/);
  const noSdk = cli(["submit", path.join(dir, "run"), "--pass", "1", "--yes"]);
  assert.notStrictEqual(noSdk.status, 0);
  assert.match(noSdk.stderr, /SDK is not installed/);
  assert.notStrictEqual(cli(["run", "tags", items, "--run", path.join(dir, "r2")]).status, 0, "`run` is mock-only");
  const over = cli(["submit", path.join(dir, "run"), "--pass", "1", "--yes", "--max-cost", "0.0000001"], { ANTHROPIC_API_KEY: "sk-ant-test-SECRETSECRET" });
  assert.match(over.stderr, /over --max-cost/);
});

test("the key never reaches a file or a message", () => {
  const KEY = "sk-ant-test-SECRETSECRET123", dir = tmp(), items = path.join(dir, "items.json");
  wj(items, tagItems(10));
  const r = cli(["run", "tags", items, "--run", path.join(dir, "run"), "--mock"], { ANTHROPIC_API_KEY: KEY });
  assert.strictEqual(r.status, 0, r.stderr);
  const all = [r.stdout, r.stderr];
  for (const f of fs.readdirSync(path.join(dir, "run"))) all.push(fs.readFileSync(path.join(dir, "run", f), "utf8"));
  for (const t of all) assert.ok(!t.includes("SECRETSECRET"));
  process.env.ANTHROPIC_API_KEY = KEY;
  assert.ok(!L.redact(`failed with ${KEY} and sk-ant-api03-abcdefgh`).includes("SECRET"));
  assert.ok(!L.redact("x sk-ant-api03-abcdefgh").includes("abcdefgh"));
  delete process.env.ANTHROPIC_API_KEY;
});

test("senses items: entries with 2+ meanings, a stable choice of verses, the word marked", () => {
  const S = require(path.join(ROOT, "tools/batch/items/senses.js"));
  const rd = (id, mean) => ({ id, h: "h" + id, pos: "N", mean });
  const aligned = Array.from({ length: 12 }, (_, i) => ({ ref: `Gn 1:${i + 1}`, en: "english " + i, w: [["pre", null], ["arcam", rd(1, "box; ark")], ["post", rd(2, "single")]] }));
  const a = S.build(aligned, { minUses: 8, verses: 3 }), b = S.build(aligned, { minUses: 8, verses: 3 });
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.length, 1, "the one-meaning entry is left out");
  assert.deepStrictEqual(a[0].senses, ["box", "ark"]);
  assert.strictEqual(a[0].verses.length, 3);
  assert.ok(a[0].verses.every((v) => v.la.includes("[[arcam]]")));
  assert.strictEqual(S.build(aligned, { minUses: 13 }).length, 0);
  assert.notDeepStrictEqual(a[0].verses, S.build(aligned, { minUses: 8, verses: 3, seed: "other" })[0].verses);
  const f = path.join(tmp(), "s.json"); wj(f, a);
  assert.strictEqual(L.buildRequests(JOBS.senses, JOBS.senses.load(f), 1).length, 1);
});

test("parse items: the test sentences are set aside, never in the training items; same every time", () => {
  const Pi = require(path.join(ROOT, "tools/batch/items/parse.js"));
  const o = { books: ["1-1", "1-2"], scg: 15, summa: 0, test: 4 };
  const a = Pi.sample(o), b = Pi.sample(o);
  assert.deepStrictEqual(a.train.map((x) => x.id), b.train.map((x) => x.id));
  assert.strictEqual(a.test.length, 2, "half of --test from each text; this run has only the Contra Gentiles");
  const ids = new Set(a.train.map((x) => x.id));
  assert.ok(a.test.every((x) => !ids.has(x.id)));
  const it = a.train[0];
  assert.strictEqual(it.words.length, it.w[1] - it.w[0] + 1);
  assert.ok(it.text && it.baseline);
  assert.match(Pi.sheet(a.test), /^#1 /);
  for (const x of a.train.concat(a.test)) assert.match(x.words[0], /^\p{Lu}/u, "only whole sentences: " + x.text);
  assert.ok(a.counts.scg.dropped["starts-lowercase"] > 0, "the pieces after a colon or semicolon are counted as dropped");
});

// A stand-in for @anthropic-ai/sdk (put on NODE_PATH): records how the client was built and, like the real
// one, fails lazily with a CredentialsError at the first request when there is no key and no sign-in.
const fakeSdk = (signedIn) => {
  const dir = tmp(), pkg = path.join(dir, "@anthropic-ai", "sdk");
  fs.mkdirSync(pkg, { recursive: true });
  fs.writeFileSync(path.join(pkg, "index.js"), `
const fs = require("fs");
class Anthropic {
  constructor(...args) {
    fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify(args) + "\\n");
    const ok = ${signedIn ? "true" : "false"} || process.env.ANTHROPIC_API_KEY;
    const fail = () => { const e = new Error("Could not resolve authentication method. Expected one of apiKey, authToken"); e.name = "CredentialsError"; throw e; };
    this.messages = { batches: {
      create: async ({ requests }) => { if (!ok) fail(); return { id: "msgbatch_fake" }; },
      retrieve: async () => ({ processing_status: "ended", request_counts: {} }),
      results: async () => (async function* () {})(),
    } };
  }
}
module.exports = Anthropic; module.exports.default = Anthropic;`);
  return dir;
};

test("sign-in: the SDK's zero-argument client is used, so a key, a token or an `ant auth login` profile all work", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), log = path.join(dir, "ctor.log");
  wj(items, tagItems(4));
  assert.strictEqual(cli(["plan", "tags", items, "--run", path.join(dir, "run")]).status, 0);
  // signed in with `ant auth login` (no key in the environment): the request goes through, the client got no arguments
  const ok = cli(["submit", path.join(dir, "run"), "--pass", "1", "--yes"], { NODE_PATH: fakeSdk(true), FAKE_LOG: log });
  assert.strictEqual(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /submitted msgbatch_fake/);
  assert.deepStrictEqual(fs.readFileSync(log, "utf8").trim().split("\n"), ["[]"], "new Anthropic() with no arguments");
  // a key in the environment is not passed in either: the SDK reads it itself
  fs.rmSync(log);
  const withKey = cli(["submit", path.join(dir, "run"), "--pass", "1", "--yes", "--again"], { NODE_PATH: fakeSdk(false), FAKE_LOG: log, ANTHROPIC_API_KEY: "sk-ant-test-SECRETSECRET" });
  assert.strictEqual(withKey.status, 0, withKey.stderr);
  assert.deepStrictEqual(fs.readFileSync(log, "utf8").trim().split("\n"), ["[]"]);
});

test("sign-in: with no key and no sign-in the first request fails with instructions, nothing is written, the key never shows", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), run = path.join(dir, "run");
  wj(items, tagItems(4));
  assert.strictEqual(cli(["plan", "tags", items, "--run", run]).status, 0);
  const r = cli(["submit", run, "--pass", "1", "--yes"], { NODE_PATH: fakeSdk(false), FAKE_LOG: path.join(dir, "ctor.log") });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /ant auth login/);
  assert.match(r.stderr, /ANTHROPIC_API_KEY/);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(run, "run.json"), "utf8")).batches, {}, "a failed submit records no batch");
  const s = cli(["sample", run, "--n", "2", "--yes"], { NODE_PATH: fakeSdk(false), FAKE_LOG: path.join(dir, "ctor.log") });
  assert.match(s.stderr, /ant auth login/);
  assert.ok(!L.friendlyError(new Error("boom sk-ant-oat01-abcdefghijk")).includes("abcdefghijk"));
});
