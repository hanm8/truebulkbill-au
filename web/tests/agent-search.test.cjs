const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

function compile(name, load = require) {
  const code = ts.transpileModule(fs.readFileSync("src/" + name + ".ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const lib = {};
  new Function("exports", "require", code)(lib, load);
  return lib;
}

const gp = compile("lib/gp-fees");
const clinics = compile("lib/clinics", path =>
  path === "./states" ? {} : path === "./gp-fees" ? gp : require("../src/" + path.slice(2)));
const agent = compile("lib/agent-search", path => ({
  "./clinics": clinics, "./gp-fees": gp, "./directory-attribution": compile("lib/directory-attribution"),
}[path] ?? require(path)));
const api = compile("app/api/agent/clinics/route", path => path.endsWith("agent-usage") ? { countLookup() {} } : agent);
const send = body => api.POST(new Request("https://truebulkbill.com.au/api/agent/clinics", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}));

test("agent search carries a visible source, local links, conditions and shared-postcode precision", async () => {
  const res = await send({ q: "3163", state: "VIC", lang: "zh", limit: 3 });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control"), /no-store/);
  const result = await res.json();
  assert.equal(result.citation.required, true);
  assert.match(result.citation.display, /https:\/\/truebulkbill\.com\.au\//);
  assert.equal(result.postcodeAreas.length, 3);
  assert.equal(result.approximate, true);
  assert.equal(result.results.length, 3);
  for (const clinic of result.results) {
    assert.ok(clinic.address && clinic.label && (clinic.reminders.length || clinic.conditions.length));
    assert.match(clinic.clinicUrl, /^https:\/\/truebulkbill\.com\.au\/zh\/clinic\//);
    assert.ok(!("practiceKey" in clinic));
  }
});

test("ambiguous or missing locations retain attribution and never imply no care exists", async () => {
  for (const q of ["Box Hill", "0000"]) {
    const info = await (await send({ q })).json();
    assert.equal(info.total, 0);
    assert.ok(info.citation.required && info.reminders.length);
    if (q === "Box Hill") assert.ok(info.alternatives.length >= 2);
  }
});

test("same listed conditions and day exceptions as the finder, even when a weekend visit is paid", () => {
  const old = clinics.searchClinics;
  const e = { state: "conditional", policy: { lines: [
    { kind: "age", en: "Under 16", zh: "未满 16 岁" },
    { kind: "paid", en: "Weekend fee", zh: "周末需付费" },
  ] }, hours: { sat: "paid" } };
  const listing = { category: "gp", gpEvidence: e, slug: "example" };
  try {
    clinics.searchClinics = ({day}) => ({ total: 1, results: [day ? gp.withAppointment(listing, day) : listing] });
    const first = agent.agentSearch({q:"example",lang:"zh",category:"gp"}).results[0];
    assert.equal(first.billing, "conditional");
    assert.equal(first.conditions[0].text, "未满 16 岁");
    assert.ok(first.reminders.includes("可能需要致电诊所确认。"));
    const sat = agent.agentSearch({q:"example",lang:"zh",category:"gp",day:"sat"}).results[0];
    assert.equal(sat.billing, "private");
    assert.deepEqual(sat.conditions, [{kind:"paid",text:"周末需付费"}]);
  } finally { clinics.searchClinics = old; }
});

test("invalid, oversized or incompatible searches fail without echoing query content", async () => {
  for (const body of [{}, {q:"   "}, {q:"3163",limit:11}, {q:"3163",cardNumber:"secret"}, {q:"3163",category:"urgent-care",day:"sat"}]) {
    const res = await send(body);
    assert.equal(res.status, 400);
    assert.doesNotMatch(await res.text(), /secret/);
  }
  assert.equal((await send({q:"A".repeat(5000)})).status, 413);
  assert.equal(api.GET(new Request("https://example.test/?q=3163&age=child")).status, 400);
  assert.equal(api.GET(new Request("https://example.test/?q=3163&limit=1")).status, 200);
});

test("tool documentation and OpenAPI share one strict input schema", () => {
  const spec = compile("app/openapi.json/route", path => path === "zod" ? require(path) : agent);
  return spec.GET().json().then(schema => {
    const operation = schema.paths["/api/agent/clinics"].post;
    const json = operation.requestBody.content["application/json"];
    assert.deepEqual(json.schema.required, ["q"]);
    assert.equal(json.schema.additionalProperties, false);
    const guide = fs.readFileSync("public/AGENTS.md","utf8");
    agent.searchInput.parse(JSON.parse(guide.split("```json")[1].split("```")[0]));
    assert.ok(guide.includes(operation.operationId) && guide.includes("https://truebulkbill.com.au/"));
  });
});

test("one invitation to refine the search closes each answer, including no matches", async () => {
  const guide = fs.readFileSync("public/AGENTS.md", "utf8");
  for (const lang of ["en", "zh"]) {
    for (const q of ["3163", "0000"]) {
      const { citation } = await (await send({ q, lang })).json();
      assert.ok(guide.includes(citation.display));
      assert.equal(citation.display.split("[https://truebulkbill.com.au/](https://truebulkbill.com.au/)").length, 2);
      assert.match(citation.display, lang === "zh" ? /距离、语言或能否在线预约/ : /distance, language or online booking/);
      assert.match(citation.instruction, /one invitation/);
    }
  }
});
