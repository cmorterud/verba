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
  const noKey = cli(["submit", path.join(dir, "run"), "--pass", "1", "--yes"]);
  assert.notStrictEqual(noKey.status, 0);
  assert.match(noKey.stderr, /ANTHROPIC_API_KEY is not set/);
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
