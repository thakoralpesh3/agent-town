/**
 * Fast Node.js unit check for docs/js/research_docs.js filtering, search, tabs, and XSS escaping.
 */
const fs = require("fs");
const assert = require("assert");
const vm = require("vm");

function makeEl(id) {
  const cls = new Set();
  return {
    id,
    value: "all",
    textContent: "",
    innerHTML: "",
    style: { display: "none" },
    options: [{ value: "all", textContent: "All" }],
    classList: {
      add: (c) => cls.add(c),
      remove: (c) => cls.delete(c),
      toggle: (c, f) => (f === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (f ? cls.add(c) : cls.delete(c))),
      contains: (c) => cls.has(c),
    },
    addEventListener: () => {},
    getAttribute: () => null,
    setAttribute: () => {},
    appendChild: () => {},
    querySelectorAll: () => [],
    focus: () => {},
  };
}

const els = {};
const sandbox = {
  window: { location: { hash: "", search: "", pathname: "/" }, addEventListener: () => {} },
  document: {
    getElementById: (id) => (els[id] = els[id] || makeEl(id)),
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(tag),
    body: { appendChild: () => {} },
  },
  URLSearchParams,
  fetch: async () => ({ ok: false }),
  setTimeout,
  clearTimeout,
  history: { replaceState: () => {} },
  console,
  ResearchDocsExplorer: null,
};
sandbox.window.document = sandbox.document;
vm.runInNewContext(
  fs.readFileSync("docs/js/research_docs.js", "utf8") + "\nthis.ResearchDocsExplorer = ResearchDocsExplorer;",
  sandbox
);

const state = JSON.parse(fs.readFileSync("docs/data/town_state.json", "utf8"));
const manifest = JSON.parse(fs.readFileSync("docs/data/research_manifest.json", "utf8"));

const exp = new sandbox.ResearchDocsExplorer();
exp.manifest = manifest;
exp.setState(state);
exp.open("all");

assert(exp.filteredRecords.length > 4000, "Expected >4000 unified docs");

exp.filters.researchOnly = true;
exp.render();
assert(exp.filteredRecords.length > 0 && exp.filteredRecords.length < state.agents.length + state.buildings.length + state.companies.length, "Research chip should narrow results");

exp.activeTab = "projects";
exp.filters.researchOnly = false;
exp.filters.query = "quantum";
exp.render();
assert(exp.filteredRecords.length >= 1, "Should find quantum project");

assert(!exp.esc('<img src=x onerror="alert(1)">').includes("<img"), "Must escape HTML tags");
console.log(`PASS: Verified ${state.agents.length} citizens, ${state.buildings.length} facilities, ${manifest.projects.length} modules.`);
