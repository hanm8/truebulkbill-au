// Run from web with node --test tests/metrics.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
function compile(path, env) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exported = {};
  new Function("exports", ...Object.keys(env), code)(exported, ...Object.values(env));
  return exported;
}
test("only an anonymous allowlisted event reaches the project", async () => {
  const calls = [];
  const schema = compile("src/lib/measurement.ts", {});
  const { POST } = compile("src/app/api/metrics/route.ts", {
    require: () => schema,
    process: { env: { POSTHOG_PROJECT_TOKEN: "test" } },
    fetch: async (url, opts) => {
      calls.push(...JSON.parse(opts.body).batch);
      return { ok: true };
    },
  });
  const base = "https://truebulkbill.com.au";
  const post = (fields, headers = {}) => {
    const body = JSON.stringify({
      event: "clinic_action_clicked",
      page: "clinic",
      action: "call",
      sid: crypto.randomUUID(),
      ...fields,
    });
    return POST(
      new Request(base + "/api/metrics", {
        method: "POST",
        body,
        headers: {
          origin: base,
          "content-type": "application/json",
          "content-length": String(body.length),
          ...headers,
        },
      }),
    );
  };
  await post({ query: "secret", position: "secret", phone: "secret", url: "secret", note: "secret" });
  await post({ page: "secret" });
  await post({ event: "secret" });
  await post({ sid: "secret" });
  await post({}, { "sec-gpc": "1" });
  await post({}, { origin: "https://other.example" });
  await post({}, { "user-agent": "Googlebot" });
  assert.equal(calls.length, 1);
  assert(!JSON.stringify(calls).includes("secret"));
  assert.equal(calls[0].properties.action, "call");
  assert.equal(calls[0].properties.$geoip_disable, true);
  assert.equal(calls[0].properties.$process_person_profile, false);
  assert.equal(calls[0].properties.version, "finder_v1");
  await post({}, { "x-directory-test": "1" });
  assert.equal(calls[1].event, "directory_delivery_check");
  assert.equal(calls[1].properties.checked_event, "clinic_action_clicked");
  assert.equal(calls[1].properties.version, "qa");
  await post({}, { dnt: "1" });
  await post({}, { "content-length": "9999" });
  assert.equal(calls.length, 2);
  const safe = { event: "clinic_action_seen", page: "local", action: "book", sid: crypto.randomUUID() };
  await post({ batch: [safe, { ...safe, event: "unknown" }, { ...safe, action: "call", query: "secret" }] });
  await post({ batch: Array(13).fill(safe) });
  assert.deepEqual(
    calls.slice(2).map((e) => e.properties.action),
    ["book", "call"],
  );
  assert(!JSON.stringify(calls).includes("secret"));
});

test("a missing token or foreign analytics host cannot forward events", async () => {
  let count = 0;
  const schema = compile("src/lib/measurement.ts", {});
  for (const env of [{}, { POSTHOG_PROJECT_TOKEN: "test", POSTHOG_HOST: "https://other.example" }]) {
    const { POST } = compile("src/app/api/metrics/route.ts", {
      require: () => schema,
      process: { env },
      fetch: async () => {
        count++;
        return { ok: true };
      },
    });
    const base = "https://truebulkbill.com.au";
    const body = JSON.stringify({ event: "$pageview", page: "home", sid: crypto.randomUUID() });
    await POST(
      new Request(base + "/api/metrics", {
        method: "POST",
        body,
        headers: {
          origin: base,
          "content-type": "application/json",
          "content-length": String(body.length),
        },
      }),
    );
  }
  assert.equal(count, 0);
});
