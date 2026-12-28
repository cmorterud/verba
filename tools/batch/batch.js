#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Model review through the Message Batches API, in two passes. See README.md.
//
//   node tools/batch/batch.js plan    <tags|examples|senses|parse|vulgate|greek|pages|judge> <items> --run DIR [--limit N] [--model haiku|sonnet|sonnet-5.6|opus]   (--model: who reads in pass 1; default haiku)
//   node tools/batch/batch.js submit  DIR --pass 1|2 [--yes] [--max-cost USD]
//   node tools/batch/batch.js collect DIR --pass 1|2 [--wait]
//   node tools/batch/batch.js sample  DIR [--n 5] [--random] [--seed S] [--pass 1|2] [--yes]   (a few real requests, to inspect)
//   node tools/batch/batch.js retry   DIR [--yes] [--wait] [--model opus|sonnet]   (resubmits only pass 1's failed items; run again to collect; merges the answers into pass1-results.json)
//   node tools/batch/batch.js select  DIR [--audit 0.05] [--all] [--seed S] [--disagree 0.5] [--max-unsure N]   (--disagree: parse only; --max-unsure: read only N random unsure items)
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
if (opt.model) opt.model = L.modelArg(opt.model);   // --model opus is Opus 5.6
const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const W = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + "\n");
const P = (dir, name) => path.join(dir, name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function client(dir, items) {
  return opt.mock ? L.mockClient(items, jobOf(dir).mock || null, P(dir, "mock-batches.json")) : L.liveClient();
}
const jobOf = (dir) => JOBS[J(P(dir, "run.json")).job];
function load(dir) {
  const run = J(P(dir, "run.json"));
  L.useFirstModel(run.firstModel);                 // a run made with --model sonnet keeps reading with Sonnet in pass 1
  return { run, items: J(P(dir, "items.json")), job: JOBS[run.job] };
}

async function plan(jobName, file, dir) {
  const job = JOBS[jobName];
  L.useFirstModel(opt.model);
  if (!job) throw new Error("job must be one of: " + Object.keys(JOBS.defaultOut).join(", "));
  let items = job.load(file);
  if (opt.limit) items = items.slice(0, Number(opt.limit));
  if (!items.length) throw new Error("no items");
  fs.mkdirSync(dir, { recursive: true });
  const reqs = L.buildRequests(job, items, 1);
  L.checkLimits(reqs);
  W(P(dir, "items.json"), items);
  L.writeJsonl(P(dir, "pass1-requests.jsonl"), reqs);
  W(P(dir, "run.json"), { job: jobName, created: new Date().toISOString(), items: items.length, models: { 1: L.MODELS[1].id, 2: L.MODELS[2].id }, firstModel: opt.model || "haiku", ...(job.promptVersion ? { promptVersion: job.promptVersionFor ? job.promptVersionFor(items) : job.promptVersion } : {}), batches: {} });
  console.log(`${items.length} items -> ${P(dir, "pass1-requests.jsonl")}`);
  L.printEstimate(L.estimate(reqs, 1, job));
  console.log("Pass 2 will read only the unsure/disagreeing items and an audit sample; its estimate is printed by `select`.");
}

async function submit(dir, pass, items) {
  const { run, items: its, job } = load(dir);
  const reqs = L.readJsonl(P(dir, `pass${pass}-requests.jsonl`));
  const e = L.estimate(reqs, pass, job);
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

async function readResults(api, batchId, items, job) {
  const out = {}, usage = { input: 0, output: 0 };
  for await (const r of await api.messages.batches.results(batchId)) {
    const i = Number(r.custom_id.slice(1));
    if (r.result.type !== "succeeded") { out[r.custom_id] = { status: "failed", why: r.result.type }; continue; }
    const m = r.result.message;
    usage.input += (m.usage && m.usage.input_tokens || 0) + (m.usage && m.usage.cache_creation_input_tokens || 0) + (m.usage && m.usage.cache_read_input_tokens || 0);
    usage.output += (m.usage && m.usage.output_tokens || 0);
    out[r.custom_id] = L.parseAnswer(m, job.nOptions ? job.nOptions(items[i]) : 0, job, items[i]);
  }
  return { out, usage };
}

// Pass 1 again, for the items that have no usable answer (failed, cut off, refused, not valid). Only those are sent,
// to the same model (or, with --model opus, another one) and with the same requests as before. First call: estimate, and with --yes submit them.
// Next call (or --wait): collect, and replace each failed answer by the new one when the new one is usable.
// The old results are kept in pass1-results.before-retry<N>.json. Can be repeated while items still fail.
async function retry(dir) {
  const { run, items, job } = load(dir);
  const f1 = P(dir, "pass1-results.json");
  if (!fs.existsSync(f1)) throw new Error("pass 1 has not been collected yet");
  const keys = Object.keys(run.batches).filter((k) => /^retry\d+$/.test(k));
  let key = keys.find((k) => !run.batches[k].collected);
  let api = null;
  // `retry --model opus` re-reads the failed items with another model; the choice is kept on the batch, so collecting later bills at its price
  if (key && run.batches[key].model) L.useFirstModel(run.batches[key].model);
  else if (!key && opt.model) L.useFirstModel(opt.model);
  if (!key) {
    const p1 = J(f1);
    const all = L.buildRequests(job, items, 1);
    const reqs = all.filter((r) => { const a = p1[r.custom_id]; return !a || a.status !== "ok"; });
    if (!reqs.length) { console.log("No failed items in pass 1: nothing to retry."); return; }
    const e = L.estimate(reqs, 1, job);
    console.log(`${reqs.length} of ${items.length} items have no usable pass-1 answer.`);
    L.printEstimate(e);
    if (!opt.mock && !opt.yes) { console.log("Not submitted. Re-run with --yes to resubmit just these."); return; }
    api = client(dir, items);
    key = "retry" + (keys.length + 1);
    L.writeJsonl(P(dir, `pass1-${key}-requests.jsonl`), reqs);
    const b = await api.messages.batches.create({ requests: reqs });
    run.batches[key] = { id: b.id, submitted: new Date().toISOString(), requests: reqs.length, estimateUsd: e.usd, ...(opt.model ? { model: opt.model } : {}) };
    W(P(dir, "run.json"), run);
    console.log(`submitted ${b.id}`);
  }
  const b = run.batches[key];
  api = api || client(dir, items);
  for (;;) {
    const s = await api.messages.batches.retrieve(b.id);
    console.log(`batch ${b.id}: ${s.processing_status} ${JSON.stringify(s.request_counts || {})}`);
    if (s.processing_status === "ended") break;
    if (!opt.wait) { console.log("Not finished. Run `retry` again later (or add --wait) to collect it."); return; }
    await sleep(60000);
  }
  const { out, usage } = await readResults(api, b.id, items, job);
  const p1 = J(f1);
  fs.copyFileSync(f1, P(dir, `pass1-results.before-${key}.json`));
  let fixed = 0;
  for (const [cid, a] of Object.entries(out)) if (a.status === "ok") { p1[cid] = { ...a, readBy: L.MODELS[1].id }; fixed++; }
  W(f1, p1);
  b.collected = new Date().toISOString(); b.actualUsd = L.actualCost(1, usage);
  W(P(dir, "run.json"), run);
  const left = Object.values(p1).filter((a) => a.status !== "ok").length;
  console.log(`retry: ${fixed} of ${Object.keys(out).length} now have an answer; ${left} still have none; read by ${L.MODELS[1].id}; billed about ${L.fmtUsd(b.actualUsd)}`);
  if (left) console.log("Run `retry` again to try those once more, or leave them: `select` sends items with no answer to the second read.");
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
  const { out, usage } = await readResults(api, b.id, items, job);
  W(P(dir, `pass${pass}-results.json`), out);
  const vals = Object.values(out), ok = vals.filter((x) => x.status === "ok").length;
  run.batches[pass].collected = new Date().toISOString(); run.batches[pass].actualUsd = L.actualCost(pass, usage);
  W(P(dir, "run.json"), run);
  console.log(`pass ${pass}: ${ok} answers, ${vals.length - ok} failed; billed about ${L.fmtUsd(run.batches[pass].actualUsd)} (estimated ${L.fmtUsd(b.estimateUsd)})`);
}

function select(dir) {
  const { run, items, job } = load(dir);
  const p1 = J(P(dir, "pass1-results.json"));
  const sel = L.selectSecond(items, p1, { audit: opt.audit != null ? Number(opt.audit) : 0.05, seed: String(opt.seed || "verba"), all: !!opt.all, disagree: opt.disagree != null ? Number(opt.disagree) : undefined, maxUnsure: opt["max-unsure"] != null ? Number(opt["max-unsure"]) : null }, job);
  const reqs = L.buildRequests(job, items, 2).filter((_, i) => sel.indexes.includes(i));
  L.writeJsonl(P(dir, "pass2-requests.jsonl"), reqs);
  W(P(dir, "pass2-select.json"), { reasons: sel.reasons, auditIds: sel.auditIds });
  const count = {}; for (const w of Object.values(sel.reasons)) count[w] = (count[w] || 0) + 1;
  console.log(`${reqs.length} of ${items.length} items go to the second read:`, JSON.stringify(count));
  if (sel.unsureLeft) console.log(`--max-unsure ${opt["max-unsure"]}: ${sel.unsureLeft} more unsure items are not reread and keep their first-read answer.`);
  if (reqs.length) L.printEstimate(L.estimate(reqs, 2, job));
}

function finish(dir) {
  const { run, items, job } = load(dir);
  const p1 = J(P(dir, "pass1-results.json"));
  const sel = fs.existsSync(P(dir, "pass2-select.json")) ? J(P(dir, "pass2-select.json")) : { reasons: {} };
  const p2 = fs.existsSync(P(dir, "pass2-results.json")) ? J(P(dir, "pass2-results.json")) : {};
  for (const cid of Object.keys(sel.reasons)) if (!p2[cid] && !Object.keys(p2).length) throw new Error("pass 2 was selected but not collected yet");
  // an item with no usable first read and no second read has nothing to write
  const r = L.finalize(items, p1, p2, sel.reasons, job);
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

// A few real requests, as their own small batch, so you can see exactly what is sent and what comes back
// before paying for the whole run: the first --n items (or --random ones, chosen by a hash of --seed),
// read by the pass's model. Does not touch the run's own batches (run.json): the full submit stays possible.
// Writes DIR/sample-pass<N>/ : requests.jsonl (as sent), raw-responses.jsonl (as received), parsed.json
// (what the tool made of each), report.txt (prompt, raw answer, parsed answer, tokens, cost per item).
async function sample(dir, pass) {
  const { items, job } = load(dir);
  const n = Math.max(1, Number(opt.n || 5));
  let idx = items.map((_, i) => i);
  if (opt.random) {
    const seed = String(opt.seed || "verba");
    idx.sort((a, b) => L.hash01(seed + "|" + items[a].id) - L.hash01(seed + "|" + items[b].id));
  }
  idx = idx.slice(0, n);
  const all = L.buildRequests(job, items, pass);
  const reqs = idx.map((i) => all[i]);
  const sdir = P(dir, `sample-pass${pass}`);
  fs.mkdirSync(sdir, { recursive: true });
  L.writeJsonl(P(sdir, "requests.jsonl"), reqs);
  const e = L.estimate(reqs, pass, job);
  L.printEstimate(e);
  if (!opt.mock && !opt.yes) { console.log(`Not submitted. Re-run with --yes to submit these ${reqs.length} requests (${P(sdir, "requests.jsonl")}).`); return; }
  const api = L.mockClient(items, job.mock || null, P(sdir, "mock-batches.json"));
  const live = opt.mock ? api : L.liveClient();
  const b = await live.messages.batches.create({ requests: reqs });
  console.log(`submitted ${b.id} (a sample: ${reqs.length} requests)`);
  for (;;) {
    const s = await live.messages.batches.retrieve(b.id);
    console.log(`batch ${b.id}: ${s.processing_status} ${JSON.stringify(s.request_counts || {})}`);
    if (s.processing_status === "ended") break;
    await sleep(opt.mock ? 0 : 30000);
  }
  const raw = [], parsed = {}, usage = { input: 0, output: 0 };
  let report = "";
  for await (const r of await live.messages.batches.results(b.id)) {
    const i = Number(r.custom_id.slice(1)), it = items[i];
    raw.push(JSON.parse(L.redact(JSON.stringify(r))));
    let a, text = "";
    if (r.result.type !== "succeeded") a = { status: "failed", why: r.result.type };
    else {
      const m = r.result.message, u = m.usage || {};
      usage.input += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
      usage.output += u.output_tokens || 0;
      text = (m.content || []).filter((x) => x.type === "text").map((x) => x.text).join("");
      a = L.parseAnswer(m, job.nOptions ? job.nOptions(it) : 0, job, it);
      a.usage = u; a.stop_reason = m.stop_reason;
    }
    parsed[r.custom_id] = { id: it.id, ...a };
    report += `## ${it.id}  (${r.custom_id})\n--- prompt ---\n${job.prompt(it)}\n--- raw answer (stop: ${a.stop_reason || r.result.type}) ---\n${L.redact(text)}\n--- parsed ---\n${JSON.stringify({ ...a, usage: undefined })}\ntokens: ${JSON.stringify(a.usage || {})}\n\n`;
  }
  L.writeJsonl(P(sdir, "raw-responses.jsonl"), raw);
  W(P(sdir, "parsed.json"), parsed);
  const cost = L.actualCost(pass, usage), ok = Object.values(parsed).filter((x) => x.status === "ok").length;
  report = `sample of ${reqs.length} (pass ${pass}, ${L.MODELS[pass].id}): ${ok} usable answers; ${usage.input} input and ${usage.output} output tokens; billed about ${L.fmtUsd(cost)} (estimated ${L.fmtUsd(e.usd)}).\nPer item at this rate, the whole run (${items.length} items) would cost about ${L.fmtUsd(cost / reqs.length * items.length)} for this pass if every item were read.\n\n` + report;
  fs.writeFileSync(P(sdir, "report.txt"), report);
  console.log(report.split("\n").slice(0, 2).join("\n"));
  console.log(`read ${P(sdir, "report.txt")}; raw answers are in ${P(sdir, "raw-responses.jsonl")}`);
}

async function main() {
  if (cmd === "plan") return plan(pos[0], pos[1], opt.run);
  if (cmd === "submit") return submit(pos[0], Number(opt.pass));
  if (cmd === "collect") return collect(pos[0], Number(opt.pass));
  if (cmd === "sample") return sample(pos[0], Number(opt.pass || 1));
  if (cmd === "retry") return retry(pos[0]);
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
if (require.main === module) main().catch((e) => { console.error("error: " + L.friendlyError(e)); process.exit(1); });
module.exports = { main };
