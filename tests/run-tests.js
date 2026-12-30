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
  const { flags } = analyze({ patient: c.patient, ptaText: c.pta.join("\n"), hospText: (c.hosp || []).join("\n"), dcText: c.dc.join("\n") });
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
      // v114: a dose split through the day is checked by its daily total.
      const strengths = got.parts.map((line) => { const m = ctx.__paste.parseLine(line) || {}; return m.dayTotal != null ? m.dayTotal : m.strengthValue; });
      if (JSON.stringify(strengths) !== JSON.stringify(c.strengths)) fail(`paste ${c.name}: strengths ${JSON.stringify(strengths)}, expected ${JSON.stringify(c.strengths)}`);
    }
    if (c.notTaking != null) {
      const notTaking = got.parts.filter((line) => (ctx.__paste.parseLine(line) || {}).notTaking).length;
      if (notTaking !== c.notTaking) fail(`paste ${c.name}: ${notTaking} marked not taking, expected ${c.notTaking}`);
    }
    if (got.stopped.length !== c.stopped) fail(`paste ${c.name}: ${got.stopped.length} set aside as stopped, expected ${c.stopped}`);
    if (c.tapers) {
      const tapers = got.parts.map((line) => !!(ctx.__paste.parseLine(line) || {}).taper);
      if (JSON.stringify(tapers) !== JSON.stringify(c.tapers)) fail(`paste ${c.name}: tapers ${JSON.stringify(tapers)}, expected ${JSON.stringify(c.tapers)}`);
    }
    if (c.slidingScales) {
      const scales = got.parts.map((line) => !!(ctx.__paste.parseLine(line) || {}).slidingScale);
      if (JSON.stringify(scales) !== JSON.stringify(c.slidingScales)) fail(`paste ${c.name}: slidingScales ${JSON.stringify(scales)}, expected ${JSON.stringify(c.slidingScales)}`);
    }
    console.log(`${failures === before ? "ok  " : "FAIL"} paste ${c.name} (${meds.length} added)`);
  }
}

// v104: the paste preview's "lines left out" row: which lines were left out, why, and "Add as med".
{
  const html = fs.readFileSync(path.join(root, "medrec-b.html"), "utf8");
  const grab = (name) => {
    const start = html.indexOf("function " + name + "(");
    let depth = 0;
    for (let k = html.indexOf("{", start); k < html.length; k += 1) {
      if (html[k] === "{") depth += 1;
      else if (html[k] === "}" && --depth === 0) return html.slice(start, k + 1);
    }
    return "";
  };
  vm.runInContext(["el", "parsedParts", "parsedSummary", "parsedChips", "medEntryParts", "pasteParts", "pasteAddedBack", "renderLeftOut", "renderPaste"].map(grab).join("\n") + "\n;globalThis.__leftout = { pasteParts, pasteAddedBack, renderLeftOut, renderPaste, orderLeftOut, leftOutCategories };", ctx);
  const L = ctx.__leftout;
  const check = (name, fn) => {
    const before = failures;
    fn();
    console.log((failures === before ? "ok  " : "FAIL") + " left out: " + name);
  };
  const h09 = fs.readFileSync(path.join(__dirname, "leftout-h09.txt"), "utf8");
  check("H09 paste lists each dropped line with the reason of the rule that dropped it", () => {
    const read = L.pasteParts(h09);
    const got = L.orderLeftOut(h09, read.leftOut || []).map((item) => item.reason + "|" + item.text);
    const want = [
      "Allergy|Allergies: Penicillin (hives), Sulfa, codeine - nausea",
      "Vitals|BP 142/88 HR 76 T 98.6 SpO2 96% RA",
      "History|PMH: HTN, DM2, CKD 3, hx warfarin-associated GI bleed",
      "Lab|Labs: K 5.4, Cr 1.6, INR 2.3, A1c 8.1, Mg 1.8",
      "Header|Meds:",
      "Rx detail|Disp: #90 Refills: 3",
      "Rx detail|NDC 12345-678-90",
      "Rx detail|Prescriber: Dr. Pat Example MD",
      "Pharmacy|Pharmacy: Example Drug #123 (555) 010-0199",
      "Header|### PAGE 1 OF 2 ###",
    ];
    if (JSON.stringify(read.parts) !== JSON.stringify(["Lisinopril 20 mg daily", "Glipizide 5 mg bid", "Tylenol 500 mg q6h prn"])) fail("left out H09: kept " + JSON.stringify(read.parts));
    if (JSON.stringify(got) !== JSON.stringify(want)) fail("left out H09: left out " + JSON.stringify(got));
    const cats = L.leftOutCategories(read.leftOut);
    if (JSON.stringify(cats) !== JSON.stringify(["allergies", "vitals", "history", "labs", "Rx details", "pharmacy", "headers"])) fail("left out H09: categories " + JSON.stringify(cats));
  });
  check("an Epic copy lists its dropped header and prescriber lines", () => {
    const read = L.pasteParts(fs.readFileSync(path.join(__dirname, "epic", "avs-discharge.txt"), "utf8"));
    const got = (read.leftOut || []).map((item) => item.reason + "|" + item.text);
    for (const want of ["Header|START taking these medications", "Header|STOP taking these medications", "Rx detail|Started by: Jane Doe, MD"]) {
      if (!got.includes(want)) fail("left out Epic: missing " + want + " in " + JSON.stringify(got));
    }
    if (got.some((item) => /^Header\|Commonly known as/i.test(item))) fail("left out Epic: a brand line that belongs to its medicine was listed");
  });

  // A small stand-in for the page: enough of the DOM for the left-out row and the Add button.
  function node(tag) { return ({
    tag, children: [], attrs: {}, hidden: false, open: false, disabled: false, textContent: "", className: "", listeners: {},
    append(...kids) { for (const k of kids) this.children.push(typeof k === "string" ? { textContent: k, children: [], text() { return this.textContent; } } : k); },
    replaceChildren() { this.children = []; },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    click() { for (const fn of this.listeners.click || []) fn(); },
    text() { return [this.textContent, ...this.children.map((c) => c.text())].join(""); },
  }); }
  const nodes = {};
  const ui = { pasteOpen: {} };
  for (const id of ["paste-pta", "paste-preview-pta", "paste-add-pta", "paste-area-pta", "paste-toggle-pta", "paste-leftout-pta"]) nodes[id] = node(id);
  ctx.document = { createElement: (tag) => node(tag) };
  vm.runInContext("globalThis.__loEnv = (n, u) => { globalThis.$ = (id) => n[id] || null; globalThis.ui = u; globalThis.linesOf = () => []; };", ctx);
  ctx.__loEnv(nodes, ui);
  const summary = () => (nodes["paste-leftout-pta"].children[0] ? nodes["paste-leftout-pta"].children[0].text() : "");
  const leftRows = () => (nodes["paste-leftout-pta"].children[1] ? nodes["paste-leftout-pta"].children[1].children : []);
  check("the row is hidden when nothing was left out", () => {
    nodes["paste-pta"].value = "Lisinopril 20 mg daily\nMetformin 500 mg BID";
    L.renderPaste("pta");
    if (!nodes["paste-leftout-pta"].hidden) fail("left out: row shown for a paste with nothing left out");
    if (nodes["paste-add-pta"].textContent !== "Add 2 lines") fail("left out: button says " + nodes["paste-add-pta"].textContent);
  });
  check("the H09 paste shows 10 lines left out under the preview, collapsed", () => {
    nodes["paste-pta"].value = h09;
    L.renderPaste("pta");
    if (nodes["paste-leftout-pta"].hidden) fail("left out: row hidden for the H09 paste");
    if (nodes["paste-leftout-pta"].open) fail("left out: row is not collapsed by default");
    if (summary() !== "10 lines left out (allergies, vitals, history, labs, Rx details, pharmacy, headers)") fail("left out: summary is " + JSON.stringify(summary()));
    if (leftRows().length !== 10) fail("left out: " + leftRows().length + " rows listed");
    if (nodes["paste-add-pta"].textContent !== "Add 3 lines (1 to check)") fail("left out: button says " + nodes["paste-add-pta"].textContent);
  });
  check("Add as med moves a line into the kept lines and updates both counts", () => {
    const row = leftRows().find((li) => li.children[0].text().startsWith("Labs:"));
    if (!row) { fail("left out: no Labs row"); return; }
    row.children[2].click();
    if (summary() !== "9 lines left out (allergies, vitals, history, Rx details, pharmacy, headers)") fail("left out: after Add as med summary is " + JSON.stringify(summary()));
    if (leftRows().some((li) => li.children[0].text().startsWith("Labs:"))) fail("left out: Labs still listed after Add as med");
    const kept = nodes["paste-preview-pta"].children.map((li) => (li.children[1] ? li.children[1].text() : ""));
    if (kept[kept.length - 1] !== "Labs: K 5.4, Cr 1.6, INR 2.3, A1c 8.1, Mg 1.8") fail("left out: kept lines after Add as med " + JSON.stringify(kept));
    if (nodes["paste-add-pta"].textContent !== "Add 4 lines (2 to check)") fail("left out: after Add as med button says " + nodes["paste-add-pta"].textContent);
  });
  check("changing the pasted text forgets lines moved back", () => {
    nodes["paste-pta"].value = h09 + "\n";
    L.renderPaste("pta");
    if (!summary().startsWith("10 lines left out")) fail("left out: after editing, summary is " + JSON.stringify(summary()));
  });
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
// v107: the offline worker must exist and its cache name must match the app version (v106 shipped an empty sw.js).
{
  const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  const appVersion = (fs.readFileSync(path.join(__dirname, "..", "rules.js"), "utf8").match(/const APP_VERSION = "(\d+)"/) || [])[1];
  const cache = (sw.match(/const CACHE = "tcp-medrec-v(\d+)"/) || [])[1];
  const ok = sw.length > 500 && /addEventListener\("fetch"/.test(sw) && cache === appVersion;
  if (!ok) { fail(`offline worker: sw.js ${sw.length} bytes, cache v${cache}, app v${appVersion}`); }
  else console.log(`ok   offline worker sw.js present, cache v${cache}`);
}

// v117: start/stop date calculator (date-calc.js on top of computeCourse)
{
  const vm = require("vm");
  const sandbox = { module: { exports: {} }, console };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "rules.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "date-calc.js"), "utf8").replace(/^if \(typeof module[^\n]*\n/m, "") + "\n;globalThis.__dc = dateCalcCourse;", sandbox);
  const calc = sandbox.__dc;
  const cases = [
    [{ start: "2026-12-08", durationDays: 5 }, "2026-12-12", null],
    [{ start: "2026-12-08", durationDays: 5, discharge: "2026-12-10" }, "2026-12-12", 3],
    [{ start: "2026-12-20", doses: 10, dosesPerDay: 2, discharge: "2026-12-24" }, "2026-12-24", 1],
    [{ start: "2026-12-20", doses: 3, dosesPerDay: 0.5 }, "2026-12-24", null],
    [{ start: "2026-12-20", doses: 4, dosesPerDay: 0.142857 }, "2027-01-10", null],
    [{ start: "2026-12-29", durationDays: 7 }, "2027-01-04", null],
  ];
  for (const [input, end, left] of cases) {
    const got = calc(input);
    if (!got.ok || got.end !== end || got.remaining !== left) fail(`date calculator ${JSON.stringify(input)}: got ${got.end} / ${got.remaining}, expected ${end} / ${left}`);
  }
  const q48 = calc({ start: "2026-12-20", doses: 3, dosesPerDay: 0.5, discharge: "2026-12-22" });
  if (q48.dosesLeft !== 2) fail(`date calculator: 3 doses every 48 h from Dec 20, discharge Dec 22 should leave 2 doses, got ${q48.dosesLeft}`);
  console.log("ok   date calculator (7 cases)");
}

process.exit(failures ? 1 : 0);

