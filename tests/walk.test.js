// The `walk` jobs' items and checks (tools/batch/items/walk.js, jobs/walk.js).
"use strict";
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path"), os = require("os");
const I = require("../tools/batch/items/walk.js");
const J = require("../tools/batch/jobs/walk.js");

const written = require("../bible/breakdown/jo.json");
// a written walk-through, in the shape the model answers with
const asAnswer = (list) => list.map((s) => ({ en: s.en, clauses: s.clauses.map((c) => ({
  id: c.id, kind: c.kind, parent: c.parent || "", to: c.parent ? c.to : -1, words: c.w, en: c.en, notes: c.notes || [],
  ...Object.fromEntries(["S", "V", "O", "C", "L"].map((r) => [r, Object.keys(c.roles || {}).filter((i) => c.roles[i] === r).map(Number)])),
})) }));

test("the check accepts the written walk-throughs, and they come back unchanged", () => {
  const items = I.make({ books: ["jo"], trial: 0 }).rest;
  assert.ok(!items.some((x) => written[x.k]), "verses with a walk-through are left out");
  for (const [k, list] of Object.entries(written).slice(0, 40)) {
    const it = { sentences: list.map((s) => s.w) };
    assert.strictEqual(J.check(asAnswer(list), it), null, k);
    assert.deepStrictEqual(J.toPage(asAnswer(list), it).map((s) => s.clauses.map((c) => c.roles)), list.map((s) => s.clauses.map((c) => c.roles || {})), k);
  }
});

test("the check refuses a word left out and a clause missing from its parent", () => {
  const list = asAnswer(written["1:1"]), it = { sentences: written["1:1"].map((s) => s.w) };
  list[0].clauses[0].words = list[0].clauses[0].words.slice(1);
  list[0].clauses[0].V = list[0].clauses[0].S = [];
  assert.match(J.check(list, it), /no clause/);
  const two = asAnswer(written["1:1"]);
  Object.assign(two[0].clauses[1], { parent: "a", to: two[0].clauses[0].words[0] });
  assert.match(J.check(two, it), /parent's English/);
});

test("apply adds new verses and keeps the ones already written", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "walk-")), dir = path.join(root, "bible", "breakdown");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "jo.json"), JSON.stringify({ "1:1": ["old"] }));
  const f = path.join(root, "w.json");
  fs.writeFileSync(f, JSON.stringify({ format: "verba-walk-1", items: { a: { book: "jo", k: "1:1", sentences: ["new"] }, b: { book: "jo", k: "2:1", sentences: ["new"] } } }));
  assert.strictEqual(I.apply([f], root), 1);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, "jo.json"), "utf8")), { "1:1": ["old"], "2:1": ["new"] });
});

test("a grammar word with no explanation is kept as plain text", () => {
  const list = asAnswer(written["1:1"]), it = { sentences: written["1:1"].map((s) => s.w) };
  list[0].clauses[0].notes = ["[[aorist]], [[aorist|that tense]], [[ablative]] and [[perfect|had]]."];
  const a = J.walk.validate({ sentences: list }, it);
  assert.deepStrictEqual(a.sentences[0].clauses[0].notes, ["aorist, that tense, [[ablative]] and [[perfect|had]]."]);
});

test("a clause that names no word of its parent hangs on the parent's verb", () => {
  const list = asAnswer(written["1:1"]), it = { sentences: written["1:1"].map((s) => s.w) }, [a, b] = list[0].clauses;
  Object.assign(b, { parent: "a", to: -1 });
  a.en += " {b}";
  assert.strictEqual(J.walk.validate({ sentences: list }, it).sentences[0].clauses[1].to, a.V[0]);
});
