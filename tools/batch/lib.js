// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The shared parts of the batch review tool: prices and estimates, the request files, the two-pass
// rules (which items get a second read, the audit sample, what is left for Cody), the API client
// (key from the environment only) and a mock client that needs no key.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");

// Models: a cheap first read, then a stronger second read of what is unsure or disagrees.
// $ per million tokens, standard rates (checked 2026-12); batches are billed at half.
const MODELS = {
  1: { id: "claude-haiku-5-5", in: 0.10, out: 0.50, effort: "low" },
  2: { id: "claude-sonnet-5-5", in: 2.00, out: 10.00, effort: "medium" },
};
const BATCH_DISCOUNT = 0.5;
const MAX_TOKENS = 4000;                       // room for adaptive thinking plus the short answer
const EXPECT_OUT = { 1: 400, 2: 900 };         // typical output tokens per item (thinking included); a job can set its own (expectOut)
const CHARS_PER_TOKEN = 3.2;                   // Latin and English: a cautious, offline estimate
const LIMITS = { requests: 100000, bytes: 200 * 1024 * 1024 };

// The answer every job asks for: a number (0 = none of them), whether the reviewer is sure, a reason.
const SCHEMA = {
  type: "object",
  properties: { pick: { type: "integer" }, sure: { type: "boolean" }, why: { type: "string" } },
  required: ["pick", "sure", "why"],
  additionalProperties: false,
};

// ---- the key: read from the environment, never written anywhere ----
const KEY_VAR = "ANTHROPIC_API_KEY";
function redact(s) {
  s = String(s);
  const k = process.env[KEY_VAR];
  if (k && k.length > 8) s = s.split(k).join("[key]");
  return s.replace(/sk-ant-[A-Za-z0-9_-]{6,}/g, "[key]");
}
// Credentials, in the SDK's own order: ANTHROPIC_API_KEY, then ANTHROPIC_AUTH_TOKEN, then the browser sign-in
// profile `ant auth login` stores (~/.config/anthropic). A key given here is only ever read from the environment.
// With no key or token, `ant auth status` must show an active credential, so a missing sign-in fails here, with
// instructions, not as an authentication error after the first request. (ANTHROPIC_API_KEY, when set, wins over
// a signed-in profile; unset it to use the profile.)
function hasProfile() {
  const r = require("child_process").spawnSync("ant", ["auth", "status"], { encoding: "utf8", timeout: 20000 });
  if (!r.error) {
    // only the Credentials block counts: the blocks after it show (active) rows even when nobody is signed in
    const lines = String(r.stdout).split("\n"), at = lines.findIndex((l) => /^\s*Credentials\b/.test(l));
    if (at >= 0) {
      const block = [];
      for (let i = at + 1; i < lines.length && lines[i].trim() !== ""; i++) block.push(lines[i]);
      return block.some((l) => /\(active\)/.test(l));
    }
  }
  // `ant` is not installed (or its output is not what we know): a stored sign-in is a file the SDK reads itself
  const os = require("os"), fs = require("fs"), path = require("path");
  const dir = path.join(process.env.ANTHROPIC_CONFIG_DIR || (process.platform === "win32" ? path.join(process.env.APPDATA || "", "Anthropic") : path.join(os.homedir(), ".config", "anthropic")), "credentials");
  try { return fs.readdirSync(dir).some((f) => f.endsWith(".json")); } catch { return false; }
}
function liveClient() {
  const apiKey = process.env[KEY_VAR], token = process.env.ANTHROPIC_AUTH_TOKEN;
  if (!apiKey && !token && !hasProfile()) throw new Error(`${KEY_VAR} is not set and \`ant auth status\` shows no active sign-in. Run \`ant auth login\` (browser sign-in), or export ${KEY_VAR} in your shell (see tools/batch/README.md). Use --mock to try the tool without either.`);
  let mod;
  try { mod = require("@anthropic-ai/sdk"); }
  catch (e) { throw new Error("The SDK is not installed. Run: cd tools/batch && npm install"); }
  const Anthropic = mod.default || mod.Anthropic || mod;
  return new Anthropic();     // zero-argument: the SDK finds the key, token or `ant auth login` profile itself
}

// ---- money ----
const tokensOf = (chars) => Math.ceil(chars / CHARS_PER_TOKEN);
function estimate(requests, pass, job) {
  const m = MODELS[pass];
  let inTok = 0;
  for (const r of requests) inTok += tokensOf(JSON.stringify(r.params.system || "").length + JSON.stringify(r.params.messages).length);
  const n = requests.length, outTok = n * ((job && job.expectOut || EXPECT_OUT)[pass]), worstOut = requests.reduce((s, r) => s + (r.params.max_tokens || MAX_TOKENS), 0);
  const cost = (i, o) => BATCH_DISCOUNT * (i * m.in + o * m.out) / 1e6;
  return { pass, model: m.id, requests: n, inTokens: inTok, outTokens: outTok, usd: cost(inTok, outTok), worstUsd: cost(inTok, worstOut) };
}
function actualCost(pass, usage) {
  const m = MODELS[pass];
  return BATCH_DISCOUNT * (usage.input * m.in + usage.output * m.out) / 1e6;
}
const fmtUsd = (x) => "$" + (x < 1 ? x.toFixed(3) : x.toFixed(2));
function printEstimate(e) {
  console.log(`Pass ${e.pass} (${e.model}): ${e.requests} requests, ~${e.inTokens.toLocaleString()} input tokens, ~${e.outTokens.toLocaleString()} output tokens`);
  console.log(`  estimated cost at batch rates: ${fmtUsd(e.usd)} (worst case, every answer hits its token cap: ${fmtUsd(e.worstUsd)})`);
}

// ---- request files ----
const customId = (i) => "i" + String(i).padStart(6, "0");
function buildRequests(job, items, pass) {
  const m = MODELS[pass];
  return items.map((it, i) => ({
    custom_id: customId(i),
    params: {
      model: m.id,
      max_tokens: job.maxTokens || MAX_TOKENS,
      system: [{ type: "text", text: job.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: job.prompt(it) }],
      output_config: { effort: m.effort, format: { type: "json_schema", schema: job.schema || SCHEMA } },
    },
  }));
}
const writeJsonl = (file, rows) => fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
const readJsonl = (file) => fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
function checkLimits(requests) {
  const bytes = Buffer.byteLength(requests.map((r) => JSON.stringify(r)).join("\n"));
  if (requests.length > LIMITS.requests || bytes > LIMITS.bytes) throw new Error(`Too big for one batch (${requests.length} requests, ${(bytes / 1e6).toFixed(0)} MB): split the items file.`);
}

// ---- reading an answer ----
// A job may bring its own answer shape: job.validate(answer, item) -> an answer object (with status "ok") or a string saying what is wrong.
function parseAnswer(message, nOptions, job, item) {
  if (!message) return { status: "failed", why: "no message" };
  if (message.stop_reason === "refusal") return { status: "failed", why: "refused" };
  if (message.stop_reason === "max_tokens") return { status: "failed", why: "cut off at max_tokens" };
  const text = (message.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  let a;
  try { a = JSON.parse(text); } catch { return { status: "failed", why: "not JSON" }; }
  if (job && job.validate) { const v = job.validate(a, item); return typeof v === "string" ? { status: "failed", why: v } : { status: "ok", ...v }; }
  if (!Number.isInteger(a.pick) || a.pick < 0 || a.pick > nOptions || typeof a.sure !== "boolean") return { status: "failed", why: "answer out of range" };
  return { status: "ok", pick: a.pick, sure: a.sure, why: String(a.why || "").slice(0, 400) };
}

// ---- which items get a second read ----
// An item goes to pass 2 when pass 1 failed, was unsure, said "none", or chose other than the
// baseline (the tagger's reading, the card's current first sense). A random audit sample of the
// confident, agreeing rest goes too, so the cheap pass's error rate on them is measured, not assumed.
const hash01 = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 4294967296;
function selectSecond(items, pass1, { audit = 0.05, seed = "verba", all = false, ...rest } = {}, job) {
  const ids = [], reasons = {}, auditIds = [];
  items.forEach((it, i) => {
    const a = pass1[customId(i)];
    let why = null;
    if (all) why = "all";
    else if (!a || a.status !== "ok") why = "pass1-failed";
    else if (!a.sure) why = "unsure";
    else if (job && job.differs) { if (job.differs(a, it, rest)) why = "disagrees-with-baseline"; }
    else if (a.pick === 0) why = "none";
    else if (it.baseline != null && a.pick !== it.baseline) why = "disagrees-with-baseline";
    else if (hash01(seed + "|" + it.id) < audit) { why = "audit"; auditIds.push(it.id); }
    if (why) { ids.push(i); reasons[customId(i)] = why; }
  });
  return { indexes: ids, reasons, auditIds };
}

// ---- the final answers ----
// The second read decides where there is one and it is sure. Otherwise the item is left for Cody
// with both reads. Pass-1-only items (confident, agreeing, not in the audit) keep the first read.
// `final` entries carry the chosen answer as `ans` (a pick job's `pick` is ans.pick). A job may set
// same(a, b) (do two reads agree: the audit's miss count) and none(a) (an answer that fits nothing).
function finalize(items, pass1, pass2, reasons, job) {
  const same = (job && job.same) || ((a, b) => a.pick === b.pick), none = (job && job.none) || ((a) => a.pick === 0);
  const final = [], forCody = [];
  let audited = 0, auditMisses = 0;
  items.forEach((it, i) => {
    const cid = customId(i), a1 = pass1[cid], a2 = pass2[cid], why = reasons[cid];
    const ok1 = a1 && a1.status === "ok", ok2 = a2 && a2.status === "ok";
    if (why === "audit") {
      audited++;
      if (ok2 && a2.sure && ok1 && !same(a1, a2)) auditMisses++;
    }
    if (!why) { final.push({ item: it, pick: a1.pick, ans: a1, by: "haiku", a1, a2: null }); return; }
    if (ok2 && a2.sure && !none(a2)) { final.push({ item: it, pick: a2.pick, ans: a2, by: "sonnet", a1: ok1 ? a1 : null, a2 }); return; }
    forCody.push({ item: it, reason: ok2 ? (a2.sure ? "second read says none fits" : "second read unsure") : "second read failed", a1: ok1 ? a1 : null, a2: ok2 ? a2 : null });
  });
  return { final, forCody, audit: { audited, misses: auditMisses, rate: audited ? auditMisses / audited : 0 } };
}

// ---- the mock: same calls as the SDK's batches, no network, no key ----
// policy(item, pass, i) -> an answer | "error" ; default: agree with the baseline, unsure on every 5th item (a job can bring its own: job.mock).
function mockClient(items, policy, stateFile) {
  // batches live in stateFile (when given) so separate commands see each other's batches, as with the real API
  const batches = new Map(stateFile && fs.existsSync(stateFile) ? Object.entries(JSON.parse(fs.readFileSync(stateFile, "utf8"))) : []);
  const save = () => { if (stateFile) fs.writeFileSync(stateFile, JSON.stringify(Object.fromEntries(batches))); };
  const dflt = (it, pass, i) => {
    const pick = it.baseline != null ? it.baseline : 1;
    return { pick, sure: pass === 2 || i % 5 !== 3, why: "mock answer" };
  };
  return {
    messages: { batches: {
      async create({ requests }) {
        const id = "msgbatch_mock" + (batches.size + 1);
        const pass = requests[0] && requests[0].params.model === MODELS[2].id ? 2 : 1;
        const results = requests.map((r) => {
          const i = Number(r.custom_id.slice(1)), it = items[i];
          const ans = (policy || dflt)(it, pass, i);
          if (ans === "error") return { custom_id: r.custom_id, result: { type: "errored", error: { error: { type: "api_error" } } } };
          return { custom_id: r.custom_id, result: { type: "succeeded", message: { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(ans) }], usage: { input_tokens: 300, output_tokens: 150 } } } };
        });
        batches.set(id, { results, requests: requests.length });
        save();
        return { id, processing_status: "in_progress", request_counts: { processing: requests.length } };
      },
      async retrieve(id) { const b = batches.get(id); return { id, processing_status: "ended", request_counts: { succeeded: b.requests, errored: 0, processing: 0 } }; },
      async results(id) { const rs = batches.get(id).results; return (async function* () { for (const r of rs) yield r; })(); },
    } },
  };
}

module.exports = { hash01, MODELS, MAX_TOKENS, SCHEMA, KEY_VAR, redact, liveClient, estimate, actualCost, fmtUsd, printEstimate, customId, buildRequests, writeJsonl, readJsonl, checkLimits, parseAnswer, selectSecond, finalize, mockClient };
