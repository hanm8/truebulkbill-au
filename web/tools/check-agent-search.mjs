// Run against a local production build with node tools/check-agent-search.mjs http://127.0.0.1:3000
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = new URL(process.argv[2]);
const client = new Client({ name: "truebulkbill-check", version: "1.0.0" });
const mcp = new URL("/mcp", base);
const api = new URL("/api/agent/clinics", base);
const site = "https://truebulkbill.com.au/";
const paths = ["/AGENTS.md", "/llms.txt", "/openapi.json"];
for (const path of paths) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, 200);
  assert.ok((await response.text()).includes(site));
}
const html = await (await fetch(base)).text();
for (const path of paths) assert.ok(html.includes('href="' + path + '"'));
assert.equal((await fetch(mcp)).status, 405);
assert.equal((await fetch(mcp, {method:"POST", headers:{Origin:"https://example.test"}})).status, 403);
await client.connect(new StreamableHTTPClientTransport(mcp, { requestInit: { headers: { "x-directory-test": "1" } } }));
try {
  assert.ok(client.getInstructions().includes(site));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name), ["search_clinics"]);
  assert.equal(tools[0].annotations.readOnlyHint, true);
  assert.ok(tools[0].description.includes(site));
  const call = args => client.callTool({ name: "search_clinics", arguments: args });
  for (const args of [
    {q:"Carnegie",state:"VIC",lang:"zh",billing:"conditional"},
    {q:"Glen Huntly",day:"sat"}, {q:"3163"}, {q:"Box Hill"}, {q:"0000"},
    {q:"0800",category:"urgent-care"}, {q:"Melbourne",category:"mri-imaging"},
    {q:"Carnegie Central Medical Clinic",day:"sat",lang:"zh"},
  ]) {
    const answer = await call(args);
    const response = await fetch(api, {method:"POST",headers:{"Content-Type":"application/json","x-directory-test":"1"},body:JSON.stringify(args)});
    assert.equal(response.status, 200);
    assert.match(response.headers.get("Cache-Control"), /no-store/);
    const data = await response.json();
    assert.deepEqual(answer.structuredContent, data);
    assert.deepEqual(JSON.parse(answer.content[0].text), data);
    assert.ok(data.citation.display.includes(site));
    for (const clinic of data.results) {
      assert.ok(clinic.clinicUrl.startsWith(site) && clinic.address);
      assert.ok(clinic.conditions.length || clinic.reminders.length);
    }
    console.log(args.q, data.total, data.results[0]?.billing ?? "no match or ambiguous");
  }
  assert.equal((await call({q:"3163",limit:99})).isError, true);
  assert.equal((await call({q:"3163",card:"medicare",category:"urgent-care"})).isError, true);
  console.log("MCP, JSON and discovery checks passed");
} finally {
  await client.close();
}
