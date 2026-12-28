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

test("greek items: verses numbered differently are paired by length and order", () => {
  const G = require(path.join(ROOT, "tools/batch/items/greek.js"));
  const len = [40, 90, 25, 70, 120, 33, 64, 101], v = (k, n, c) => ({ k: "1:" + k, t: c.repeat(n) });
  // the Latin joins the Greek's verses 2 and 3, so every later number is one behind
  const gr = len.map((n, i) => v(i + 1, n, String(i + 1))), la = [40, 115, 70, 120, 33, 64, 101].map((n, i) => v(i + 1, n, "x"));
  assert.deepStrictEqual(G.align(la, gr).map((t) => [...new Set(t.replace(/ /g, ""))].join("")), ["1", "23", "4", "5", "6", "7", "8"]);
  assert.deepStrictEqual(G.parseCsv('\uFEFFchapter,verse,text\n1,2,"¶Πᾶσαν χαρὰν, ἀδελφοί"\n'), [{ k: "1:2", t: "Πᾶσαν χαρὰν, ἀδελφοί" }]);
  assert.deepStrictEqual(G.romansOrder([{ k: "14:23" }, { k: "14:24" }, { k: "15:1" }]).map((x) => x.k), ["14:23", "15:1", "16:25"]);
});

test("greek items: the Septuagint's words are put back into verses and paired inside each chapter", () => {
  const G = require(path.join(ROOT, "tools/batch/items/greek.js"));
  const lxx = G.parseSwete("1\tμακάριος\n2\tἀνὴρ\n3\tοὐχ\n4\tοὕτως\n5\tἵνα\n6\tτί\n", "1\tPsa.1:1\n3\tPsa.1:4\n5\tPsa.2:1\n");
  assert.deepEqual(lxx.Psa.map((v) => [v.k, v.t]), [["1:1", "μακάριος ἀνὴρ"], ["1:4", "οὐχ οὕτως"], ["2:1", "ἵνα τί"]]);
  const la = [{ ch: 1, k: "1:1", t: "Beatus vir" }, { ch: 1, k: "1:4", t: "Non sic impii" }, { ch: 2, k: "2:1", t: "Quare" }];
  assert.deepEqual(G.lxxGreek("Ps", la, lxx.Psa), ["μακάριος ἀνὴρ", "οὐχ οὕτως", "ἵνα τί"]);
  assert.equal(G.lxxGreek("Sir", la, lxx.Psa)[0], "μακάριος ἀνὴρ οὐχ οὕτως");   // with its neighbors, but not the next chapter's
});
test("greek items: forms already shown under the same headword are left out", () => {
  const G = require(path.join(ROOT, "tools/batch/items/greek.js"));
  const vs = [{ ref: "Ps 1:1", words: ["Beatus", "vir"], gr: "μακάριος ἀνὴρ", heb: false }], norm = (w) => w.toLowerCase();
  const read = (ws) => ws.map((w) => ({ id: w, h: norm(w), pos: "N", mean: "x;", english: "x" }));
  assert.equal(G.build(vs, read, norm).length, 2);
  assert.deepEqual(G.build(vs, read, norm, { seen: new Set(["vir|vir"]) }).map((x) => x.h), ["beatus"]);
});
test("greek items: every form gets a verse, unknown words are items, names and function words are not", () => {
  const G = require(path.join(ROOT, "tools/batch/items/greek.js"));
  const rd = { a1: 1, a2: 1, a3: 1, et: 2 };
  const read = (ws) => ws.map((w) => rd[w] === 1 ? { id: "7", h: "a", pos: "V", mean: "one; two", english: "shown " + w } : rd[w] === 2 ? { id: "8", h: "et", pos: "CONJ", mean: "and" } : null);
  const verses = [{ ref: "Mt 1:1", words: ["a1", "et", "Abias"], gr: "α", en: "e" }, { ref: "Mt 1:2", words: ["a2", "a3", "apprehesumn"], gr: "β", en: null }, { ref: "Mt 1:3", words: ["a1"], gr: null }];
  const items = G.build(verses, read, (w) => w.toLowerCase(), { verses: 2 });
  assert.deepStrictEqual(items.map((x) => x.id).sort(), ["7/1", "7/2", "?apprehesumn/1"]);
  assert.deepStrictEqual(items.filter((x) => x.entry === "7").flatMap((x) => x.verses.map((v) => v.form)).sort(), ["a1", "a2", "a3"]);
  assert.ok(items[0].verses[0].la.includes("[["));
  assert.deepStrictEqual(G.sample(items, 2), G.sample(items, 2));
  const real = G.reader(path.join(ROOT, "data.json"));
  assert.match(real(["vult"])[0].english, /willing/, "a form listed whole is an entry too");
  assert.strictEqual(real(["intentator"])[0].h, "intentator, intentatoris");
});

test("greek job: findings are written, not left over; the audit still reads some confident items", () => {
  const it = (id, h) => ({ id, entry: id, h, pos: h ? "V" : null, senses: h ? ["point", "threaten"] : [], uses: 1, baseline: h ? 1 : null, verses: [{ ref: "Jac 1:13", form: "intentator", shows: "x", la: "[[intentator]]", gr: "ἀπείραστος", en: "e" }] });
  const g = JOBS.greek, item = it("1/1", "intento"), ans = { pick: 1, wrong: [1], suggest: "intentator: one who cannot be tempted", sure: true, why: "ἀπείραστος" };
  assert.ok(g.prompt(item).includes("Greek: ἀπείραστος"));
  assert.ok(g.prompt(it("2/1", null)).startsWith("entry: no entry"));
  assert.strictEqual(typeof g.validate({ ...ans, wrong: [2] }, item), "string");
  assert.strictEqual(typeof g.validate({ ...ans, pick: 3 }, item), "string");
  const items = [item].concat(Array.from({ length: 100 }, (_, i) => it("n" + i, "ok")));
  const p1 = Object.fromEntries(items.map((x, i) => [L.customId(i), { status: "ok", ...ans, wrong: i ? [] : [1] }]));
  const sel = L.selectSecond(items, p1, {}, g);
  assert.strictEqual(sel.reasons[L.customId(0)], "disagrees-with-baseline");
  assert.ok(sel.auditIds.length > 0 && sel.auditIds.length < 20);
  const none = { status: "ok", ...ans, pick: 0 };
  const r = L.finalize([item], { i000000: none }, { i000000: none }, { i000000: "disagrees-with-baseline" }, g);
  assert.strictEqual(r.final.length, 1); assert.strictEqual(r.forCody.length, 0);
  const out = path.join(tmp(), "g.json");
  g.write(r.final, { out });
  assert.match(fs.readFileSync(out.replace(".json", ".txt"), "utf8"), /# Read as the wrong word: 1\nintentator \(Jac 1:13\)/);
  // one read only (Sonnet first, no select): a failed item is left over, an unsure one is listed apart
  const one = L.finalize([item, it("2/1", "ok")], { i000000: { status: "failed", why: "refused" }, i000001: { status: "ok", ...ans, sure: false } }, {}, {}, g);
  assert.strictEqual(one.forCody.length, 1); assert.strictEqual(one.final.length, 1);
  const out1 = path.join(tmp(), "g1.json");
  g.write(one.final, { out: out1 });
  assert.match(fs.readFileSync(out1.replace(".json", ".txt"), "utf8"), /# Read as the wrong word: 0[\s\S]*# Not sure: 1\nok/);
});

test("greek items: the other Old Testament books are paired with the Septuagint's own chapters", () => {
  const G = require(path.join(ROOT, "tools/batch/items/greek.js"));
  assert.deepEqual(["Jr 31", "Jr 50", "3Rg 20", "3Rg 21", "Bar 6", "Dn 13", "Gn 1"].map((x) => G.lxxPlace(...x.split(" "))),
    [["Jer", 38], ["Jer", 27], ["1Ki", 21], ["1Ki", 20], ["Epj", 1], ["Sut", 1], ["Gen", 1]]);
  for (const x of ["Tob 1", "Est 11", "Ex 37", "Jr 25"]) assert.equal(G.lxxPlace(...x.split(" ")), null);
  const la = [{ ch: 24, k: "24:1", t: "Ostendit mihi" }, { ch: 25, k: "25:1", t: "Verbum" }, { ch: 26, k: "26:1", t: "In principio" }];
  assert.deepEqual(G.restGreek("Jr", la, { Jer: [{ ch: "24", k: "24:1", t: "Ἔδειξέν μοι" }, { ch: "33", k: "33:1", t: "Ἐν ἀρχῇ" }] }), ["Ἔδειξέν μοι", null, "Ἐν ἀρχῇ"]);
  // the Greek 29 has the Philistines (7 verses), then Edom; a run of verses the Greek lacks does not shift the others
  const v = (ch, n, t) => ({ ch: String(ch), k: `${ch}:${n}`, t });
  const phil = [1, 2, 3].map((n) => v(47, n, "x".repeat(40))), gk = [1, 2, 3, 8, 9, 10].map((n) => v(29, n, n < 8 ? String(n).repeat(40) : "e".repeat(40)));
  assert.deepEqual(G.restGreek("Jr", phil, { Jer: gk }).map((t) => t[0]), ["1", "2", "3"]);
  const long = [1, 2, 3, 4, 5].map((n) => v(33, n, "x".repeat(20 + 10 * n)));
  assert.deepEqual(G.restGreek("Jr", long, { Jer: [v(40, 1, "a".repeat(30)), v(40, 2, "b".repeat(40))] }).map((t) => t && t[0]), ["a", "b", null, null, null]);
  // a verse with no Greek is still an item, and says so
  const read = (ws) => ws.map((w) => ({ id: w, h: w, pos: "N", mean: "x;", english: "x" }));
  const items = G.build([{ ref: "Tob 1:1", words: ["vir"], gr: null, noGreek: true, heb: true, en: "man" }], read, (w) => w);
  assert.equal(items.length, 1);
  assert.match(JOBS.greek.prompt(items[0]), /Greek \(Septuagint, not the source\): \(none for this verse/);
});

const python = (code) => {
  const r = cp.spawnSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "tools/batch/items"))}); import pages\n${code}`], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
test("pages: words broken at a line's or a page's end are put together, headings are left out", () => {
  const reads = {
    "10-0": [{ t: "I. Titulus", kind: "heading" }, { t: "in operibus suis compre-", kind: "text" }, { t: "hensus est.", kind: "text" }],
    "10-1": [{ t: "Et dixit Do-", kind: "text" }], "11-0": [{ t: "minus ad eum", kind: "text" }], "20-0": [{ t: "Finis", kind: "text" }],
  };
  assert.deepEqual(python(`print(json.dumps(pages.stream(json.loads(${JSON.stringify(JSON.stringify(reads))}))))`),
    { 10: ["in", "operibus", "suis", "comprehensus", "est", "Et", "dixit", "Dominus"], 11: ["ad", "eum"], 20: ["Finis"] });
});
test("pages: real differences are found; case, note letters and the page's edges are not", () => {
  const diff = (a, b) => python(`print(json.dumps(pages.differences(${JSON.stringify(a.split(" "))}, ${JSON.stringify(b.split(" "))})))`);
  assert.deepEqual(diff("Et dixit ei Dominus vade", "et dixit eis Dominus vade"), [[2, 3, ["eis"]]]);
  assert.deepEqual(diff("Et dixit Dominus vade", "Et dixit ei Dominus vade"), [[2, 2, ["ei"]]]);
  assert.deepEqual(diff("et erat Ionas in ventre", "aet erat Ionas b in ventre"), []);
  assert.deepEqual(diff("Et dixit Dominus prophetam", "sabit Et dixit Dominus prophe"), []);
});
test("pages: the reader is not shown our text, and a picture is priced by its size", () => {
  const f = path.join(tmp(), "p.webp"), head = Buffer.alloc(40);
  head.write("RIFF", 0); head.write("WEBPVP8 ", 8); head.writeUInt16LE(1500, 26); head.writeUInt16LE(1000, 28);
  fs.writeFileSync(f, Buffer.concat([head, Buffer.alloc(200000)]));
  const it = { id: "10-0", leaf: 10, img: f, words: 4, mock: ["occultum", "verbum", "hic", "est"] };
  const reqs = L.buildRequests(JOBS.pages, [it], 1);
  assert.ok(!JSON.stringify(reqs).includes("occultum"));
  assert.equal(reqs[0].params.output_config.effort, "low");
  const e = L.estimate(reqs, 1, JOBS.pages);
  assert.ok(e.inTokens > 2000 && e.inTokens < 3000, String(e.inTokens));
  assert.equal(typeof JOBS.pages.validate({ lines: [{ t: "occultum", kind: "text" }] }, it), "string", "an answer that stops early is a failure");
  assert.equal(JOBS.pages.validate({ lines: [{ t: "occultum verbum hic est", kind: "text" }] }, it).lines.length, 1);
  const spots = { spots: [{ A: "a", B: "b", img: f }, { A: "c", B: "d", img: f }] };
  assert.equal(typeof JOBS.judge.validate({ lines: [{ n: 1, pick: "A", print: "" }] }, spots), "string");
  assert.equal(JOBS.judge.validate({ lines: [{ n: 2, pick: "B", print: "" }, { n: 1, pick: "neither", print: "x" }] }, spots).spots[1].print, "x");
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

test("select --max-unsure: caps only the unsure items, reproducibly, sharing the cap among sources and lengths", () => {
  const items = Array.from({ length: 300 }, (_, i) => ({ id: `${i % 2 ? "scg" : "summa"} x ${i}`, src: i % 2 ? "scg" : "summa", words: new Array(i % 3 ? 5 : 25).fill("w"), baseline: {} }));
  const p1 = {};
  items.forEach((_, i) => { p1[L.customId(i)] = { status: "ok", sure: i >= 200, tokens: [] }; });
  p1[L.customId(250)] = { status: "failed", why: "cycle" };
  const job = { ...JOBS.parse, differs: (a, it) => it.id.endsWith(" 299") };
  const all = L.selectSecond(items, p1, { audit: 0 }, job), cap = L.selectSecond(items, p1, { audit: 0, maxUnsure: 40 }, job);
  const n = (r, w) => Object.values(r.reasons).filter((x) => x === w).length;
  assert.strictEqual(n(all, "unsure"), 200);
  assert.strictEqual(n(cap, "unsure"), 40);
  assert.strictEqual(cap.unsureLeft, 160);
  assert.strictEqual(n(cap, "pass1-failed"), 1);
  assert.strictEqual(n(cap, "disagrees-with-baseline"), 1);
  assert.deepStrictEqual(cap, L.selectSecond(items, p1, { audit: 0, maxUnsure: 40 }, job));
  assert.notDeepStrictEqual(cap.reasons, L.selectSecond(items, p1, { audit: 0, maxUnsure: 40, seed: "other" }, job).reasons);
  // every source/length group is represented, in proportion
  const groups = {};
  cap.indexes.filter((i) => cap.reasons[L.customId(i)] === "unsure").forEach((i) => { const k = JOBS.parse.stratum(items[i]); groups[k] = (groups[k] || 0) + 1; });
  assert.strictEqual(Object.keys(groups).length, 4);
  assert.ok(Object.values(groups).every((c) => c >= 6 && c <= 14), JSON.stringify(groups));
  assert.strictEqual(L.selectSecond(items, p1, { audit: 0, maxUnsure: 0 }, job).unsureLeft, 200);
  assert.strictEqual(L.selectSecond(items, p1, { audit: 0, maxUnsure: 9999 }, job).unsureLeft, 0);
});

test("retry: resubmits only the failed pass-1 items, merges the new answers, keeps the old file", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), run = path.join(dir, "run");
  wj(items, tagItems(20));
  assert.strictEqual(cli(["plan", "tags", items, "--run", run, "--mock"]).status, 0);
  assert.strictEqual(cli(["submit", run, "--pass", "1", "--mock"]).status, 0);
  assert.strictEqual(cli(["collect", run, "--pass", "1", "--mock"]).status, 0);
  assert.match(cli(["retry", run, "--mock"]).stdout, /No failed items/);
  const f = path.join(run, "pass1-results.json"), p1 = JSON.parse(fs.readFileSync(f, "utf8")), before = JSON.stringify(p1);
  for (const i of [2, 7, 11]) p1[L.customId(i)] = { status: "failed", why: "cycle" };
  fs.writeFileSync(f, JSON.stringify(p1));
  // without --yes a live retry only prints the estimate
  const dry = cli(["retry", run], { ANTHROPIC_API_KEY: "sk-ant-test-0000000000" });
  assert.match(dry.stdout, /3 of 20 items/); assert.match(dry.stdout, /Not submitted/);
  assert.ok(!JSON.parse(fs.readFileSync(path.join(run, "run.json"), "utf8")).batches.retry1);
  const r = cli(["retry", run, "--mock"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /3 of 3 now have an answer; 0 still have none/);
  const sent = fs.readFileSync(path.join(run, "pass1-retry1-requests.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).custom_id);
  assert.deepStrictEqual(sent, [2, 7, 11].map(L.customId));
  const now = JSON.parse(fs.readFileSync(f, "utf8"));
  assert.ok(Object.values(now).every((a) => a.status === "ok"));
  for (const i of [0, 1, 3]) assert.deepStrictEqual(now[L.customId(i)], JSON.parse(before)[L.customId(i)]);
  assert.ok(fs.existsSync(path.join(run, "pass1-results.before-retry1.json")));
  const rj = JSON.parse(fs.readFileSync(path.join(run, "run.json"), "utf8"));
  assert.ok(rj.batches.retry1.collected && rj.batches.retry1.actualUsd > 0);
  assert.match(cli(["retry", run, "--mock"]).stdout, /No failed items/);
});

test("select --max-unsure through the CLI, after a retry", () => {
  const dir = tmp(), items = path.join(dir, "items.json"), run = path.join(dir, "run");
  wj(items, tagItems(40));
  cli(["plan", "tags", items, "--run", run, "--mock"]); cli(["submit", run, "--pass", "1", "--mock"]); cli(["collect", run, "--pass", "1", "--mock"]);
  const all = cli(["select", run, "--audit", "0", "--mock"]).stdout, cap = cli(["select", run, "--audit", "0", "--max-unsure", "3", "--mock"]).stdout;
  assert.match(all, /"unsure":8/);
  assert.match(cap, /"unsure":3/); assert.match(cap, /5 more unsure items are not reread/);
});

test("parse_agree: head and head+label agreement between two reads, by source and length", () => {
  const { agree, report } = require(path.join(ROOT, "tools/batch/parse_agree.js"));
  const items = [{ id: "scg a", src: "scg" }, { id: "summa b", src: "summa" }, { id: "scg c", src: "scg" }];
  const T = (x) => ({ status: "ok", sure: true, tokens: x });
  const p1 = { i000000: T([[1, "nsubj", "NOUN"], [-1, "root", "VERB"]]), i000001: T([[1, "nsubj", "NOUN"], [-1, "root", "VERB"]]), i000002: { status: "failed" } };
  const p2 = { i000000: T([[1, "nsubj", "NOUN"], [-1, "root", "VERB"]]), i000001: T([[1, "obj", "NOUN"], [-1, "root", "VERB"]]), i000002: T([[-1, "root", "VERB"]]) };
  const rows = agree(items, p1, p2);
  assert.strictEqual(rows.length, 2);                      // the failed one is left out
  const r = report(rows);
  assert.strictEqual(r.all.head, 1);                       // same heads everywhere
  assert.strictEqual(r.all.headLabel, 0.75);               // one of four labels differs
  assert.strictEqual(r.all.identical, 0.5);
  assert.strictEqual(r.bySource.scg.identical, 1);
  assert.strictEqual(r.bySource.summa.headLabel, 0.5);
});

test("parse prompt 2: linking-verb and connecting-word rules, version in run.json, head-is-sum flag", () => {
  assert.strictEqual(P.promptVersionFor([parseItem("scg 1-1 p1 0")]), 2);   // no readings: the version 2 text
  assert.match(P.system, /predicate Y is the root/);
  assert.match(P.system, /autem, enim, igitur, ergo.*always cc/);
  assert.strictEqual(P.rootIsSum([[1, "nsubj", "NOUN"], [-1, "root", "VERB"]], ["Deus", "est"]), true);
  assert.strictEqual(P.rootIsSum([[1, "nsubj", "NOUN"], [-1, "root", "VERB"]], ["Deus", "creat"]), false);
  const dir = tmp(), items = path.join(dir, "items.json"), run = path.join(dir, "run");
  wj(items, [parseItem("scg 1-1 p1 0")]);
  assert.strictEqual(cli(["plan", "parse", items, "--run", run]).status, 0);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(run, "run.json"), "utf8")).promptVersion, 2);
});

test("parse prompt 3: readings given as input, version 3 only when items carry them", () => {
  const R = require(path.join(ROOT, "tools/batch/readings.js"));
  assert.strictEqual(R.describe({ pos: "N", case: "ABL", num: "S", gender: "N", head: "os" }), "noun, ablative singular neuter (from os)");
  assert.strictEqual(R.describe({ pos: "V", num: "S", mood: "IND", person: "3", tense: "PRES", voice: "PASSIVE", head: "demonstro" }), "verb, 3 singular indicative present passive (from demonstro)");
  assert.strictEqual(R.describe({ pos: "PREP", case: "ABL", head: "ex" }), "preposition, ablative");
  assert.strictEqual(R.describe({ pos: "V", mood: "INF", tense: "PRES", voice: "ACTIVE", head: "esse" }), "verb, infinitive present active (from esse)");
  const plain = parseItem("scg 1-1 p1 0"), withR = { ...plain, readings: plain.words.map((_, i) => "noun, nominative singular (from w" + i + ")") };
  assert.strictEqual(P.promptVersionFor([plain]), 2);
  assert.strictEqual(P.promptVersionFor([withR]), 3);
  assert.doesNotMatch(P.prompt(plain), /reading/);
  const pr = P.prompt(withR);
  assert.match(pr, /Take the readings as given/);
  assert.match(pr, new RegExp("0 " + plain.words[0] + ": noun, nominative singular"));
  // readings of the wrong length are ignored
  assert.doesNotMatch(P.prompt({ ...plain, readings: ["x"] }), /reading/);
  const dir = tmp(), items = path.join(dir, "items.json"), run = path.join(dir, "run");
  wj(items, [withR]);
  assert.strictEqual(cli(["plan", "parse", items, "--run", run]).status, 0);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(run, "run.json"), "utf8")).promptVersion, 3);
});

test("parse_export: one pass as a parse file for measure.js, failed answers left out", () => {
  const { exportPass } = require(path.join(ROOT, "tools/batch/parse_export.js"));
  const items = [parseItem("scg 1-1 p1 0", 2), parseItem("scg 1-1 p1 9", 2)];
  const out = exportPass(items, { i000000: { status: "ok", tokens: [[1, "nsubj", "NOUN"], [-1, "root", "VERB"]] }, i000001: { status: "failed" } });
  assert.deepStrictEqual(Object.keys(out), ["scg 1-1 p1 0"]);
  assert.deepStrictEqual(out["scg 1-1 p1 0"].tokens[1], [-1, "root", "VERB"]);
});
