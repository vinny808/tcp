#!/usr/bin/env node
/* Regression tests for rules.js.
   node tests/run-tests.js            run all checks
   node tests/run-tests.js --update   rewrite the examples snapshot after an intended rule change

   1. TCP 4.0 practice cases: each must raise (and must not raise) the listed rules.
      A matcher is "ruleId" or "ruleId|key".
   2. Built-in examples: the set of ruleId|key per example must match tests/examples-snapshot.json. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(`${fs.readFileSync(path.join(root, "rules.js"), "utf8")}\n;globalThis.__engine = { analyze, EXAMPLES, exampleInput };`, ctx);
const { analyze, EXAMPLES, exampleInput } = ctx.__engine;

let failures = 0;
const fail = (msg) => { failures += 1; console.log(`  FAIL ${msg}`); };
const matches = (flag, m) => {
  const [ruleId, ...keyParts] = m.split("|");
  return flag.ruleId === ruleId && (!keyParts.length || flag.key === keyParts.join("|"));
};

const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "practice-cases.json"), "utf8"));
for (const c of cases) {
  const { flags } = analyze({ patient: c.patient, ptaText: c.pta.join("\n"), dcText: c.dc.join("\n") });
  const before = failures;
  for (const m of c.mustInclude || []) if (!flags.some((f) => matches(f, m))) fail(`${c.name}: missing ${m}`);
  for (const m of c.mustExclude || []) if (flags.some((f) => matches(f, m))) fail(`${c.name}: should not raise ${m}`);
  for (const [m, text] of Object.entries(c.recommendationIncludes || {})) {
    const f = flags.find((x) => matches(x, m));
    if (!f || !String(f.recommendation || "").includes(text)) fail(`${c.name}: ${m} recommendation should mention "${text}"`);
  }
  for (const [m, title] of Object.entries(c.titles || {})) {
    const f = flags.find((x) => matches(x, m));
    if (f && f.title !== title) fail(`${c.name}: ${m} title is "${f.title}", expected "${title}"`);
  }
  console.log(`${failures === before ? "ok  " : "FAIL"} ${c.name} (${flags.length} flags)`);
}

for (const [id, example] of Object.entries(EXAMPLES)) {
  if (!Array.isArray(example.expect)) continue;
  const { flags } = analyze(exampleInput(id));
  const before = failures;
  for (const m of example.expect) if (!flags.some((f) => matches(f, m))) fail(`example ${id}: missing ${m}`);
  console.log(`${failures === before ? "ok  " : "FAIL"} realistic case ${id} (${flags.length} flags, ${example.expect.length} expected findings)`);
}

// Epic paste formats: each sample must read into the expected medicines (drug, frequency) and set aside STOP items.
vm.runInContext("globalThis.__epic = { readEpicPaste, parseLine };", ctx);
const epicExpect = JSON.parse(fs.readFileSync(path.join(__dirname, "epic", "expected.json"), "utf8"));
for (const [file, want] of Object.entries(epicExpect)) {
  const got = ctx.__epic.readEpicPaste(fs.readFileSync(path.join(__dirname, "epic", file), "utf8"));
  const meds = got.lines.map((line) => { const m = ctx.__epic.parseLine(line); return `${m && m.drugId}|${m && m.frequencyCode}`; });
  const before = failures;
  if (JSON.stringify(meds) !== JSON.stringify(want.meds)) fail(`epic ${file}: read ${JSON.stringify(meds)}, expected ${JSON.stringify(want.meds)}`);
  if (got.stopped.length !== want.stopped) fail(`epic ${file}: ${got.stopped.length} STOP items set aside, expected ${want.stopped}`);
  if (want.check != null && (got.check || []).length !== want.check) fail(`epic ${file}: ${(got.check || []).length} lines marked to check, expected ${want.check}`);
  console.log(`${failures === before ? "ok  " : "FAIL"} Epic paste ${file} (${meds.length} medicines)`);
}

// v104: the medication paste box (medrec-b.html pasteParts and medEntryParts): what is added and what is set aside.
{
  const html = fs.readFileSync(path.join(root, "medrec-b.html"), "utf8");
  const grab = (name) => {
    const start = html.indexOf(`function ${name}(`);
    let depth = 0;
    for (let k = html.indexOf("{", start); k < html.length; k += 1) {
      if (html[k] === "{") depth += 1;
      else if (html[k] === "}" && --depth === 0) return html.slice(start, k + 1);
    }
    return "";
  };
  vm.runInContext(`${grab("medEntryParts")}\n${grab("pasteParts")}\n;globalThis.__paste = { pasteParts, parseLine };`, ctx);
  const pasteCases = JSON.parse(fs.readFileSync(path.join(__dirname, "paste-cases.json"), "utf8"));
  for (const c of pasteCases) {
    const before = failures;
    const got = ctx.__paste.pasteParts(c.text);
    const meds = got.parts.map((line) => { const m = ctx.__paste.parseLine(line); return `${m && m.drugId}|${m && m.frequencyCode}`; });
    if (JSON.stringify(meds) !== JSON.stringify(c.active)) fail(`paste ${c.name}: added ${JSON.stringify(meds)}, expected ${JSON.stringify(c.active)}`);
    if (c.strengths) {
      const strengths = got.parts.map((line) => (ctx.__paste.parseLine(line) || {}).strengthValue);
      if (JSON.stringify(strengths) !== JSON.stringify(c.strengths)) fail(`paste ${c.name}: strengths ${JSON.stringify(strengths)}, expected ${JSON.stringify(c.strengths)}`);
    }
    if (c.notTaking != null) {
      const notTaking = got.parts.filter((line) => (ctx.__paste.parseLine(line) || {}).notTaking).length;
      if (notTaking !== c.notTaking) fail(`paste ${c.name}: ${notTaking} marked not taking, expected ${c.notTaking}`);
    }
    if (got.stopped.length !== c.stopped) fail(`paste ${c.name}: ${got.stopped.length} set aside as stopped, expected ${c.stopped}`);
    console.log(`${failures === before ? "ok  " : "FAIL"} paste ${c.name} (${meds.length} added)`);
  }
}

const snapPath = path.join(__dirname, "examples-snapshot.json");
const snap = {};
for (const id of Object.keys(EXAMPLES)) {
  snap[id] = analyze(exampleInput(id)).flags.map((f) => `${f.ruleId}|${f.key}`).sort();
}
if (process.argv.includes("--update") || !fs.existsSync(snapPath)) {
  fs.writeFileSync(snapPath, `${JSON.stringify(snap, null, 1)}\n`);
  console.log(`wrote snapshot for ${Object.keys(snap).length} examples`);
} else {
  const old = JSON.parse(fs.readFileSync(snapPath, "utf8"));
  let changed = 0;
  for (const id of new Set([...Object.keys(old), ...Object.keys(snap)])) {
    const a = old[id] || [];
    const b = snap[id] || [];
    const added = b.filter((x) => !a.includes(x));
    const removed = a.filter((x) => !b.includes(x));
    if (added.length || removed.length) {
      changed += 1;
      fail(`example ${id}: ${added.length ? `added ${added.join(", ")}` : ""}${added.length && removed.length ? "; " : ""}${removed.length ? `removed ${removed.join(", ")}` : ""}`);
    }
  }
  console.log(`${changed ? "FAIL" : "ok  "} ${Object.keys(snap).length} built-in examples match the snapshot`);
}

console.log(failures ? `\n${failures} failure(s). If a change was intended, run with --update.` : "\nAll tests passed.");
process.exit(failures ? 1 : 0);
