// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes again the files built from the dictionary and the Bible text, in the order they depend
// on each other, so none is left behind when one of those changes:
//   data.json           Whitaker's WORDS (pinned below) + tools/corrections.json
//   wordlist.json       the flashcards: the Vulgate's most frequent words (tools/wordlist.js)
//   readpath.json       the reading path: Bible chapters from easiest to hardest (tools/readpath.js)
//   vulgate-check.json  the Bible check: Vulgate words the dictionary lacks (tools/check_vulgate.js)
// and checks examples.json, whose verses were picked by hand (tools/examples.js): each verse must
// still read as it does in bible/, and its headword must be in the word list.
//
//   node tools/generate.js           write the files that change
//   node tools/generate.js --check   write nothing; fail if a file is out of date (tests.yml)
//   --whitaker <folder>              use this copy of WORDS and download nothing
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const WHITAKER = { repo: "https://github.com/mk270/whitakers-words", commit: "e958a5bbc17327884dacfcfe8ec5df789a30eaa4" };

const args = process.argv.slice(2), CHECK = args.includes("--check");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "verba-generate-"));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
const run = (cmd, a) => execFileSync(cmd, a, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 });
const stale = [];

// put the new contents in place, unless only checking
function settle(file, next, same) {
  if (same) { console.log(`${file}: up to date`); return; }
  stale.push(file);
  if (!CHECK) fs.writeFileSync(path.join(ROOT, file), next);
  console.log(`${file}: ${CHECK ? "OUT OF DATE" : "written"}`);
}

function whitaker() {
  const at = args.indexOf("--whitaker");
  if (at !== -1) return path.resolve(args[at + 1]);
  const dir = path.join(tmp, "words");
  run("git", ["init", "-q", dir]);
  run("git", ["-C", dir, "fetch", "-q", "--depth", "1", WHITAKER.repo, WHITAKER.commit]);
  run("git", ["-C", dir, "checkout", "-q", "FETCH_HEAD"]);
  return dir;
}

const data = path.join(tmp, "data.json");
run("python3", ["tools/build_dictionary.py", whitaker(), data]);
const nextData = fs.readFileSync(data, "utf8");
settle("data.json", nextData, nextData === read("data.json"));
if (CHECK && stale.length) {
  console.error("data.json is not what tools/corrections.json builds: run `node tools/generate.js` and commit the result.");
  process.exit(1);
}

// (required only now: they read data.json, which may just have been written)
const counted = require("./wordlist.js").count();
const list = JSON.stringify(require("./wordlist.js").build(counted));
settle("wordlist.json", list, list === read("wordlist.json"));
const readpath = JSON.stringify(require("./readpath.js").build(counted, JSON.parse(list)));
settle("readpath.json", readpath, readpath === read("readpath.json"));

const checkFile = path.join(tmp, "check.json");
run("node", ["tools/check_vulgate.js", "bible", checkFile]);
const was = JSON.parse(read("vulgate-check.json")), now = JSON.parse(fs.readFileSync(checkFile, "utf8"));
// the day it was made doesn't make it out of date
settle("vulgate-check.json", JSON.stringify(now), JSON.stringify({ ...now, checked: was.checked }) === JSON.stringify(was));

const bad = require("./examples.js").outdated(JSON.parse(list));
for (const b of bad) console.error(`examples.json: ${b}`);
if (!bad.length) console.log("examples.json: every verse reads as in bible/");
if (bad.length || (CHECK && stale.length)) {
  if (stale.length) console.error(`Out of date: ${stale.join(", ")}. Run \`node tools/generate.js\` and commit the result.`);
  process.exitCode = 1;
}
