#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// A big batch job made safe to leave overnight: the items are cut into chunks, each chunk is an ordinary
// batch.js run directory (so `plan`, `submit`, `collect`, `retry` and the rest behave as in README.md), and this
// tool does each step for all chunks, remembers where every chunk is, and refuses to spend past a cap.
//
//   node tools/batch/overnight.js plan    <job> ITEMS --run DIR [--chunk 5000] [--model haiku|sonnet|sonnet-5.6|opus]   cuts ITEMS into chunks, prints the estimate; sends nothing
//                                                                                   --model sonnet: Sonnet reads everything in pass 1 (no Haiku); the second read is then optional
//   node tools/batch/overnight.js check                                             is the sign-in (or key) good right now? one tiny read-only call
//   node tools/batch/overnight.js submit  DIR --pass 1|2 --max-cost USD [--chunks 1-4] [--yes]   submits every chunk not yet submitted (or only those numbered); prints the estimate first
//   node tools/batch/overnight.js collect DIR --pass 1|2 [--wait]                   collects every submitted chunk not yet collected
//   node tools/batch/overnight.js retry   DIR [--yes] [--wait] [--model opus]       pass 1 again for just the items that failed, in every chunk (--model: read them with another model)
//   node tools/batch/overnight.js second  DIR --max-read N [--audit 0.02] [--disagree 0.5] [--seed S]
//                                                                                   picks at most about N items for the second read, over ALL chunks
//   node tools/batch/overnight.js status  DIR                                       where every chunk is, and what has been billed
//   node tools/batch/overnight.js merge   DIR --out FILE.json [--allow-incomplete]  one file keyed by verse (and FILE.json.gz)
// Add --mock to any step for the built-in fake API (no key, no network, no cost).
//
// Safety rules, all enforced here:
//  * Nothing live is submitted without --yes, and not without --max-cost USD. The cap is checked against
//    (what the chunks already billed) + (the estimate for the chunks about to go) x 1.5, because the estimate is built
//    from character counts. If that is over the cap, nothing is submitted.
//  * A chunk is submitted once. Run `submit` again after an interruption: chunks already sent are skipped.
//  * `collect` skips chunks already collected and carries on past a chunk that fails, so it is safe to run again.
//  * The tool never writes a credential anywhere (batch.js, which does the calls, makes the SDK's own client).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), zlib = require("zlib"), crypto = require("crypto");
const L = require("./lib.js"), JOBS = require("./jobs/index.js");

const BATCH = path.join(__dirname, "batch.js");
const MARGIN = 1.5;               // the estimate is multiplied by this before it is compared with the cap
const argv = process.argv.slice(2);
const cmd = argv[0], pos = [], opt = {};
for (let i = 1; i < argv.length; i++) {
  if (argv[i].startsWith("--")) { const k = argv[i].slice(2), v = argv[i + 1]; if (v === undefined || v.startsWith("--")) opt[k] = true; else { opt[k] = v; i++; } } else pos.push(argv[i]);
}
if (opt.model) opt.model = L.modelArg(opt.model);   // --model opus is Opus 5.6
const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const W = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + "\n");
const P = (...a) => path.join(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cust = L.customId;

function meta(dir) {
  const f = P(dir, "overnight.json");
  if (!fs.existsSync(f)) throw new Error(`${dir} is not an overnight run (no overnight.json). Make one with: overnight.js plan`);
  const m = J(f);
  L.useFirstModel(m.firstModel);                   // a Sonnet-first run reads pass 1 with Sonnet everywhere in this tool
  return m;
}
const chunkDir = (dir, c) => P(dir, c.name);
const runOf = (dir, c) => J(P(chunkDir(dir, c), "run.json"));
const jobOf = (m) => JOBS[m.job];
// run batch.js on one chunk; returns true when it succeeded
function batch(args) {
  const r = cp.spawnSync(process.execPath, [BATCH, ...args, ...(opt.mock ? ["--mock"] : [])], { stdio: "inherit" });
  return r.status === 0;
}
const spent = (dir, m) => m.chunks.reduce((s, c) => s + Object.values(runOf(dir, c).batches).reduce((t, b) => t + (b.actualUsd || 0), 0), 0);
// what has been submitted but not yet collected has no actual cost yet: count its estimate
const committed = (dir, m) => m.chunks.reduce((s, c) => s + Object.values(runOf(dir, c).batches).reduce((t, b) => t + (b.actualUsd != null ? b.actualUsd : (b.estimateUsd || 0) * MARGIN), 0), 0);

// ---- plan ----
function plan(jobName, file, dir) {
  const job = JOBS[jobName];
  if (!job) throw new Error("job must be one of: " + Object.keys(JOBS.defaultOut).join(", "));
  if (!dir) throw new Error("--run DIR is required");
  if (fs.existsSync(P(dir, "overnight.json"))) throw new Error(`${dir} already holds an overnight run; use a new directory (nothing is overwritten)`);
  L.useFirstModel(opt.model);
  const items = job.load(file), size = Number(opt.chunk || 5000);
  if (!items.length) throw new Error("no items");
  fs.mkdirSync(P(dir, "inputs"), { recursive: true });
  const chunks = [];
  for (let lo = 0, n = 1; lo < items.length; lo += size, n++) {
    const name = "chunk-" + String(n).padStart(2, "0"), part = items.slice(lo, lo + size);
    const inp = P(dir, "inputs", name + ".json");
    W(inp, part);
    if (!batch(["plan", jobName, inp, "--run", P(dir, name), ...(opt.model ? ["--model", String(opt.model)] : [])])) throw new Error("plan failed for " + name);
    chunks.push({ name, items: part.length, first: part[0].id, last: part[part.length - 1].id });
  }
  const sha = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  W(P(dir, "overnight.json"), { job: jobName, created: new Date().toISOString(), items: items.length, chunkSize: size, itemsSha256: sha, firstModel: opt.model || "haiku", chunks });
  const tot = totalEstimate(dir, meta(dir), 1);
  console.log(`\n${items.length} items in ${chunks.length} chunks of up to ${size}. Pass 1 estimate for everything: ${L.fmtUsd(tot.usd)} (worst case ${L.fmtUsd(tot.worstUsd)}).`);
  console.log(`Submitting needs --max-cost; ${L.fmtUsd(tot.usd * MARGIN)} (estimate x ${MARGIN}) is the least it would accept for pass 1.`);
}
function totalEstimate(dir, m, pass, only) {
  const job = jobOf(m), t = { requests: 0, usd: 0, worstUsd: 0, inTokens: 0, outTokens: 0 };
  for (const c of m.chunks) {
    if (only && !only(c)) continue;
    const f = P(chunkDir(dir, c), `pass${pass}-requests.jsonl`);
    if (!fs.existsSync(f) || !fs.readFileSync(f, "utf8").trim()) continue;
    const e = L.estimate(L.readJsonl(f), pass, job);
    for (const k of Object.keys(t)) t[k] += e[k];
  }
  return t;
}

// ---- check ----
async function check() {
  if (opt.mock) { console.log("mock: nothing to check"); return; }
  const api = L.liveClient();
  const r = await api.messages.batches.list({ limit: 1 });
  console.log(`Credentials work (listed your batches: ${(r.data || []).length >= 0 ? "ok" : "?"}).`);
  console.log("If this fails: run `ant auth login`, then this again. The sign-in is checked here, before you leave, not at 3 a.m.");
}

// ---- submit / collect ----
function submit(dir, pass) {
  const m = meta(dir);
  const only = opt.chunks && opt.chunks !== true ? String(opt.chunks).split("-").map(Number) : null;   // --chunks 1-4 (or 3)
  const todo = m.chunks.filter((c, k) => {
    if (only && (k + 1 < only[0] || k + 1 > (only[1] || only[0]))) return false;
    const f = P(chunkDir(dir, c), `pass${pass}-requests.jsonl`);
    return fs.existsSync(f) && fs.readFileSync(f, "utf8").trim() && !runOf(dir, c).batches[pass];
  });
  if (!todo.length) { console.log(`Nothing to submit for pass ${pass}: every chunk with requests has been submitted.`); return; }
  const e = totalEstimate(dir, m, pass, (c) => todo.includes(c));
  const already = committed(dir, m);
  console.log(`Pass ${pass}: ${todo.length} chunk(s), ${e.requests} requests, ~${e.inTokens.toLocaleString()} input and ~${e.outTokens.toLocaleString()} output tokens.`);
  console.log(`  estimate at batch rates ${L.fmtUsd(e.usd)} (worst case, every answer hits its token cap: ${L.fmtUsd(e.worstUsd)}); already billed or committed ${L.fmtUsd(already)}.`);
  const projected = already + e.usd * MARGIN;
  console.log(`  checked against the cap: ${L.fmtUsd(already)} + ${L.fmtUsd(e.usd)} x ${MARGIN} = ${L.fmtUsd(projected)}`);
  if (!opt.mock) {
    if (opt["max-cost"] == null || opt["max-cost"] === true) throw new Error("--max-cost USD is required to submit (the most you are willing to spend in total on this run)");
    if (projected > Number(opt["max-cost"])) throw new Error(`${L.fmtUsd(projected)} is over --max-cost ${opt["max-cost"]}: nothing was submitted. Raise the cap, or lower what is sent.`);
    if (!opt.yes) { console.log("Not submitted. Re-run with --yes to submit these chunks."); return; }
  }
  let failed = 0;
  for (const c of todo) {
    // re-check before every chunk, so a chunk that bills more than estimated stops the rest
    const mine = totalEstimate(dir, m, pass, (x) => x === c).usd;   // this chunk's own estimate, not an average
    const now = committed(dir, m) + mine * MARGIN;
    if (!opt.mock && now > Number(opt["max-cost"])) { console.log(`stopping before ${c.name}: ${L.fmtUsd(now)} would pass the cap`); failed++; break; }
    console.log(`--- ${c.name}`);
    if (!batch(["submit", chunkDir(dir, c), "--pass", String(pass), ...(opt.yes ? ["--yes"] : [])])) { failed++; console.log(`${c.name} was not submitted; run the same command again to retry it`); }
  }
  if (failed) process.exitCode = 1; else console.log(`All submitted. Collect with: node tools/batch/overnight.js collect ${dir} --pass ${pass} --wait`);
}
function collect(dir, pass) {
  const m = meta(dir);
  let failed = 0, waiting = 0, done = 0;
  for (const c of m.chunks) {
    const b = runOf(dir, c).batches[pass];
    if (!b) continue;
    if (b.collected) { done++; continue; }
    console.log(`--- ${c.name}`);
    if (!batch(["collect", chunkDir(dir, c), "--pass", String(pass), ...(opt.wait ? ["--wait"] : [])])) { failed++; continue; }
    if (runOf(dir, c).batches[pass].collected) done++; else waiting++;
  }
  console.log(`pass ${pass}: ${done} chunk(s) collected, ${waiting} still running, ${failed} failed (run the same command again for those).`);
  console.log(`billed so far about ${L.fmtUsd(spent(dir, m))}`);
  if (failed) process.exitCode = 1;
}
function retry(dir) {
  const m = meta(dir);
  const e = { n: 0 };
  for (const c of m.chunks) {
    const run = runOf(dir, c);
    if (!run.batches[1] || !run.batches[1].collected) continue;
    console.log(`--- ${c.name}`);
    if (!batch(["retry", chunkDir(dir, c), ...(opt.yes ? ["--yes"] : []), ...(opt.wait ? ["--wait"] : []), ...(opt.model ? ["--model", String(opt.model)] : [])])) e.n++;
  }
  if (e.n) process.exitCode = 1;
}

// ---- second read over all chunks ----
function second(dir) {
  const m = meta(dir), job = jobOf(m);
  if (opt["max-read"] == null || opt["max-read"] === true) throw new Error("--max-read N is required: the most items Sonnet should read (about half a cent each for Sonnet; see the estimate printed here)");
  const maxRead = Number(opt["max-read"]);
  for (const c of m.chunks) if (!runOf(dir, c).batches[1] || !runOf(dir, c).batches[1].collected) throw new Error(`${c.name}: pass 1 is not collected yet`);
  const items = [], p1 = {}, offs = [];
  for (const c of m.chunks) {
    const its = J(P(chunkDir(dir, c), "items.json")), r = J(P(chunkDir(dir, c), "pass1-results.json"));
    offs.push(items.length);
    its.forEach((_, i) => { if (r[cust(i)]) p1[cust(items.length + i)] = r[cust(i)]; });
    items.push(...its);
  }
  const base = { audit: opt.audit != null ? Number(opt.audit) : 0.02, seed: String(opt.seed || "verba"), disagree: opt.disagree != null ? Number(opt.disagree) : undefined };
  const sure = L.selectSecond(items, p1, base, job);                       // everything that is not capped: failed, disagreeing, audit
  const unsureAll = Object.values(sure.reasons).filter((w) => w === "unsure").length;
  const fixed = sure.indexes.length - unsureAll;
  if (fixed > maxRead) throw new Error(`${fixed} items must be reread whatever the cap (pass 1 failed on them, or disagrees with the rules, or they are the audit sample); --max-read ${maxRead} is below that. Raise it, or lower --audit, or raise --disagree.`);
  const sel = L.selectSecond(items, p1, { ...base, maxUnsure: maxRead - fixed }, job);
  const count = {}; for (const w of Object.values(sel.reasons)) count[w] = (count[w] || 0) + 1;
  const chosen = new Set(sel.indexes);
  let total = { requests: 0, usd: 0, worstUsd: 0 };
  m.chunks.forEach((c, k) => {
    const lo = offs[k], n = c.items, cdir = chunkDir(dir, c);
    const reasons = {};
    for (let i = 0; i < n; i++) if (chosen.has(lo + i)) reasons[cust(i)] = sel.reasons[cust(lo + i)];
    const cits = items.slice(lo, lo + n);
    const reqs = L.buildRequests(job, cits, 2).filter((_, i) => reasons[cust(i)]);
    L.writeJsonl(P(cdir, "pass2-requests.jsonl"), reqs);
    W(P(cdir, "pass2-select.json"), { reasons, auditIds: sel.auditIds.filter((id) => cits.some((x) => x.id === id)) });
    if (reqs.length) { const e = L.estimate(reqs, 2, job); total.requests += e.requests; total.usd += e.usd; total.worstUsd += e.worstUsd; }
  });
  W(P(dir, "second.json"), { maxRead, selected: sel.indexes.length, count, unsureNotReread: sel.unsureLeft || 0 });
  console.log(`${sel.indexes.length} of ${items.length} items go to the second read:`, JSON.stringify(count));
  if (sel.unsureLeft) console.log(`${sel.unsureLeft} more unsure items are not reread; they keep their first-read answer, marked sure:false in the merged file.`);
  console.log(`Pass 2 (${L.MODELS[2].id}): ${total.requests} requests; estimate ${L.fmtUsd(total.usd)} at batch rates (worst case ${L.fmtUsd(total.worstUsd)}).`);
  console.log(`Next: node tools/batch/overnight.js submit ${dir} --pass 2 --max-cost <USD> --yes`);
}

// ---- status ----
function status(dir) {
  const m = meta(dir);
  console.log(`${m.job}: ${m.items} items in ${m.chunks.length} chunks (made ${m.created})`);
  const word = (b, f) => (!b ? (f ? "not submitted" : "-") : b.collected ? `collected, billed ${L.fmtUsd(b.actualUsd || 0)}` : `submitted ${b.id}, not collected`);
  for (const c of m.chunks) {
    const r = runOf(dir, c), f = P(chunkDir(dir, c), "pass2-requests.jsonl");
    const has2 = fs.existsSync(f) && fs.readFileSync(f, "utf8").trim();
    const retries = Object.keys(r.batches).filter((k) => /^retry/.test(k)).length;
    console.log(`  ${c.name} ${String(c.items).padStart(5)} items  pass 1: ${word(r.batches[1], true)}${retries ? ` (+${retries} retry)` : ""}  pass 2: ${has2 ? word(r.batches[2], true) : "not selected"}`);
  }
  console.log(`billed so far about ${L.fmtUsd(spent(dir, m))}`);
}

// ---- merge: one file keyed by verse ----
function merge(dir, out) {
  const m = meta(dir), job = jobOf(m);
  if (!out) throw new Error("--out FILE.json is required");
  const short = (p, id) => (id || L.MODELS[p].id).replace(/^claude-/, "").replace(/-(\d)-(\d)$/, "-$1.$2");
  const verses = {}, counts = { items: 0, haikuSure: 0, haikuUnsureKept: 0, sonnet: 0, sonnetUnsure: 0, unparsed: 0, audited: 0, auditMisses: 0 }, unparsed = [];
  let missing = 0;
  for (const c of m.chunks) {
    const cdir = chunkDir(dir, c), items = J(P(cdir, "items.json"));
    const f1 = P(cdir, "pass1-results.json");
    if (!fs.existsSync(f1)) { missing += items.length; if (!opt["allow-incomplete"]) throw new Error(`${c.name}: pass 1 is not collected (use --allow-incomplete to merge what exists)`); continue; }
    const p1 = J(f1), sf = P(cdir, "pass2-select.json"), sel = fs.existsSync(sf) ? J(sf) : { reasons: {} };
    const f2 = P(cdir, "pass2-results.json"), p2 = fs.existsSync(f2) ? J(f2) : {};
    if (Object.keys(sel.reasons).length && !fs.existsSync(f2) && !opt["allow-incomplete"]) throw new Error(`${c.name}: pass 2 was selected but not collected (use --allow-incomplete to merge without it)`);
    items.forEach((it, i) => {
      const cid = cust(i), a1 = p1[cid], a2 = p2[cid], why = sel.reasons[cid];
      const ok1 = a1 && a1.status === "ok", ok2 = a2 && a2.status === "ok";
      counts.items++;
      if (why === "audit" && ok1 && ok2) { counts.audited++; if (a2.sure && !job.same(a1, a2)) counts.auditMisses++; }
      let ans = null, by = null;
      if (ok2) { ans = a2; by = short(2) + (ok1 ? ` (after ${short(1)})` : ""); counts.sonnet++; if (!a2.sure) counts.sonnetUnsure++; }
      else if (ok1) { ans = a1; by = a1.readBy ? short(null, a1.readBy) : short(1); if (a1.sure) counts.haikuSure++; else counts.haikuUnsureKept++; }
      if (!ans) { counts.unparsed++; unparsed.push(it.id); return; }
      const key = `${it.book} ${it.k}`;
      (verses[key] = verses[key] || []).push({ w: it.w, tokens: ans.tokens, sure: ans.sure === true, by, ...(why ? { why } : {}) });
    });
  }
  for (const k of Object.keys(verses)) verses[k].sort((a, b) => a.w[0] - b.w[0]);
  const run0 = runOf(dir, m.chunks[0]);
  const file = { format: "verba-parse-vulgate-1", job: m.job, promptVersion: run0.promptVersion || null, models: run0.models, made: new Date().toISOString(), itemsSha256: m.itemsSha256, counts, unparsed, spentUsd: Math.round(spent(dir, m) * 100) / 100,
    note: "A verse key is '<book id> <chapter>:<verse>'. Each piece has w = [first, last] word index in the verse (as the readers count words) and tokens = [[head, rel, pos], ...], one per word, head -1 for the root. sure:false means the model said it was unsure and the answer was not checked by a second read (or the second read was unsure too). Model output: a review aid, not a verified parse.", verses };
  const text = JSON.stringify(file);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, text + "\n");
  fs.writeFileSync(out + ".gz", zlib.gzipSync(text, { level: 9 }));
  console.log(`${Object.keys(verses).length} verses, ${counts.items - counts.unparsed} of ${counts.items} items parsed -> ${out} (${(text.length / 1e6).toFixed(1)} MB) and ${out}.gz (${(fs.statSync(out + ".gz").size / 1e6).toFixed(1)} MB)`);
  console.log(`  second read by ${short(2)}: ${counts.sonnet} (${counts.sonnetUnsure} still unsure); first read alone (${short(1)}): ${counts.haikuSure} sure, ${counts.haikuUnsureKept} unsure and not reread; no usable answer: ${counts.unparsed}${missing ? `; ${missing} items in chunks not collected` : ""}`);
  if (counts.audited) console.log(`  audit: ${counts.audited} confident Haiku answers reread, ${counts.auditMisses} differ (${(100 * counts.auditMisses / counts.audited).toFixed(1)}%)${counts.auditMisses / counts.audited > 0.1 ? "  WARNING: over 10%" : ""}`);
  console.log(`  billed about ${L.fmtUsd(spent(dir, m))}`);
}

async function main() {
  if (cmd === "plan") return plan(pos[0], pos[1], opt.run);
  if (cmd === "check") return check();
  if (cmd === "submit") return submit(pos[0], Number(opt.pass));
  if (cmd === "collect") return collect(pos[0], Number(opt.pass));
  if (cmd === "retry") return retry(pos[0]);
  if (cmd === "second") return second(pos[0]);
  if (cmd === "status") return status(pos[0]);
  if (cmd === "merge") return merge(pos[0], opt.out);
  console.log(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
}
if (require.main === module) main().catch((e) => { console.error("error: " + L.friendlyError(e)); process.exit(1); });
