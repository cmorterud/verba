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
// The first read can be Sonnet instead of Haiku (`plan --model sonnet`, recorded in run.json as firstModel): pass 1 then
// uses pass 2's model and settings, and a second read, if any, is a second independent Sonnet read.
// `opus-5.6` is for re-reading failures and small comparison runs: the batch price is $2 in / $10 out per million tokens,
// twice Sonnet's (checked 2026-12-22). On the command line `--model opus` means it (modelArg). A stored "opus" is a run or
// retry made when that meant Opus 5.5 (same price), and keeps that model.
const modelArg = (name) => (name === "opus" ? "opus-5.6" : name);
// `sonnet-5.6` is the newer Sonnet at the same price and effort (checked 2026-12-22); `sonnet` stays 5.5, so runs already made keep their model.
const SONNET_56 = { id: "claude-sonnet-5-6", in: 2.00, out: 10.00, effort: "medium" };
function useFirstModel(name) {
  if (!name || name === "haiku") return;
  if (name === "sonnet") MODELS[1] = { ...MODELS[2] };
  else if (name === "opus") MODELS[1] = { id: "claude-opus-5-5", in: 4.00, out: 20.00, effort: "medium" };
  else if (name === "opus-5.6") MODELS[1] = { id: "claude-opus-5-6", in: 4.00, out: 20.00, effort: "medium" };
  else if (name === "sonnet-5.6") { MODELS[1] = { ...SONNET_56 }; MODELS[2] = { ...SONNET_56 }; }   // a second read, if any, is by the same Sonnet
  else throw new Error("--model must be haiku, sonnet, sonnet-5.6 or opus");
}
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
// Credentials: the SDK's own zero-argument client finds them, in its order: ANTHROPIC_API_KEY, then
// ANTHROPIC_AUTH_TOKEN, then the browser sign-in `ant auth login` stores (~/.config/anthropic). This tool never
// passes, reads or writes a credential itself (a key in the environment is read only to be hidden from messages).
// The SDK resolves them lazily, so "nothing to sign in with" shows up as a CredentialsError on the first request,
// which friendlyError() turns into instructions. (ANTHROPIC_API_KEY, when set, wins over a signed-in profile.)
function liveClient() {
  let mod;
  try { mod = require("@anthropic-ai/sdk"); }
  catch (e) { throw new Error("The SDK is not installed. Run: cd tools/batch && npm install"); }
  const Anthropic = mod.default || mod.Anthropic || mod;
  return new Anthropic();
}
function friendlyError(e) {
  let m = redact(e && e.message ? e.message : e);
  const auth = e && (e.name === "CredentialsError" || e.status === 401 || /Could not resolve authentication|authentication_error|invalid x-api-key/i.test(String(e.message)));
  if (auth) m += `\nNo working credential. Sign in with \`ant auth login\` (browser; then \`ant auth status\` should show an (active) Profile row in its Credentials block) or export ${KEY_VAR} in your shell. A set ${KEY_VAR} overrides the sign-in: unset it if it is wrong. See tools/batch/README.md. Use --mock to try the tool without either.`;
  return m;
}

// ---- money ----
const tokensOf = (chars) => Math.ceil(chars / CHARS_PER_TOKEN);
// An image is billed by its size, about a token for every 750 pixels, not by the length of its data. Ours are lossy WebP,
// which has the width and height in bytes 26 to 29.
function imageTokens(block) {
  const b = Buffer.from(block.source.data.slice(0, 40), "base64");
  return Math.ceil((b.readUInt16LE(26) & 0x3fff) * (b.readUInt16LE(28) & 0x3fff) / 750);
}
function messageTokens(messages) {
  let n = 0;
  const text = JSON.stringify(messages, (k, v) => { if (v && v.type === "image") { n += imageTokens(v); return undefined; } return v; });
  return n + tokensOf(text.length);
}
function estimate(requests, pass, job) {
  const m = MODELS[pass];
  let inTok = 0;
  for (const r of requests) inTok += tokensOf(JSON.stringify(r.params.system || "").length) + messageTokens(r.params.messages);
  const n = requests.length, outTok = job && job.outFor ? requests.reduce((t, r) => t + job.outFor(r, pass), 0) : n * ((job && job.expectOut || EXPECT_OUT)[pass]), worstOut = requests.reduce((s, r) => s + (r.params.max_tokens || MAX_TOKENS), 0);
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
      output_config: { effort: job.effort || m.effort, format: { type: "json_schema", schema: job.schema || SCHEMA } },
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
  if (message.stop_reason === "schema_enforcement_failed") return { status: "failed", why: "answer did not match the schema" };   // Sonnet 5.6: a retry can succeed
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
// maxUnsure (a number): only that many of the unsure items go, chosen at random (by a hash of seed and id, so the same
// seed gives the same ones, and a larger cap includes the smaller cap's items). The rest keep their first read.
// Failed, "none" and disagreeing items are never capped. (A larger cap no longer nests exactly when job.stratum is set.)
function selectSecond(items, pass1, { audit = 0.05, seed = "verba", all = false, maxUnsure = null, ...rest } = {}, job) {
  const ids = [], reasons = {}, auditIds = [];
  items.forEach((it, i) => {
    const a = pass1[customId(i)];
    let why = null;
    if (all) why = "all";
    else if (!a || a.status !== "ok") why = "pass1-failed";
    else if (!a.sure) why = "unsure";
    else if (job && job.differs && job.differs(a, it, rest)) why = "disagrees-with-baseline";
    else if (!(job && job.differs) && a.pick === 0) why = "none";
    else if (!(job && job.differs) && it.baseline != null && a.pick !== it.baseline) why = "disagrees-with-baseline";
    else if (hash01(seed + "|" + it.id) < audit) { why = "audit"; auditIds.push(it.id); }
    if (why) { ids.push(i); reasons[customId(i)] = why; }
  });
  let unsureLeft = 0;
  if (maxUnsure != null && !all) {
    const unsure = ids.filter((i) => reasons[customId(i)] === "unsure");
    const h = (i) => hash01(seed + "|" + items[i].id);
    // job.stratum(item) (optional): the cap is shared out among the groups in proportion to their size
    // (largest remainder), so every group is in the sample; inside a group the pick is random.
    const groups = new Map();
    for (const i of unsure) { const k = job && job.stratum ? job.stratum(items[i]) : ""; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
    const cap = Math.min(Math.max(0, maxUnsure), unsure.length), take = new Set();
    const quota = [...groups.entries()].map(([k, g]) => ({ g, q: Math.floor(cap * g.length / unsure.length), r: (cap * g.length / unsure.length) % 1, k }));
    let spare = cap - quota.reduce((n, x) => n + x.q, 0);
    quota.slice().sort((a, b) => b.r - a.r || (a.k < b.k ? -1 : 1)).forEach((x) => { if (spare > 0) { x.q++; spare--; } });
    for (const x of quota) x.g.sort((a, b) => h(a) - h(b)).slice(0, x.q).forEach((i) => take.add(i));
    for (const i of unsure) if (!take.has(i)) { delete reasons[customId(i)]; unsureLeft++; }
    const keep = new Set(ids.filter((i) => reasons[customId(i)]));
    ids.splice(0, ids.length, ...ids.filter((i) => keep.has(i)));
  }
  return { indexes: ids, reasons, auditIds, unsureLeft };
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
    // in a run with no second read, an item whose only read failed has nothing to write
    if (!why && !ok1) { forCody.push({ item: it, reason: "first read failed", a1: null, a2: null }); return; }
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
        // the pass is told by the model; when both passes use one model (sonnet first), the first batch of a run is pass 1
        const pass = MODELS[1].id === MODELS[2].id ? (batches.size ? 2 : 1) : (requests[0] && requests[0].params.model === MODELS[2].id ? 2 : 1);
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

module.exports = { useFirstModel, modelArg, friendlyError, hash01, MODELS, MAX_TOKENS, SCHEMA, KEY_VAR, redact, liveClient, estimate, actualCost, fmtUsd, printEstimate, customId, buildRequests, writeJsonl, readJsonl, checkLimits, parseAnswer, selectSecond, finalize, mockClient };
