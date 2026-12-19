#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Model review through the Message Batches API, in two passes. See README.md.
//
//   node tools/batch/batch.js plan    <tags|examples|senses> <items> --run DIR [--limit N]
//   node tools/batch/batch.js submit  DIR --pass 1|2 [--yes] [--max-cost USD]
//   node tools/batch/batch.js collect DIR --pass 1|2 [--wait]
//   node tools/batch/batch.js select  DIR [--audit 0.05] [--all] [--seed S]
//   node tools/batch/batch.js finish  DIR [--out FILE]
//   node tools/batch/batch.js run     <job> <items> --run DIR --mock     (all of it, mock only)
// Add --mock to any step to use the built-in fake API: no key, no network, no cost.
// A live submit prints the estimate and stops unless --yes is given. The key is read from ANTHROPIC_API_KEY only.
"use strict";
const fs = require("fs"), path = require("path");
const L = require("./lib.js"), JOBS = require("./jobs/index.js");

const argv = process.argv.slice(2);
const cmd = argv[0], pos = [], opt = {};
for (let i = 1; i < argv.length; i++) {
  if (argv[i].startsWith("--")) { const k = argv[i].slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) opt[k] = true; else { opt[k] = v; i++; } } else pos.push(argv[i]);
}
const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const W = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + "\n");
const P = (dir, name) => path.join(dir, name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function client(dir, items) {
  return opt.mock ? L.mockClient(items, null, P(dir, "mock-batches.json")) : L.liveClient();
}
function load(dir) {
  const run = J(P(dir, "run.json"));
  return { run, items: J(P(dir, "items.json")), job: JOBS[run.job] };
}

async function plan(jobName, file, dir) {
  const job = JOBS[jobName];
  if (!job) throw new Error("job must be one of: tags, examples, senses");
  let items = job.load(file);
  if (opt.limit) items = items.slice(0, Number(opt.limit));
  if (!items.length) throw new Error("no items");
  fs.mkdirSync(dir, { recursive: true });
  const reqs = L.buildRequests(job, items, 1);
  L.checkLimits(reqs);
  W(P(dir, "items.json"), items);
  L.writeJsonl(P(dir, "pass1-requests.jsonl"), reqs);
  W(P(dir, "run.json"), { job: jobName, created: new Date().toISOString(), items: items.length, models: { 1: L.MODELS[1].id, 2: L.MODELS[2].id }, batches: {} });
  console.log(`${items.length} items -> ${P(dir, "pass1-requests.jsonl")}`);
  L.printEstimate(L.estimate(reqs, 1));
  console.log("Pass 2 will read only the unsure/disagreeing items and an audit sample; its estimate is printed by `select`.");
}

async function submit(dir, pass, items) {
  const { run, items: its } = load(dir);
  const reqs = L.readJsonl(P(dir, `pass${pass}-requests.jsonl`));
  const e = L.estimate(reqs, pass);
  L.printEstimate(e);
  if (opt["max-cost"] && e.worstUsd > Number(opt["max-cost"])) throw new Error(`worst case ${L.fmtUsd(e.worstUsd)} is over --max-cost ${opt["max-cost"]}`);
  if (!opt.mock && !opt.yes) { console.log("Not submitted. Re-run with --yes to submit this batch."); return; }
  if (run.batches[pass] && !opt.again) throw new Error(`pass ${pass} was already submitted (${run.batches[pass].id}); use collect. (--again to submit another)`);
  const api = client(dir, its);
  const b = await api.messages.batches.create({ requests: reqs });
  run.batches[pass] = { id: b.id, submitted: new Date().toISOString(), requests: reqs.length, estimateUsd: e.usd };
  W(P(dir, "run.json"), run);
  console.log(`submitted ${b.id}`);
}

async function collect(dir, pass) {
  const { run, items, job } = load(dir);
  const b = run.batches[pass];
  if (!b) throw new Error(`pass ${pass} was not submitted`);
  const api = client(dir, items);
  for (;;) {
    const s = await api.messages.batches.retrieve(b.id);
    console.log(`batch ${b.id}: ${s.processing_status} ${JSON.stringify(s.request_counts || {})}`);
    if (s.processing_status === "ended") break;
    if (!opt.wait) { console.log("Not finished. Run collect again later (or add --wait)."); return; }
    await sleep(60000);
  }
  const out = {}, usage = { input: 0, output: 0 };
  for await (const r of await api.messages.batches.results(b.id)) {
    const i = Number(r.custom_id.slice(1));
    if (r.result.type !== "succeeded") { out[r.custom_id] = { status: "failed", why: r.result.type }; continue; }
    const m = r.result.message;
    usage.input += (m.usage && m.usage.input_tokens || 0) + (m.usage && m.usage.cache_creation_input_tokens || 0) + (m.usage && m.usage.cache_read_input_tokens || 0);
    usage.output += (m.usage && m.usage.output_tokens || 0);
    out[r.custom_id] = L.parseAnswer(m, job.nOptions(items[i]));
  }
  W(P(dir, `pass${pass}-results.json`), out);
  const vals = Object.values(out), ok = vals.filter((x) => x.status === "ok").length;
  run.batches[pass].collected = new Date().toISOString(); run.batches[pass].actualUsd = L.actualCost(pass, usage);
  W(P(dir, "run.json"), run);
  console.log(`pass ${pass}: ${ok} answers, ${vals.length - ok} failed; billed about ${L.fmtUsd(run.batches[pass].actualUsd)} (estimated ${L.fmtUsd(b.estimateUsd)})`);
}

function select(dir) {
  const { run, items, job } = load(dir);
  const p1 = J(P(dir, "pass1-results.json"));
  const sel = L.selectSecond(items, p1, { audit: opt.audit != null ? Number(opt.audit) : 0.05, seed: String(opt.seed || "verba"), all: !!opt.all });
  const reqs = L.buildRequests(job, items, 2).filter((_, i) => sel.indexes.includes(i));
  L.writeJsonl(P(dir, "pass2-requests.jsonl"), reqs);
  W(P(dir, "pass2-select.json"), { reasons: sel.reasons, auditIds: sel.auditIds });
  const count = {}; for (const w of Object.values(sel.reasons)) count[w] = (count[w] || 0) + 1;
  console.log(`${reqs.length} of ${items.length} items go to the second read:`, JSON.stringify(count));
  if (reqs.length) L.printEstimate(L.estimate(reqs, 2));
}

function finish(dir) {
  const { run, items, job } = load(dir);
  const p1 = J(P(dir, "pass1-results.json"));
  const sel = fs.existsSync(P(dir, "pass2-select.json")) ? J(P(dir, "pass2-select.json")) : { reasons: {} };
  const p2 = fs.existsSync(P(dir, "pass2-results.json")) ? J(P(dir, "pass2-results.json")) : {};
  for (const cid of Object.keys(sel.reasons)) if (!p2[cid] && !Object.keys(p2).length) throw new Error("pass 2 was selected but not collected yet");
  // an item with no usable first read and no second read has nothing to write
  const r = L.finalize(items, p1, p2, sel.reasons);
  // a mock run never touches the real review files unless --out says so
  const out = opt.out || (opt.mock ? P(dir, "review-mock.json") : path.join(path.resolve(__dirname, "..", ".."), JOBS.defaultOut[run.job]));
  if (opt.dry) console.log("--dry: not writing", out);
  else { const n = job.write(r.final, { out, by: { haiku: "haiku 5.5 (batch)", sonnet: "sonnet 5.5 (batch)" } }); console.log(`wrote ${r.final.length} answers; ${out} now has ${n} entries`); }
  W(P(dir, "for-cody.json"), r.forCody.map((c) => ({ id: c.item.id, reason: c.reason, haiku: c.a1, sonnet: c.a2, item: c.item })));
  fs.writeFileSync(P(dir, "for-cody.txt"), r.forCody.map((c) => `## ${c.item.id}  (${c.reason})\n${job.prompt(c.item)}\nhaiku: ${JSON.stringify(c.a1)}\nsonnet: ${JSON.stringify(c.a2)}\n`).join("\n"));
  const by = { haiku: 0, sonnet: 0 }; for (const f of r.final) by[f.by]++;
  console.log(`first read kept: ${by.haiku}, second read decided: ${by.sonnet}, left for Cody: ${r.forCody.length} (${P(dir, "for-cody.txt")})`);
  console.log(`audit: ${r.audit.audited} confident, agreeing items reread; second read disagreed on ${r.audit.misses} (${(r.audit.rate * 100).toFixed(1)}%)`);
  if (r.audit.rate > 0.1) console.log("WARNING: the first read is wrong on more than 10% of the items it was sure of. Re-run `select --all` and read everything twice.");
  const cost = Object.values(run.batches).reduce((s, b) => s + (b.actualUsd || 0), 0);
  console.log(`total billed about ${L.fmtUsd(cost)}`);
}

async function main() {
  if (cmd === "plan") return plan(pos[0], pos[1], opt.run);
  if (cmd === "submit") return submit(pos[0], Number(opt.pass));
  if (cmd === "collect") return collect(pos[0], Number(opt.pass));
  if (cmd === "select") return select(pos[0]);
  if (cmd === "finish") return finish(pos[0]);
  if (cmd === "run") {
    if (!opt.mock) throw new Error("`run` does every step in one go and is for --mock only. Live, run the steps one at a time so you can read each estimate.");
    const dir = opt.run;
    await plan(pos[0], pos[1], dir);
    await submit(dir, 1); await collect(dir, 1); select(dir);
    if (fs.readFileSync(P(dir, "pass2-requests.jsonl"), "utf8").trim()) { await submit(dir, 2); await collect(dir, 2); }
    return finish(dir);
  }
  console.log(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
}
if (require.main === module) main().catch((e) => { console.error("error: " + L.redact(e.message)); process.exit(1); });
module.exports = { main };
